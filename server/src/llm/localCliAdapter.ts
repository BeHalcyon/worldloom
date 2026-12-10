import { spawn } from 'node:child_process';
import type { CognitiveRequest, CognitiveResponse } from './types.js';

/**
 * LocalCliAdapter
 *
 * Drives already-installed local AI CLIs (Claude Code CLI or Codex CLI) in
 * stateless pure-text print mode with tools disabled / read-only so users who
 * already authenticated `claude` or `codex` locally need ZERO extra login!
 */
export class LocalCliAdapter {
  constructor(
    private readonly kind: 'claude_cli' | 'codex_cli',
    private binaryPath: string
  ) {}

  public setBinaryPath(binaryPath: string): void {
    this.binaryPath = binaryPath;
  }

  public generate(req: CognitiveRequest): Promise<CognitiveResponse> {
    const started = Date.now();
    const fullPrompt = [
      '【纯文字推理模式：请不要调用任何本地工具、不要读写文件，直接返回回答】',
      req.systemPrompt,
      '---',
      req.userPrompt,
    ].join('\n\n');

    const isWin = process.platform === 'win32';
    let cmd = this.binaryPath;
    let args: string[];

    if (this.kind === 'claude_cli') {
      args = ['-p', '--output-format', 'json', '--tools', '', fullPrompt];
    } else {
      // Codex CLI exec non-interactive read-only
      args = ['exec', '--sandbox', 'read-only', fullPrompt];
    }

    const useShell = isWin && /\.(cmd|bat)$/i.test(cmd);

    return new Promise((resolve, reject) => {
      const proc = spawn(cmd, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        shell: useShell,
      });

      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        proc.kill();
        reject(new Error(`${this.kind} timed out after ${req.timeoutMs || 35000}ms`));
      }, req.timeoutMs || 35000);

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
          reject(new Error(stderr.trim() || `${this.kind} exited with code ${code}`));
          return;
        }
        let text = stdout.trim();
        try {
          const parsed = JSON.parse(text) as Record<string, unknown>;
          if (typeof parsed.result === 'string') text = parsed.result;
          else if (typeof parsed.text === 'string') text = parsed.text;
          else if (typeof parsed.response === 'string') text = parsed.response;
        } catch {
          // raw text is fine
        }
        if (text) req.onDelta?.(text, 'message');
        resolve({
          text,
          engineUsed: 'system2_llm',
          latencyMs: Date.now() - started,
          model: this.kind === 'claude_cli' ? 'Claude Code CLI' : 'Codex CLI',
        });
      });
    });
  }
}
