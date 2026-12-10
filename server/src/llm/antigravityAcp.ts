import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import type { AntigravityAcpInfo } from '@worldloom/shared';
import type { CognitiveRequest, CognitiveResponse } from './types.js';

interface JsonRpcResponse {
  jsonrpc: '2.0';
  id?: number | string;
  result?: Record<string, unknown>;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
  method?: string;
  params?: Record<string, unknown>;
}

interface PendingRpc {
  resolve: (value: Record<string, unknown>) => void;
  reject: (reason: Error) => void;
  timer: NodeJS.Timeout;
}

interface LaneState {
  sessionId: string | null;
  turnCount: number;
  queue: Promise<unknown>;
}

interface ActiveTurnCollector {
  messages: string;
  thoughts: string;
  onDelta: ((delta: string, kind: 'thought' | 'message') => void) | null;
}

export interface AntigravityAcpOptions {
  binaryPath?: string;
  appDataDir?: string;
  model?: string;
  effort?: 'low' | 'medium' | 'high';
  cwd?: string;
  sandbox?: boolean;
}

const DEFAULT_FAST_ACP_MODEL = 'gemini-4-hydrogen';

/**
 * Normalize model IDs like "gemini-4-hydrogen-low" -> "gemini-4-hydrogen"
 * for ACP `session/set_config_option(configId: "model")`.
 */
function normalizeBaseModel(model: string): string {
  const m = model.trim();
  if (!m) return DEFAULT_FAST_ACP_MODEL;
  return m.replace(/-(low|medium|high|xhigh)$/i, '');
}

/**
 * AntigravityAcpClient
 *
 * Production-grade Agent Client Protocol (ACP) JSON-RPC 2.0 stdio client:
 * - Launches `agy acp --stdio --disable-telemetry --sandbox --include-default-customizations=false`
 *   to eliminate 24KB skill overhead and achieve ~2-3s cognitive turn latency.
 * - Uses DUAL-LANE sessions (`interactive` vs `simulation`) with per-session streaming
 *   collectors so user interviews, Oracle Q&A, player chat, and reports NEVER wait
 *   behind background simulation ticks!
 * - Applies fast model + thinking level (`gemini-4-hydrogen` + `low` by default,
 *   configurable by user via `session/set_config_option`) and cleanly cancels & rotates
 *   sessions on timeout or every 10 turns to prevent context bloat.
 * - Bridges `agy acp --login` directly into the Web UI (returns Google OAuth URL & accepts code).
 */
export class AntigravityAcpClient {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private loginProc: ChildProcessWithoutNullStreams | null = null;
  private loginOutput = '';
  private loginTimer: NodeJS.Timeout | null = null;
  private rl: readline.Interface | null = null;
  private nextId = 1;
  private pending = new Map<number, PendingRpc>();
  private initialized = false;
  private options: AntigravityAcpOptions;

  private lanes: Record<'interactive' | 'simulation', LaneState> = {
    interactive: { sessionId: null, turnCount: 0, queue: Promise.resolve() },
    simulation: { sessionId: null, turnCount: 0, queue: Promise.resolve() },
  };
  private collectors = new Map<string, ActiveTurnCollector>();

  private info: AntigravityAcpInfo = {
    binaryFound: false,
    binaryPath: 'agy',
    connected: false,
    authenticated: false,
    authMethods: [],
    availableModels: [],
  };

  constructor(options: AntigravityAcpOptions = {}) {
    this.options = options;
    this.info.binaryPath = options.binaryPath || 'agy';
  }

  public updateOptions(options: Partial<AntigravityAcpOptions>): void {
    const needsRestart =
      (options.binaryPath !== undefined && options.binaryPath !== this.options.binaryPath) ||
      (options.appDataDir !== undefined && options.appDataDir !== this.options.appDataDir) ||
      (options.sandbox !== undefined && options.sandbox !== this.options.sandbox);

    const modelChanged =
      (options.model !== undefined && options.model !== this.options.model) ||
      (options.effort !== undefined && options.effort !== this.options.effort);

    this.options = { ...this.options, ...options };
    this.info.binaryPath = this.options.binaryPath || 'agy';

    if (needsRestart) {
      this.dispose();
    } else if (modelChanged && this.initialized) {
      // Apply updated model/effort to open lane sessions cleanly
      for (const lane of Object.values(this.lanes)) {
        if (lane.sessionId) {
          this.applySessionConfig(lane.sessionId).catch(() => {});
        }
      }
    }
  }

  public getInfo(): AntigravityAcpInfo {
    return {
      ...this.info,
      availableModels: this.info.availableModels ? [...this.info.availableModels] : [],
      authMethods: [...this.info.authMethods],
    };
  }

  private resolveBinary(): { found: boolean; resolvedPath: string } {
    const configured = (this.options.binaryPath || 'agy').trim();
    if (path.isAbsolute(configured) && fs.existsSync(configured)) {
      return { found: true, resolvedPath: configured };
    }

    const pathEnv = process.env.PATH || '';
    const sep = process.platform === 'win32' ? ';' : ':';
    const exts = process.platform === 'win32' ? ['.exe', '.cmd', ''] : [''];
    const candidates = [
      ...pathEnv.split(sep).filter(Boolean),
      process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'agy', 'bin') : '',
      process.env.HOME ? path.join(process.env.HOME, '.local', 'bin') : '',
    ].filter(Boolean);

    for (const dir of candidates) {
      for (const ext of exts) {
        const full = path.join(dir, configured.endsWith(ext) ? configured : `${configured}${ext}`);
        if (fs.existsSync(full)) {
          return { found: true, resolvedPath: full };
        }
      }
    }

    return { found: false, resolvedPath: configured };
  }

  private async ensureProcess(): Promise<void> {
    if (this.proc && !this.proc.killed && this.initialized) {
      return;
    }

    const bin = this.resolveBinary();
    this.info.binaryFound = bin.found;
    this.info.binaryPath = bin.resolvedPath;

    if (!bin.found) {
      this.info.connected = false;
      this.info.lastError = `未检测到 Antigravity CLI (${bin.resolvedPath})，可在设置中指定路径或安装 agy。`;
      throw new Error(this.info.lastError);
    }

    // Crucial: --include-default-customizations=false skips 24KB coding skills for snappy 2-3s inference!
    const args = ['acp', '--stdio', '--disable-telemetry', '--include-default-customizations=false'];
    if (this.options.appDataDir && this.options.appDataDir.trim()) {
      args.push('--app-data-dir', this.options.appDataDir.trim());
    }
    if (this.options.sandbox !== false) {
      args.push('--sandbox');
    }

    const proc = spawn(bin.resolvedPath, args, {
      cwd: this.options.cwd || process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });

    this.proc = proc;
    this.initialized = false;
    this.lanes.interactive.sessionId = null;
    this.lanes.simulation.sessionId = null;
    this.collectors.clear();

    const rl = readline.createInterface({ input: proc.stdout });
    this.rl = rl;

    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const msg = JSON.parse(trimmed) as JsonRpcResponse;
        this.handleIncoming(msg);
      } catch {
        // Ignore non-JSON lines
      }
    });

    proc.stderr.on('data', (chunk) => {
      const errText = chunk.toString('utf8').trim();
      if (errText && !errText.includes('telemetry')) {
        this.info.lastError = errText.slice(0, 260);
      }
    });

    proc.on('exit', () => {
      this.initialized = false;
      this.lanes.interactive.sessionId = null;
      this.lanes.simulation.sessionId = null;
      this.collectors.clear();
      this.info.connected = false;
      for (const [id, p] of this.pending.entries()) {
        clearTimeout(p.timer);
        p.reject(new Error('Antigravity ACP process exited unexpectedly'));
        this.pending.delete(id);
      }
      this.proc = null;
    });

    const initRes = await this.sendRequest(
      'initialize',
      {
        protocolVersion: 1,
        clientCapabilities: {},
        clientInfo: {
          name: 'worldloom-sandbox',
          version: '2.0.0',
        },
      },
      10000
    );

    this.initialized = true;
    this.info.connected = true;
    this.info.lastError = undefined;
    this.info.protocolVersion = Number(initRes.protocolVersion ?? 1);
    const agentInfo = (initRes.agentInfo as Record<string, unknown>) || {};
    this.info.agentName = String(agentInfo.name || 'Antigravity ACP Server');
    this.info.agentVersion = String(agentInfo.version || 'unknown');
    this.info.capabilities = (initRes.agentCapabilities as Record<string, unknown>) || {};

    const rawAuth = Array.isArray(initRes.authMethods) ? initRes.authMethods : [];
    this.info.authMethods = rawAuth.map((m) => {
      const rec = m as Record<string, unknown>;
      return {
        id: String(rec.id || ''),
        name: String(rec.name || ''),
        description: String(rec.description || ''),
      };
    });
  }

  private async openConfiguredSession(): Promise<string> {
    const sess = await this.sendRequest(
      'session/new',
      {
        cwd: this.options.cwd || process.cwd(),
        mcpServers: [],
      },
      12000
    );
    const sessionId = typeof sess.sessionId === 'string' ? sess.sessionId : '';
    if (!sessionId) {
      throw new Error('ACP session/new did not return a sessionId');
    }

    // Parse available models & Google AI tier from session/new response
    const modelsObj = sess.models as
      | { availableModels?: Array<{ modelId?: string; name?: string }>; currentModelId?: string }
      | undefined;
    if (modelsObj?.availableModels && Array.isArray(modelsObj.availableModels)) {
      this.info.availableModels = modelsObj.availableModels
        .filter((m) => m.modelId)
        .map((m) => ({
          modelId: String(m.modelId),
          name: String(m.name || m.modelId),
        }));
    }
    const metaAgy = (sess._meta as Record<string, unknown> | undefined)?.antigravity as
      | { tier?: { name?: string } }
      | undefined;
    if (metaAgy?.tier?.name) {
      this.info.tierName = metaAgy.tier.name;
    }

    this.info.authenticated = true;
    this.info.lastError = undefined;

    await this.applySessionConfig(sessionId);
    return sessionId;
  }

  private async applySessionConfig(sessionId: string): Promise<void> {
    const targetModel = normalizeBaseModel(this.options.model || DEFAULT_FAST_ACP_MODEL);
    const targetEffort = this.options.effort || 'low';
    try {
      await this.sendRequest(
        'session/set_config_option',
        { sessionId, configId: 'model', value: targetModel },
        4000
      );
      await this.sendRequest(
        'session/set_config_option',
        { sessionId, configId: 'thought_level', value: targetEffort },
        4000
      );
      this.info.currentModelId = `${targetModel}-${targetEffort}`;
    } catch {
      // Non-fatal if an older ACP build uses default model
      this.info.currentModelId = targetModel;
    }
  }

  private handleIncoming(msg: JsonRpcResponse): void {
    // 1. Response to outgoing RPC
    if (msg.id !== undefined && msg.method === undefined) {
      const numericId = Number(msg.id);
      const pending = this.pending.get(numericId);
      if (pending) {
        clearTimeout(pending.timer);
        this.pending.delete(numericId);
        if (msg.error) {
          pending.reject(new Error(`ACP Error (${msg.error.code}): ${msg.error.message}`));
        } else {
          pending.resolve(msg.result || {});
        }
      }
      return;
    }

    // 2. Streaming session/update notification routed strictly by sessionId!
    if (msg.method === 'session/update' && msg.params) {
      const sid = String(msg.params.sessionId || '');
      const collector = this.collectors.get(sid);
      if (!collector) return;

      const update = (msg.params.update as Record<string, unknown>) || msg.params;
      const updateType = String(update.sessionUpdate || update.type || '');

      const extractText = (obj: Record<string, unknown>): string => {
        if (typeof obj.text === 'string') return obj.text;
        const content = obj.content as Record<string, unknown> | undefined;
        if (content && typeof content.text === 'string') return content.text;
        if (typeof obj.delta === 'string') return obj.delta;
        return '';
      };

      if (updateType.includes('thought')) {
        const delta = extractText(update);
        if (delta) {
          collector.thoughts += delta;
          collector.onDelta?.(delta, 'thought');
        }
      } else if (updateType.includes('agent_message') || updateType === 'text') {
        const delta = extractText(update);
        if (delta) {
          collector.messages += delta;
          collector.onDelta?.(delta, 'message');
        }
      }
      return;
    }

    // 3. Reject any unexpected tool permission requests during pure cognitive sandbox turns
    if (msg.id !== undefined && msg.method) {
      if (msg.method === 'session/request_permission') {
        this.writeJsonRpc({
          jsonrpc: '2.0',
          id: msg.id,
          result: { outcome: { outcome: 'cancelled' } },
        });
      } else {
        this.writeJsonRpc({
          jsonrpc: '2.0',
          id: msg.id,
          error: { code: -32601, message: `Method ${msg.method} not enabled in cognitive sandbox` },
        });
      }
    }
  }

  private writeJsonRpc(payload: Record<string, unknown>): void {
    if (!this.proc || !this.proc.stdin.writable) {
      throw new Error('Antigravity ACP stdin is not writable');
    }
    this.proc.stdin.write(`${JSON.stringify(payload)}\n`);
  }

  private sendRequest(
    method: string,
    params: Record<string, unknown>,
    timeoutMs = 20000
  ): Promise<Record<string, unknown>> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`ACP request '${method}' timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timer });
      try {
        this.writeJsonRpc({ jsonrpc: '2.0', id, method, params });
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  public async probe(): Promise<AntigravityAcpInfo> {
    try {
      await this.ensureProcess();
      if (!this.lanes.interactive.sessionId) {
        try {
          this.lanes.interactive.sessionId = await this.openConfiguredSession();
          this.lanes.interactive.turnCount = 0;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          this.info.authenticated = false;
          this.info.lastError =
            msg.includes('auth') || msg.includes('login') || msg.includes('sign in')
              ? 'Antigravity ACP 已连接，但当前配置目录尚未登录账号。可点击「获取 Google 授权链接」登录。'
              : msg;
        }
      } else {
        this.info.authenticated = true;
      }
    } catch (err) {
      this.info.connected = false;
      this.info.authenticated = false;
      this.info.lastError = err instanceof Error ? err.message : String(err);
    }

    return this.getInfo();
  }

  /**
   * Bridges `agy acp --login` interactively for Web UI OAuth sign-in.
   */
  public async authenticate(methodId: string): Promise<{
    started: boolean;
    authUrl?: string;
    message: string;
  }> {
    try {
      const bin = this.resolveBinary();
      this.info.binaryFound = bin.found;
      this.info.binaryPath = bin.resolvedPath;
      if (!bin.found) {
        return { started: false, message: `未检测到 agy 可执行文件 (${bin.resolvedPath})` };
      }

      if (methodId === 'oauth-personal' || methodId === 'oauth-business') {
        this.cleanupLoginProc();
        const args = ['acp', '--login'];
        if (this.options.appDataDir && this.options.appDataDir.trim()) {
          args.push('--app-data-dir', this.options.appDataDir.trim());
        }

        return await new Promise((resolve) => {
          const lp = spawn(bin.resolvedPath, args, {
            cwd: this.options.cwd || process.cwd(),
            stdio: ['pipe', 'pipe', 'pipe'],
            windowsHide: true,
          });
          this.loginProc = lp;
          this.loginOutput = '';
          let settled = false;

          const finish = (res: { started: boolean; authUrl?: string; message: string }) => {
            if (settled) return;
            settled = true;
            resolve(res);
          };

          const checkForUrl = (chunk: Buffer) => {
            const text = chunk.toString('utf8');
            this.loginOutput += text;
            const match = this.loginOutput.match(/https:\/\/accounts\.google\.com\/[^\s]+/);
            if (match) {
              this.loginTimer = setTimeout(() => this.cleanupLoginProc(), 5 * 60 * 1000);
              finish({
                started: true,
                authUrl: match[0],
                message:
                  '已生成 Google 官方授权链接！请在新标签页打开完成登录，然后把页面返回的授权码（或完整跳转网址）粘贴到下方提交即可。',
              });
            }
          };

          lp.stdout.on('data', checkForUrl);
          lp.stderr.on('data', checkForUrl);

          lp.on('error', (err) => {
            this.cleanupLoginProc();
            finish({ started: false, message: `启动 agy acp --login 失败：${err.message}` });
          });

          lp.on('exit', (code) => {
            if (!settled) {
              const out = this.loginOutput.trim();
              this.cleanupLoginProc();
              finish({ started: false, message: out || `agy acp --login 提前退出 (code ${code})` });
            }
          });

          setTimeout(() => {
            if (!settled) {
              finish({
                started: false,
                message: this.loginOutput.trim() || '等待生成授权链接超时，请尝试「弹出 CMD 窗口登录」。',
              });
            }
          }, 8000);
        });
      }

      await this.ensureProcess();
      await this.sendRequest('authenticate', { methodId }, 15000);
      this.lanes.interactive.sessionId = null;
      await this.probe();
      return { started: true, message: `认证方式 ${methodId} 已提交。` };
    } catch (err) {
      return { started: false, message: err instanceof Error ? err.message : String(err) };
    }
  }

  public async submitLoginCode(codeOrUrl: string): Promise<{ ok: boolean; message: string }> {
    const clean = codeOrUrl.trim();
    if (!clean) {
      return { ok: false, message: '请输入从 Google 授权页面复制的授权码或完整回调链接。' };
    }
    const lp = this.loginProc;
    if (!lp || lp.killed || !lp.stdin.writable) {
      return { ok: false, message: '当前没有等待中的登录会话，请先点击「获取 Google 授权链接」。' };
    }

    return await new Promise((resolve) => {
      let responseText = '';
      const onData = (chunk: Buffer) => {
        responseText += chunk.toString('utf8');
      };
      lp.stdout.on('data', onData);
      lp.stderr.on('data', onData);

      const timer = setTimeout(() => {
        this.cleanupLoginProc();
        resolve({ ok: false, message: `提交授权码超时：${responseText.trim() || '未收到 agy 响应'}` });
      }, 20000);

      lp.once('exit', async (code) => {
        clearTimeout(timer);
        this.cleanupLoginProc();
        if (code === 0) {
          this.dispose();
          const info = await this.probe();
          if (info.authenticated) {
            resolve({
              ok: true,
              message: `Antigravity ACP 登录成功！已连通 ${info.agentName} v${info.agentVersion}（默认极速模型 ${info.currentModelId}）。`,
            });
          } else {
            resolve({
              ok: true,
              message: `授权已完成，请点击「重新扫描本机」刷新状态。`,
            });
          }
        } else {
          resolve({
            ok: false,
            message: `授权失败 (code ${code})：${responseText.trim().slice(0, 220) || '请确认授权码未过期并重试'}`,
          });
        }
      });

      lp.stdin.write(`${clean}\n`);
    });
  }

  public launchTerminalLogin(): { started: boolean; message: string } {
    const bin = this.resolveBinary();
    if (!bin.found) {
      return { started: false, message: `未检测到 agy (${bin.resolvedPath})` };
    }
    const extraDir =
      this.options.appDataDir && this.options.appDataDir.trim()
        ? ` --app-data-dir "${this.options.appDataDir.trim()}"`
        : '';
    if (process.platform === 'win32') {
      const cmdLine = `"${bin.resolvedPath}" acp --login${extraDir}`;
      const p = spawn('cmd.exe', ['/c', 'start', '"Antigravity ACP Login"', 'cmd', '/k', cmdLine], {
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
      });
      p.unref();
      return {
        started: true,
        message: '已弹出系统命令行窗口运行 `agy acp --login`，完成后回来点击「重新扫描本机」即可生效。',
      };
    }
    return { started: false, message: `请在终端手动运行：${bin.resolvedPath} acp --login${extraDir}` };
  }

  /**
   * Executes a cognitive prompt on either the dedicated `interactive` lane (for
   * live player chats, NPC interviews, Oracle Q&A, reports) or the `simulation`
   * lane (for background ticks), preventing queue head-of-line blocking!
   */
  public async generate(req: CognitiveRequest): Promise<CognitiveResponse> {
    const laneKey: 'interactive' | 'simulation' = req.priority === 'simulation' ? 'simulation' : 'interactive';
    const lane = this.lanes[laneKey];

    const task = async (): Promise<CognitiveResponse> => {
      const started = Date.now();
      await this.ensureProcess();

      // Rotate session every 10 turns so history never bloats latency
      if (!lane.sessionId || lane.turnCount >= 10) {
        const oldSid = lane.sessionId;
        lane.sessionId = await this.openConfiguredSession();
        lane.turnCount = 0;
        if (oldSid) {
          this.sendRequest('session/close', { sessionId: oldSid }, 3000).catch(() => {});
        }
      }

      const sid = lane.sessionId;
      const collector: ActiveTurnCollector = {
        messages: '',
        thoughts: '',
        onDelta: req.onDelta || null,
      };
      this.collectors.set(sid, collector);

      const combinedPrompt = [
        '【纯文字社会推演模式：绝对禁止调用任何工具/命令/文件操作，直接按要求输出文本或 JSON】',
        req.systemPrompt,
        '---',
        req.userPrompt,
      ].join('\n\n');

      const timeoutMs = req.timeoutMs || (laneKey === 'interactive' ? 20000 : 12000);

      try {
        await this.sendRequest(
          'session/prompt',
          {
            sessionId: sid,
            prompt: [{ type: 'text', text: combinedPrompt }],
          },
          timeoutMs
        );
        lane.turnCount += 1;
      } catch (err) {
        // Cleanly cancel stuck turn and drop wedged session so next call is fresh!
        this.sendRequest('session/cancel', { sessionId: sid }, 2000).catch(() => {});
        lane.sessionId = null;
        lane.turnCount = 0;
        throw err;
      } finally {
        this.collectors.delete(sid);
      }

      return {
        text: collector.messages.trim(),
        thoughts: collector.thoughts.trim() || undefined,
        engineUsed: 'system2_acp',
        latencyMs: Date.now() - started,
        model: this.info.currentModelId || DEFAULT_FAST_ACP_MODEL,
      };
    };

    const queued = lane.queue.then(task, task);
    lane.queue = queued.catch(() => undefined);
    return queued;
  }

  private cleanupLoginProc(): void {
    if (this.loginTimer) {
      clearTimeout(this.loginTimer);
      this.loginTimer = null;
    }
    if (this.loginProc && !this.loginProc.killed) {
      this.loginProc.kill();
    }
    this.loginProc = null;
  }

  public dispose(): void {
    this.cleanupLoginProc();
    this.initialized = false;
    this.lanes.interactive.sessionId = null;
    this.lanes.simulation.sessionId = null;
    this.collectors.clear();
    this.info.connected = false;
    this.info.authenticated = false;
    if (this.rl) {
      this.rl.close();
      this.rl = null;
    }
    if (this.proc && !this.proc.killed) {
      this.proc.kill();
    }
    this.proc = null;
  }
}
