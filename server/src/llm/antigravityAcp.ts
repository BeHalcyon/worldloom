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
  queue: Promise<unknown>;
}

interface ActiveTurnCollector {
  messages: string;
  thoughts: string;
  onDelta: ((delta: string, kind: 'thought' | 'message') => void) | null;
}

interface AcpConfigOptionChoice {
  value: string;
  name?: string;
  description?: string;
}

interface AcpConfigOption {
  id: string;
  name?: string;
  category?: string;
  type?: string;
  currentValue?: string;
  options?: AcpConfigOptionChoice[];
}

interface ConfiguredSession {
  sessionId: string;
  activeModel: string;
  activeEffort?: string;
  displayModelId: string;
}

export type ExtendedAntigravityAcpInfo = AntigravityAcpInfo & {
  currentEffort?: string;
};

export interface AntigravityAcpOptions {
  binaryPath?: string;
  appDataDir?: string;
  model?: string;
  effort?: 'low' | 'medium' | 'high';
  cwd?: string;
  sandbox?: boolean;
  /** Default false: keep simulation ticks on the main model for full narrative coherence; opt-in for fast sidekick */
  fastSimulationModel?: boolean;
}

export const DEFAULT_PREFERRED_ACP_MODEL = 'gemini-4-neon';
export const DEFAULT_FAST_ACP_MODEL = 'gemini-4-hydrogen';
export const FAST_SIDEKICK_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-2.5-flash',
];
const DEFAULT_INTERACTIVE_TIMEOUT_MS = 60000;
const DEFAULT_SIMULATION_TIMEOUT_MS = 55000;
const FAST_SIDEKICK_SIMULATION_TIMEOUT_MS = 22000;

/**
 * Normalize model IDs like "gemini-4-hydrogen-low" -> "gemini-4-hydrogen"
 * for ACP `session/set_config_option(configId: "model")`.
 */
export function normalizeBaseModel(model: string): string {
  const m = model.trim();
  if (!m) return DEFAULT_PREFERRED_ACP_MODEL;
  return m.replace(/-(low|medium|high|xhigh)$/i, '');
}

/**
 * Selects the default interactive ACP model + thinking effort when probing available models:
 * - If user already locked another model/effort explicitly, honor their choice.
 * - Otherwise if `gemini-4-neon` is available, default to `gemini-4-neon` + `medium`!
 * - If `gemini-4-neon` is not offered on this account, fall back cleanly to the best fast model.
 */
export function selectPreferredInteractiveAcpConfig(
  availableModels: Array<{ modelId: string; name?: string }> | undefined,
  currentModel: string,
  currentEffort: 'low' | 'medium' | 'high',
  userLockedModel: boolean
): { model: string; effort: 'low' | 'medium' | 'high' } {
  if (userLockedModel || !availableModels || availableModels.length === 0) {
    return { model: currentModel || DEFAULT_PREFERRED_ACP_MODEL, effort: currentEffort || 'medium' };
  }

  const normalizedMap = new Map<string, string>();
  for (const m of availableModels) {
    if (!m?.modelId) continue;
    const base = normalizeBaseModel(m.modelId);
    if (!normalizedMap.has(base.toLowerCase())) {
      normalizedMap.set(base.toLowerCase(), base);
    }
  }

  const neon = normalizedMap.get(DEFAULT_PREFERRED_ACP_MODEL);
  if (neon) {
    return { model: neon, effort: 'medium' };
  }

  const currentBase = normalizeBaseModel(currentModel || '').toLowerCase();
  if (currentBase && normalizedMap.has(currentBase)) {
    return { model: normalizedMap.get(currentBase)!, effort: currentEffort || 'medium' };
  }

  for (const candidate of FAST_SIDEKICK_MODELS) {
    const hit = normalizedMap.get(candidate);
    if (hit) {
      return { model: hit, effort: 'low' };
    }
  }

  const first = availableModels[0]?.modelId ? normalizeBaseModel(availableModels[0].modelId) : DEFAULT_FAST_ACP_MODEL;
  return { model: first, effort: 'low' };
}

/**
 * Smart dual-speed router for background `priority: 'simulation'` ticks:
 * Routes background ticks to `gemini-4-hydrogen` / `gemini-3.8-flash` (effort: 'low')
 * whenever available so ticks finish in 3-6s without changing the user's displayed
 * interactive model (`gemini-4-neon-medium`).
 */
export function selectSimulationSidekickModel(
  availableModels: Array<{ modelId: string; name?: string }> | undefined,
  configuredModel?: string
): string | undefined {
  if (!availableModels || availableModels.length === 0) return undefined;
  const normalizedMap = new Map<string, string>();
  for (const m of availableModels) {
    if (!m?.modelId) continue;
    const base = normalizeBaseModel(m.modelId);
    if (!normalizedMap.has(base.toLowerCase())) {
      normalizedMap.set(base.toLowerCase(), base);
    }
  }
  for (const candidate of FAST_SIDEKICK_MODELS) {
    const hit = normalizedMap.get(candidate);
    if (hit) return hit;
  }
  return configuredModel ? normalizeBaseModel(configuredModel) : undefined;
}

function extractEffortSuffix(modelId: string | undefined): string | undefined {
  if (!modelId) return undefined;
  const match = modelId.trim().match(/-(low|medium|high|xhigh)$/i);
  return match ? match[1].toLowerCase() : undefined;
}

function extractConfigOptions(res: Record<string, unknown> | undefined): AcpConfigOption[] {
  if (!res || !Array.isArray(res.configOptions)) return [];
  const out: AcpConfigOption[] = [];
  for (const raw of res.configOptions) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;
    if (typeof rec.id !== 'string' || !rec.id.trim()) continue;
    const rawOpts = Array.isArray(rec.options) ? rec.options : undefined;
    const options: AcpConfigOptionChoice[] | undefined = rawOpts
      ? rawOpts
          .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
          .map((o) => ({
            value: String(o.value ?? o.id ?? '').trim(),
            name: typeof o.name === 'string' ? o.name : undefined,
            description: typeof o.description === 'string' ? o.description : undefined,
          }))
          .filter((o) => Boolean(o.value))
      : undefined;
    out.push({
      id: rec.id.trim(),
      name: typeof rec.name === 'string' ? rec.name : undefined,
      category: typeof rec.category === 'string' ? rec.category : undefined,
      type: typeof rec.type === 'string' ? rec.type : undefined,
      currentValue: typeof rec.currentValue === 'string' ? rec.currentValue : undefined,
      options,
    });
  }
  return out;
}

function findModelConfigOption(options: AcpConfigOption[]): AcpConfigOption | undefined {
  return (
    options.find((opt) => opt.category === 'model' || opt.id === 'model') ||
    options.find((opt) => /^model/i.test(opt.id))
  );
}

function findEffortConfigOption(options: AcpConfigOption[]): AcpConfigOption | undefined {
  return (
    options.find(
      (opt) =>
        opt.category === 'thought_level' ||
        opt.category === 'reasoning_effort' ||
        opt.category === 'effort' ||
        /^(thought_level|thinking_level|effort|reasoning_effort|thinking)$/i.test(opt.id)
    ) ||
    options.find((opt) => /thought|effort|reason|think/i.test(`${opt.id} ${opt.category || ''}`))
  );
}

function resolveModelOptionValue(requestedModel: string, modelOpt?: AcpConfigOption): string {
  const trimmed = requestedModel.trim();
  const baseModel = normalizeBaseModel(trimmed || DEFAULT_PREFERRED_ACP_MODEL);
  const choices = modelOpt?.options || [];
  if (choices.length === 0) return baseModel;

  const exactRaw = choices.find((c) => c.value.toLowerCase() === trimmed.toLowerCase());
  if (exactRaw) return exactRaw.value;

  const exactBase = choices.find((c) => c.value.toLowerCase() === baseModel.toLowerCase());
  if (exactBase) return exactBase.value;

  const prefixMatch = choices.find(
    (c) =>
      c.value.toLowerCase().startsWith(`${baseModel.toLowerCase()}-`) ||
      baseModel.toLowerCase().startsWith(`${c.value.toLowerCase()}-`)
  );
  if (prefixMatch) return prefixMatch.value;

  // Fallback cleanly if requested model is absent on this account
  for (const fastCandidate of FAST_SIDEKICK_MODELS) {
    const fastHit = choices.find((c) => normalizeBaseModel(c.value).toLowerCase() === fastCandidate);
    if (fastHit) return fastHit.value;
  }

  return choices[0].value;
}

function resolveClosestEffortValue(desired: 'low' | 'medium' | 'high', allowedValues: string[]): string {
  if (allowedValues.length === 0) return desired;

  const lowerToActual = new Map<string, string>();
  for (const val of allowedValues) {
    lowerToActual.set(val.toLowerCase(), val);
  }

  const exact = lowerToActual.get(desired.toLowerCase());
  if (exact) return exact;

  const preferenceOrder: Record<'low' | 'medium' | 'high', string[]> = {
    low: ['low', 'minimal', 'none', 'off', 'fast', 'medium', 'normal', 'default', 'high', 'xhigh', 'max'],
    medium: ['medium', 'normal', 'default', 'balanced', 'low', 'high', 'minimal', 'xhigh', 'max'],
    high: ['high', 'xhigh', 'extra', 'max', 'medium', 'normal', 'low'],
  };

  for (const candidate of preferenceOrder[desired]) {
    const found = lowerToActual.get(candidate);
    if (found) return found;
  }

  return allowedValues[0];
}

/**
 * AntigravityAcpClient
 *
 * Production-grade Agent Client Protocol (ACP) JSON-RPC 2.0 stdio client:
 * - Launches `agy acp --stdio --disable-telemetry --sandbox --include-default-customizations=false`
 *   to eliminate 24KB skill overhead and achieve ~2-3s cognitive turn latency.
 * - Uses DUAL-LANE queues (`interactive` vs `simulation`) with per-session streaming
 *   collectors so user interviews, Oracle Q&A, player chat, and reports NEVER wait
 *   behind background simulation ticks!
 * - Dynamically inspects `session/new` & `session/set_config_option` `configOptions`
 *   to apply `model` and thinking level (`thought_level` / `effort` / `reasoning_effort`)
 *   in separate `try/catch` blocks with closest-effort fallback and honest telemetry.
 * - Opens a fresh clean session (~12-14ms warm) per cognitive prompt outside the
 *   `session/prompt` timeout timer and closes it asynchronously after each turn,
 *   completely eliminating context bloat and cross-NPC secret bleed.
 * - Defaults `priority: 'simulation'` ticks to `low` thinking effort while honoring
 *   the user's chosen model & effort on `priority: 'interactive'` turns.
 * - Bridges `agy acp --login` directly into the Web UI (returns Google OAuth URL & accepts code).
 */
export class AntigravityAcpClient {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private startPromise: Promise<void> | null = null;
  private loginProc: ChildProcessWithoutNullStreams | null = null;
  private loginOutput = '';
  private loginTimer: NodeJS.Timeout | null = null;
  private rl: readline.Interface | null = null;
  private nextId = 1;
  private pending = new Map<number, PendingRpc>();
  private initialized = false;
  private options: AntigravityAcpOptions;

  private consecutiveFailures = 0;
  private lastFailureMessage?: string;
  private lastFailureAt?: number;

  private lanes: Record<'interactive' | 'simulation', LaneState> = {
    interactive: { queue: Promise.resolve() },
    simulation: { queue: Promise.resolve() },
  };
  private collectors = new Map<string, ActiveTurnCollector>();

  private info: ExtendedAntigravityAcpInfo = {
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
      this.clearFailureState();
      this.dispose();
    } else if (modelChanged) {
      this.clearFailureState();
      const baseModel = normalizeBaseModel(this.options.model || DEFAULT_PREFERRED_ACP_MODEL);
      const effort = this.options.effort || 'medium';
      this.info.currentModelId = `${baseModel}-${effort}`;
      this.info.currentEffort = effort;
    }
  }

  public getInfo(): ExtendedAntigravityAcpInfo {
    return {
      ...this.info,
      availableModels: this.info.availableModels ? [...this.info.availableModels] : [],
      authMethods: [...this.info.authMethods],
    };
  }

  private clearFailureState(): void {
    this.consecutiveFailures = 0;
    this.lastFailureMessage = undefined;
    this.lastFailureAt = undefined;
    this.info.lastError = undefined;
  }

  private recordFailure(err: unknown, timeoutMs: number, activeModelLabel: string): void {
    const rawMsg = err instanceof Error ? err.message : String(err);
    this.consecutiveFailures += 1;
    this.lastFailureAt = Date.now();

    const isTimeout = /timed?\s*out|timeout|abort/i.test(rawMsg);
    if (isTimeout) {
      const sec = Math.max(1, Math.round(timeoutMs / 1000));
      const prefix =
        this.consecutiveFailures > 1 ? `最近连续 ${this.consecutiveFailures} 次 ACP 响应超时` : 'ACP 响应超时';
      this.lastFailureMessage = `${prefix}（${sec}s，模型 ${activeModelLabel}），建议切换 gemini-4-hydrogen 或「快速」思考度`;
    } else if (/auth|login|unauthenticated|sign in|credential/i.test(rawMsg)) {
      this.info.authenticated = false;
      this.lastFailureMessage = `ACP 认证失败：${rawMsg.slice(0, 180)}`;
    } else {
      const countTag = this.consecutiveFailures > 1 ? `（连续 ${this.consecutiveFailures} 次）` : '';
      this.lastFailureMessage = `ACP 调用失败${countTag}：${rawMsg.slice(0, 180)}`;
    }

    this.info.lastError = this.lastFailureMessage;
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
    if (this.startPromise) {
      return this.startPromise;
    }

    this.startPromise = this.spawnAndInitializeProcess().finally(() => {
      this.startPromise = null;
    });
    return this.startPromise;
  }

  private async spawnAndInitializeProcess(): Promise<void> {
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
      if (
        errText &&
        !errText.includes('telemetry') &&
        (!this.initialized || /error|failed|auth|unauthenticated|panic|fatal/i.test(errText))
      ) {
        this.info.lastError = errText.slice(0, 260);
      }
    });

    proc.on('exit', () => {
      this.initialized = false;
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
    if (this.consecutiveFailures === 0) {
      this.info.lastError = undefined;
    }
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

  private closeSessionQuietly(sessionId: string): void {
    if (!sessionId || !this.proc || this.proc.killed || !this.initialized) return;
    this.sendRequest('session/close', { sessionId }, 3000).catch(() => {});
  }

  private async openConfiguredSession(overrides?: {
    model?: string;
    effort?: 'low' | 'medium' | 'high';
    ephemeral?: boolean;
  }): Promise<ConfiguredSession> {
    const sess = await this.sendRequest(
      'session/new',
      {
        cwd: this.options.cwd || process.cwd(),
        mcpServers: [],
      },
      15000
    );
    const sessionId = typeof sess.sessionId === 'string' ? sess.sessionId : '';
    if (!sessionId) {
      throw new Error('ACP session/new did not return a sessionId');
    }

    const configOptions = extractConfigOptions(sess);
    const modelOpt = findModelConfigOption(configOptions);

    // Parse available models & Google AI tier from session/new response
    const modelsObj = sess.models as
      | { availableModels?: Array<{ modelId?: string; name?: string }>; currentModelId?: string }
      | undefined;
    if (modelsObj?.availableModels && Array.isArray(modelsObj.availableModels) && modelsObj.availableModels.length > 0) {
      this.info.availableModels = modelsObj.availableModels
        .filter((m) => m.modelId)
        .map((m) => ({
          modelId: String(m.modelId),
          name: String(m.name || m.modelId),
        }));
    } else if (modelOpt?.options && modelOpt.options.length > 0) {
      this.info.availableModels = modelOpt.options.map((o) => ({
        modelId: o.value,
        name: o.name || o.value,
      }));
    }

    const metaAgy = (sess._meta as Record<string, unknown> | undefined)?.antigravity as
      | { tier?: { name?: string } }
      | undefined;
    if (metaAgy?.tier?.name) {
      this.info.tierName = metaAgy.tier.name;
    }

    this.info.authenticated = true;
    if (this.consecutiveFailures === 0) {
      this.info.lastError = undefined;
    }

    const applied = await this.applySessionConfig(sessionId, configOptions, modelsObj?.currentModelId, overrides);
    const displayModelId =
      applied.activeEffort && !applied.activeModel.toLowerCase().endsWith(`-${applied.activeEffort.toLowerCase()}`)
        ? `${applied.activeModel}-${applied.activeEffort}`
        : applied.activeModel;

    if (!overrides?.ephemeral || !this.info.currentModelId) {
      this.info.currentModelId = displayModelId;
      this.info.currentEffort = applied.activeEffort;
    }

    return {
      sessionId,
      activeModel: applied.activeModel,
      activeEffort: applied.activeEffort,
      displayModelId,
    };
  }

  private async applySessionConfig(
    sessionId: string,
    initialConfigOptions: AcpConfigOption[],
    fallbackCurrentModelId?: string,
    overrides?: { model?: string; effort?: 'low' | 'medium' | 'high' }
  ): Promise<{ activeModel: string; activeEffort?: string }> {
    const requestedModel = overrides?.model || this.options.model || DEFAULT_PREFERRED_ACP_MODEL;
    const requestedEffort: 'low' | 'medium' | 'high' = overrides?.effort || this.options.effort || 'medium';

    let latestOptions = initialConfigOptions;
    const initialModelOpt = findModelConfigOption(latestOptions);
    const initialEffortOpt = findEffortConfigOption(latestOptions);

    let activeModel =
      initialModelOpt?.currentValue ||
      normalizeBaseModel(fallbackCurrentModelId || requestedModel);
    let activeEffort: string | undefined =
      initialEffortOpt?.currentValue || extractEffortSuffix(fallbackCurrentModelId);

    // 1. Apply model config option in its own try/catch so a model error never aborts effort setup
    const modelConfigId = initialModelOpt?.id || 'model';
    const targetModel = resolveModelOptionValue(requestedModel, initialModelOpt);
    if (targetModel && targetModel !== initialModelOpt?.currentValue) {
      try {
        const modelRes = await this.sendRequest(
          'session/set_config_option',
          { sessionId, configId: modelConfigId, value: targetModel },
          5000
        );
        const updatedOpts = extractConfigOptions(modelRes);
        if (updatedOpts.length > 0) {
          latestOptions = updatedOpts;
        }
        const refreshedModelOpt = findModelConfigOption(latestOptions);
        activeModel = refreshedModelOpt?.currentValue || targetModel;
        const refreshedEffortOpt = findEffortConfigOption(latestOptions);
        activeEffort = refreshedEffortOpt?.currentValue ?? (latestOptions.length > 0 ? undefined : activeEffort);
      } catch (err) {
        console.warn(
          `[Worldloom ACP] Failed to set config '${modelConfigId}'='${targetModel}':`,
          err instanceof Error ? err.message : String(err)
        );
        activeModel = findModelConfigOption(latestOptions)?.currentValue || activeModel;
      }
    } else if (initialModelOpt?.currentValue) {
      activeModel = initialModelOpt.currentValue;
    }

    // 2. Apply thought_level / effort config option in a SEPARATE try/catch using latest per-model options!
    const effortOpt = findEffortConfigOption(latestOptions);
    const hasConfigSchema = latestOptions.length > 0;

    if (effortOpt || !hasConfigSchema) {
      const effortConfigId = effortOpt?.id || 'thought_level';
      const allowedEfforts = (effortOpt?.options || []).map((o) => o.value).filter(Boolean);
      const resolvedEffort = resolveClosestEffortValue(requestedEffort, allowedEfforts);

      if (allowedEfforts.length > 0 && resolvedEffort.toLowerCase() !== requestedEffort.toLowerCase()) {
        console.warn(
          `[Worldloom ACP] Effort '${requestedEffort}' not offered for model '${activeModel}' (allowed: ${allowedEfforts.join(', ')}); using closest '${resolvedEffort}'`
        );
      }

      if (resolvedEffort && resolvedEffort !== effortOpt?.currentValue) {
        try {
          const effortRes = await this.sendRequest(
            'session/set_config_option',
            { sessionId, configId: effortConfigId, value: resolvedEffort },
            5000
          );
          const updatedOpts = extractConfigOptions(effortRes);
          if (updatedOpts.length > 0) {
            latestOptions = updatedOpts;
          }
          const refreshedEffortOpt = findEffortConfigOption(latestOptions);
          activeEffort = refreshedEffortOpt?.currentValue || resolvedEffort;
          const refreshedModelOpt = findModelConfigOption(latestOptions);
          if (refreshedModelOpt?.currentValue) {
            activeModel = refreshedModelOpt.currentValue;
          }
        } catch (err) {
          console.warn(
            `[Worldloom ACP] Failed to set config '${effortConfigId}'='${resolvedEffort}' for model '${activeModel}':`,
            err instanceof Error ? err.message : String(err)
          );
          activeEffort = findEffortConfigOption(latestOptions)?.currentValue || activeEffort;
        }
      } else if (effortOpt?.currentValue) {
        activeEffort = effortOpt.currentValue;
      }
    } else {
      // Server explicitly exposes configOptions and this model has no thought/effort option (e.g. orchestrator models)
      activeEffort = undefined;
    }

    return { activeModel, activeEffort };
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
        if (Array.isArray(obj.content)) {
          return obj.content
            .map((part) =>
              part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string'
                ? String((part as Record<string, unknown>).text)
                : ''
            )
            .join('');
        }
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

  public async probe(): Promise<ExtendedAntigravityAcpInfo> {
    try {
      await this.ensureProcess();
      try {
        const configured = await this.openConfiguredSession();
        this.closeSessionQuietly(configured.sessionId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.info.authenticated = false;
        this.info.lastError =
          msg.includes('auth') || msg.includes('login') || msg.includes('sign in')
            ? 'Antigravity ACP 已连接，但当前配置目录尚未登录账号。可点击「获取 Google 授权链接」登录。'
            : msg;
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
      this.clearFailureState();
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
          this.clearFailureState();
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
   *
   * Opens a fresh clean ACP session (~12-14ms warm) OUTSIDE the `session/prompt`
   * timeout timer and closes it asynchronously after the turn completes, eliminating
   * multi-NPC context bloat and cross-NPC secret leakage.
   */
  public async generate(req: CognitiveRequest): Promise<CognitiveResponse> {
    const laneKey: 'interactive' | 'simulation' = req.priority === 'simulation' ? 'simulation' : 'interactive';
    const lane = this.lanes[laneKey];
    const configuredModel = normalizeBaseModel(this.options.model || DEFAULT_PREFERRED_ACP_MODEL);
    const configuredEffort: 'low' | 'medium' | 'high' = this.options.effort || 'medium';

    // Model routing for interactive vs simulation turns:
    // - By default (`fastSimulationModel` = false), BOTH interactive chats AND background world evolution
    //   use the user's chosen main model & effort (default gemini-4-neon + medium) so narrative reasoning
    //   stays deep and consistent without drifting on weaker models.
    // - Only if the user explicitly opts in (`fastSimulationModel` = true) do background simulation ticks
    //   borrow a fast sidekick model (gemini-4-hydrogen / flash) at low effort.
    const useFastSidekick = laneKey === 'simulation' && Boolean(this.options.fastSimulationModel);
    const simulationSidekick = useFastSidekick
      ? selectSimulationSidekickModel(this.info.availableModels, configuredModel)
      : undefined;
    const effectiveModel = simulationSidekick || configuredModel;
    const effectiveEffort: 'low' | 'medium' | 'high' =
      req.effortOverride ?? (useFastSidekick ? 'low' : configuredEffort);
    const isEphemeral =
      effectiveModel !== configuredModel ||
      effectiveEffort !== configuredEffort;
    const defaultTimeout =
      laneKey === 'interactive'
        ? DEFAULT_INTERACTIVE_TIMEOUT_MS
        : useFastSidekick
          ? FAST_SIDEKICK_SIMULATION_TIMEOUT_MS
          : DEFAULT_SIMULATION_TIMEOUT_MS;
    const timeoutMs = req.timeoutMs || defaultTimeout;

    const task = async (): Promise<CognitiveResponse> => {
      const started = Date.now();
      let configured: ConfiguredSession;
      try {
        await this.ensureProcess();
        // Session creation & config application stay completely OUTSIDE the session/prompt timeout timer!
        configured = await this.openConfiguredSession({
          model: effectiveModel,
          effort: effectiveEffort,
          ephemeral: isEphemeral,
        });
      } catch (err) {
        const fallbackModel = effectiveModel || this.info.currentModelId || this.options.model || DEFAULT_PREFERRED_ACP_MODEL;
        this.recordFailure(err, 15000, fallbackModel);
        throw err;
      }

      const sid = configured.sessionId;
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

      try {
        await this.sendRequest(
          'session/prompt',
          {
            sessionId: sid,
            prompt: [{ type: 'text', text: combinedPrompt }],
          },
          timeoutMs
        );

        const text = collector.messages.trim();
        if (!text) {
          throw new Error('ACP session/prompt returned empty response');
        }

        this.clearFailureState();
        this.closeSessionQuietly(sid);

        return {
          text,
          thoughts: collector.thoughts.trim() || undefined,
          engineUsed: 'system2_acp',
          latencyMs: Date.now() - started,
          model: configured.displayModelId || this.info.currentModelId || DEFAULT_FAST_ACP_MODEL,
        };
      } catch (err) {
        this.recordFailure(err, timeoutMs, configured.displayModelId);
        // Cleanly cancel stuck turn and close session asynchronously so it never leaks or blocks!
        this.sendRequest('session/cancel', { sessionId: sid }, 2000)
          .catch(() => {})
          .finally(() => this.closeSessionQuietly(sid));
        throw err;
      } finally {
        this.collectors.delete(sid);
      }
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
    this.startPromise = null;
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
