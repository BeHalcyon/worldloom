/// <reference types="vite/client" />
import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Cpu,
  Flame,
  FolderOpen,
  GitBranch,
  History,
  Loader2,
  MessageSquare,
  Play,
  Scale,
  ScrollText,
  Sparkles,
  SplitSquareHorizontal,
  User,
  Users,
  Wand2,
  Zap,
} from 'lucide-react';
import type {
  CheckpointForkPayload,
  DominantMood,
  PlayableRoleOption,
  ProviderStatusResponse,
} from '@worldloom/shared';
import type { SavedWorldItem, ScenarioCardInfo } from '../api/client.js';
import { SCENARIO_CAST_PREVIEW, SCENARIO_COVER_ART } from '../art/characterArt.js';
import { DEFAULT_ACT5_FORK_CHECKPOINT, FEATURED_REPLAY_RUNS } from '../data/featuredReplays.js';
import { SCENARIO_GUIDES } from '../data/scenarioGuides.js';
import { CharacterPortrait } from './CharacterPortrait.js';

const HARD_LEDGER_SCENARIO_IDS = new Set(['ming_silk_reform', 'celebrity_scandal', 'layoff_eve']);

interface CastPreviewLike {
  id: string;
  name: string;
  role: string;
  avatarColor?: string;
  avatarSeed?: number;
  dominantMood?: DominantMood;
  mood?: DominantMood;
  factionColor?: string;
}

type ScenarioCardWithMeta = ScenarioCardInfo & {
  castPreview?: CastPreviewLike[];
  isQuickStarter?: boolean;
  maxTicks?: number;
  playableRoles?: PlayableRoleOption[];
};

interface Props {
  scenarios: ScenarioCardWithMeta[];
  savedWorlds: SavedWorldItem[];
  providerStatus: ProviderStatusResponse | null;
  loadingScenarioId: string | null;
  onStartScenario: (scenarioId: string) => void;
  onResumeWorld: (worldId: string) => void;
  onOpenSaveArchive: () => void;
  onOpenWorldForge: () => void;
  onOpenProviderSettings: () => void;
  onOpenReplayGallery?: (opts?: { tab?: 'runs' | 'contrast' | 'novel'; runId?: string }) => void;
  onForkReplayCheckpoint?: (payload: CheckpointForkPayload) => Promise<void>;
}

const THEME_LABELS: Record<string, string> = {
  corporate: '都市博弈 · 暗流汹涌',
  frostpunk: '极寒废土 · 生存政治',
  coastal: '海湾小镇 · 舆论风暴',
  changan: '盛唐市井 · 粮价博弈',
};

const SCENARIO_TAG_OVERRIDE: Record<string, string> = {
  ming_silk_reform: '历史制度推演 · 嘉靖四十年',
  palace_tea: '深宫权谋 · 凤仪宫三日',
  celebrity_scandal: '娱乐圈公关 · 热搜暗战',
  chibi_eve: '历史推演 · 建安十三年',
  changan_grain: '盛唐市井 · 粮价博弈',
};

function formatRolePillLabel(role: PlayableRoleOption): string {
  if (role.mode === 'god') {
    return role.roleName;
  }
  return role.roleName.startsWith('扮演') ? role.roleName : `扮演 ${role.roleName}`;
}

export const ScenarioGallery: React.FC<Props> = ({
  scenarios,
  savedWorlds,
  providerStatus,
  loadingScenarioId,
  onStartScenario,
  onResumeWorld,
  onOpenSaveArchive,
  onOpenWorldForge,
  onOpenProviderSettings,
  onOpenReplayGallery,
  onForkReplayCheckpoint,
}) => {
  const [forkingAct5, setForkingAct5] = useState(false);

  const sortedSavedWorlds = [...savedWorlds].sort((a, b) => {
    const ta = Date.parse(a.updatedAt) || 0;
    const tb = Date.parse(b.updatedAt) || 0;
    return tb - ta;
  });
  const latestSaved = sortedSavedWorlds[0] || null;
  const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true';
  const liveLocalServer = providerStatus?.discovery?.servers.find((s) => s.reachable && s.models.length > 0);
  const foundCliCount = providerStatus?.discovery?.clis.filter((c) => c.found).length || 0;
  const openaiCfg = providerStatus?.config.openaiCompat;
  const isLocalOpenaiUrl = Boolean(
    openaiCfg?.baseUrl &&
      (openaiCfg.baseUrl.includes('localhost') || openaiCfg.baseUrl.includes('127.0.0.1'))
  );
  const activeByokModel =
    isStaticDemo &&
    providerStatus?.config.activeProvider === 'openai_compat' &&
    providerStatus?.config.cognitionMode !== 'local' &&
    openaiCfg?.baseUrl &&
    openaiCfg?.model &&
    (openaiCfg.hasApiKey || isLocalOpenaiUrl)
      ? openaiCfg.model
      : null;

  const isOfflineLocalMode = (() => {
    if (isStaticDemo) {
      return !activeByokModel;
    }
    if (!providerStatus) return true;
    const cfg = providerStatus.config;
    if (cfg.cognitionMode === 'local' || cfg.activeProvider === 'local_cognitive') return true;
    if (cfg.activeProvider === 'antigravity_acp' && !providerStatus.acp.authenticated) return true;
    if (cfg.activeProvider === 'openai_compat') {
      const hasUrl = Boolean(cfg.openaiCompat.baseUrl?.trim());
      const hasKeyOrLocal = Boolean(cfg.openaiCompat.hasApiKey || isLocalOpenaiUrl);
      return !(hasUrl && hasKeyOrLocal);
    }
    return false;
  })();

  const handleQuickForkAct5 = async () => {
    if (!onForkReplayCheckpoint || forkingAct5) return;
    setForkingAct5(true);
    try {
      await onForkReplayCheckpoint(DEFAULT_ACT5_FORK_CHECKPOINT);
    } finally {
      setForkingAct5(false);
    }
  };

  const quickStarters = scenarios.filter((s) => s.isQuickStarter || s.npcCount <= 6);
  const classicScenarios = scenarios.filter((s) => !(s.isQuickStarter || s.npcCount <= 6));

  return (
    <div className="gallery-page">
      <div className="gallery-grid-bg" />

      <div style={{ position: 'relative', maxWidth: 1220, margin: '0 auto', padding: '18px 28px 48px' }}>
        {/* Top Brand Nav */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            marginBottom: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: 'linear-gradient(135deg, #E8BE76, #966524)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 20px rgba(212, 163, 89, 0.32)',
                color: '#100C06',
                fontWeight: 900,
                fontSize: 17,
              }}
              className="serif"
            >
              织
            </div>
            <div>
              <div className="serif" style={{ fontSize: 16, fontWeight: 900, letterSpacing: '0.06em', color: '#F6EBD6' }}>
                WORLDLOOM · 织世沙盘
              </div>
              <div style={{ fontSize: 11, color: '#8F9BB0' }}>沉浸式多角色互动剧场</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenSaveArchive}
              data-testid="gallery-archive-btn"
              title="查看全部历史推演存档、复盘或删除"
              style={{
                padding: '6px 12px',
                borderColor: savedWorlds.length > 0 ? 'rgba(212, 163, 89, 0.45)' : 'rgba(232, 223, 200, 0.2)',
                background: 'rgba(15, 22, 32, 0.85)',
                color: '#F5ECDA',
              }}
            >
              <FolderOpen size={13} color="#E8BE76" />
              <span>历史存档</span>
              {savedWorlds.length > 0 && (
                <span
                  className="mono"
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: '0.5px 6px',
                    borderRadius: 99,
                    background: 'rgba(212, 163, 89, 0.2)',
                    color: '#F3D28B',
                  }}
                >
                  {savedWorlds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenProviderSettings}
              data-testid="gallery-engine-btn"
              title={isStaticDemo ? '查看浏览器运行模式或配置自定义大模型 API' : '本地大模型自动探测与引擎配置'}
              style={{ padding: '6px 13px', borderColor: 'rgba(75,163,155,0.45)', background: 'rgba(15, 22, 32, 0.85)' }}
            >
              <span className="live-dot" style={{ background: '#4BA39B' }} />
              <Cpu size={13} color="#4BA39B" />
              <span>
                {isStaticDemo
                  ? activeByokModel
                    ? `自定义大模型 · ${activeByokModel}`
                    : '浏览器纯前端运行 · 点此配置大模型 API'
                  : liveLocalServer
                    ? `本机大模型已就绪 (${liveLocalServer.models[0]})`
                    : providerStatus?.effectiveEngine
                      ? `${providerStatus.effectiveEngine.replace(/^[\p{Extended_Pictographic}\uFE0F]+\s*/u, '')}${foundCliCount > 0 ? ` · 已探测 ${foundCliCount} CLI` : ''}`
                      : '本地认知引擎运行中 · 探测本机模型'}
              </span>
            </button>
          </div>
        </header>

        {/* Clean Atmospheric Editorial Header */}
        <section style={{ textAlign: 'center', maxWidth: 780, margin: '0 auto 18px' }}>
          <h1
            className="serif"
            style={{
              margin: '0 0 10px',
              fontSize: 'clamp(26px, 3vw, 38px)',
              lineHeight: 1.2,
              fontWeight: 900,
              letterSpacing: '0.03em',
              background: 'linear-gradient(180deg, #FAF4E6 0%, #DFB26A 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            挑一出好戏，选个角色下场改写结局
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: 14,
              color: '#A7B2C4',
              lineHeight: 1.6,
              letterSpacing: '0.01em',
            }}
          >
            不用背规则，每一幕看清变故、找人说话或出招，亲手把故事推向截然不同的结局
          </p>
        </section>

        {/* Element A: Honest Engine Status & Fast BYOK Banner (shown when running in offline/local BDI mode) */}
        {isOfflineLocalMode && (
          <section
            data-testid="offline-upgrade-banner"
            style={{
              marginBottom: 14,
              padding: '11px 16px',
              borderRadius: 12,
              background:
                'linear-gradient(115deg, rgba(75, 163, 155, 0.14) 0%, rgba(16, 22, 33, 0.94) 52%, rgba(212, 163, 89, 0.14) 100%)',
              border: '1px solid rgba(75, 163, 155, 0.42)',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.34)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0, flex: '1 1 420px' }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  background: 'rgba(75, 163, 155, 0.18)',
                  border: '1px solid rgba(75, 163, 155, 0.45)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#8EE0D8',
                  flexShrink: 0,
                }}
              >
                <Zap size={16} />
              </div>
              <div style={{ fontSize: 12.4, color: '#E3EAF5', lineHeight: 1.55 }}>
                当前处于<strong style={{ color: '#9BE3DC' }}>零延迟本地引擎模式</strong>
                （适合快速体验机制与压力测试）· 10 秒填入{' '}
                <strong style={{ color: '#F3D28B' }}>DeepSeek / 硅基流动 / Gemini Flash</strong>{' '}
                即可解锁《大明1566》级真大模型交锋（免费额度或约 ¥0.15/局）
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onOpenProviderSettings}
                data-testid="offline-banner-config-btn"
                style={{ padding: '7px 13px', fontSize: 12.2, fontWeight: 700 }}
              >
                <Zap size={13} />
                配置高速真模型
              </button>
              {onOpenReplayGallery && (
                <button
                  type="button"
                  className="btn btn-teal btn-sm"
                  onClick={() => onOpenReplayGallery({ tab: 'runs' })}
                  data-testid="offline-banner-replays-btn"
                  style={{ padding: '7px 13px', fontSize: 12.2, fontWeight: 600 }}
                >
                  <Award size={13} />
                  先看真模型三线战报
                </button>
              )}
            </div>
          </section>
        )}

        {/* Top Quick-Resume Banner (Zero-Scroll Resume of Most Recent Run) */}
        {latestSaved && (
          <section className="quick-resume-banner" data-testid="quick-resume-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, rgba(232, 190, 118, 0.24), rgba(75, 163, 155, 0.16))',
                  border: '1px solid rgba(232, 190, 118, 0.48)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#F4D48A',
                  flexShrink: 0,
                }}
              >
                <Play size={16} fill="currentColor" />
              </div>

              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginBottom: 3 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: '#E8BE76',
                      letterSpacing: '0.03em',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Play size={10} fill="currentColor" />
                    继续上次那局
                  </span>
                  <strong className="serif" style={{ fontSize: 14.5, color: '#FAF3E3' }}>
                    《{latestSaved.title}》
                  </strong>
                  {latestSaved.roleName && (
                    <span
                      className="pill"
                      style={{
                        fontSize: 10.5,
                        padding: '1.5px 8px',
                        borderColor: 'rgba(212, 163, 89, 0.42)',
                        color: '#F3D28B',
                        background: 'rgba(212, 163, 89, 0.1)',
                      }}
                    >
                      {/导演|上帝/.test(latestSaved.roleName)
                        ? latestSaved.roleName
                        : `扮演 ${latestSaved.roleName}`}
                    </span>
                  )}
                  <span
                    className="pill mono"
                    style={{
                      fontSize: 10.5,
                      padding: '1.5px 8px',
                      borderColor:
                        latestSaved.status === 'completed' || latestSaved.endingTitle
                          ? 'rgba(75, 163, 155, 0.48)'
                          : 'rgba(232, 223, 200, 0.2)',
                      color:
                        latestSaved.status === 'completed' || latestSaved.endingTitle
                          ? '#8EE6DC'
                          : '#D6DFEE',
                    }}
                  >
                    {latestSaved.status === 'completed' || latestSaved.endingTitle ? (
                      <>
                        <Award size={10} />
                        已完结{latestSaved.endingRank ? ` · ${latestSaved.endingRank}级` : ''}
                      </>
                    ) : (
                      `第 ${latestSaved.tick}/${latestSaved.maxTicks || 8} 幕`
                    )}
                  </span>
                  {typeof latestSaved.chatCount === 'number' && latestSaved.chatCount > 0 && (
                    <span className="pill mono" style={{ fontSize: 10.5, padding: '1.5px 7px', color: '#9BE3DC' }}>
                      <MessageSquare size={10} />
                      {latestSaved.chatCount} 轮
                    </span>
                  )}
                </div>
                <div
                  style={{
                    fontSize: 11.8,
                    color: '#A5B2C6',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {latestSaved.endingTitle
                    ? `结局《${latestSaved.endingTitle}》 · ${latestSaved.headline}`
                    : latestSaved.headline}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onResumeWorld(latestSaved.worldId)}
                data-testid="quick-resume-btn"
                style={{ padding: '7px 14px', fontSize: 12.2 }}
              >
                <Play size={12} fill="currentColor" />
                一键继续
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenSaveArchive}
                data-testid="open-all-saves-btn"
                style={{
                  padding: '7px 12px',
                  fontSize: 12,
                  borderColor: 'rgba(212, 163, 89, 0.36)',
                  color: '#EFE6D2',
                }}
              >
                <FolderOpen size={12} color="#E8BE76" />
                全部历史存档 ({savedWorlds.length})
              </button>
            </div>
          </section>
        )}

        {/* Element B: Featured Real-LLM Replay Showcase Strip */}
        <section
          data-testid="featured-replay-strip"
          style={{
            marginBottom: 22,
            padding: '14px 18px',
            borderRadius: 14,
            background:
              'linear-gradient(140deg, rgba(32, 23, 21, 0.96) 0%, rgba(16, 21, 32, 0.98) 54%, rgba(20, 29, 40, 0.96) 100%)',
            border: '1px solid rgba(212, 163, 89, 0.44)',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(246, 235, 214, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Sparkles size={15} color="#E8BE76" />
              <h2
                className="serif"
                style={{ margin: 0, fontSize: 15.5, fontWeight: 900, color: '#FAF3E3', letterSpacing: '0.02em' }}
              >
                真大模型三线实测陈列馆 · 《改稻为桑：嘉靖四十年》
              </h2>
              <span
                className="pill mono"
                style={{
                  fontSize: 10.5,
                  borderColor: 'rgba(212, 163, 89, 0.45)',
                  background: 'rgba(212, 163, 89, 0.12)',
                  color: '#F3D28B',
                }}
              >
                gemini-4-neon-medium · 实测 0 降级
              </span>
            </div>
            <span style={{ fontSize: 11.5, color: '#9BA6B8' }}>
              同一套硬账本，扮演不同身份触发截然不同的朝野终局，可任意切入一幕亲自接管
            </span>
          </div>

          {/* 3 Real Runs Side-by-Side */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
              gap: 10,
            }}
          >
            {FEATURED_REPLAY_RUNS.map((run) => {
              const silkItem = run.finalLedger.find((l) => l.id === 'silk_quota');
              const alertItem = run.finalLedger.find((l) => l.id === 'court_alert');
              const alertColor =
                alertItem && alertItem.value >= 80
                  ? '#FF9A8B'
                  : alertItem && alertItem.value >= 45
                    ? '#F3D28B'
                    : '#8EE0D8';
              return (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => onOpenReplayGallery?.({ tab: 'runs', runId: run.id })}
                  data-testid={`featured-run-card-${run.id}`}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'rgba(10, 14, 22, 0.72)',
                    border: `1px solid ${run.accentColor}52`,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 5,
                    transition: 'border-color 0.16s ease, background 0.16s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: run.accentColor,
                          flexShrink: 0,
                        }}
                      />
                      <strong className="serif" style={{ fontSize: 14, color: '#FAF3E3' }}>
                        {run.roleName}
                      </strong>
                      <span
                        className="pill mono"
                        style={{
                          fontSize: 10,
                          padding: '1px 6px',
                          borderColor: `${run.accentColor}66`,
                          background: `${run.accentColor}1E`,
                          color: '#FAF3E3',
                        }}
                      >
                        {run.endingRank}级
                      </span>
                    </div>
                    <span
                      className="mono"
                      style={{
                        fontSize: 11.2,
                        fontWeight: 700,
                        color: alertColor,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {silkItem ? `${silkItem.value}/50` : '50/50'} · 警觉{alertItem ? alertItem.value : 0}°
                    </span>
                  </div>
                  <div style={{ fontSize: 11.8, fontWeight: 600, color: '#E8BE76' }}>
                    《{run.endingTitle}》
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: '#9AA7BB',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {run.shortTagline}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 3 Instant-Gratification Action Buttons */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              paddingTop: 2,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                data-testid="open-replay-contrast-btn"
                onClick={() => onOpenReplayGallery?.({ tab: 'contrast' })}
                style={{
                  padding: '6px 12px',
                  fontSize: 12,
                  borderColor: 'rgba(212, 163, 89, 0.42)',
                  background: 'rgba(212, 163, 89, 0.1)',
                  color: '#F5E4BE',
                }}
              >
                <SplitSquareHorizontal size={13} color="#E8BE76" />
                看同堂两副面孔
              </button>
              <button
                type="button"
                className="btn btn-sm"
                data-testid="open-replay-novel-btn"
                onClick={() => onOpenReplayGallery?.({ tab: 'novel' })}
                style={{
                  padding: '6px 12px',
                  fontSize: 12,
                  borderColor: 'rgba(75, 163, 155, 0.44)',
                  background: 'rgba(75, 163, 155, 0.1)',
                  color: '#A7ECE5',
                }}
              >
                <BookOpen size={13} color="#4BA39B" />
                试读 AI 成书小说
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              data-testid="quick-fork-act5-btn"
              disabled={!onForkReplayCheckpoint || forkingAct5}
              onClick={() => void handleQuickForkAct5()}
              style={{ padding: '7px 14px', fontSize: 12.2, fontWeight: 800 }}
            >
              {forkingAct5 ? <Loader2 size={13} className="story-spin" /> : <GitBranch size={13} />}
              {forkingAct5 ? '正在切入第 5 幕…' : '从第 5 幕暗账风暴接管'}
            </button>
          </div>
        </section>

        {/* Section 1: Hero Quick-Starter 6-Character Showcase */}
        {quickStarters.length > 0 && (
          <section style={{ marginBottom: 24 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
                <Flame size={17} color="#E8BE76" />
                <h2 className="serif" style={{ margin: 0, fontSize: 18.5, fontWeight: 900, color: '#FAF3E3' }}>
                  精选必玩 · 一秒入戏
                </h2>
                <span
                  className="pill"
                  style={{
                    borderColor: 'rgba(212, 163, 89, 0.45)',
                    color: '#E8BE76',
                    background: 'rgba(212, 163, 89, 0.1)',
                    fontSize: 11,
                  }}
                >
                  旗舰史实局 + 6人快节奏
                </span>
              </div>
              <span style={{ fontSize: 12, color: '#8F9BB0' }}>硬账本博弈与高能快局随心切换，推荐首局先试</span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  quickStarters.length === 1 ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))',
                gap: 18,
              }}
            >
              {quickStarters.map((sc, idx) => {
                const busy = loadingScenarioId === sc.id;
                const isFlagshipWide = quickStarters.length === 3 && idx === 0;
                const maxCastDisplay = isFlagshipWide ? 8 : 6;
                const coverImg = SCENARIO_COVER_ART[sc.id];
                const castList: CastPreviewLike[] =
                  sc.castPreview && sc.castPreview.length > 0
                    ? sc.castPreview.slice(0, maxCastDisplay)
                    : (SCENARIO_CAST_PREVIEW[sc.id] || []).slice(0, maxCastDisplay);
                const roleOptions: PlayableRoleOption[] =
                  sc.playableRoles && sc.playableRoles.length > 0
                    ? sc.playableRoles
                    : SCENARIO_GUIDES[sc.id]?.defaultRoles || [];

                return (
                  <article
                    key={sc.id}
                    data-testid={`scenario-card-${sc.id}`}
                    className="scenario-card scenario-card--illustrated"
                    onClick={() => !busy && onStartScenario(sc.id)}
                    style={{
                      gridColumn: isFlagshipWide ? '1 / -1' : undefined,
                      borderColor: isFlagshipWide
                        ? 'rgba(200, 125, 85, 0.46)'
                        : 'rgba(212, 163, 89, 0.28)',
                      background: isFlagshipWide
                        ? 'linear-gradient(155deg, rgba(34, 24, 24, 0.96), rgba(15, 19, 29, 0.98))'
                        : 'linear-gradient(165deg, rgba(25, 32, 46, 0.96), rgba(13, 18, 26, 0.98))',
                      boxShadow: isFlagshipWide
                        ? '0 18px 46px rgba(0, 0, 0, 0.5), 0 0 28px rgba(184, 75, 57, 0.14)'
                        : '0 14px 36px rgba(0, 0, 0, 0.42)',
                    }}
                  >
                    {/* Tall Atmospheric Cover Banner */}
                    <div className="scenario-cover-wrap" style={{ height: isFlagshipWide ? 174 : 156 }}>
                      {coverImg ? (
                        <img src={coverImg} alt={sc.title} className="scenario-cover-img" />
                      ) : (
                        <div
                          style={{
                            width: '100%',
                            height: '100%',
                            background: `linear-gradient(135deg, ${sc.coverAccent}40, #111622)`,
                          }}
                        />
                      )}
                      <div
                        className="scenario-cover-vignette"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(9, 13, 20, 0.16) 0%, rgba(13, 18, 28, 0.28) 54%, rgba(16, 22, 33, 0.96) 100%)',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          right: 0,
                          height: 3,
                          background: `linear-gradient(90deg, ${sc.coverAccent}, rgba(232, 190, 118, 0.25))`,
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          top: 12,
                          left: 14,
                          right: 14,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <span
                          className="pill"
                          style={{
                            background: 'rgba(10, 14, 21, 0.84)',
                            borderColor: `${sc.coverAccent}80`,
                            color: '#F6EBD6',
                            backdropFilter: 'blur(6px)',
                            fontSize: 11,
                          }}
                        >
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: sc.coverAccent,
                              display: 'inline-block',
                            }}
                          />
                          {SCENARIO_TAG_OVERRIDE[sc.id] || THEME_LABELS[sc.theme] || sc.theme}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {HARD_LEDGER_SCENARIO_IDS.has(sc.id) && (
                            <span
                              className="pill"
                              data-testid={`hard-ledger-badge-${sc.id}`}
                              style={{
                                background: 'rgba(18, 14, 9, 0.88)',
                                borderColor: 'rgba(232, 190, 118, 0.62)',
                                color: '#F5D68E',
                                backdropFilter: 'blur(6px)',
                                fontSize: 10.5,
                                fontWeight: 700,
                              }}
                            >
                              <Scale size={10} color="#E8BE76" />
                              含现实硬账本
                            </span>
                          )}
                          <span
                            className="pill mono"
                            style={{
                              background: 'rgba(10, 14, 21, 0.84)',
                              borderColor: 'rgba(232, 190, 118, 0.42)',
                              color: '#E8BE76',
                              backdropFilter: 'blur(6px)',
                              fontSize: 10.5,
                            }}
                          >
                            {sc.durationLabel || `${sc.npcCount}人局 · ${sc.maxTicks || 8}幕快节奏`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Hero Card Body */}
                    <div
                      style={{
                        padding: '15px 20px 18px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                        flex: 1,
                      }}
                    >
                      <div>
                        <h3
                          className="serif"
                          style={{
                            margin: '0 0 6px',
                            fontSize: 21,
                            fontWeight: 900,
                            color: '#FAF4E6',
                            lineHeight: 1.25,
                          }}
                        >
                          {sc.title}
                        </h3>
                        <p
                          style={{
                            margin: 0,
                            fontSize: 13,
                            color: '#C2CCDC',
                            lineHeight: 1.56,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            minHeight: 40,
                          }}
                        >
                          {sc.tagline}
                        </p>
                      </div>

                      {/* 6 Crisp Character Portraits */}
                      {castList.length > 0 && (
                        <div
                          style={{
                            background: 'rgba(9, 13, 20, 0.54)',
                            border: '1px solid rgba(232, 223, 200, 0.08)',
                            borderRadius: 11,
                            padding: '9px 10px',
                          }}
                        >
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: `repeat(${Math.min(maxCastDisplay, castList.length)}, minmax(0, 1fr))`,
                              gap: 6,
                              alignItems: 'start',
                            }}
                          >
                            {castList.map((member) => (
                              <div
                                key={member.id}
                                className="cast-avatar-item"
                                title={`${member.name} · ${member.role}`}
                              >
                                <CharacterPortrait
                                  npcId={member.id}
                                  name={member.name}
                                  role={member.role}
                                  mood={member.dominantMood || member.mood || 'calm'}
                                  theme={sc.theme}
                                  factionColor={member.factionColor || member.avatarColor || sc.coverAccent}
                                  size="sm"
                                  shape="circle"
                                  showMoodBadge={false}
                                  style={{ width: 42, height: 42 }}
                                />
                                <span
                                  className="cast-avatar-name"
                                  style={{ fontSize: 10.5, color: '#D3DCEB', fontWeight: 500 }}
                                >
                                  {member.name.split('·')[0].slice(0, 4)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Selectable Identities Preview */}
                      {roleOptions.length > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <span style={{ fontSize: 11, color: '#8F9BB0', marginRight: 2 }}>可选身份</span>
                          {roleOptions.slice(0, isFlagshipWide ? 4 : 3).map((role) => (
                            <span
                              key={role.id}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                fontSize: 11.5,
                                fontWeight: 600,
                                padding: '3px 9px',
                                borderRadius: 99,
                                background: `${role.accentColor || '#D4A359'}18`,
                                border: `1px solid ${role.accentColor || '#D4A359'}48`,
                                color: '#F3E9D4',
                              }}
                            >
                              {role.mode === 'god' ? (
                                <Sparkles size={11} color={role.accentColor || '#D4A359'} />
                              ) : (
                                <User size={11} color={role.accentColor || '#D4A359'} />
                              )}
                              {formatRolePillLabel(role)}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Footer with Bold Gold CTA */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          marginTop: 'auto',
                          paddingTop: 10,
                          borderTop: '1px solid var(--border-subtle)',
                        }}
                      >
                        <span className="mono" style={{ fontSize: 11, color: '#8F9BB0' }}>
                          {sc.zoneCount} 处场景 · {sc.difficulty}
                        </span>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={busy}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!busy) onStartScenario(sc.id);
                          }}
                          style={{ padding: '8px 16px', fontSize: 13, borderRadius: 8 }}
                        >
                          {busy ? '正在建构舞台…' : '选角开演'}
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Compact Custom World Forge Bar */}
        <section
          onClick={onOpenWorldForge}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenWorldForge();
            }
          }}
          style={{
            background:
              'linear-gradient(120deg, rgba(212, 163, 89, 0.14) 0%, rgba(20, 27, 40, 0.94) 52%, rgba(75, 163, 155, 0.12) 100%)',
            border: '1px solid rgba(212, 163, 89, 0.38)',
            borderRadius: 12,
            padding: '12px 18px',
            marginBottom: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            cursor: 'pointer',
            transition: 'border-color 0.18s ease, transform 0.18s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 9,
                background: 'rgba(212, 163, 89, 0.16)',
                border: '1px solid rgba(212, 163, 89, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Wand2 size={17} color="#E8BE76" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="serif" style={{ fontSize: 15, fontWeight: 800, color: '#F6EBD6', marginBottom: 2 }}>
                自定义世界工坊
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: '#A4AEC0',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                写下任意历史片段、小说大纲或脑洞设定，几秒钟生成专属剧本与角色
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={(e) => {
              e.stopPropagation();
              onOpenWorldForge();
            }}
            style={{ padding: '7px 15px', fontSize: 12.5, flexShrink: 0 }}
          >
            自己写一个剧本
            <ArrowRight size={14} />
          </button>
        </section>

        {/* Section 2: Classic Historical & Deep Ensemble Scenarios */}
        {classicScenarios.length > 0 && (
          <section style={{ marginBottom: savedWorlds.length > 0 ? 28 : 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <ScrollText size={17} color="#C9A86A" />
                <h2 className="serif" style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#F2E8D5' }}>
                  经典历史与深度群像
                </h2>
                <span className="pill" style={{ fontSize: 11, color: '#B5C0D2' }}>
                  12人长局
                </span>
              </div>
              <span style={{ fontSize: 12, color: '#8F9BB0' }}>更大的人物关系网与多方博弈推演</span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
                gap: 16,
              }}
            >
              {classicScenarios.map((sc) => {
                const busy = loadingScenarioId === sc.id;
                const coverImg = SCENARIO_COVER_ART[sc.id];
                const castList: CastPreviewLike[] =
                  sc.castPreview && sc.castPreview.length > 0
                    ? sc.castPreview.slice(0, 5)
                    : (SCENARIO_CAST_PREVIEW[sc.id] || []).slice(0, 5);
                const extraCount = Math.max(0, sc.npcCount - castList.length);

                return (
                  <article
                    key={sc.id}
                    data-testid={`scenario-card-${sc.id}`}
                    className="scenario-card scenario-card--illustrated"
                    onClick={() => !busy && onStartScenario(sc.id)}
                  >
                    <div className="scenario-cover-wrap" style={{ height: 112 }}>
                      {coverImg ? (
                        <img src={coverImg} alt={sc.title} className="scenario-cover-img" />
                      ) : (
                        <div
                          style={{
                            width: '100%',
                            height: '100%',
                            background: `linear-gradient(135deg, ${sc.coverAccent}33, #111622)`,
                          }}
                        />
                      )}
                      <div className="scenario-cover-vignette" />
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          right: 0,
                          height: 3,
                          background: `linear-gradient(90deg, ${sc.coverAccent}, transparent)`,
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          top: 10,
                          left: 12,
                          right: 12,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <span
                          className="pill"
                          style={{
                            background: 'rgba(10, 14, 20, 0.82)',
                            borderColor: `${sc.coverAccent}77`,
                            color: sc.coverAccent,
                            backdropFilter: 'blur(6px)',
                            fontSize: 10.5,
                          }}
                        >
                          {SCENARIO_TAG_OVERRIDE[sc.id] || THEME_LABELS[sc.theme] || sc.theme}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {HARD_LEDGER_SCENARIO_IDS.has(sc.id) && (
                            <span
                              className="pill"
                              data-testid={`hard-ledger-badge-${sc.id}`}
                              style={{
                                background: 'rgba(18, 14, 9, 0.88)',
                                borderColor: 'rgba(232, 190, 118, 0.62)',
                                color: '#F5D68E',
                                backdropFilter: 'blur(6px)',
                                fontSize: 10,
                                fontWeight: 700,
                              }}
                            >
                              <Scale size={10} color="#E8BE76" />
                              含现实硬账本
                            </span>
                          )}
                          <span
                            className="mono pill"
                            style={{
                              fontSize: 10.5,
                              background: 'rgba(10, 14, 20, 0.8)',
                              color: '#E5DCCB',
                              borderColor: 'rgba(232, 223, 200, 0.2)',
                            }}
                          >
                            {sc.npcCount}人 · {sc.maxTicks || 16}幕
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '13px 16px 15px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                        flex: 1,
                      }}
                    >
                      <div>
                        <h3
                          className="serif"
                          style={{ margin: '0 0 5px', fontSize: 17.5, fontWeight: 900, color: '#F5ECDA' }}
                        >
                          {sc.title}
                        </h3>
                        <p
                          style={{
                            margin: 0,
                            fontSize: 12.2,
                            color: '#B4BFCE',
                            lineHeight: 1.54,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            minHeight: 37,
                          }}
                        >
                          {sc.tagline}
                        </p>
                      </div>

                      {castList.length > 0 && (
                        <div className="cast-strip-box" style={{ padding: '8px 10px' }}>
                          <div className="cast-strip">
                            {castList.map((member) => (
                              <div
                                key={member.id}
                                className="cast-avatar-item"
                                title={`${member.name} · ${member.role}`}
                              >
                                <CharacterPortrait
                                  npcId={member.id}
                                  name={member.name}
                                  role={member.role}
                                  mood={member.dominantMood || member.mood || 'calm'}
                                  theme={sc.theme}
                                  factionColor={member.factionColor || member.avatarColor || sc.coverAccent}
                                  size="sm"
                                  shape="circle"
                                  showMoodBadge={false}
                                  style={{ width: 38, height: 38 }}
                                />
                                <span className="cast-avatar-name">{member.name.split('·')[0].slice(0, 3)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          marginTop: 'auto',
                          paddingTop: 9,
                          borderTop: '1px solid var(--border-subtle)',
                        }}
                      >
                        <span
                          className="mono"
                          style={{ fontSize: 11, color: '#8F9BB0', display: 'flex', alignItems: 'center', gap: 5 }}
                        >
                          <Users size={11} color={sc.coverAccent} />
                          {sc.npcCount} 角色{extraCount > 0 ? ` · ${sc.zoneCount} 场景` : ''}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={busy}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!busy) onStartScenario(sc.id);
                          }}
                          style={{
                            borderColor: 'rgba(212, 163, 89, 0.48)',
                            color: '#F2C97D',
                            background: 'rgba(212, 163, 89, 0.1)',
                            fontWeight: 700,
                            padding: '5px 11px',
                          }}
                        >
                          {busy ? '加载中…' : '选角开演'}
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Saved Worlds / Continue Previous Story */}
        {sortedSavedWorlds.length > 0 && (
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <History size={15} color="#D4A359" />
                <h3 className="serif" style={{ margin: 0, fontSize: 15.5, color: '#EFE5D1' }}>
                  近期推演记录
                </h3>
                {isStaticDemo && <span style={{ fontSize: 11, color: '#8F9BB0' }}>（保存在当前浏览器）</span>}
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={onOpenSaveArchive}
                style={{ fontSize: 11.5, color: '#E8BE76' }}
              >
                管理全部 {sortedSavedWorlds.length} 份存档 →
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(275px, 1fr))', gap: 10 }}>
              {sortedSavedWorlds.slice(0, 6).map((w) => (
                <div
                  key={w.worldId}
                  className="section-card"
                  style={{
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    padding: '10px 12px',
                  }}
                  onClick={() => onResumeWorld(w.worldId)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 13, color: '#F5ECDA' }}>{w.title}</span>
                    <span className="mono pill" style={{ fontSize: 10.5 }}>
                      {w.status === 'completed' || w.endingTitle
                        ? `已完结${w.endingRank ? ` · ${w.endingRank}` : ''}`
                        : `第 ${w.tick}/${w.maxTicks || 8} 幕`}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: '#9BA4B5',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {w.roleName ? `[${w.roleName}] ` : ''}
                    {w.endingTitle ? `结局《${w.endingTitle}》` : w.headline}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
