import type { CognitiveRequest, CognitiveResponse } from './types.js';

export interface OpenAICompatOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  fastModel?: string;
  fastSimulation?: boolean;
}

const ALREADY_DIAGNOSED_PREFIX =
  /^(API Key 无效|触发限流|浏览器 CORS 拦截|浏览器安全策略拦截|接口路径或模型名|无法连接本地模型服务|模型服务商临时异常|请求超时|网络不可达|接口返回异常)/;

function extractApiErrorDetail(rawBody: string): string {
  const trimmed = rawBody.trim();
  if (!trimmed) return '';
  try {
    const parsed = JSON.parse(trimmed) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const msg =
      typeof parsed.error === 'string'
        ? parsed.error
        : parsed.error?.message || parsed.message || '';
    if (msg && typeof msg === 'string') {
      return msg.replace(/\s+/g, ' ').trim().slice(0, 140);
    }
  } catch {
    // Non-JSON error body
  }
  return trimmed.replace(/\s+/g, ' ').slice(0, 140);
}

/**
 * Formats HTTP / network / CORS / timeout failures into crisp, actionable Chinese diagnostics
 * for both Node server and GitHub Pages browser-direct BYOK mode.
 */
export function formatOpenAICompatError(
  err: unknown,
  context?: {
    baseUrl?: string;
    model?: string;
    timeoutMs?: number;
    isBrowser?: boolean;
  }
): string {
  const rawMsg = err instanceof Error ? err.message : String(err);
  const errName = err instanceof Error ? err.name : '';
  if (ALREADY_DIAGNOSED_PREFIX.test(rawMsg)) {
    return rawMsg;
  }

  const isBrowser = context?.isBrowser ?? typeof window !== 'undefined';
  const baseUrl = (context?.baseUrl || '').trim();
  const isLocalTarget = /localhost|127\.0\.0\.1/i.test(baseUrl);

  if (errName === 'AbortError' || /timed?\s*out|timeout|abort/i.test(rawMsg)) {
    const sec = Math.max(1, Math.round((context?.timeoutMs || 20000) / 1000));
    return `请求超时 (${sec}s)，请检查网络或切换更快模型（如 DeepSeek / 硅基流动 / Gemini Flash）`;
  }

  if (/\b(401|403)\b|invalid[_\s-]?api[_\s-]?key|unauthorized|insufficient[_\s-]?quota|authentication/i.test(rawMsg)) {
    return `API Key 无效或额度不足，请检查密钥是否正确及账户余额是否充足`;
  }

  if (/\b429\b|rate[_\s-]?limit|too many requests/i.test(rawMsg)) {
    return `触发限流 (HTTP 429)，请稍候重试、放慢推演节奏或开启「极速幕间调度」改用快模型`;
  }

  if (
    /failed to fetch|load failed|networkerror|network request failed|cors/i.test(rawMsg) ||
    (isBrowser && err instanceof TypeError)
  ) {
    if (isBrowser) {
      const isHttpsPage =
        typeof window !== 'undefined' && window.location?.protocol === 'https:';
      if (isLocalTarget && isHttpsPage) {
        return '浏览器安全策略拦截（HTTPS 页面无法直连本机 HTTP Ollama），建议改用支持浏览器直连的 DeepSeek / 硅基流动 / Gemini Flash，或本地运行 npm start';
      }
      return '浏览器 CORS 拦截或网络不可达，建议改用支持浏览器直连的 DeepSeek / 硅基流动 / Gemini / 智谱 GLM，或本地运行 npm start';
    }
    if (isLocalTarget) {
      return `无法连接本地模型服务 (${baseUrl || '127.0.0.1'})，请确认 Ollama / LM Studio 已启动`;
    }
    return `网络不可达或连接被中断（${baseUrl || '外部接口'}），请检查 Base URL 与网络代理`;
  }

  if (/ECONNREFUSED|ENOTFOUND|ECONNRESET|ETIMEDOUT|fetch failed/i.test(rawMsg)) {
    if (isLocalTarget) {
      return `无法连接本地模型服务 (${baseUrl || '127.0.0.1'})，请确认 Ollama / LM Studio 已启动`;
    }
    return `网络不可达（${rawMsg.slice(0, 80)}），请检查 Base URL 或改用 DeepSeek / 硅基流动 / Gemini Flash`;
  }

  return rawMsg.slice(0, 180);
}

function formatHttpStatusError(status: number, errBody: string, model: string): string {
  const detail = extractApiErrorDetail(errBody);
  const suffix = detail ? `（${detail}）` : '';

  if (status === 401 || status === 403) {
    return `API Key 无效或额度不足 (HTTP ${status})${suffix}，请检查密钥与余额`;
  }
  if (status === 429) {
    return `触发限流 (HTTP 429)${suffix}，请稍候重试或改用快模型`;
  }
  if (status === 404) {
    return `接口路径或模型名「${model}」不存在 (HTTP 404)${suffix}，请检查 Base URL 与模型名称`;
  }
  if (status >= 500) {
    return `模型服务商临时异常 (HTTP ${status})${suffix}，请稍候重试或切换备用高速预设`;
  }
  return `接口返回异常 (HTTP ${status})${suffix}`;
}

/**
 * OpenAI-Compatible API Client
 * Works with DeepSeek, SiliconFlow, Gemini OpenAI-compat, Zhipu GLM, OpenRouter, Ollama, LM Studio, and OpenAI.
 * Supports dual-speed routing (`fastModel` for background `priority: 'simulation'` steps, primary `model` for interactive turns).
 */
export class OpenAICompatAdapter {
  private options: OpenAICompatOptions;

  constructor(options: OpenAICompatOptions) {
    this.options = options;
  }

  public updateOptions(options: Partial<OpenAICompatOptions>): void {
    this.options = { ...this.options, ...options };
  }

  public isConfigured(): boolean {
    const baseUrl = (this.options.baseUrl || '').trim();
    const hasModel = Boolean(this.options.model?.trim() || this.options.fastModel?.trim());
    const isLocalOllama = baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');
    return Boolean(baseUrl && hasModel && (this.options.apiKey?.trim() || isLocalOllama));
  }

  public resolveModelForRequest(priority?: CognitiveRequest['priority']): string {
    const useFast =
      priority === 'simulation' &&
      this.options.fastSimulation !== false &&
      Boolean(this.options.fastModel?.trim());
    return useFast
      ? this.options.fastModel!.trim()
      : this.options.model.trim() || this.options.fastModel?.trim() || '';
  }

  public async generate(req: CognitiveRequest): Promise<CognitiveResponse> {
    if (!this.isConfigured()) {
      throw new Error('尚未配置外部大模型 Base URL、Model 或 API Key');
    }

    const started = Date.now();
    const base = this.options.baseUrl.trim().replace(/\/+$/, '');
    const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
    const selectedModel = this.resolveModelForRequest(req.priority);
    const timeoutMs = req.timeoutMs || (req.priority === 'simulation' ? 18000 : 45000);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (this.options.apiKey?.trim()) {
        headers.Authorization = `Bearer ${this.options.apiKey.trim()}`;
      }

      const buildBody = (includeJsonFormat: boolean): Record<string, unknown> => {
        const body: Record<string, unknown> = {
          model: selectedModel,
          messages: [
            { role: 'system', content: req.systemPrompt },
            { role: 'user', content: req.userPrompt },
          ],
          temperature: req.temperature ?? 0.75,
          max_tokens: req.maxTokens ?? (req.priority === 'simulation' ? 380 : 900),
        };
        if (includeJsonFormat) {
          body.response_format = { type: 'json_object' };
        }
        return body;
      };

      let res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildBody(Boolean(req.jsonMode))),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.text();
        // Graceful one-shot retry for OpenAI-compatible endpoints that reject response_format=json_object
        if (res.status === 400 && req.jsonMode && /response_format|json_object/i.test(errBody)) {
          res = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify(buildBody(false)),
            signal: controller.signal,
          });
          if (!res.ok) {
            const retryErrBody = await res.text();
            throw new Error(formatHttpStatusError(res.status, retryErrBody, selectedModel));
          }
        } else {
          throw new Error(formatHttpStatusError(res.status, errBody, selectedModel));
        }
      }

      const data = (await res.json()) as {
        choices?: Array<{
          message?: {
            content?: string;
            reasoning_content?: string;
          };
        }>;
      };

      const msg = data.choices?.[0]?.message;
      const text = (msg?.content || '').trim();
      const thoughts = msg?.reasoning_content?.trim();

      if (thoughts) req.onDelta?.(thoughts, 'thought');
      if (text) req.onDelta?.(text, 'message');

      return {
        text,
        thoughts,
        engineUsed: 'system2_llm',
        latencyMs: Date.now() - started,
        model: selectedModel,
      };
    } catch (err) {
      throw new Error(
        formatOpenAICompatError(err, {
          baseUrl: base,
          model: selectedModel,
          timeoutMs,
          isBrowser: typeof window !== 'undefined',
        })
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
