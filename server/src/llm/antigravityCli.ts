import { spawn } from 'node:child_process';
import type { CognitiveRequest, CognitiveResponse } from './types.js';

export interface AntigravityCliOptions {
  binaryPath: string;
  model?: string;
  effort?: 'low' | 'medium' | 'high';
  sandbox?: boolean;
}

/**
 * AntigravityCliAdapter
 *
 * Secondary headless Antigravity driver using `agy -p --output-format json --disable-slash-commands`.
 * Useful for stateless single-turn generation (World Forge, ReportAgent) when
 * persistent ACP sessions are not desired.
 */
export class AntigravityCliAdapter {
  private options: AntigravityCliOptions;

  constructor(options: AntigravityCliOptions) {
    this.options = options;
  }

  public updateOptions(options: Partial<AntigravityCliOptions>): void {
    this.options = { ...this.options, ...options };
  }

  public generate(req: CognitiveRequest): Promise<CognitiveResponse> {
    const started = Date.now();
    const bin = this.options.binaryPath || 'agy';
    const args = ['-p', '--output-format', 'json', '--disable-slash-commands'];
    if (this.options.model && this.options.model.trim()) {
      args.push('--model', this.options.model.trim());
    }
    if (this.options.effort) {
      args.push('--effort', this.options.effort);
    }
    if (this.options.sandbox !== false) {
      args.push('--sandbox');
    }

    const fullPrompt = `${req.systemPrompt}\n\n${req.userPrompt}`;
    args.push(fullPrompt);

    return new Promise((resolve, reject) => {
      const proc = spawn(bin, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });

      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        proc.kill();
        reject(new Error(`agy CLI timed out after ${req.timeoutMs || 45000}ms`));
      }, req.timeoutMs || 45000);

      proc.stdout.on('data', (chunk) => {
        stdout += chunk.toString('utf8');
      });
      proc.stderr.on('data', (chunk) => {
        stderr += chunk.toString('utf8');
      });

      proc.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });

      proc.on('close', (code) => {
        clearTimeout(timer);
        if (code !== 0) {
          reject(new Error(stderr.trim() || `agy CLI exited with code ${code}`));
          return;
        }
        let text = stdout.trim();
        let thoughts: string | undefined;
        try {
          const parsed = JSON.parse(text) as Record<string, unknown>;
          if (typeof parsed.result === 'string') text = parsed.result;
          else if (typeof parsed.response === 'string') text = parsed.response;
          else if (typeof parsed.text === 'string') text = parsed.text;
          if (typeof parsed.thoughts === 'string') thoughts = parsed.thoughts;
        } catch {
          // Raw text fallback
        }
        resolve({
          text,
          thoughts,
          engineUsed: 'system2_acp',
          latencyMs: Date.now() - started,
          model: this.options.model || 'agy-cli',
        });
      });
    });
  }
}
