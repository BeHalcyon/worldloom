/// <reference types="vite/client" />
import React from 'react';
import {
  ArrowRight,
  Cpu,
  GitBranch,
  History,
  Layers,
  Network,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import type { DominantMood, ProviderStatusResponse } from '@worldloom/shared';
import type { SavedWorldItem, ScenarioCardInfo } from '../api/client.js';
import { SCENARIO_CAST_PREVIEW, SCENARIO_COVER_ART } from '../art/characterArt.js';
import { SCENARIO_GUIDES } from '../data/scenarioGuides.js';
import { CharacterPortrait } from './CharacterPortrait.js';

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

type ScenarioCardWithOptionalCast = ScenarioCardInfo & {
  castPreview?: CastPreviewLike[];
};

interface Props {
  scenarios: ScenarioCardWithOptionalCast[];
  savedWorlds: SavedWorldItem[];
  providerStatus: ProviderStatusResponse | null;
  loadingScenarioId: string | null;
  onStartScenario: (scenarioId: string) => void;
  onResumeWorld: (worldId: string) => void;
  onOpenWorldForge: () => void;
  onOpenProviderSettings: () => void;
}

const THEME_LABELS: Record<string, string> = {
  corporate: '都市职场 · 霓虹暗流',
  frostpunk: '极寒废土 · 生存政治',
  coastal: '海湾小镇 · 舆论风暴',
  changan: '盛唐市井 · 粮价博弈',
};

const SCENARIO_TAG_OVERRIDE: Record<string, string> = {
  chibi_eve: '历史推演 · 建安十三年',
  changan_grain: '盛唐市井 · 粮价博弈',
};

export const ScenarioGallery: React.FC<Props> = ({
  scenarios,
  savedWorlds,
  providerStatus,
  loadingScenarioId,
  onStartScenario,
  onResumeWorld,
  onOpenWorldForge,
  onOpenProviderSettings,
}) => {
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

  return (
    <div className="gallery-page">
      <div className="gallery-grid-bg" />

      <div style={{ position: 'relative', maxWidth: 1260, margin: '0 auto', padding: '16px 26px 42px' }}>
        {/* Top Brand Nav */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: 'linear-gradient(135deg, #D4A359, #8C5E22)',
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
              <div className="serif" style={{ fontSize: 16.5, fontWeight: 900, letterSpacing: '0.06em' }}>
                WORLDLOOM · 织世沙盘
              </div>
              <div style={{ fontSize: 11, color: '#9BA4B5' }}>
                把一群各有私心的人放进同一张地图，看未来自己长出来
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              className="btn btn-sm"
              onClick={onOpenProviderSettings}
              data-testid="gallery-engine-btn"
              title={isStaticDemo ? '查看浏览器运行模式或配置自定义大模型 API' : '本地大模型自动探测与引擎配置'}
              style={{ padding: '6px 12px', borderColor: 'rgba(75,163,155,0.45)' }}
            >
              <span
                className="live-dot"
                style={{ background: '#4BA39B' }}
              />
              <Cpu size={13} color="#4BA39B" />
              <span>
                {isStaticDemo
                  ? activeByokModel
                    ? `自定义大模型 · ${activeByokModel}`
                    : '浏览器纯前端运行 · 点此配置大模型 API'
                  : liveLocalServer
                    ? `本机大模型已就绪 (${liveLocalServer.models[0]})`
                    : providerStatus?.effectiveEngine
                      ? `${providerStatus.effectiveEngine}${foundCliCount > 0 ? ` · 已探测 ${foundCliCount} CLI` : ''}`
                      : '⚡ 本地认知引擎运行中 · 探测本机模型'}
              </span>
            </button>
          </div>
        </div>

        {/* Hero Editorial Header (Tightened so all 4 Scenario Cast Strips shine above the 900px fold!) */}
        <div style={{ textAlign: 'center', maxWidth: 920, margin: '0 auto 16px' }}>
          <div
            className="pill"
            style={{
              marginBottom: 8,
              borderColor: 'rgba(212, 163, 89, 0.45)',
              color: '#E8BE76',
              background: 'rgba(212, 163, 89, 0.08)',
              padding: '3px 12px',
              fontSize: 11,
            }}
          >
            <Sparkles size={12} />
            历史推演 · 群像心智 · 表里不一的真实人性 · 平行世界线对照
          </div>

          <h1
            className="serif"
            style={{
              margin: '0 0 8px',
              fontSize: 'clamp(24px, 2.75vw, 35px)',
              lineHeight: 1.18,
              fontWeight: 900,
              letterSpacing: '0.02em',
              background: 'linear-gradient(180deg, #F8F2E4 0%, #D4A359 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            给一群各有私心的人一个微小的秘密，看未来裂变出无数平行世界
          </h1>

          <p style={{ margin: '0 auto', fontSize: 13.2, color: '#A4AEC0', lineHeight: 1.58, maxWidth: 760 }}>
            这里没有写死的脚本对话。挑一段真实历史或当代困局，站在云端悄悄拨弄风向，或者自己走进街巷、递出一句话、拆穿一场谎言——看同一张地图如何在三昼夜里走向截然不同的结局。
          </p>
        </div>

        {/* 4 Concise Story-First Experience Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: 10,
            marginBottom: 14,
          }}
        >
          {[
            {
              icon: Users,
              title: '60 位有前史与软肋的活角色',
              desc: '每人都有隐藏私心、专属恩怨与情绪底线，嘴上客套、心里另有算盘。',
            },
            {
              icon: Network,
              title: '真假传闻与严格信息隔离',
              desc: '没亲眼见过就不可能知道；你在东城撒的谎，等他们碰面核对就会穿帮。',
            },
            {
              icon: GitBranch,
              title: '随时分裂平行世界线',
              desc: '在关键节点冻结时间裂出 α / β 两条分支，把两个相反选择后的结局并排对照。',
            },
            {
              icon: Layers,
              title: '上帝视角 × 亲身下场双玩法',
              desc: '既能打命运牌、悄悄托梦，也能走上地图搜证质询，按刻回溯整部史记时间轴。',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                style={{
                  background: 'rgba(18, 24, 34, 0.72)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 10,
                  padding: '9px 11px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                  <Icon size={13} color="#D4A359" />
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#EDE5D2' }}>{feat.title}</span>
                </div>
                <div style={{ fontSize: 11, color: '#8F9BB0', lineHeight: 1.42 }}>{feat.desc}</div>
              </div>
            );
          })}
        </div>

        {/* Custom Seed World Forge Hero Banner (Compact High-Impact Strip) */}
        <div
          onClick={onOpenWorldForge}
          style={{
            background:
              'linear-gradient(120deg, rgba(212, 163, 89, 0.16) 0%, rgba(23, 30, 44, 0.94) 48%, rgba(75, 163, 155, 0.14) 100%)',
            border: '1px solid rgba(212, 163, 89, 0.5)',
            borderRadius: 13,
            padding: '12px 18px',
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            cursor: 'pointer',
            transition: 'transform 0.18s ease, box-shadow 0.18s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: 'rgba(212, 163, 89, 0.18)',
                border: '1px solid rgba(212, 163, 89, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Wand2 size={19} color="#E8BE76" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                <span className="serif" style={{ fontSize: 15.5, fontWeight: 800, color: '#F5ECDA' }}>
                  自定义世界工坊 · 写下任意历史节点或故事
                </span>
                <span className="pill" style={{ borderColor: '#4BA39B', color: '#8EE0D8', fontSize: 10, padding: '2px 8px' }}>
                  内置玄武门 / 安史之乱 / 1929华尔街等历史灵感
                </span>
              </div>
              <div style={{ fontSize: 12, color: '#A4AEC0' }}>
                粘贴任意真实历史片段、热点新闻或你写了一半的小说大纲，几秒钟长出 12 位有私心与恩怨的活角色和可玩沙盘。
              </div>
            </div>
          </div>
          <button className="btn btn-primary" style={{ padding: '8px 15px', fontSize: 12.5 }}>
            锻造我的世界
            <ArrowRight size={14} />
          </button>
        </div>

        {/* 4 Signature Playable Scenarios Grid with Editorial Cover Art + Live Cast Portrait Strips! */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h2 className="serif" style={{ margin: 0, fontSize: 17.5, fontWeight: 800 }}>
            精选历史与群像沙盘（5 座活态世界）
          </h2>
          <span style={{ fontSize: 11.5, color: '#8F9BB0' }}>
            含真实历史推演《赤壁前夜》《长安米市》· 每座世界 12 位有前史、软肋与恩怨网的活角色
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(226px, 1fr))',
            gap: 12,
            marginBottom: 24,
          }}
        >
          {scenarios.map((sc) => {
            const busy = loadingScenarioId === sc.id;
            const coverImg = SCENARIO_COVER_ART[sc.id];
            const castList: CastPreviewLike[] =
              sc.castPreview && sc.castPreview.length > 0
                ? sc.castPreview.slice(0, 5)
                : (SCENARIO_CAST_PREVIEW[sc.id] || []).slice(0, 5);

            return (
              <div
                key={sc.id}
                className="scenario-card scenario-card--illustrated"
                onClick={() => !busy && onStartScenario(sc.id)}
              >
                {/* Illustrated Panoramic Editorial Cover Banner */}
                <div className="scenario-cover-wrap">
                  {coverImg ? (
                    <img
                      src={coverImg}
                      alt={sc.title}
                      className="scenario-cover-img"
                    />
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
                  {/* Theme & Difficulty Stamps Layered Cleanly over Banner */}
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
                      }}
                    >
                      {SCENARIO_TAG_OVERRIDE[sc.id] || THEME_LABELS[sc.theme] || sc.theme}
                    </span>
                    <span
                      className="mono pill"
                      style={{
                        fontSize: 10.5,
                        background: 'rgba(10, 14, 20, 0.8)',
                        color: '#E5DCCB',
                        borderColor: 'rgba(232, 223, 200, 0.2)',
                      }}
                    >
                      {sc.difficulty}
                    </span>
                  </div>
                </div>

                {/* Card Content Body */}
                <div style={{ padding: '11px 15px 13px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  <div>
                    <h3 className="serif" style={{ margin: '0 0 2px', fontSize: 17, fontWeight: 900, color: '#F5ECDA' }}>
                      {sc.title}
                    </h3>
                    <div className="mono" style={{ fontSize: 9.5, color: '#8491A8', letterSpacing: '0.06em' }}>
                      {sc.subtitle}
                    </div>
                  </div>

                  <p style={{ margin: 0, fontSize: 12, color: '#B4BFCE', lineHeight: 1.5, flex: 1 }}>
                    {sc.tagline}
                  </p>

                  {/* Live Mini Cast Portrait Strip! */}
                  {castList.length > 0 && (
                    <div className="cast-strip-box">
                      <div
                        className="mono"
                        style={{
                          fontSize: 9.5,
                          color: '#9BA4B5',
                          marginBottom: 6,
                          letterSpacing: '0.04em',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <span>核心登场群像 · KEY CAST</span>
                        <span style={{ color: sc.coverAccent }}>+{Math.max(0, sc.npcCount - castList.length)} 角色</span>
                      </div>
                      <div className="cast-strip">
                        {castList.map((member) => (
                          <div key={member.id} className="cast-avatar-item" title={`${member.name} · ${member.role}`}>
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

                  {/* Possible Story Trajectories Preview */}
                  {SCENARIO_GUIDES[sc.id] && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {SCENARIO_GUIDES[sc.id].trajectories.map((tr) => (
                        <span
                          key={tr.tag}
                          title={`${tr.title}：${tr.desc}`}
                          style={{
                            fontSize: 10,
                            padding: '1.5px 6px',
                            borderRadius: 5,
                            background: `${tr.color}16`,
                            border: `1px solid ${tr.color}44`,
                            color: tr.color,
                            fontWeight: 600,
                          }}
                        >
                          走向 · {tr.tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Card Footer */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 8,
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    <span className="mono" style={{ fontSize: 10.5, color: '#8F9BB0', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Users size={11} color={sc.coverAccent} />
                      {sc.npcCount} 角色 · {sc.zoneCount} 地标
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 12,
                        fontWeight: 700,
                        color: sc.coverAccent,
                      }}
                    >
                      {busy ? '正在建构世界…' : '看序幕并开玩'}
                      <ArrowRight size={13} />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Saved Worlds / Continue History */}
        {savedWorlds.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <History size={16} color="#D4A359" />
              <h3 className="serif" style={{ margin: 0, fontSize: 16 }}>
                最近推演存档
              </h3>
              {isStaticDemo && (
                <span style={{ fontSize: 11, color: '#8F9BB0' }}>（保存在当前浏览器本地）</span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 10 }}>
              {savedWorlds.slice(0, 6).map((w) => (
                <div
                  key={w.worldId}
                  className="section-card"
                  style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 5 }}
                  onClick={() => onResumeWorld(w.worldId)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{w.title}</span>
                    <span className="mono pill">{w.tick} 刻 · {w.branchCount} 线</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#9BA4B5', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {w.headline}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
