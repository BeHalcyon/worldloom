import type {
  AntigravityAcpInfo,
  CognitionMode,
  LocalDiscoveryReport,
  ProviderConfig,
  ProviderKind,
  ProviderStatusResponse,
} from '@worldloom/shared';
import {
  AntigravityAcpClient,
  DEFAULT_PREFERRED_ACP_MODEL,
  selectPreferredInteractiveAcpConfig,
} from './antigravityAcp.js';
import { AntigravityCliAdapter } from './antigravityCli.js';
import { LocalCliAdapter } from './localCliAdapter.js';
import { LocalCognitiveEngine } from './localCognitive.js';
import { discoverLocalModelsAndClis } from './localDiscovery.js';
import { OpenAICompatAdapter, formatOpenAICompatError } from './openaiCompat.js';
import type { CognitiveRequest, CognitiveResponse, NpcDeliberationContext, NpcDeliberationResult } from './types.js';

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export class ProviderManager {
  private config: ProviderConfig;
  private acpClient: AntigravityAcpClient;
  private cliAdapter: AntigravityCliAdapter;
  private claudeAdapter: LocalCliAdapter;
  private codexAdapter: LocalCliAdapter;
  private openaiAdapter: OpenAICompatAdapter;
  public readonly localEngine: LocalCognitiveEngine;
  private userLockedProvider = false;
  private userLockedModel = Boolean(process.env.AGY_MODEL?.trim());
  private discovery: LocalDiscoveryReport = {
    scannedAt: new Date(0).toISOString(),
    servers: [],
    clis: [],
    detectedEnvProviders: [],
  };

  private stats = {
    system2Calls: 0,
    acpCalls: 0,
    totalLatencyMs: 0,
  };

  private lastFallbackReason?: string;
  private lastFallbackAt?: number;

  constructor() {
    const explicitProvider = process.env.WORLDLOOM_PROVIDER as ProviderKind | undefined;
    const envHasLlm = Boolean(process.env.LLM_API_KEY?.trim() && process.env.LLM_BASE_URL?.trim());
    this.config = {
      activeProvider: explicitProvider || (envHasLlm ? 'openai_compat' : 'local_cognitive'),
      cognitionMode: (process.env.WORLDLOOM_COGNITION_MODE as CognitionMode) || 'hybrid',
      fastSimulation: process.env.WORLDLOOM_FAST_SIM !== 'false',
      antigravity: {
        binaryPath: process.env.AGY_BINARY_PATH || 'agy',
        appDataDir: process.env.AGY_APP_DATA_DIR || '',
        model: process.env.AGY_MODEL || DEFAULT_PREFERRED_ACP_MODEL,
        effort:
          process.env.AGY_EFFORT === 'low' || process.env.AGY_EFFORT === 'high'
            ? process.env.AGY_EFFORT
            : 'medium',
        sandbox: true,
        fastSimulationModel: process.env.AGY_FAST_SIM_MODEL === 'true',
      },
      openaiCompat: {
        baseUrl: process.env.LLM_BASE_URL || 'http://127.0.0.1:11434/v1',
        apiKey: process.env.LLM_API_KEY || '',
        model: process.env.LLM_MODEL_NAME || '',
        fastModel: process.env.LLM_FAST_MODEL_NAME || '',
      },
    };

    this.acpClient = new AntigravityAcpClient({
      binaryPath: this.config.antigravity.binaryPath,
      appDataDir: this.config.antigravity.appDataDir,
      model: this.config.antigravity.model,
      effort: this.config.antigravity.effort,
      sandbox: this.config.antigravity.sandbox,
      fastSimulationModel: Boolean(this.config.antigravity.fastSimulationModel),
    });

    this.cliAdapter = new AntigravityCliAdapter({
      binaryPath: this.config.antigravity.binaryPath,
      model: this.config.antigravity.model,
      effort: this.config.antigravity.effort,
      sandbox: this.config.antigravity.sandbox,
    });

    this.claudeAdapter = new LocalCliAdapter('claude_cli', 'claude');
    this.codexAdapter = new LocalCliAdapter('codex_cli', 'codex');

    this.openaiAdapter = new OpenAICompatAdapter({
      ...this.config.openaiCompat,
      fastSimulation: this.config.fastSimulation,
    });
    this.localEngine = new LocalCognitiveEngine();
  }

  public async probeAcp(): Promise<AntigravityAcpInfo> {
    const [acpInfo, disc] = await Promise.all([
      this.acpClient.probe(),
      discoverLocalModelsAndClis(),
    ]);
    this.discovery = disc;

    // Update detected CLI binary paths
    const claudeCli = disc.clis.find((c) => c.id === 'claude' && c.found);
    if (claudeCli) this.claudeAdapter.setBinaryPath(claudeCli.binaryPath);
    const codexCli = disc.clis.find((c) => c.id === 'codex' && c.found);
    if (codexCli) this.codexAdapter.setBinaryPath(codexCli.binaryPath);

    // Auto-select default interactive model (gemini-4-neon + medium when available)
    // unless the user has explicitly locked another model/effort!
    if (!this.userLockedModel && acpInfo.availableModels && acpInfo.availableModels.length > 0) {
      const preferred = selectPreferredInteractiveAcpConfig(
        acpInfo.availableModels,
        this.config.antigravity.model,
        this.config.antigravity.effort,
        this.userLockedModel
      );
      if (
        preferred.model !== this.config.antigravity.model ||
        preferred.effort !== this.config.antigravity.effort
      ) {
        this.config.antigravity.model = preferred.model;
        this.config.antigravity.effort = preferred.effort;
        this.acpClient.updateOptions({
          model: preferred.model,
          effort: preferred.effort,
        });
        this.cliAdapter.updateOptions({
          model: preferred.model,
          effort: preferred.effort,
        });
      }
    }

    // Zero-auth smart auto-selection on initial boot if user hasn't locked a provider:
    // Priority 1: Live local HTTP LLM server (Ollama / LM Studio / vLLM / llama.cpp) with models!
    // Priority 2: Already-authenticated Antigravity ACP
    // Priority 3: Standard Env API key if present
    // Priority 4: Built-in Zero-Latency Local BDI-OCEAN Cognitive Engine (zero nag!)
    if (
      !this.userLockedProvider &&
      !process.env.WORLDLOOM_PROVIDER &&
      !(process.env.LLM_API_KEY?.trim() && process.env.LLM_BASE_URL?.trim())
    ) {
      const liveLocal = disc.servers.find((s) => s.reachable && s.models.length > 0);
      if (liveLocal) {
        this.config.activeProvider = 'openai_compat';
        this.config.openaiCompat = {
          baseUrl: liveLocal.baseUrl,
          apiKey: '',
          model: liveLocal.models[0],
          fastModel: this.config.openaiCompat.fastModel || '',
        };
        this.openaiAdapter.updateOptions({
          ...this.config.openaiCompat,
          fastSimulation: this.config.fastSimulation,
        });
      } else if (acpInfo.authenticated) {
        this.config.activeProvider = 'antigravity_acp';
      } else if (disc.detectedEnvProviders.length > 0) {
        const envP = disc.detectedEnvProviders[0];
        this.config.activeProvider = 'openai_compat';
        this.config.openaiCompat = {
          baseUrl: envP.suggestedBaseUrl,
          apiKey: process.env[envP.envVar] || '',
          model: envP.suggestedModel,
          fastModel: this.config.openaiCompat.fastModel || '',
        };
        this.openaiAdapter.updateOptions({
          ...this.config.openaiCompat,
          fastSimulation: this.config.fastSimulation,
        });
      } else {
        this.config.activeProvider = 'local_cognitive';
      }
    }

    return this.acpClient.getInfo();
  }

  public async scanLocalOnly(): Promise<LocalDiscoveryReport> {
    this.discovery = await discoverLocalModelsAndClis();
    const claudeCli = this.discovery.clis.find((c) => c.id === 'claude' && c.found);
    if (claudeCli) this.claudeAdapter.setBinaryPath(claudeCli.binaryPath);
    const codexCli = this.discovery.clis.find((c) => c.id === 'codex' && c.found);
    if (codexCli) this.codexAdapter.setBinaryPath(codexCli.binaryPath);
    return this.discovery;
  }

  public async authenticateAcp(methodId: string): Promise<{ started: boolean; authUrl?: string; message: string }> {
    return this.acpClient.authenticate(methodId);
  }

  public async submitAcpLoginCode(codeOrUrl: string): Promise<{ ok: boolean; message: string }> {
    const res = await this.acpClient.submitLoginCode(codeOrUrl);
    if (res.ok && this.acpClient.getInfo().authenticated) {
      const acpNow = this.acpClient.getInfo();
      if (!this.userLockedModel && acpNow.availableModels && acpNow.availableModels.length > 0) {
        const preferred = selectPreferredInteractiveAcpConfig(
          acpNow.availableModels,
          this.config.antigravity.model,
          this.config.antigravity.effort,
          this.userLockedModel
        );
        this.config.antigravity.model = preferred.model;
        this.config.antigravity.effort = preferred.effort;
        this.acpClient.updateOptions({ model: preferred.model, effort: preferred.effort });
        this.cliAdapter.updateOptions({ model: preferred.model, effort: preferred.effort });
      }
      this.config.activeProvider = 'antigravity_acp';
      this.userLockedProvider = true;
      this.lastFallbackReason = undefined;
      this.lastFallbackAt = undefined;
      if (this.config.cognitionMode === 'local') {
        this.config.cognitionMode = 'hybrid';
      }
    }
    return res;
  }

  public launchAcpTerminalLogin(): { started: boolean; message: string } {
    return this.acpClient.launchTerminalLogin();
  }

  public getLastFallbackReason(): string | undefined {
    return this.lastFallbackReason;
  }

  public getLastFallbackAt(): number | undefined {
    return this.lastFallbackAt;
  }

  public getStatus(): ProviderStatusResponse {
    const acp = this.acpClient.getInfo();
    if (
      this.config.activeProvider === 'antigravity_acp' &&
      !acp.lastError &&
      this.lastFallbackReason &&
      /(超时|失败)/.test(this.lastFallbackReason)
    ) {
      acp.lastError = this.lastFallbackReason;
    }
    return {
      config: {
        activeProvider: this.config.activeProvider,
        cognitionMode: this.config.cognitionMode,
        fastSimulation: this.config.fastSimulation !== false,
        antigravity: { ...this.config.antigravity },
        openaiCompat: {
          baseUrl: this.config.openaiCompat.baseUrl,
          hasApiKey: Boolean(this.config.openaiCompat.apiKey),
          model: this.config.openaiCompat.model,
          fastModel: this.config.openaiCompat.fastModel || '',
        },
      },
      acp,
      discovery: this.discovery,
      effectiveEngine: this.getEffectiveEngineLabel(),
    };
  }

  public getEffectiveEngineLabel(): string {
    if (this.config.cognitionMode === 'local' || this.config.activeProvider === 'local_cognitive') {
      return '⚡ 本地 BDI 认知引擎（免授权 · 零延迟）';
    }
    const acp = this.acpClient.getInfo();
    if (this.config.activeProvider === 'antigravity_acp') {
      if (!acp.authenticated) {
        return '⚡ 本地认知引擎（ACP 可选接入）';
      }
      const modelLabel = acp.currentModelId || this.config.antigravity.model || 'gemini-4-hydrogen';
      const activeErr = acp.lastError || this.lastFallbackReason;
      if (activeErr && /(超时|失败)/.test(activeErr)) {
        return `🟡 Antigravity ACP (${modelLabel} · 最近降级)`;
      }
      return `🟢 Antigravity ACP (${modelLabel})`;
    }
    if (this.config.activeProvider === 'antigravity_cli') {
      return `Antigravity CLI (${this.config.antigravity.model || 'default'})`;
    }
    if (this.config.activeProvider === 'claude_cli') {
      return 'Claude Code CLI（本机直连）';
    }
    if (this.config.activeProvider === 'codex_cli') {
      return 'Codex CLI（本机直连）';
    }
    if (this.config.activeProvider === 'openai_compat') {
      if (this.openaiAdapter.isConfigured()) {
        const isLocal =
          this.config.openaiCompat.baseUrl.includes('127.0.0.1') ||
          this.config.openaiCompat.baseUrl.includes('localhost');
        const primary = this.config.openaiCompat.model || this.config.openaiCompat.fastModel || 'LLM';
        const fast = this.config.openaiCompat.fastModel?.trim();
        const dualSuffix =
          this.config.fastSimulation !== false && fast && fast !== primary ? ` / ⚡${fast}` : '';
        return isLocal
          ? `🟢 本地大模型 (${primary}${dualSuffix})`
          : `外部大模型 (${primary}${dualSuffix})`;
      }
      return '⚡ 本地 BDI 认知引擎（免授权）';
    }
    return '⚡ 本地 BDI 认知引擎';
  }

  public updateConfig(patch: Partial<ProviderConfig>): ProviderStatusResponse {
    if (patch.activeProvider) {
      this.config.activeProvider = patch.activeProvider;
      this.userLockedProvider = true;
    }
    if (patch.cognitionMode) this.config.cognitionMode = patch.cognitionMode;
    if (patch.fastSimulation !== undefined) {
      this.config.fastSimulation = Boolean(patch.fastSimulation);
      this.openaiAdapter.updateOptions({ fastSimulation: this.config.fastSimulation });
    }

    if (patch.antigravity) {
      if (patch.antigravity.model !== undefined || patch.antigravity.effort !== undefined) {
        this.userLockedModel = true;
      }
      this.config.antigravity = { ...this.config.antigravity, ...patch.antigravity };
      this.acpClient.updateOptions({
        binaryPath: this.config.antigravity.binaryPath,
        appDataDir: this.config.antigravity.appDataDir,
        model: this.config.antigravity.model,
        effort: this.config.antigravity.effort,
        sandbox: this.config.antigravity.sandbox,
        fastSimulationModel: Boolean(this.config.antigravity.fastSimulationModel),
      });
      this.cliAdapter.updateOptions({
        binaryPath: this.config.antigravity.binaryPath,
        model: this.config.antigravity.model,
        effort: this.config.antigravity.effort,
        sandbox: this.config.antigravity.sandbox,
      });
    }

    if (patch.openaiCompat) {
      this.config.openaiCompat = {
        ...this.config.openaiCompat,
        ...patch.openaiCompat,
        baseUrl:
          patch.openaiCompat.baseUrl !== undefined
            ? patch.openaiCompat.baseUrl.trim()
            : this.config.openaiCompat.baseUrl,
        model:
          patch.openaiCompat.model !== undefined
            ? patch.openaiCompat.model.trim()
            : this.config.openaiCompat.model,
        fastModel:
          patch.openaiCompat.fastModel !== undefined
            ? patch.openaiCompat.fastModel.trim()
            : this.config.openaiCompat.fastModel,
        // Preserve existing API key if UI sends empty string when not updating key
        apiKey:
          patch.openaiCompat.apiKey && patch.openaiCompat.apiKey.trim().length > 0
            ? patch.openaiCompat.apiKey.trim()
            : this.config.openaiCompat.apiKey,
      };
      this.openaiAdapter.updateOptions({
        ...this.config.openaiCompat,
        fastSimulation: this.config.fastSimulation,
      });
    }

    this.lastFallbackReason = undefined;
    this.lastFallbackAt = undefined;

    return this.getStatus();
  }

  public getCognitionMode(): CognitionMode {
    return this.config.cognitionMode;
  }

  public canUseExternalAi(): boolean {
    if (this.config.cognitionMode === 'local' || this.config.activeProvider === 'local_cognitive') {
      return false;
    }
    if (this.config.activeProvider === 'antigravity_acp') {
      return this.acpClient.getInfo().authenticated;
    }
    if (this.config.activeProvider === 'antigravity_cli') {
      return this.acpClient.getInfo().binaryFound;
    }
    if (this.config.activeProvider === 'claude_cli') {
      return this.discovery.clis.some((c) => c.id === 'claude' && c.found);
    }
    if (this.config.activeProvider === 'codex_cli') {
      return this.discovery.clis.some((c) => c.id === 'codex' && c.found);
    }
    if (this.config.activeProvider === 'openai_compat') {
      return this.openaiAdapter.isConfigured();
    }
    return false;
  }

  public getStats() {
    return {
      system2Calls: this.stats.system2Calls,
      acpCalls: this.stats.acpCalls,
      avgLatencyMs:
        this.stats.system2Calls > 0 ? Math.round(this.stats.totalLatencyMs / this.stats.system2Calls) : 0,
      activeProviderLabel: this.getEffectiveEngineLabel(),
    };
  }

  private describeUnavailableReason(): string {
    if (this.config.cognitionMode === 'local' || this.config.activeProvider === 'local_cognitive') {
      return '当前为本地离线模式';
    }
    if (this.config.activeProvider === 'antigravity_acp') {
      const acpInfo = this.acpClient.getInfo();
      if (!acpInfo.binaryFound) {
        return '未检测到本机 agy CLI，当前为本地离线模式';
      }
      return 'Antigravity ACP 尚未登录授权，当前为本地离线模式';
    }
    if (this.config.activeProvider === 'openai_compat') {
      return '尚未配置外部大模型接口，当前为本地离线模式';
    }
    return '当前未检测到可用外部大模型，使用本地离线推演';
  }

  private formatProviderError(err: unknown, req: CognitiveRequest): string {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const provider = this.config.activeProvider;
    const providerName =
      provider === 'antigravity_acp'
        ? 'Antigravity ACP'
        : provider === 'antigravity_cli'
          ? 'Antigravity CLI'
          : provider === 'claude_cli'
            ? 'Claude CLI'
            : provider === 'codex_cli'
              ? 'Codex CLI'
              : '外部大模型';

    if (provider === 'openai_compat') {
      return formatOpenAICompatError(err, {
        baseUrl: this.config.openaiCompat.baseUrl,
        model: this.openaiAdapter.resolveModelForRequest(req.priority),
        timeoutMs: req.timeoutMs || (req.priority === 'simulation' ? 18000 : 45000),
        isBrowser: false,
      });
    }

    if (/timed?\s*out|timeout|abort/i.test(rawMsg)) {
      const msMatch = rawMsg.match(/after\s+(\d+)\s*ms/i);
      const timeoutMs = msMatch
        ? Number(msMatch[1])
        : req.timeoutMs || (req.priority === 'simulation' ? 18000 : 50000);
      const sec = Math.max(1, Math.round(timeoutMs / 1000));
      if (provider === 'antigravity_acp') {
        return `Antigravity ACP 响应超时 (${sec}s)，建议在引擎设置切换 gemini-4-hydrogen 或开启「极速幕间调度」`;
      }
      return `${providerName} 响应超时 (${sec}s)，请检查网络或切换更快模型`;
    }

    if (/429|rate[_\s-]?limit/i.test(rawMsg)) {
      return `${providerName} 触发限流 (429)，请稍候重试或开启「极速幕间调度」`;
    }

    if (/auth|login|unauthenticated|sign in|401|403|api key/i.test(rawMsg)) {
      if (provider === 'antigravity_acp') {
        return 'Antigravity ACP 认证失败，请在引擎设置重新登录授权';
      }
      return `${providerName} Key 无效或额度不足，请检查接口密钥或登录状态`;
    }

    if (/empty response|返回空/i.test(rawMsg)) {
      return `${providerName} 返回空内容，调用失败`;
    }

    if (/exited|not writable|spawn|ENOENT/i.test(rawMsg)) {
      return `${providerName} 进程连接失败：${rawMsg.slice(0, 120)}`;
    }

    return `${providerName} 调用失败：${rawMsg.slice(0, 120)}`;
  }

  /**
   * Raw text/JSON generation via active external provider with structured fallback metadata.
   * Always returns `{ response, fallbackReason }` so interactive callers and UI can report
   * honest fallback reasons instead of silently degrading to local synthesis.
   */
  public async tryExternalGenerateWithMeta(
    req: CognitiveRequest
  ): Promise<{ response: CognitiveResponse | null; fallbackReason?: string }> {
    if (!this.canUseExternalAi()) {
      const reason = this.describeUnavailableReason();
      this.lastFallbackReason = reason;
      this.lastFallbackAt = Date.now();
      return { response: null, fallbackReason: reason };
    }

    // Dual-speed routing: when fastSimulation !== false, background `simulation` steps use
    // `low` effort on ACP/CLI and `openaiCompat.fastModel || model` on OpenAI-compat,
    // while `interactive` 1v1 chats, roundtables, verdicts & novel writers stay on the deep primary model!
    const useFastSimEffort = req.priority === 'simulation' && this.config.fastSimulation !== false;
    const routedReq: CognitiveRequest =
      useFastSimEffort && !req.effortOverride
        ? { ...req, effortOverride: 'low' }
        : req;

    try {
      let res: CognitiveResponse;
      if (this.config.activeProvider === 'antigravity_acp') {
        res = await this.acpClient.generate(routedReq);
        this.stats.acpCalls += 1;
      } else if (this.config.activeProvider === 'antigravity_cli') {
        res = await this.cliAdapter.generate(routedReq);
        this.stats.acpCalls += 1;
      } else if (this.config.activeProvider === 'claude_cli') {
        res = await this.claudeAdapter.generate(routedReq);
      } else if (this.config.activeProvider === 'codex_cli') {
        res = await this.codexAdapter.generate(routedReq);
      } else if (this.config.activeProvider === 'openai_compat') {
        res = await this.openaiAdapter.generate(routedReq);
      } else {
        const reason = this.describeUnavailableReason();
        this.lastFallbackReason = reason;
        this.lastFallbackAt = Date.now();
        return { response: null, fallbackReason: reason };
      }

      if (!res.text || !res.text.trim()) {
        throw new Error('外部模型返回空响应');
      }

      this.stats.system2Calls += 1;
      this.stats.totalLatencyMs += res.latencyMs;
      this.lastFallbackReason = undefined;
      this.lastFallbackAt = undefined;
      return { response: res };
    } catch (err) {
      const reason = this.formatProviderError(err, req);
      this.lastFallbackReason = reason;
      this.lastFallbackAt = Date.now();
      console.warn(
        `[Worldloom] External AI (${this.config.activeProvider}, priority=${req.priority || 'interactive'}) fallback to local:`,
        err instanceof Error ? err.message : String(err)
      );
      return { response: null, fallbackReason: reason };
    }
  }

  /**
   * Raw text/JSON generation via active external provider (Antigravity ACP / CLI / OpenAI-compat).
   * Returns null if local-only mode or provider unavailable so callers gracefully use LocalCognitiveEngine.
   */
  public async tryExternalGenerate(req: CognitiveRequest): Promise<CognitiveResponse | null> {
    const { response } = await this.tryExternalGenerateWithMeta(req);
    return response;
  }

  /**
   * Deliberate an NPC's System 2 cognitive turn.
   * Uses Antigravity ACP / LLM when active and authenticated; otherwise runs the
   * Local BDI-OCEAN Cognitive Synthesizer cleanly with zero simulation stutter.
   */
  public async deliberateNpc(
    ctx: NpcDeliberationContext,
    onDelta?: (delta: string, kind: 'thought' | 'message') => void
  ): Promise<NpcDeliberationResult> {
    if (this.canUseExternalAi()) {
      const systemPrompt = [
        `你是群体社会推演沙盘《${ctx.worldTitle}》中的真实角色【${ctx.npc.name}】（身份：${ctx.npc.role}）。`,
        `你的性格 OCEAN：开放${ctx.npc.traits.openness.toFixed(2)}、尽责${ctx.npc.traits.conscientiousness.toFixed(2)}、外向${ctx.npc.traits.extraversion.toFixed(2)}、宜人${ctx.npc.traits.agreeableness.toFixed(2)}、神经质${ctx.npc.traits.neuroticism.toFixed(2)}。`,
        `说话风格：${ctx.npc.speakingStyle}`,
        `隐藏私心/议程（绝不轻易直接说破）：${ctx.npc.secretAgenda}`,
        `要求：请严格输出单个合法 JSON 对象，字段包括：`,
        `{ "observation": "一句简短观察", "innerMonologue": "40-90字真实内心独白，可表里不一", "chosenAction": "move|converse|broadcast_post|spread_rumor|investigate|rally|hoard|mediate|sabotage|reflect", "publicSpeech": "25-70字公开发言或对话", "isDeceptive": true/false, "moodDelta": {"fear": -10..15, "anger": -10..15, "hope": -10..15, "trust": -10..15, "stress": -10..15} }`,
      ].join('\n');

      const userPrompt = [
        `当前时刻：${ctx.environment.clockLabel} | 全局标题：${ctx.environment.headline}`,
        `世界指标：秩序 ${Math.round(ctx.environment.vitals.order)}、信任 ${Math.round(ctx.environment.vitals.trust)}、资源 ${Math.round(ctx.environment.vitals.resources)}、恐慌 ${Math.round(ctx.environment.vitals.panic)}`,
        `你当前所在区域：【${ctx.zone.name}】（紧张度 ${Math.round(ctx.zone.tension)}），附近人物：${ctx.nearbyNpcs.map((n) => `${n.name}(${n.role}, 你的信任度=${Math.round(ctx.npc.relationships[n.id] ?? 0)})`).join('、') || '暂无'}`,
        `你的核心信念：${ctx.npc.beliefs.map((b) => `${b.statement}(确信${Math.round(b.confidence)}%)`).join('；')}`,
        `近期记忆：${ctx.npc.memories.slice(-3).map((m) => m.summary).join(' | ') || '无'}`,
        ctx.npc.pendingWhispers.length > 0 ? `【潜意识突发低语/托梦】：${ctx.npc.pendingWhispers[0]}` : '',
        ctx.playerMessage ? `【有人当面与你交谈】${ctx.playerMessage.senderName} 说：“${ctx.playerMessage.text}”` : '',
        ctx.graphContextSnippets.length > 0 ? `【知识图谱关联】${ctx.graphContextSnippets.slice(0, 3).join('；')}` : '',
        `请给出这一刻你真实的思考与行动 JSON。`,
      ]
        .filter(Boolean)
        .join('\n');

      const external = await this.tryExternalGenerate({
        systemPrompt,
        userPrompt,
        jsonMode: true,
        maxTokens: ctx.playerMessage ? 600 : 380,
        timeoutMs: ctx.playerMessage ? 50000 : 18000,
        priority: ctx.playerMessage ? 'interactive' : 'simulation',
        sessionKey: ctx.playerMessage ? `chat:${ctx.npc.id}` : `sim:${ctx.npc.id}`,
        onDelta,
      });

      if (external) {
        const parsed = extractJsonObject(external.text);
        if (parsed && typeof parsed.innerMonologue === 'string' && typeof parsed.publicSpeech === 'string') {
          const validActions = new Set([
            'move',
            'converse',
            'broadcast_post',
            'spread_rumor',
            'investigate',
            'rally',
            'hoard',
            'mediate',
            'sabotage',
            'reflect',
            'work',
          ]);
          const rawAction = String(parsed.chosenAction || 'converse');
          const chosenAction = (validActions.has(rawAction) ? rawAction : 'converse') as NpcDeliberationResult['chosenAction'];
          const rawMood = (parsed.moodDelta as Record<string, unknown>) || {};

          return {
            observation: String(parsed.observation || `在${ctx.zone.name}观察局势`),
            innerMonologue: external.thoughts
              ? `${parsed.innerMonologue}`
              : String(parsed.innerMonologue),
            chosenAction,
            publicSpeech: String(parsed.publicSpeech),
            isDeceptive: Boolean(parsed.isDeceptive),
            moodDelta: {
              fear: Number(rawMood.fear) || 0,
              anger: Number(rawMood.anger) || 0,
              hope: Number(rawMood.hope) || 0,
              trust: Number(rawMood.trust) || 0,
              stress: Number(rawMood.stress) || 0,
            },
            engineUsed: external.engineUsed,
            latencyMs: external.latencyMs,
          };
        }
      }
    }

    // Fast, zero-stutter Local BDI-OCEAN synthesis
    const localRes = this.localEngine.deliberate(ctx);
    this.stats.system2Calls += 1;
    this.stats.totalLatencyMs += localRes.latencyMs;
    return localRes;
  }

  public dispose(): void {
    this.acpClient.dispose();
  }
}
