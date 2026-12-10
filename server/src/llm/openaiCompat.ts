import type { CognitiveRequest, CognitiveResponse } from './types.js';

export interface OpenAICompatOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
}

/**
 * OpenAI-Compatible API Client
 * Works with OpenAI, Qwen/DashScope, DeepSeek, OpenRouter, Ollama, LM Studio, and Gemini OpenAI-compat.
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
    const isLocalOllama =
      this.options.baseUrl.includes('localhost') || this.options.baseUrl.includes('127.0.0.1');
    return Boolean(this.options.baseUrl && this.options.model && (this.options.apiKey || isLocalOllama));
  }

  public async generate(req: CognitiveRequest): Promise<CognitiveResponse> {
    if (!this.isConfigured()) {
      throw new Error('OpenAI-compatible endpoint is not configured');
    }

    const started = Date.now();
    const base = this.options.baseUrl.replace(/\/+$/, '');
    const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs || 35000);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (this.options.apiKey) {
        headers.Authorization = `Bearer ${this.options.apiKey}`;
      }

      const body: Record<string, unknown> = {
        model: this.options.model,
        messages: [
          { role: 'system', content: req.systemPrompt },
          { role: 'user', content: req.userPrompt },
        ],
        temperature: req.temperature ?? 0.75,
        max_tokens: req.maxTokens ?? 900,
      };
      if (req.jsonMode) {
        body.response_format = { type: 'json_object' };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`LLM HTTP ${res.status}: ${errBody.slice(0, 220)}`);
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
        model: this.options.model,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
