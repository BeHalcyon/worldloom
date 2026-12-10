import fs from 'node:fs';
import path from 'node:path';
import type {
  DiscoveredLocalCli,
  DiscoveredLocalServer,
  LocalDiscoveryReport,
} from '@worldloom/shared';

function findBinaryOnPath(names: string[], extraDirs: string[] = []): { found: boolean; binaryPath: string } {
  const sep = process.platform === 'win32' ? ';' : ':';
  // On Windows prefer .exe / .cmd over .ps1 to avoid PowerShell ExecutionPolicy blocks
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  const dirs = [
    ...(process.env.PATH || '').split(sep).filter(Boolean),
    ...extraDirs.filter(Boolean),
  ];

  for (const name of names) {
    for (const dir of dirs) {
      for (const ext of exts) {
        const candidate = path.join(dir, name.endsWith(ext) ? name : `${name}${ext}`);
        try {
          if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            return { found: true, binaryPath: candidate };
          }
        } catch {
          // ignore unreadable dir
        }
      }
    }
  }
  return { found: false, binaryPath: names[0] };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 1300): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function probeOllama(): Promise<DiscoveredLocalServer> {
  const host = (process.env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const baseWithScheme = host.startsWith('http') ? host : `http://${host}`;
  const data = await fetchJsonWithTimeout(`${baseWithScheme}/api/tags`);
  const rawModels = Array.isArray(data?.models) ? (data.models as Array<{ name?: string; model?: string }>) : [];
  const models = rawModels.map((m) => String(m.name || m.model || '')).filter(Boolean);
  return {
    id: 'ollama',
    name: 'Ollama 本地大模型',
    kind: 'ollama',
    baseUrl: `${baseWithScheme}/v1`,
    reachable: data !== null,
    models,
    requiresAuth: false,
  };
}

async function probeOpenAiLocal(params: {
  id: string;
  name: string;
  kind: DiscoveredLocalServer['kind'];
  baseUrl: string;
}): Promise<DiscoveredLocalServer> {
  const clean = params.baseUrl.replace(/\/+$/, '');
  const data = await fetchJsonWithTimeout(`${clean}/models`);
  const rawList = Array.isArray(data?.data) ? (data.data as Array<{ id?: string }>) : [];
  const models = rawList.map((m) => String(m.id || '')).filter(Boolean);
  return {
    id: params.id,
    name: params.name,
    kind: params.kind,
    baseUrl: clean,
    reachable: data !== null,
    models,
    requiresAuth: false,
  };
}

export async function discoverLocalModelsAndClis(): Promise<LocalDiscoveryReport> {
  const localAppData = process.env.LOCALAPPDATA || '';
  const appData = process.env.APPDATA || '';
  const userProfile = process.env.USERPROFILE || process.env.HOME || '';

  const [ollama, lmstudio, llamacpp, vllm, jan] = await Promise.all([
    probeOllama(),
    probeOpenAiLocal({ id: 'lmstudio', name: 'LM Studio 本地服务', kind: 'lmstudio', baseUrl: 'http://127.0.0.1:1234/v1' }),
    probeOpenAiLocal({ id: 'llamacpp', name: 'llama.cpp / LocalAI (:8080)', kind: 'llamacpp', baseUrl: 'http://127.0.0.1:8080/v1' }),
    probeOpenAiLocal({ id: 'vllm', name: 'vLLM 本地推理服务 (:8000)', kind: 'vllm', baseUrl: 'http://127.0.0.1:8000/v1' }),
    probeOpenAiLocal({ id: 'jan', name: 'Jan 本地模型服务 (:1337)', kind: 'localai', baseUrl: 'http://127.0.0.1:1337/v1' }),
  ]);

  const agyBin = findBinaryOnPath(['agy'], [path.join(localAppData, 'agy', 'bin')]);
  const claudeBin = findBinaryOnPath(['claude'], [path.join(userProfile, '.local', 'bin')]);
  const codexBin = findBinaryOnPath(['codex'], [path.join(appData, 'npm')]);
  const geminiBin = findBinaryOnPath(['gemini'], [path.join(appData, 'npm')]);
  const ollamaBin = findBinaryOnPath(['ollama'], [path.join(localAppData, 'Programs', 'Ollama')]);

  const clis: DiscoveredLocalCli[] = [
    {
      id: 'agy',
      name: 'Antigravity CLI (ACP)',
      found: agyBin.found,
      binaryPath: agyBin.binaryPath,
      providerKind: 'antigravity_acp',
      note: agyBin.found
        ? '已检测到 agy；独立进程默认读取 ~/.gemini/antigravity-cli，与宿主应用凭据隔离。'
        : '未在 PATH 检测到 agy。',
    },
    {
      id: 'claude',
      name: 'Claude Code CLI',
      found: claudeBin.found,
      binaryPath: claudeBin.binaryPath,
      providerKind: 'claude_cli',
      note: claudeBin.found
        ? '已检测到本机 Claude Code CLI，如已在终端登录可直接免额外授权调用！'
        : '未检测到 claude CLI。',
    },
    {
      id: 'codex',
      name: 'Codex CLI',
      found: codexBin.found,
      binaryPath: codexBin.binaryPath,
      providerKind: 'codex_cli',
      note: codexBin.found
        ? '已检测到本机 Codex CLI，如已在终端登录可直接调用！'
        : '未检测到 codex CLI。',
    },
    {
      id: 'ollama',
      name: 'Ollama CLI',
      found: ollamaBin.found,
      binaryPath: ollamaBin.binaryPath,
      note: ollamaBin.found
        ? ollama.reachable
          ? `Ollama 服务运行中，已发现 ${ollama.models.length} 个本地模型`
          : '已安装 Ollama，运行 `ollama serve` 后即可自动免授权接入'
        : '未安装 Ollama（安装后可完全离线免授权运行 Qwen/DeepSeek 本地模型）',
    },
    {
      id: 'gemini',
      name: 'Gemini CLI',
      found: geminiBin.found,
      binaryPath: geminiBin.binaryPath,
      note: geminiBin.found ? '已检测到本机 Gemini CLI' : '未检测到 gemini CLI',
    },
  ];

  const envMap: Array<{
    envVar: string;
    label: string;
    suggestedBaseUrl: string;
    suggestedModel: string;
  }> = [
    { envVar: 'DEEPSEEK_API_KEY', label: 'DeepSeek (环境变量已配置)', suggestedBaseUrl: 'https://api.deepseek.com/v1', suggestedModel: 'deepseek-chat' },
    { envVar: 'DASHSCOPE_API_KEY', label: '通义千问 DashScope (环境变量已配置)', suggestedBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', suggestedModel: 'qwen-plus' },
    { envVar: 'OPENAI_API_KEY', label: 'OpenAI (环境变量已配置)', suggestedBaseUrl: 'https://api.openai.com/v1', suggestedModel: 'gpt-4o-mini' },
    { envVar: 'GEMINI_API_KEY', label: 'Gemini Developer API (环境变量已配置)', suggestedBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', suggestedModel: 'gemini-2.5-flash' },
  ];

  const detectedEnvProviders = envMap.filter((item) => Boolean(process.env[item.envVar]?.trim()));

  return {
    scannedAt: new Date().toISOString(),
    servers: [ollama, lmstudio, llamacpp, vllm, jan],
    clis,
    detectedEnvProviders,
  };
}
