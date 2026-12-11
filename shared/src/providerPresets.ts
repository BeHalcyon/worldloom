import type { WorldVitals } from './types.js';

export interface FastProviderPreset {
  id: string;
  name: string;
  badge: string;
  baseUrl: string;
  defaultModel: string;
  fastModel: string;
  speedLabel: string;
  costLabel: string;
  freeTierNote?: string;
  browserDirectCors: boolean;
  apiKeyHint: string;
  docsUrl: string;
  recommended?: boolean;
}

export const FAST_PROVIDER_PRESETS: FastProviderPreset[] = [
  {
    id: 'deepseek',
    name: 'DeepSeek 官方',
    badge: '高性价比首选',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    fastModel: 'deepseek-chat',
    speedLabel: '~3–6秒/步',
    costLabel: '~¥0.15/局',
    freeTierNote: '官方直连极稳，充值少量即可畅玩数十局真模型权谋推演',
    browserDirectCors: true,
    apiKeyHint: 'sk-...',
    docsUrl: 'https://platform.deepseek.com/api_keys',
    recommended: true,
  },
  {
    id: 'siliconflow',
    name: '硅基流动 SiliconFlow',
    badge: '国内直连高速',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'deepseek-ai/DeepSeek-V3',
    fastModel: 'Qwen/Qwen2.5-72B-Instruct',
    speedLabel: '~3–7秒/步',
    costLabel: '注册送免费额度',
    freeTierNote: '新用户注册即送免费体验额度，无需代理国内直连',
    browserDirectCors: true,
    apiKeyHint: 'sk-...',
    docsUrl: 'https://cloud.siliconflow.cn/account/ak',
    recommended: true,
  },
  {
    id: 'gemini_flash',
    name: 'Google Gemini OpenAI 兼容',
    badge: '极速免费层',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    fastModel: 'gemini-2.5-flash',
    speedLabel: '~2–5秒/步',
    costLabel: '免费层可用',
    freeTierNote: 'Google AI Studio 提供每日免费调用额度，首字响应极快',
    browserDirectCors: true,
    apiKeyHint: 'AIza...',
    docsUrl: 'https://aistudio.google.com/apikey',
    recommended: true,
  },
  {
    id: 'zhipu_glm',
    name: '智谱 GLM Flash',
    badge: '中文免费快模型',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-flash',
    fastModel: 'glm-4-flash',
    speedLabel: '~2–4秒/步',
    costLabel: '免费快模型',
    freeTierNote: 'glm-4-flash 长期提供免费高速推理通道，中文语感自然',
    browserDirectCors: true,
    apiKeyHint: 'id.secret',
    docsUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter 聚合',
    badge: '全球多模型聚合',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'google/gemini-2.5-flash',
    fastModel: 'google/gemini-2.5-flash',
    speedLabel: '~3–6秒/步',
    costLabel: '按量极低价',
    freeTierNote: '一个 Key 切换全球主流快模型与多款 :free 免费通道',
    browserDirectCors: true,
    apiKeyHint: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'ollama',
    name: '本地 Ollama',
    badge: '本机离线零费',
    baseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: 'qwen2.5:14b',
    fastModel: 'qwen2.5:7b',
    speedLabel: '本机零费用',
    costLabel: '100% 离线隐私',
    freeTierNote: '需本机安装 Ollama 并本地运行 npm start（无需填写 API Key）',
    browserDirectCors: false,
    apiKeyHint: '无需填写（留空即可）',
    docsUrl: 'https://ollama.com/download',
  },
];

export interface CheckpointForkPayload {
  scenarioId: string;
  roleId?: string;
  tick: number;
  headline?: string;
  vitals?: Partial<WorldVitals>;
  ledgerValues?: Record<string, number>;
  narrativeFlags?: string[];
  branchLabel?: string;
  sourceReplayTitle?: string;
}
