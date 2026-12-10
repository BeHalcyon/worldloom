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
  changan: '盛唐市井 · 金融心理',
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
  const liveLocalServer = providerStatus?.discovery?.servers.find((s) => s.reachable && s.models.length > 0);
  const foundCliCount = providerStatus?.discovery?.clis.filter((c) => c.found).length || 0;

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
              <div className="mono" style={{ fontSize: 10, color: '#9BA4B5' }}>
                UPGRADED MIROFISH ENGINE × ANTIGRAVITY ACP LIVING SANDBOX
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="btn btn-sm" onClick={onOpenProviderSettings} style={{ padding: '6px 12px', borderColor: 'rgba(75,163,155,0.45)' }}>
              <span
                className="live-dot"
                style={{ background: '#4BA39B' }}
              />
              <Cpu size={13} color="#4BA39B" />
              <span>
                {liveLocalServer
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
            48 位独立绘像立体角色 · 2.5D 活态建筑沙盘 · 危机抉择与因果推理 · 时代特刊海报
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
            给群体一个微小的秘密，看未来裂变出无数平行世界
          </h1>

          <p style={{ margin: '0 auto', fontSize: 13.2, color: '#A4AEC0', lineHeight: 1.56, maxWidth: 780 }}>
            重构升级自 <strong style={{ color: '#EDE5D2' }}>MiroFish</strong>：内置本地时序 GraphRAG、BDI-OCEAN 心理与因果推理，并原生支持{' '}
            <strong style={{ color: '#E8BE76' }}>Antigravity ACP 协议</strong>。你可以化身造物主改写规则、抉择危机、分裂世界线，或潜入小镇搜证质询改变命运。
          </p>
        </div>

        {/* 4 Architecture Upgrade Badges (Sleek Compact Strip) */}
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
              icon: Cpu,
              title: 'Antigravity ACP 原生桥接',
              desc: 'JSON-RPC over stdio 驱动实时思考流，内置零延迟因果认知引擎。',
            },
            {
              icon: Network,
              title: '本地时序 GraphRAG',
              desc: '零外部依赖，实体关系、认知隔离与谣言传播链毫秒级演化。',
            },
            {
              icon: GitBranch,
              title: '蝴蝶效应 · 世界线对比',
              desc: '冻结节点分裂 α/β/γ 世界线，同屏对比宏观曲线与角色命运。',
            },
            {
              icon: Layers,
              title: '造物主 × 潜行者双模式',
              desc: '2.5D 地图实时演绎对峙，支持命运卡牌、危机抉择与证据质询。',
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
                  自定义世界锻造工坊 · MiroFish 2.0
                </span>
                <span className="pill" style={{ borderColor: '#4BA39B', color: '#8EE0D8', fontSize: 10, padding: '2px 8px' }}>
                  任意新闻 / 故事 / 政策一键成界
                </span>
              </div>
              <div style={{ fontSize: 12, color: '#A4AEC0' }}>
                粘贴任意真实新闻、公司公告或小说设定，3 秒自动抽取角色形象、阵营秘密与 2.5D 沙盘地图！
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
            精选高张力情景沙盘
          </h2>
          <span style={{ fontSize: 11.5, color: '#8F9BB0' }}>
            每个世界内置 12 位专属绘像角色、7 处精细建筑地标、危机抉择与多结局图鉴
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 14,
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
                      {THEME_LABELS[sc.theme] || sc.theme}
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
