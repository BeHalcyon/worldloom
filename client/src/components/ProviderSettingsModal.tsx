/// <reference types="vite/client" />
import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Gauge,
  Globe,
  KeyRound,
  Layers,
  Lightbulb,
  LogIn,
  Radar,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import {
  FAST_PROVIDER_PRESETS,
  type CognitionMode,
  type FastProviderPreset,
  type ProviderKind,
  type ProviderStatusResponse,
} from '@worldloom/shared';
import { api } from '../api/client.js';

interface Props {
  status: ProviderStatusResponse | null;
  onUpdated: (status: ProviderStatusResponse) => void;
  onClose: () => void;
}

function formatAcpModelOptionLabel(modelId: string, displayName: string): string {
  const lower = modelId.toLowerCase();
  if (lower.includes('gemini-4-hydrogen')) {
    return `${displayName} — 极速推荐（2~4秒/轮，连续对话最稳）`;
  }
  if (lower.includes('gemini-3.8-flash') || lower.includes('gemini-3.7-flash')) {
    return `${displayName} — 极速响应`;
  }
  if (lower.includes('gemini-4-neon')) {
    return `${displayName} — 深度推理（较慢，建议开启极速幕间调度）`;
  }
  if (lower.includes('flash')) {
    return `${displayName} — 极速响应`;
  }
  if (lower.includes('carbon')) {
    return `${displayName} — 均衡推理`;
  }
  return `${displayName} (${modelId})`;
}

function normalizeUrlKey(url: string): string {
  return url.trim().replace(/\/+$/, '').toLowerCase();
}

export const ProviderSettingsModal: React.FC<Props> = ({ status, onUpdated, onClose }) => {
  const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true';
  const apiKeyInputRef = useRef<HTMLInputElement | null>(null);

  const [activeProvider, setActiveProvider] = useState<ProviderKind>(() => {
    const initial = status?.config.activeProvider || 'local_cognitive';
    if (isStaticDemo && initial !== 'openai_compat') {
      return 'local_cognitive';
    }
    return initial;
  });
  const [cognitionMode, setCognitionMode] = useState<CognitionMode>(
    status?.config.cognitionMode || 'hybrid'
  );
  const [fastSimulation, setFastSimulation] = useState<boolean>(
    status?.config.fastSimulation !== false
  );
  const [binaryPath, setBinaryPath] = useState(status?.config.antigravity.binaryPath || 'agy');
  const [appDataDir, setAppDataDir] = useState(status?.config.antigravity.appDataDir || '');
  const [agyModel, setAgyModel] = useState(status?.config.antigravity.model || 'gemini-4-neon');
  const [agyEffort, setAgyEffort] = useState<'low' | 'medium' | 'high'>(
    status?.config.antigravity.effort || 'medium'
  );
  const [fastSimulationModel, setFastSimulationModel] = useState<boolean>(
    Boolean(status?.config.antigravity.fastSimulationModel)
  );
  const [baseUrl, setBaseUrl] = useState(
    status?.config.openaiCompat.baseUrl || (isStaticDemo ? 'https://api.deepseek.com/v1' : 'http://127.0.0.1:11434/v1')
  );
  const [apiKey, setApiKey] = useState('');
  const [llmModel, setLlmModel] = useState(status?.config.openaiCompat.model || '');
  const [fastModel, setFastModel] = useState(status?.config.openaiCompat.fastModel || '');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(() => {
    const cur = normalizeUrlKey(status?.config.openaiCompat.baseUrl || '');
    if (!cur) return null;
    return FAST_PROVIDER_PRESETS.find((p) => normalizeUrlKey(p.baseUrl) === cur)?.id || null;
  });

  const [busy, setBusy] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    latencyMs?: number;
    model?: string;
    sample?: string;
    error?: string;
  } | null>(null);
  const [oauthUrl, setOauthUrl] = useState<string | null>(null);
  const [oauthCode, setOauthCode] = useState('');

  const acp = status?.acp;
  const discovery = status?.discovery;
  const liveServers = discovery?.servers.filter((s) => s.reachable) || [];
  const foundClis = discovery?.clis.filter((c) => c.found) || [];

  // Deduplicate base model names from live ACP availableModels (e.g. gemini-4-hydrogen-low -> gemini-4-hydrogen)
  const acpBaseModels = Array.from(
    new Map(
      (acp?.availableModels || []).map((m) => {
        const base = m.modelId.replace(/-(low|medium|high|xhigh)$/i, '');
        const cleanName = m.name.replace(/\s*\((Low|Medium|High|XHigh|Extra)\)\s*$/i, '');
        return [base, cleanName];
      })
    ).entries()
  );
  const modelChoices: Array<[string, string]> =
    acpBaseModels.length > 0
      ? acpBaseModels
      : [
          ['gemini-4-hydrogen', 'Gemini 4 Hydrogen'],
          ['gemini-3.8-flash', 'Gemini 3.8 Flash'],
          ['gemini-4-carbon', 'Gemini 4 Carbon'],
          ['gemini-4-neon', 'Gemini 4 Neon'],
          ['claude-sonnet-5-5', 'Claude Sonnet 5.5'],
          ['claude-opus-5-5', 'Claude Opus 5.5'],
        ];

  const handleRescanAll = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const updated = await api.probeProviders();
      onUpdated(updated);
      const liveCount = updated.discovery.servers.filter((s) => s.reachable).length;
      const cliCount = updated.discovery.clis.filter((c) => c.found).length;
      setFeedback(
        `扫描完成：发现 ${liveCount} 个运行中的本地模型 HTTP 服务、${cliCount} 个本机 AI CLI。当前生效引擎：${updated.effectiveEngine}`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleQuickActivateLocalModel = async (serverBaseUrl: string, modelName: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      setActiveProvider('openai_compat');
      setBaseUrl(serverBaseUrl);
      setLlmModel(modelName);
      const updated = await api.updateProviderConfig({
        activeProvider: 'openai_compat',
        cognitionMode: cognitionMode === 'local' ? 'hybrid' : cognitionMode,
        openaiCompat: { baseUrl: serverBaseUrl, apiKey: '', model: modelName },
      });
      onUpdated(updated);
      setFeedback(`已免授权直连本地大模型：${modelName} (${serverBaseUrl})！`);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickActivateCli = async (providerKind: ProviderKind, label: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      setActiveProvider(providerKind);
      const updated = await api.updateProviderConfig({
        activeProvider: providerKind,
        cognitionMode: cognitionMode === 'local' ? 'hybrid' : cognitionMode,
      });
      onUpdated(updated);
      setFeedback(`已切换至本机 ${label}（${updated.effectiveEngine}）`);
    } finally {
      setBusy(false);
    }
  };

  const activateOpenAiByok = () => {
    setActiveProvider('openai_compat');
    if (cognitionMode === 'local') {
      setCognitionMode('hybrid');
    }
  };

  const applyFastPreset = (preset: FastProviderPreset) => {
    setSelectedPresetId(preset.id);
    setBaseUrl(preset.baseUrl);
    setLlmModel(preset.defaultModel);
    setFastModel(preset.fastModel);
    activateOpenAiByok();
    setTestResult(null);
    setFeedback(
      preset.id === 'ollama'
        ? `已填入「${preset.name}」配置（主模型 ${preset.defaultModel} · 快模型 ${preset.fastModel}），本地服务无需 API Key，点击保存或实测即可。`
        : `已填入「${preset.name}」高速配置（主模型 ${preset.defaultModel} · 快模型 ${preset.fastModel}），请粘贴 API Key 后点击「实测当前大模型连通与速度」。`
    );
    window.requestAnimationFrame(() => {
      apiKeyInputRef.current?.focus();
    });
  };

  const selectedPreset =
    FAST_PROVIDER_PRESETS.find((p) => p.id === selectedPresetId) ||
    FAST_PROVIDER_PRESETS.find((p) => normalizeUrlKey(p.baseUrl) === normalizeUrlKey(baseUrl)) ||
    null;

  const buildConfigPatch = () =>
    isStaticDemo
      ? {
          activeProvider,
          cognitionMode,
          fastSimulation,
          openaiCompat: {
            baseUrl: baseUrl.trim(),
            apiKey: apiKey.trim(),
            model: llmModel.trim(),
            fastModel: fastModel.trim() || undefined,
          },
        }
      : {
          activeProvider,
          cognitionMode,
          fastSimulation,
          antigravity: {
            binaryPath,
            appDataDir,
            model: agyModel,
            effort: agyEffort,
            sandbox: true,
            fastSimulationModel,
          },
          openaiCompat: {
            baseUrl: baseUrl.trim(),
            apiKey: apiKey.trim(),
            model: llmModel.trim(),
            fastModel: fastModel.trim() || undefined,
          },
        };

  const handleSave = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const updated = await api.updateProviderConfig(buildConfigPatch());
      onUpdated(updated);
      setFeedback(`已保存并应用配置：${updated.effectiveEngine}`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLaunchLogin = async (methodId: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.authenticateAcp(methodId);
      onUpdated(res.status);
      if (res.authUrl) {
        setOauthUrl(res.authUrl);
      }
      setFeedback(res.message);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitOauthCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oauthCode.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.submitAcpLoginCode(oauthCode.trim());
      onUpdated(res.status);
      setFeedback(res.message);
      if (res.ok) {
        setOauthUrl(null);
        setOauthCode('');
        setActiveProvider('antigravity_acp');
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleOpenTerminalLogin = async () => {
    setBusy(true);
    try {
      const res = await api.launchAcpTerminalLogin();
      onUpdated(res.status);
      setFeedback(res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleTestLiveAi = async () => {
    setTestingAi(true);
    setTestResult(null);
    setFeedback('正在向当前大模型发送实测探针，请稍候（约 2–6 秒）…');
    try {
      // Save current model/effort/fastModel first so the test runs against the selected model!
      const updated = await api.updateProviderConfig(buildConfigPatch());
      onUpdated(updated);
      const res = await api.testProvider();
      const latencyMs = Math.round(res.latencyMs);
      setTestResult({
        ok: true,
        latencyMs,
        model: res.model,
        sample: res.sample,
      });
      setFeedback(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setTestResult({
        ok: false,
        error: msg,
      });
      setFeedback(null);
    } finally {
      setTestingAi(false);
    }
  };

  const renderFastPresetGrid = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <span
          style={{
            fontSize: 12,
            color: '#F3D28B',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <Zap size={13} color="#E8BE76" />
          一键填入高速平价真模型（~3–6 秒/步）
        </span>
        <span style={{ fontSize: 10.8, color: '#8F9BB0' }}>
          点选即自动填入 Base URL、主模型与幕间快模型并定位 API Key
        </span>
      </div>

      <div
        data-testid="fast-provider-preset-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 7,
        }}
      >
        {FAST_PROVIDER_PRESETS.map((preset) => {
          const isSelected = selectedPreset?.id === preset.id;
          return (
            <div
              key={preset.id}
              role="button"
              tabIndex={0}
              data-testid={`fast-preset-${preset.id}`}
              onClick={() => applyFastPreset(preset)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  applyFastPreset(preset);
                }
              }}
              style={{
                padding: '8px 10px',
                borderRadius: 9,
                cursor: 'pointer',
                background: isSelected
                  ? 'linear-gradient(145deg, rgba(212, 163, 89, 0.2), rgba(16, 22, 34, 0.92))'
                  : 'rgba(10, 14, 22, 0.72)',
                border: `1px solid ${isSelected ? '#E8BE76' : 'rgba(232, 223, 200, 0.14)'}`,
                boxShadow: isSelected ? '0 0 0 1px rgba(232, 190, 118, 0.28)' : 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
                transition: 'border-color 0.15s ease, background 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <strong style={{ fontSize: 12.2, color: isSelected ? '#FAF3E3' : '#E3EAF5' }}>
                  {preset.name}
                </strong>
                {preset.recommended && (
                  <span
                    className="pill"
                    style={{
                      fontSize: 9.8,
                      padding: '1px 6px',
                      borderColor: 'rgba(232, 190, 118, 0.55)',
                      background: 'rgba(212, 163, 89, 0.16)',
                      color: '#F3D28B',
                    }}
                  >
                    推荐
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                <span
                  className="pill mono"
                  style={{
                    fontSize: 9.8,
                    padding: '1px 6px',
                    borderColor: 'rgba(75, 163, 155, 0.45)',
                    background: 'rgba(75, 163, 155, 0.12)',
                    color: '#9BE3DC',
                  }}
                >
                  {preset.speedLabel}
                </span>
                <span
                  className="pill"
                  style={{
                    fontSize: 9.8,
                    padding: '1px 6px',
                    borderColor: 'rgba(212, 163, 89, 0.38)',
                    background: 'rgba(212, 163, 89, 0.1)',
                    color: '#EED29A',
                  }}
                >
                  {preset.costLabel}
                </span>
                <span
                  className="pill"
                  style={{
                    fontSize: 9.8,
                    padding: '1px 6px',
                    borderColor: preset.browserDirectCors
                      ? 'rgba(75, 163, 155, 0.38)'
                      : 'rgba(224, 90, 71, 0.38)',
                    color: preset.browserDirectCors ? '#8EE0D8' : '#FFB0A3',
                  }}
                >
                  {preset.browserDirectCors ? '浏览器直连' : '仅本地后端'}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  fontSize: 10.4,
                  color: '#8F9BB0',
                }}
              >
                <span
                  className="mono"
                  style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                  title={`${preset.defaultModel}${preset.fastModel !== preset.defaultModel ? ` / 快: ${preset.fastModel}` : ''}`}
                >
                  {preset.defaultModel}
                </span>
                <a
                  href={preset.docsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    color: '#E8BE76',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    flexShrink: 0,
                  }}
                >
                  <span>获取 Key</span>
                  <ExternalLink size={10} />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {selectedPreset?.freeTierNote && (
        <div
          style={{
            fontSize: 11,
            color: '#C7D3E5',
            padding: '6px 9px',
            borderRadius: 7,
            background: 'rgba(212, 163, 89, 0.08)',
            border: '1px solid rgba(212, 163, 89, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Sparkles size={12} color="#E8BE76" style={{ flexShrink: 0 }} />
          <span>
            <strong style={{ color: '#F5E4BE' }}>{selectedPreset.name}：</strong>
            {selectedPreset.freeTierNote}
          </span>
        </div>
      )}
    </div>
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 'min(800px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            {isStaticDemo ? <Globe size={18} color="#4BA39B" /> : <Cpu size={18} color="#E8BE76" />}
            <div>
              <div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>
                {isStaticDemo ? '浏览器认知引擎 & 自定义大模型 API' : '本地大模型自动探测 & 认知引擎配置'}
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA4B5' }}>
                当前生效：{status?.effectiveEngine || (isStaticDemo ? '内置零延迟本地因果引擎' : '检测中…')}
              </div>
            </div>
          </div>
          <button className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          {isStaticDemo ? (
            /* 1. Static Browser Demo Mode Banner (GitHub Pages) */
            <div
              className="section-card"
              data-testid="static-demo-banner"
              style={{
                borderColor: 'rgba(75, 163, 155, 0.48)',
                background: 'linear-gradient(135deg, rgba(75,163,155,0.12), rgba(14,19,28,0.9))',
              }}
            >
              <div className="section-title" style={{ color: '#8EE0D8', marginBottom: 8 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Globe size={13} />
                  GitHub Pages 在线纯前端体验模式
                </span>
                <span
                  className="pill"
                  style={{
                    borderColor: 'rgba(75, 163, 155, 0.5)',
                    color: '#9BE3DC',
                    background: 'rgba(75, 163, 155, 0.12)',
                    fontSize: 10.5,
                  }}
                >
                  纯浏览器运行 · 零中转服务器
                </span>
              </div>

              <ul
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  fontSize: 12,
                  color: '#D7E0EE',
                  lineHeight: 1.55,
                }}
              >
                <li>
                  默认已启用<strong style={{ color: '#F5ECDA' }}>内置零延迟本地因果引擎</strong>
                  ，无需配置即可直接完整畅玩全部 5 座沙盘世界（进度与存档保存在当前浏览器中）。
                </li>
                <li>
                  也支持直接在下方填写你自己的 <strong style={{ color: '#F5ECDA' }}>OpenAI 兼容 API</strong>
                  （如 DeepSeek / OpenRouter / Gemini / 硅基流动，密钥仅保存在你当前浏览器的{' '}
                  <code className="mono">localStorage</code>，绝不上传至任何中转服务器）升级为实时大模型对话。
                </li>
                <li>
                  如需连接本机 <strong style={{ color: '#F5ECDA' }}>Antigravity ACP</strong> 或{' '}
                  <strong style={{ color: '#F5ECDA' }}>Ollama</strong> 零费用运行，可{' '}
                  <a
                    href="https://github.com/BeHalcyon/worldloom"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#E8BE76', textDecoration: 'underline', textUnderlineOffset: 2 }}
                  >
                    Clone GitHub 仓库
                  </a>{' '}
                  在本地 30 秒启动。
                </li>
              </ul>
            </div>
          ) : (
            /* 1. Local LLM & CLI Auto-Discovery Radar (ZERO AUTH!) */
            <div
              className="section-card"
              style={{
                borderColor: 'rgba(75, 163, 155, 0.45)',
                background: 'linear-gradient(135deg, rgba(75,163,155,0.08), rgba(14,19,28,0.88))',
              }}
            >
              <div className="section-title" style={{ color: '#8EE0D8' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Radar size={13} />
                  本机模型 & AI CLI 自动探测雷达（免额外授权优先）
                </span>
                <button className="btn btn-sm btn-teal" onClick={handleRescanAll} disabled={busy}>
                  <RefreshCw size={11} />
                  重新扫描本机
                </button>
              </div>

              {/* Detected Local HTTP Servers (Ollama / LM Studio / llama.cpp / vLLM) */}
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 11.5, color: '#C2CCE0', fontWeight: 600, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Server size={12} color="#4BA39B" />
                  本地离线大模型服务（Ollama :11434 / LM Studio :1234 / llama.cpp :8080 / vLLM :8000）
                </div>
                {liveServers.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {liveServers.map((srv) => (
                      <div
                        key={srv.id}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: 'rgba(10, 14, 20, 0.72)',
                          border: '1px solid rgba(75, 163, 155, 0.4)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div>
                          <strong style={{ fontSize: 12, color: '#8EE0D8', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <CheckCircle2 size={12} color="#4BA39B" />
                            {srv.name}
                          </strong>
                          <span className="mono" style={{ fontSize: 10.5, color: '#8F9BB0', marginLeft: 8 }}>
                            {srv.baseUrl} · 免授权直连
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          {srv.models.slice(0, 5).map((m) => (
                            <button
                              key={m}
                              className="btn btn-sm btn-primary"
                              disabled={busy}
                              onClick={() => handleQuickActivateLocalModel(srv.baseUrl, m)}
                            >
                              一键启用 {m}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      fontSize: 11.3,
                      color: '#9BA4B5',
                      padding: '7px 10px',
                      borderRadius: 8,
                      background: 'rgba(10, 14, 20, 0.55)',
                      lineHeight: 1.5,
                    }}
                  >
                    当前本机未检测到正在运行的 Ollama / LM Studio / llama.cpp 服务。只要你在本机启动 Ollama（<code className="mono">ollama serve</code>）或 LM Studio Local Server，点击「重新扫描本机」即可<strong>免登录、免 API Key 自动接入</strong>！
                  </div>
                )}
              </div>

              {/* Detected Local AI CLIs */}
              <div>
                <div style={{ fontSize: 11.5, color: '#C2CCE0', fontWeight: 600, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Terminal size={12} color="#E8BE76" />
                  已探测到的本机 AI CLI 工具（无需反复注册）
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 7 }}>
                  {foundClis.map((cli) => {
                    const isActive = cli.providerKind && activeProvider === cli.providerKind;
                    return (
                      <div
                        key={cli.id}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: isActive ? 'rgba(212,163,89,0.14)' : 'rgba(10, 14, 20, 0.65)',
                          border: `1px solid ${isActive ? '#E8BE76' : 'var(--border-subtle)'}`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ fontSize: 12, color: '#EDE5D2' }}>{cli.name}</strong>
                          {cli.providerKind && (
                            <button
                              className={`btn btn-sm ${isActive ? 'btn-primary' : ''}`}
                              style={{ padding: '2px 8px', fontSize: 10.5 }}
                              disabled={busy}
                              onClick={() => handleQuickActivateCli(cli.providerKind!, cli.name)}
                            >
                              {isActive ? '当前使用' : '切换'}
                            </button>
                          )}
                        </div>
                        <div style={{ fontSize: 10.5, color: '#8F9BB0', lineHeight: 1.4 }}>{cli.note}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Honest explanation of why independent agy acp doesn't steal host T3 credentials */}
              <div
                style={{
                  marginTop: 9,
                  padding: '7px 10px',
                  borderRadius: 7,
                  background: 'rgba(212, 163, 89, 0.08)',
                  border: '1px solid rgba(212, 163, 89, 0.28)',
                  fontSize: 11.2,
                  color: '#DFC99B',
                  lineHeight: 1.5,
                }}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Lightbulb size={13} color="#E8BE76" />
                  为什么内置引擎无需授权就能直接玩，而 Antigravity ACP 需要独立登录？
                </strong>
                <br />
                1. <strong>零授权即开即玩</strong>：当前内置的 <strong>本地 BDI-OCEAN 因果认知引擎</strong> 已默认启用（含 48 角色专属语态、防重复、多轮记忆与谎言检测），<strong>完全不需要任何授权或 API Key</strong>。<br />
                2. 若需外接真实大模型：本机若已登录 <code className="mono">claude</code> / <code className="mono">codex</code> CLI 或启动 Ollama / LM Studio，可在上方一键免额外授权直连；而独立 <code className="mono">agy acp</code> 进程出于安全沙箱隔离不会私自读取 T3 Code 内部凭据，需填自己的 <code className="mono">--app-data-dir</code> 或在终端执行一次 <code className="mono">agy acp --login</code>。
              </div>
            </div>
          )}

          {/* 2. Dual-Process Mode & Dual-Speed Simulation Control */}
          <div className="section-card">
            <div className="section-title">认知调度模式与双速提速</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 10 }}>
              {(
                isStaticDemo
                  ? ([
                      { id: 'local', icon: Zap, title: '仅内置本地引擎', desc: '0 延迟、0 配置、0 费用，完整支持因果链、对峙、托梦与多结局' },
                      { id: 'hybrid', icon: Brain, title: '混合双系统（推荐）', desc: '日常演化走快调度，关键对话与深度思考走你配置的大模型 API' },
                      { id: 'full_ai', icon: Sparkles, title: '全量自定义大模型', desc: '每刻高活跃角色优先调用下方填写的 OpenAI 兼容 API 进行实时推理' },
                    ] as const)
                  : ([
                      { id: 'local', icon: Zap, title: '仅内置本地引擎', desc: '0 延迟、0 授权、0 费用，完整支持因果链、对峙、托梦与多结局' },
                      { id: 'hybrid', icon: Brain, title: '混合双系统（推荐）', desc: '快节奏演化与关键深度思考均衡调度，响应流畅兼顾深度' },
                      { id: 'full_ai', icon: Sparkles, title: '全量外部大模型', desc: '每刻高活跃角色全量调用选定的本地模型 / API / CLI 实时推理' },
                    ] as const)
              ).map((m) => {
                const ModeIcon = m.icon;
                return (
                  <div
                    key={m.id}
                    onClick={() => setCognitionMode(m.id)}
                    style={{
                      padding: '9px 10px',
                      borderRadius: 8,
                      cursor: 'pointer',
                      background: cognitionMode === m.id ? 'rgba(212,163,89,0.14)' : 'rgba(10,14,20,0.65)',
                      border: `1px solid ${cognitionMode === m.id ? '#E8BE76' : 'var(--border-subtle)'}`,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 12,
                        marginBottom: 3,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                        color: cognitionMode === m.id ? '#FAF3E3' : '#DDE5F2',
                      }}
                    >
                      <ModeIcon size={13} color={cognitionMode === m.id ? '#E8BE76' : '#8EE0D8'} />
                      {m.title}
                    </div>
                    <div style={{ fontSize: 10.8, color: '#9BA4B5', lineHeight: 1.45 }}>{m.desc}</div>
                  </div>
                );
              })}
            </div>

            {/* Prominent Dual-Speed Fast Simulation Toggle */}
            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 9,
                padding: '9px 11px',
                borderRadius: 9,
                cursor: 'pointer',
                background: fastSimulation
                  ? 'linear-gradient(120deg, rgba(75, 163, 155, 0.14), rgba(212, 163, 89, 0.08))'
                  : 'rgba(10, 14, 22, 0.65)',
                border: `1px solid ${
                  fastSimulation ? 'rgba(75, 163, 155, 0.5)' : 'var(--border-subtle)'
                }`,
              }}
            >
              <input
                type="checkbox"
                checked={fastSimulation}
                onChange={(e) => setFastSimulation(e.target.checked)}
                data-testid="provider-fast-sim-toggle"
                style={{ marginTop: 3, accentColor: '#4BA39B', cursor: 'pointer' }}
              />
              <div style={{ fontSize: 11.6, lineHeight: 1.5, color: '#EDE5D2' }}>
                <div
                  style={{
                    fontWeight: 700,
                    color: fastSimulation ? '#9BE3DC' : '#D4DFEE',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Gauge size={13} color={fastSimulation ? '#4BA39B' : '#9BA4B5'} />
                  极速幕间调度（后台幕自动用快模型/低思考提速 3 倍，私聊与圆桌保持深度模型）
                </div>
                <div style={{ color: '#9BA6B8', fontSize: 10.8, marginTop: 2 }}>
                  {fastSimulation
                    ? '已开启（推荐）：后台幕间推演并行调用快模型/低思考（约 3–10 秒/幕），1v1 私聊、多人对质、终局判词与小说成书保持主深度模型。'
                    : '已关闭：后台幕间推演与所有互动统一使用主模型与主思考深度（单幕耗时更长）。'}
                </div>
              </div>
            </label>
          </div>

          {/* 3. Fine-Grained Provider Tabs */}
          {isStaticDemo ? (
            <div className="section-card">
              <div className="section-title">引擎选择 & OpenAI 兼容 API (BYOK)</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${activeProvider === 'local_cognitive' ? 'btn-primary' : ''}`}
                  onClick={() => setActiveProvider('local_cognitive')}
                >
                  <Zap size={12} />
                  内置本地因果引擎（默认免配）
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${activeProvider === 'openai_compat' ? 'btn-primary' : ''}`}
                  onClick={activateOpenAiByok}
                >
                  <KeyRound size={12} />
                  自定义 OpenAI 兼容 API (BYOK)
                </button>
              </div>

              {activeProvider === 'local_cognitive' && (
                <div
                  style={{
                    fontSize: 11.8,
                    color: '#A5E9E2',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'rgba(75, 163, 155, 0.08)',
                    border: '1px solid rgba(75, 163, 155, 0.28)',
                    marginBottom: 10,
                  }}
                >
                  <Zap size={14} color="#4BA39B" style={{ flexShrink: 0 }} />
                  <span>
                    当前选用内置零延迟本地因果引擎，无需 API Key 即可直接畅玩；点选下方任意一家高速平价真模型预设并填入 Key 即可 10 秒升级。
                  </span>
                </div>
              )}

              <div
                style={{
                  padding: '11px 12px',
                  borderRadius: 9,
                  background: 'rgba(10, 14, 20, 0.62)',
                  border: `1px solid ${activeProvider === 'openai_compat' ? 'rgba(212, 163, 89, 0.48)' : 'var(--border-subtle)'}`,
                  opacity: activeProvider === 'openai_compat' ? 1 : 0.94,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 11,
                }}
              >
                {renderFastPresetGrid()}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', fontSize: 11, color: '#A4AEC0', marginBottom: 4 }}>
                      API Base URL（支持 DeepSeek / 硅基流动 / Gemini / 智谱 / OpenRouter 等 OpenAI 兼容接口）
                    </label>
                    <input
                      className="input mono"
                      data-testid="provider-base-url-input"
                      value={baseUrl}
                      onChange={(e) => {
                        setBaseUrl(e.target.value);
                        setSelectedPresetId(null);
                        activateOpenAiByok();
                      }}
                      placeholder="https://api.deepseek.com/v1"
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', fontSize: 11, color: '#A4AEC0', marginBottom: 4 }}>
                      <KeyRound size={11} style={{ marginRight: 4 }} />
                      API Key（仅存于本机浏览器 localStorage，绝不上传至任何中转服务器）
                    </label>
                    <input
                      ref={apiKeyInputRef}
                      className="input mono"
                      data-testid="provider-api-key-input"
                      type="password"
                      value={apiKey}
                      onChange={(e) => {
                        setApiKey(e.target.value);
                        activateOpenAiByok();
                      }}
                      placeholder={
                        status?.config.openaiCompat.hasApiKey
                          ? '已保存在浏览器 localStorage（留空则沿用原密钥）'
                          : selectedPreset
                            ? `粘贴你的 ${selectedPreset.apiKeyHint} 密钥`
                            : '粘贴你的 sk-... 密钥'
                      }
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, color: '#A4AEC0', marginBottom: 4 }}>
                      主模型名称（私聊 / 圆桌 / 小说）
                    </label>
                    <input
                      className="input mono"
                      data-testid="provider-model-input"
                      value={llmModel}
                      onChange={(e) => {
                        setLlmModel(e.target.value);
                        activateOpenAiByok();
                      }}
                      placeholder="如 deepseek-chat / gemini-2.5-flash"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, color: '#A4AEC0', marginBottom: 4 }}>
                      <Layers size={11} style={{ marginRight: 4 }} />
                      幕间推演快模型（留空则同主模型）
                    </label>
                    <input
                      className="input mono"
                      data-testid="provider-fast-model-input"
                      value={fastModel}
                      onChange={(e) => {
                        setFastModel(e.target.value);
                        activateOpenAiByok();
                      }}
                      placeholder="如 deepseek-chat / Qwen/Qwen2.5-72B-Instruct"
                    />
                  </div>
                </div>

                <div style={{ fontSize: 10.8, color: '#8F9BB0', lineHeight: 1.45 }}>
                  说明：请求由浏览器直接发往上述地址（推荐标注「浏览器直连」的服务商）；若未填密钥或网络超时，将自动无感回落至内置本地因果引擎。
                </div>
              </div>
            </div>
          ) : (
            <div className="section-card">
              <div className="section-title">后端驱动详细配置</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                {(
                  [
                    { id: 'local_cognitive', label: '内置本地认知引擎' },
                    { id: 'openai_compat', label: '高速平价 API / Ollama (BYOK)' },
                    { id: 'claude_cli', label: 'Claude Code CLI' },
                    { id: 'codex_cli', label: 'Codex CLI' },
                    { id: 'antigravity_acp', label: 'Antigravity ACP' },
                    { id: 'antigravity_cli', label: 'Antigravity CLI' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`btn btn-sm ${activeProvider === p.id ? 'btn-primary' : ''}`}
                    onClick={() => setActiveProvider(p.id)}
                  >
                    {p.id === 'local_cognitive' && <Zap size={12} />}
                    {p.id === 'openai_compat' && <KeyRound size={12} />}
                    {p.label}
                  </button>
                ))}
              </div>

              {activeProvider === 'local_cognitive' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                  <div style={{ fontSize: 12, color: '#A4AEC0', display: 'flex', alignItems: 'center', gap: 8, padding: '6px 2px' }}>
                    <Zap size={15} color="#4BA39B" style={{ flexShrink: 0 }} />
                    内置本地 BDI-OCEAN 因果认知引擎无需任何外部网络与登录授权，开箱即玩；若想 10 秒接入真实大模型，可直接点选下方任一高速平价预设：
                  </div>
                  {renderFastPresetGrid()}
                </div>
              )}

              {(activeProvider === 'claude_cli' || activeProvider === 'codex_cli') && (
                <div style={{ fontSize: 12, color: '#C2CCE0', padding: '6px 2px', lineHeight: 1.55 }}>
                  将直接以纯文字只读模式调用本机已安装的 <code className="mono">{activeProvider === 'claude_cli' ? 'claude -p' : 'codex exec --sandbox read-only'}</code>，直接复用你终端里已有的登录状态，无需在网页里再输密钥；若超时或未登录则自动无感回落到本地引擎。
                </div>
              )}

              {(activeProvider === 'antigravity_acp' || activeProvider === 'antigravity_cli') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  <div
                    style={{
                      padding: '9px 11px',
                      borderRadius: 8,
                      background: 'rgba(10, 14, 20, 0.72)',
                      border: `1px solid ${acp?.authenticated ? 'rgba(75,163,155,0.55)' : 'var(--border-subtle)'}`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12 }}>
                        {acp?.authenticated ? <CheckCircle2 size={15} color="#4BA39B" /> : <ShieldCheck size={15} color="#D4A359" />}
                        <span>
                          {acp?.connected
                            ? `${acp.agentName} v${acp.agentVersion}${acp.tierName ? ` (${acp.tierName})` : ''} · ${
                                acp.authenticated
                                  ? `已登录就绪 · 当前 ${acp.currentModelId || `${agyModel}-${agyEffort}`}`
                                  : '独立 CLI 目录未登录（可选）'
                              }`
                            : '未连接 agy acp'}
                        </span>
                      </div>
                    {acp?.connected && !acp?.authenticated && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-sm btn-primary"
                          disabled={busy}
                          onClick={() => handleLaunchLogin('oauth-personal')}
                        >
                          <LogIn size={12} />
                          获取 Google 授权链接
                        </button>
                        <button
                          className="btn btn-sm btn-teal"
                          disabled={busy}
                          onClick={handleOpenTerminalLogin}
                        >
                          <Terminal size={12} />
                          弹出 CMD 窗口登录
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Surface recent ACP error transparently so users are never left guessing */}
                  {acp?.lastError && (
                    <div
                      data-testid="acp-last-error"
                      style={{
                        padding: '8px 11px',
                        borderRadius: 8,
                        background: 'rgba(224, 90, 71, 0.12)',
                        border: '1px solid rgba(224, 90, 71, 0.45)',
                        color: '#FFB4A8',
                        fontSize: 11.5,
                        lineHeight: 1.5,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 7,
                      }}
                    >
                      <AlertTriangle size={14} color="#FF8E7E" style={{ flexShrink: 0, marginTop: 1 }} />
                      <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                        <strong style={{ color: '#FFD2CA' }}>最近一次 ACP 异常记录：</strong>
                        {acp.lastError}
                      </div>
                    </div>
                  )}

                  {/* Live Interactive 2-Step OAuth Code Bridge */}
                  {oauthUrl && (
                    <div
                      style={{
                        padding: '11px 12px',
                        borderRadius: 9,
                        background: 'rgba(212, 163, 89, 0.1)',
                        border: '1px solid rgba(212, 163, 89, 0.5)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#F5ECDA' }}>
                        第 1 步：点击下方按钮在浏览器完成 Google 登录授权
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <a
                          href={oauthUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-primary"
                          style={{ textDecoration: 'none' }}
                        >
                          <ExternalLink size={12} />
                          打开 Google 官方授权页
                        </a>
                        <span className="mono" style={{ fontSize: 10, color: '#A4AEC0', wordBreak: 'break-all' }}>
                          {oauthUrl.slice(0, 72)}…
                        </span>
                      </div>

                      <div style={{ fontSize: 12, fontWeight: 700, color: '#F5ECDA', marginTop: 2 }}>
                        第 2 步：把回调页面显示的授权码（或完整网址）粘贴到下方并提交
                      </div>
                      <form onSubmit={handleSubmitOauthCode} style={{ display: 'flex', gap: 7 }}>
                        <input
                          className="input mono"
                          value={oauthCode}
                          onChange={(e) => setOauthCode(e.target.value)}
                          placeholder="粘贴 Google 返回的授权码或完整回调 URL…"
                          style={{ flex: 1 }}
                        />
                        <button
                          className="btn btn-sm btn-teal"
                          type="submit"
                          disabled={busy || !oauthCode.trim()}
                        >
                          提交完成登录
                        </button>
                      </form>
                    </div>
                  )}

                  {/* Model & Thinking Effort Selector (just like T3 Code!) */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 9 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#E8BE76', marginBottom: 4, fontWeight: 600 }}>
                        选择 Antigravity 推演模型（已从 ACP 动态拉取 {modelChoices.length} 款）
                      </label>
                      <select
                        className="select"
                        value={agyModel}
                        onChange={(e) => setAgyModel(e.target.value)}
                      >
                        {modelChoices.map(([id, name]) => (
                          <option key={id} value={id}>
                            {formatAcpModelOptionLabel(id, name)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#E8BE76', marginBottom: 4, fontWeight: 600 }}>
                        思考深度 (Thinking Level)
                      </label>
                      <select
                        className="select"
                        value={agyEffort}
                        onChange={(e) => setAgyEffort(e.target.value as 'low' | 'medium' | 'high')}
                      >
                        <option value="low">快速 (Low) — 极速流畅（约 2–4 秒/轮，连续对话最稳）</option>
                        <option value="medium">均衡 (Medium) — 均衡推理（约 5–9 秒/轮）</option>
                        <option value="high">深度 (High) — 深度思考（较慢，适合复杂访谈/先知报告）</option>
                      </select>
                    </div>
                  </div>

                  {/* Optional user-controlled toggle for fast sidekick model during background simulation */}
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 9,
                      padding: '8px 11px',
                      borderRadius: 8,
                      cursor: 'pointer',
                      background: fastSimulationModel
                        ? 'rgba(75, 163, 155, 0.12)'
                        : 'rgba(212, 163, 89, 0.08)',
                      border: `1px solid ${
                        fastSimulationModel ? 'rgba(75, 163, 155, 0.45)' : 'rgba(212, 163, 89, 0.32)'
                      }`,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={fastSimulationModel}
                      onChange={(e) => setFastSimulationModel(e.target.checked)}
                      data-testid="fast-sim-model-toggle"
                      style={{ marginTop: 3, accentColor: '#4BA39B', cursor: 'pointer' }}
                    />
                    <div style={{ fontSize: 11.4, lineHeight: 1.5, color: '#E8DEC8' }}>
                      <div style={{ fontWeight: 700, color: fastSimulationModel ? '#96ECE3' : '#F2D28E' }}>
                        后台推演启用极速小模型分流（默认关闭）
                      </div>
                      <div style={{ color: '#A5B2C6', fontSize: 10.9, marginTop: 2 }}>
                        {fastSimulationModel
                          ? '已开启：玩家对话/多人对质用主模型，每幕后台自主推演改借用 gemini-4-hydrogen / flash（速度更快，但复杂权谋深度可能略降）。'
                          : `当前关闭（推荐）：对话、多人对质、每幕自主推演与世界导演全部统一使用主模型（${agyModel} · ${agyEffort}），确保剧情推演连贯不走偏。`}
                      </div>
                    </div>
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#A4AEC0', marginBottom: 4 }}>agy 路径</label>
                      <input className="input mono" value={binaryPath} onChange={(e) => setBinaryPath(e.target.value)} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#A4AEC0', marginBottom: 4 }}>
                        --app-data-dir（可选，指向已登录目录）
                      </label>
                      <input
                        className="input mono"
                        value={appDataDir}
                        onChange={(e) => setAppDataDir(e.target.value)}
                        placeholder="留空使用默认 antigravity-cli"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeProvider === 'openai_compat' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                  {renderFastPresetGrid()}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ display: 'block', fontSize: 11, color: '#A4AEC0', marginBottom: 4 }}>
                        API Base URL（支持 DeepSeek / 硅基流动 / Gemini / 智谱 / OpenRouter / 本地 Ollama）
                      </label>
                      <input
                        className="input mono"
                        data-testid="provider-base-url-input"
                        value={baseUrl}
                        onChange={(e) => {
                          setBaseUrl(e.target.value);
                          setSelectedPresetId(null);
                        }}
                      />
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ display: 'block', fontSize: 11, color: '#A4AEC0', marginBottom: 4 }}>
                        <KeyRound size={11} style={{ marginRight: 4 }} />
                        API Key（本地 Ollama / LM Studio 可留空）
                      </label>
                      <input
                        ref={apiKeyInputRef}
                        className="input mono"
                        data-testid="provider-api-key-input"
                        type="password"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={
                          status?.config.openaiCompat.hasApiKey
                            ? '已保存在本机配置（留空则沿用原密钥）'
                            : selectedPreset
                              ? selectedPreset.apiKeyHint
                              : '粘贴 API Key（本地 Ollama 无需填写）'
                        }
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#A4AEC0', marginBottom: 4 }}>
                        主模型名称（私聊 / 圆桌 / 小说）
                      </label>
                      <input
                        className="input mono"
                        data-testid="provider-model-input"
                        value={llmModel}
                        onChange={(e) => setLlmModel(e.target.value)}
                        placeholder="如 deepseek-chat / qwen2.5:14b"
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, color: '#A4AEC0', marginBottom: 4 }}>
                        <Layers size={11} style={{ marginRight: 4 }} />
                        幕间推演快模型（留空则同主模型）
                      </label>
                      <input
                        className="input mono"
                        data-testid="provider-fast-model-input"
                        value={fastModel}
                        onChange={(e) => setFastModel(e.target.value)}
                        placeholder="如 deepseek-chat / Qwen/Qwen2.5-72B-Instruct"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Enhanced Test-Connection Result Banner */}
          {testResult && (
            <div
              data-testid="provider-test-result"
              style={{
                padding: '10px 12px',
                borderRadius: 9,
                background: testResult.ok ? 'rgba(75, 163, 155, 0.14)' : 'rgba(224, 90, 71, 0.13)',
                border: `1px solid ${testResult.ok ? 'rgba(75, 163, 155, 0.55)' : 'rgba(224, 90, 71, 0.5)'}`,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 9,
              }}
            >
              {testResult.ok ? (
                <CheckCircle2 size={16} color="#4BA39B" style={{ flexShrink: 0, marginTop: 1 }} />
              ) : (
                <AlertTriangle size={16} color="#FF8E7E" style={{ flexShrink: 0, marginTop: 1 }} />
              )}
              <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {testResult.ok ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong className="mono" style={{ fontSize: 12.5, color: '#9BE3DC' }}>
                        连通成功 · 耗时 {testResult.latencyMs}ms
                        {typeof testResult.latencyMs === 'number' && testResult.latencyMs >= 1000
                          ? ` (${(testResult.latencyMs / 1000).toFixed(2)}s)`
                          : ''}
                      </strong>
                      {testResult.model && (
                        <span
                          className="pill mono"
                          style={{
                            fontSize: 10.2,
                            borderColor: 'rgba(75, 163, 155, 0.45)',
                            color: '#D9F7F3',
                          }}
                        >
                          {testResult.model}
                        </span>
                      )}
                    </div>
                    {testResult.sample && (
                      <div style={{ fontSize: 11.6, color: '#DCE9E7', lineHeight: 1.5 }}>
                        实测回复：「{testResult.sample}」
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <strong style={{ fontSize: 12.4, color: '#FFD2CA' }}>连通失败 · 诊断与排查建议</strong>
                    <div style={{ fontSize: 11.6, color: '#FFB8AC', lineHeight: 1.55, overflowWrap: 'anywhere' }}>
                      {testResult.error}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {feedback && (
            <div
              style={{
                padding: '8px 11px',
                borderRadius: 8,
                background: 'rgba(75, 163, 155, 0.12)',
                border: '1px solid rgba(75, 163, 155, 0.4)',
                fontSize: 12,
                color: '#A5E9E2',
              }}
            >
              {feedback}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 9 }}>
            <button className="btn btn-teal" onClick={handleTestLiveAi} disabled={busy || testingAi}>
              <Zap size={13} />
              {testingAi ? '正在实测大模型响应…' : '实测当前大模型连通与速度'}
            </button>
            <div style={{ display: 'flex', gap: 9 }}>
              <button className="btn" onClick={onClose}>
                关闭
              </button>
              <button className="btn btn-primary" onClick={handleSave} disabled={busy || testingAi}>
                <Sparkles size={13} />
                保存并应用
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
