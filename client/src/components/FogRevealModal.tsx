import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  CloudFog,
  Eye,
  Flame,
  Loader2,
  MapPin,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  buildRashomonRevealTimeline,
  type MarkdownExportFormat,
  type RashomonRevealItem,
  type RashomonShockLevel,
  type WorldState,
} from '@worldloom/shared';
import { api } from '../api/client.js';

interface Props {
  world: WorldState;
  onClose: () => void;
  onWorldUpdated: (world: WorldState) => void;
  onOpenExport?: (format?: MarkdownExportFormat) => void;
}

const SHOCK_META: Record<
  RashomonShockLevel,
  {
    label: string;
    bg: string;
    border: string;
    text: string;
    dot: string;
  }
> = {
  bombshell: {
    label: '惊天反转',
    bg: 'rgba(224, 90, 71, 0.2)',
    border: 'rgba(224, 90, 71, 0.65)',
    text: '#FF9B8C',
    dot: '#E05A47',
  },
  high: {
    label: '暗流骤变',
    bg: 'rgba(212, 163, 89, 0.2)',
    border: 'rgba(212, 163, 89, 0.58)',
    text: '#F5D38E',
    dot: '#E8BE76',
  },
  medium: {
    label: '幕后试探',
    bg: 'rgba(139, 127, 214, 0.18)',
    border: 'rgba(139, 127, 214, 0.5)',
    text: '#C8BFFA',
    dot: '#8B7FD6',
  },
};

const SOURCE_LABELS: Record<NonNullable<RashomonRevealItem['sourceKind']>, string> = {
  epistemic_intel: '远地情报差',
  deceptive_thought: '当面伪装心机',
  hidden_confrontation: '背地正面交锋',
  inner_monologue: '桌下真实独白',
  hypocrisy: '言行口供翻账',
};

export const FogRevealModal: React.FC<Props> = ({
  world,
  onClose,
  onWorldUpdated,
  onOpenExport,
}) => {
  const initialLocalTimeline = useMemo(() => buildRashomonRevealTimeline(world), [world]);
  const [timeline, setTimeline] = useState<RashomonRevealItem[]>(initialLocalTimeline);
  const [revealing, setRevealing] = useState<boolean>(!world.fogRevealed);
  const [revealed, setRevealed] = useState<boolean>(Boolean(world.fogRevealed));
  const [shockFilter, setShockFilter] = useState<'all' | RashomonShockLevel>('all');
  const [error, setError] = useState<string | null>(null);

  const revealTriggeredRef = useRef(false);

  // Sync with world updates if already revealed
  useEffect(() => {
    if (world.fogRevealed) {
      setRevealed(true);
      setRevealing(false);
      setTimeline((prev) => (prev.length > 0 ? prev : buildRashomonRevealTimeline(world)));
    }
  }, [world]);

  // Trigger api.revealFog once if fog is not yet revealed
  useEffect(() => {
    if (world.fogRevealed || revealTriggeredRef.current) return;
    revealTriggeredRef.current = true;
    let active = true;
    setRevealing(true);
    setError(null);

    api
      .revealFog(world.worldId)
      .then((res) => {
        if (!active) return;
        const resolvedTimeline =
          res.timeline && res.timeline.length > 0
            ? res.timeline
            : buildRashomonRevealTimeline(res.world);
        setTimeline(resolvedTimeline);
        setRevealed(true);
        onWorldUpdated(res.world);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : String(err));
        setTimeline(buildRashomonRevealTimeline(world));
      })
      .finally(() => {
        if (active) setRevealing(false);
      });

    return () => {
      active = false;
    };
  }, [world, onWorldUpdated]);

  const counts = useMemo(() => {
    let bombshell = 0;
    let high = 0;
    let medium = 0;
    for (const item of timeline) {
      if (item.shockLevel === 'bombshell') bombshell += 1;
      else if (item.shockLevel === 'high') high += 1;
      else medium += 1;
    }
    return { total: timeline.length, bombshell, high, medium };
  }, [timeline]);

  const filteredItems = useMemo(() => {
    if (shockFilter === 'all') return timeline;
    return timeline.filter((item) => item.shockLevel === shockFilter);
  }, [timeline, shockFilter]);

  const npcColorByName = useMemo(() => {
    const map = new Map<string, string>();
    for (const npc of world.npcs) {
      map.set(npc.name, npc.avatarColor || '#E8BE76');
    }
    return map;
  }, [world.npcs]);

  const handleExportNovel = () => {
    onClose();
    onOpenExport?.('novel');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} data-testid="fog-reveal-modal">
      <div
        className="modal-card"
        style={{
          width: 'min(960px, 95vw)',
          maxHeight: '90vh',
          borderColor: 'rgba(212, 163, 89, 0.56)',
          boxShadow: '0 28px 90px rgba(0, 0, 0, 0.78), 0 0 48px rgba(139, 127, 214, 0.14)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dramatic Editorial Header */}
        <div
          className="modal-header"
          style={{
            padding: '15px 20px',
            background:
              'linear-gradient(135deg, rgba(139, 127, 214, 0.16), rgba(212, 163, 89, 0.14) 55%, rgba(224, 90, 71, 0.1))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'linear-gradient(135deg, rgba(232, 190, 118, 0.25), rgba(139, 127, 214, 0.24))',
                border: '1px solid rgba(232, 190, 118, 0.5)',
                flexShrink: 0,
              }}
            >
              <Eye size={19} color="#FFE09D" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="serif" style={{ fontSize: 18, fontWeight: 900, color: '#FAF3E3' }}>
                  拨云见日 · 罗生门幕后真相回放
                </span>
                {revealing ? (
                  <span
                    className="pill"
                    style={{
                      borderColor: 'rgba(139, 127, 214, 0.55)',
                      color: '#D2C8FF',
                      background: 'rgba(139, 127, 214, 0.15)',
                    }}
                  >
                    <Loader2 size={11} className="story-spin" />
                    正在揭开战争迷雾…
                  </span>
                ) : (
                  <span
                    className="pill"
                    style={{
                      borderColor: 'rgba(212, 163, 89, 0.48)',
                      color: '#FFE09D',
                      background: 'rgba(212, 163, 89, 0.14)',
                    }}
                  >
                    <Sparkles size={11} color="#E8BE76" />
                    {revealed ? '迷雾已散 · 全景真相解锁' : '幕后档案'}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11.8, color: '#B4BFD1', marginTop: 2 }}>
                《{world.title}》 · 共收录{' '}
                <strong className="mono" style={{ color: '#FAF2DF' }}>
                  {counts.total}
                </strong>{' '}
                处信息差与隐秘真相，含{' '}
                <strong className="mono" style={{ color: '#FF9B8C' }}>
                  {counts.bombshell}
                </strong>{' '}
                记惊天反转
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClose}
            aria-label="关闭罗生门真相回放"
            style={{ flexShrink: 0, padding: 6 }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Shock Level Filter Bar */}
        <div
          style={{
            padding: '9px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'rgba(11, 15, 22, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'all', label: `全部真相 (${counts.total})`, color: '#E8BE76' },
                { id: 'bombshell', label: `惊天反转 (${counts.bombshell})`, color: '#E05A47' },
                { id: 'high', label: `暗流骤变 (${counts.high})`, color: '#D4A359' },
                { id: 'medium', label: `幕后试探 (${counts.medium})`, color: '#8B7FD6' },
              ] as const
            ).map((tab) => {
              const active = shockFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setShockFilter(tab.id)}
                  style={{
                    padding: '4px 11px',
                    borderRadius: 99,
                    fontSize: 11.5,
                    fontWeight: active ? 700 : 500,
                    cursor: 'pointer',
                    border: `1px solid ${active ? tab.color : 'rgba(232, 223, 200, 0.14)'}`,
                    background: active ? `${tab.color}24` : 'rgba(255,255,255,0.03)',
                    color: active ? '#FAF3E3' : '#9DA8BC',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div style={{ fontSize: 11, color: '#8B96AA', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <CloudFog size={11} color="#94A3B8" />
              左侧：当时所见表象
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Zap size={11} color="#E8BE76" />
              右侧：幕后真实内情
            </span>
          </div>
        </div>

        {/* Rashomon Timeline Body */}
        <div
          className="modal-body"
          style={{
            padding: '16px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          {error && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: 8,
                background: 'rgba(224, 90, 71, 0.14)',
                border: '1px solid rgba(224, 90, 71, 0.42)',
                color: '#FFB2A6',
                fontSize: 12,
              }}
            >
              远端揭雾同步提示：{error}（已展示本地可还原的罗生门真相记录）
            </div>
          )}

          {filteredItems.length === 0 ? (
            <div
              className="section-card"
              style={{
                padding: '40px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
                background: 'rgba(15, 20, 29, 0.85)',
              }}
            >
              <CloudFog size={30} color="#8B7FD6" />
              <div className="serif" style={{ fontSize: 16, fontWeight: 800, color: '#F2E9D6' }}>
                {timeline.length === 0
                  ? '局势初启，暗处风云尚未聚成罗生门'
                  : '该震级筛选下暂无对应条目'}
              </div>
              <div style={{ fontSize: 12.2, color: '#9BA6B9', maxWidth: 500, lineHeight: 1.6 }}>
                {timeline.length === 0
                  ? '推进数幕剧情、与各方人物密谈对质，或开启「战争迷雾」让远方区域在视野外发酵后，所有表面辞令与幕后真心的反差都会在此一一揭晓。'
                  : '点击上方「全部真相」可浏览本局已捕获的所有幕后细节。'}
              </div>
            </div>
          ) : (
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {filteredItems.map((item, idx) => {
                const shock = SHOCK_META[item.shockLevel] || SHOCK_META.medium;
                const sourceLabel = item.sourceKind ? SOURCE_LABELS[item.sourceKind] : undefined;
                return (
                  <article
                    key={item.id}
                    data-testid={`rashomon-card-${idx}`}
                    style={{
                      borderRadius: 11,
                      border: `1px solid ${
                        item.shockLevel === 'bombshell'
                          ? 'rgba(224, 90, 71, 0.45)'
                          : item.shockLevel === 'high'
                            ? 'rgba(212, 163, 89, 0.36)'
                            : 'var(--border-subtle)'
                      }`,
                      background:
                        item.shockLevel === 'bombshell'
                          ? 'linear-gradient(180deg, rgba(28, 21, 28, 0.94), rgba(16, 19, 28, 0.96))'
                          : 'rgba(19, 25, 36, 0.88)',
                      padding: '12px 14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    {/* Top Metadata Strip */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                        <span
                          className="pill"
                          style={{
                            background: shock.bg,
                            borderColor: shock.border,
                            color: shock.text,
                            fontWeight: 800,
                          }}
                        >
                          {item.shockLevel === 'bombshell' ? (
                            <Flame size={11} color={shock.dot} />
                          ) : (
                            <Zap size={11} color={shock.dot} />
                          )}
                          {shock.label}
                        </span>

                        <span className="pill mono" style={{ color: '#E8BE76', borderColor: 'rgba(212,163,89,0.32)' }}>
                          <Clock size={10.5} />
                          第 {item.tick} 幕 · {item.clockLabel}
                        </span>

                        <span className="pill" style={{ color: '#B4C1D6' }}>
                          <MapPin size={10.5} color="#7DA3C7" />
                          {item.zoneName}
                        </span>

                        {sourceLabel && (
                          <span
                            className="pill"
                            style={{
                              color: '#9BA8BE',
                              background: 'rgba(255,255,255,0.03)',
                              fontSize: 10.5,
                            }}
                          >
                            {sourceLabel}
                          </span>
                        )}
                      </div>

                      {/* Involved NPCs */}
                      {item.involvedNpcs.length > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                          <Users size={11.5} color="#8F9BB0" />
                          {item.involvedNpcs.map((name) => {
                            const accent = npcColorByName.get(name) || '#D4A359';
                            return (
                              <span
                                key={`${item.id}_${name}`}
                                className="pill"
                                style={{
                                  fontSize: 10.5,
                                  color: '#F3EBDA',
                                  borderColor: `${accent}66`,
                                  background: `${accent}1A`,
                                }}
                              >
                                <span
                                  style={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: '50%',
                                    background: accent,
                                  }}
                                />
                                {name}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Dramatic Dual Contrast: Fog Perception vs Hidden Reality */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
                        gap: 10,
                      }}
                    >
                      {/* Left: Muted Slate Fog Perception */}
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: 9,
                          background: 'rgba(13, 18, 27, 0.86)',
                          border: '1px solid rgba(148, 163, 184, 0.2)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 5,
                        }}
                      >
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: 11,
                            fontWeight: 700,
                            color: '#94A3B8',
                            letterSpacing: '0.02em',
                          }}
                        >
                          <CloudFog size={12} color="#94A3B8" />
                          你当时在迷雾中以为的
                        </div>
                        <div style={{ fontSize: 12.5, lineHeight: 1.62, color: '#B8C3D4' }}>
                          {item.whatYouSaw}
                        </div>
                      </div>

                      {/* Right: Warm Gold / Crimson Hidden Reality */}
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: 9,
                          background:
                            item.shockLevel === 'bombshell'
                              ? 'linear-gradient(145deg, rgba(224, 90, 71, 0.16), rgba(212, 163, 89, 0.12))'
                              : 'linear-gradient(145deg, rgba(212, 163, 89, 0.15), rgba(32, 26, 18, 0.72))',
                          border: `1px solid ${
                            item.shockLevel === 'bombshell'
                              ? 'rgba(224, 90, 71, 0.48)'
                              : 'rgba(212, 163, 89, 0.44)'
                          }`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 5,
                        }}
                      >
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: 11,
                            fontWeight: 800,
                            color: item.shockLevel === 'bombshell' ? '#FF9D8F' : '#F4CE84',
                            letterSpacing: '0.02em',
                          }}
                        >
                          <Zap
                            size={12}
                            color={item.shockLevel === 'bombshell' ? '#FF9D8F' : '#F4CE84'}
                          />
                          幕后实际发生的真相
                        </div>
                        <div style={{ fontSize: 12.6, lineHeight: 1.62, color: '#FAF2E1', fontWeight: 500 }}>
                          {item.whatActuallyHappened}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid var(--border-subtle)',
            background: 'rgba(11, 15, 22, 0.88)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 11.5, color: '#9BA6B9' }}>
            所有幕后暗流与角色内心真言已完整解封，导出小说时将自动附带《番外·拨云见日》章节
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <button type="button" className="btn" onClick={onClose}>
              返回剧场
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleExportNovel}
              data-testid="fog-export-novel-btn"
              style={{ padding: '8px 16px' }}
            >
              <BookOpen size={14} />
              导出含罗生门番外的小说 (.md)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
