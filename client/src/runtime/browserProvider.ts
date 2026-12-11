import type {
  AntigravityAcpInfo,
  CognitionMode,
  LocalDiscoveryReport,
  ProviderConfig,
  ProviderKind,
  ProviderStatusResponse,
} from '@worldloom/shared';
import { LocalCognitiveEngine } from '../../../server/src/llm/localCognitive.js';
import { OpenAICompatAdapter, formatOpenAICompatError } from '../../../server/src/llm/openaiCompat.js';
import type { ProviderManager as ServerProviderManager } from '../../../server/src/llm/providerManager.js';
import type {
  CognitiveRequest,
  CognitiveResponse,
  NpcDeliberationContext,
  NpcDeliberationResult,
} from '../../../server/src/llm/types.js';

type PublicInterface<T> = { [K in keyof T]: T[K] };

const DEMO_LLM_STORAGE_KEY = 'worldloom_demo_llm_config';

interface PersistedDemoLlmConfig {
  activeProvider?: ProviderKind;
  cognitionMode?: CognitionMode;
  fastSimulation?: boolean;
  openaiCompat?: {
    baseUrl?: string;
    apiKey?: string;
    model?: string;
    fastModel?: string;
  };
}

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

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access restriction
  }
  return null;
}

function normalizeBrowserProvider(kind?: ProviderKind): ProviderKind {
  return kind === 'openai_compat' ? 'openai_compat' : 'local_cognitive';
}

function normalizeCognitionMode(mode?: CognitionMode): CognitionMode {
  if (mode === 'local' || mode === 'hybrid' || mode === 'full_ai') return mode;
  return 'hybrid';
}

/**
 * Browser-safe ProviderManager for GitHub Pages Static Demo mode.
 *
 * - Runs the full real LocalCognitiveEngine (BDI-OCEAN + Epistemic Isolation) out of the box.
 * - Supports browser-direct BYOK OpenAI-compatible fetch (DeepSeek / OpenRouter / Gemini / SiliconFlow)
 *   storing credentials strictly in the visitor's own browser localStorage (`worldloom_demo_llm_config`).
 * - Never touches Node built-ins or local OS CLI processes.
 */
export class ProviderManager implements PublicInterface<ServerProviderManager> {
  private config: ProviderConfig;
  private openaiAdapter: OpenAICompatAdapter;
  public readonly localEngine: LocalCognitiveEngine;

  private readonly acpInfo: AntigravityAcpInfo = {
    binaryFound: false,
    binaryPath: 'agy',
    connected: false,
    authenticated: false,
    authMethods: [],
    lastError: 'GitHub Pages 纯前端模式不启动本机 ACP 进程；可直接在上方填写自定义 API，或克隆仓库本地运行。',
  };

  private discovery: LocalDiscoveryReport = {
    scannedAt: new Date().toISOString(),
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
    this.config = this.loadInitialConfig();
    this.openaiAdapter = new OpenAICompatAdapter({
      ...this.config.openaiCompat,
      fastSimulation: this.config.fastSimulation,
    });
    this.localEngine = new LocalCognitiveEngine();
  }

  private loadInitialConfig(): ProviderConfig {
    const defaults: ProviderConfig = {
      activeProvider: 'local_cognitive',
      cognitionMode: 'hybrid',
      fastSimulation: true,
      antigravity: {
        binaryPath: 'agy',
        appDataDir: '',
        model: 'gemini-4-hydrogen',
        effort: 'low',
        sandbox: true,
      },
      openaiCompat: {
        baseUrl: 'https://api.deepseek.com/v1',
        apiKey: '',
        model: '',
        fastModel: '',
      },
    };

    const storage = getStorage();
    if (!storage) return defaults;

    try {
      const raw = storage.getItem(DEMO_LLM_STORAGE_KEY);
      if (!raw) return defaults;
      const saved = JSON.parse(raw) as PersistedDemoLlmConfig;
      return {
        ...defaults,
        activeProvider: normalizeBrowserProvider(saved.activeProvider),
        cognitionMode: normalizeCognitionMode(saved.cognitionMode),
        fastSimulation: saved.fastSimulation !== undefined ? Boolean(saved.fastSimulation) : true,
        openaiCompat: {
          baseUrl:
            typeof saved.openaiCompat?.baseUrl === 'string' && saved.openaiCompat.baseUrl.trim()
              ? saved.openaiCompat.baseUrl.trim()
              : defaults.openaiCompat.baseUrl,
          apiKey: typeof saved.openaiCompat?.apiKey === 'string' ? saved.openaiCompat.apiKey : '',
          model: typeof saved.openaiCompat?.model === 'string' ? saved.openaiCompat.model.trim() : '',
          fastModel: typeof saved.openaiCompat?.fastModel === 'string' ? saved.openaiCompat.fastModel.trim() : '',
        },
      };
    } catch {
      return defaults;
    }
  }

  private persistConfig(): void {
    const storage = getStorage();
    if (!storage) return;
    try {
      const payload: PersistedDemoLlmConfig = {
        activeProvider: this.config.activeProvider,
        cognitionMode: this.config.cognitionMode,
        fastSimulation: this.config.fastSimulation !== false,
        openaiCompat: {
          baseUrl: this.config.openaiCompat.baseUrl,
          apiKey: this.config.openaiCompat.apiKey,
          model: this.config.openaiCompat.model,
          fastModel: this.config.openaiCompat.fastModel || '',
        },
      };
      storage.setItem(DEMO_LLM_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Non-fatal quota / privacy mode error
    }
  }

  public async probeAcp(): Promise<AntigravityAcpInfo> {
    this.discovery = {
      scannedAt: new Date().toISOString(),
      servers: [],
      clis: [],
      detectedEnvProviders: [],
    };
    return { ...this.acpInfo };
  }

  public async scanLocalOnly(): Promise<LocalDiscoveryReport> {
    this.discovery = {
      scannedAt: new Date().toISOString(),
      servers: [],
      clis: [],
      detectedEnvProviders: [],
    };
    return this.discovery;
  }

  public async authenticateAcp(
    _methodId: string
  ): Promise<{ started: boolean; authUrl?: string; message: string }> {
    return {
      started: false,
      message: '当前为 GitHub Pages 纯前端体验模式，不支持本机 Antigravity ACP 授权。可直接在下方填写自定义 OpenAI 兼容 API，或克隆仓库到本地启动。',
    };
  }

  public async submitAcpLoginCode(_codeOrUrl: string): Promise<{ ok: boolean; message: string }> {
    return {
      ok: false,
      message: '纯前端模式无法执行本机 ACP 登录，请在本地运行完整服务后使用 ACP 授权。',
    };
  }

  public launchAcpTerminalLogin(): { started: boolean; message: string } {
    return {
      started: false,
      message: '纯前端模式无法打开本机终端，请克隆 GitHub 仓库在本地运行后连接 Antigravity ACP。',
    };
  }

  public getLastFallbackReason(): string | undefined {
    return this.lastFallbackReason;
  }

  public getLastFallbackAt(): number | undefined {
    return this.lastFallbackAt;
  }

  public getStatus(): ProviderStatusResponse {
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
      acp: { ...this.acpInfo },
      discovery: {
        ...this.discovery,
        servers: [...this.discovery.servers],
        clis: [...this.discovery.clis],
        detectedEnvProviders: [...this.discovery.detectedEnvProviders],
      },
      effectiveEngine: this.getEffectiveEngineLabel(),
    };
  }

  public getEffectiveEngineLabel(): string {
    if (this.config.cognitionMode === 'local' || this.config.activeProvider === 'local_cognitive') {
      return '⚡ 内置零延迟本地因果引擎（浏览器纯前端运行）';
    }
    if (this.config.activeProvider === 'openai_compat' && this.openaiAdapter.isConfigured()) {
      const primary = this.config.openaiCompat.model || this.config.openaiCompat.fastModel || 'LLM';
      const fast = this.config.openaiCompat.fastModel?.trim();
      const dualSuffix =
        this.config.fastSimulation !== false && fast && fast !== primary ? ` / ⚡${fast}` : '';
      return `🌐 浏览器直连大模型 (${primary}${dualSuffix})`;
    }
    return '⚡ 内置零延迟本地因果引擎（浏览器纯前端运行）';
  }

  public updateConfig(patch: Partial<ProviderConfig>): ProviderStatusResponse {
    if (patch.activeProvider) {
      this.config.activeProvider = normalizeBrowserProvider(patch.activeProvider);
    }
    if (patch.cognitionMode) {
      this.config.cognitionMode = normalizeCognitionMode(patch.cognitionMode);
    }
    if (patch.fastSimulation !== undefined) {
      this.config.fastSimulation = Boolean(patch.fastSimulation);
      this.openaiAdapter.updateOptions({ fastSimulation: this.config.fastSimulation });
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
        // Preserve existing key if UI leaves input blank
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
    this.persistConfig();
    return this.getStatus();
  }

  public getCognitionMode(): CognitionMode {
    return this.config.cognitionMode;
  }

  public canUseExternalAi(): boolean {
    if (this.config.cognitionMode === 'local' || this.config.activeProvider !== 'openai_compat') {
      return false;
    }
    return this.openaiAdapter.isConfigured();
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

  public async tryExternalGenerateWithMeta(
    req: CognitiveRequest
  ): Promise<{ response: CognitiveResponse | null; fallbackReason?: string }> {
    if (!this.canUseExternalAi()) {
      const reason = '当前为本地离线模式';
      this.lastFallbackReason = reason;
      this.lastFallbackAt = Date.now();
      return { response: null, fallbackReason: reason };
    }

    try {
      const res = await this.openaiAdapter.generate(req);
      if (!res.text || !res.text.trim()) {
        throw new Error('外部模型返回空响应');
      }
      this.stats.system2Calls += 1;
      this.stats.totalLatencyMs += res.latencyMs;
      this.lastFallbackReason = undefined;
      this.lastFallbackAt = undefined;
      return { response: res };
    } catch (err) {
      const reason = formatOpenAICompatError(err, {
        baseUrl: this.config.openaiCompat.baseUrl,
        model: this.openaiAdapter.resolveModelForRequest(req.priority),
        timeoutMs: req.timeoutMs || (req.priority === 'simulation' ? 18000 : 45000),
        isBrowser: true,
      });
      this.lastFallbackReason = reason;
      this.lastFallbackAt = Date.now();
      console.warn('[Worldloom Browser] External AI fallback to local:', reason);
      return { response: null, fallbackReason: reason };
    }
  }

  public async tryExternalGenerate(req: CognitiveRequest): Promise<CognitiveResponse | null> {
    const { response } = await this.tryExternalGenerateWithMeta(req);
    return response;
  }

  /**
   * Direct connectivity probe used by the Settings UI "实测当前大模型连通与速度" button.
   * Surfaces HTTP/CORS/API key errors directly when external BYOK is configured.
   */
  public async testConnection(): Promise<{
    ok: boolean;
    latencyMs: number;
    model: string;
    sample: string;
    thoughts?: string;
  }> {
    const started = Date.now();
    if (!this.canUseExternalAi()) {
      return {
        ok: true,
        latencyMs: Math.max(1, Date.now() - started),
        model: '内置本地因果引擎',
        sample: '浏览器内置零延迟本地因果引擎已就绪（如需接入自定义大模型，请填写 Base URL、Model 与 API Key）。',
      };
    }

    try {
      const aiRes = await this.openaiAdapter.generate({
        systemPrompt: '你是 Worldloom 沙盘连接探针，请用一句简短中文（20字以内）确认已就绪。',
        userPrompt: '回复“织世大脑已连通”并附带一句古风或科幻风格问候。',
        maxTokens: 80,
        timeoutMs: 18000,
        priority: 'interactive',
      });

      this.stats.system2Calls += 1;
      this.stats.totalLatencyMs += aiRes.latencyMs;

      return {
        ok: true,
        latencyMs: aiRes.latencyMs,
        model: aiRes.model || this.getEffectiveEngineLabel(),
        sample: aiRes.text.slice(0, 120),
        thoughts: aiRes.thoughts?.slice(0, 120),
      };
    } catch (err) {
      throw new Error(
        formatOpenAICompatError(err, {
          baseUrl: this.config.openaiCompat.baseUrl,
          model: this.config.openaiCompat.model,
          timeoutMs: 18000,
          isBrowser: true,
        })
      );
    }
  }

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
        timeoutMs: ctx.playerMessage ? 45000 : 18000,
        priority: ctx.playerMessage ? 'interactive' : 'simulation',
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
            innerMonologue: String(parsed.innerMonologue),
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

    const localRes = this.localEngine.deliberate(ctx);
    this.stats.system2Calls += 1;
    this.stats.totalLatencyMs += localRes.latencyMs;
    return localRes;
  }

  public dispose(): void {
    // Nothing to dispose in browser mode
  }
}
