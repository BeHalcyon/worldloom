import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  GitBranch,
  Lock,
  Newspaper,
  Play,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { EndingDefinition, EndingRank, UnlockedEndingRecord, WorldState } from '@worldloom/shared';
import { api } from '../api/client.js';

interface Props {
  world: WorldState;
  onClose: () => void;
  onOpenPoster: () => void;
  onForkReplay: () => Promise<void>;
  onContinueSandbox: () => Promise<void>;
  onEndingUpdated: () => Promise<void>;
}

const RANK_STYLE: Record<EndingRank, { bg: string; border: string; text: string; label: string }> = {
  S: {
    bg: 'linear-gradient(135deg, rgba(242,201,107,0.3), rgba(75,163,155,0.22))',
    border: '#F2C96B',
    text: '#FFE299',
    label: 'S · 传奇破局',
  },
  A: {
    bg: 'linear-gradient(135deg, rgba(75,163,155,0.26), rgba(91,155,213,0.2))',
    border: '#4BA39B',
    text: '#8EE0D8',
    label: 'A · 稳健终章',
  },
  B: {
    bg: 'linear-gradient(135deg, rgba(139,158,183,0.22), rgba(157,140,214,0.18))',
    border: '#8B9EB7',
    text: '#CBD7E8',
    label: 'B · 胶着余音',
  },
  C: {
    bg: 'linear-gradient(135deg, rgba(201,106,75,0.24), rgba(108,127,153,0.18))',
    border: '#C96A4B',
    text: '#F0AE97',
    label: 'C · 苦涩代价',
  },
  CHAOS: {
    bg: 'linear-gradient(135deg, rgba(224,90,71,0.3), rgba(139,127,214,0.2))',
    border: '#E05A47',
    text: '#FF9A8B',
    label: 'CHAOS · 混沌奇点',
  },
};

export const EndingCodexModal: React.FC<Props> = ({
  world,
  onClose,
  onOpenPoster,
  onForkReplay,
  onContinueSandbox,
  onEndingUpdated,
}) => {
  const [catalog, setCatalog] = useState<EndingDefinition[]>([]);
  const [ending, setEnding] = useState<UnlockedEndingRecord | null>(world.ending || null);
  const [unlockedIds, setUnlockedIds] = useState<string[]>(world.unlockedEndingIds || []);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getEndingCodex(world.worldId)
      .then((res) => {
        if (!active) return;
        setCatalog(res.catalog);
        setEnding(res.ending);
        setUnlockedIds(res.unlockedEndingIds);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [world.worldId, world.ending?.ending.id, world.unlockedEndingIds?.length]);

  const handleEvaluateNow = async () => {
    setEvaluating(true);
    try {
      const res = await api.evaluateEnding(world.worldId);
      setCatalog(res.catalog);
      setEnding(res.ending);
      setUnlockedIds(res.unlockedEndingIds);
      await onEndingUpdated();
    } finally {
      setEvaluating(false);
    }
  };

  const unlockedSet = new Set(unlockedIds);
  const rankMeta = ending ? RANK_STYLE[ending.ending.rank] : null;

  return (
    <div className="modal-backdrop" style={{ zIndex: 115 }} data-testid="ending-codex-modal">
      <div className="modal-card" style={{ width: 'min(940px, 95vw)', maxHeight: '90vh' }}>
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Trophy size={18} color="#E8BE76" />
            <div>
              <div className="serif" style={{ fontSize: 17, fontWeight: 800, color: '#F5ECDA' }}>
                镜界终章 · 多重结局图鉴
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA4B5' }}>
                已跨世界线解锁 {unlockedIds.length} / {catalog.length || 12} 种命运结局
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {!ending && (
              <button
                className="btn btn-sm btn-primary"
                onClick={handleEvaluateNow}
                disabled={evaluating}
              >
                <Award size={13} />
                {evaluating ? '正在结算…' : '立即结算当前结局'}
              </button>
            )}
            <button className="btn btn-sm btn-ghost" onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Active / Current Run Ending Showcase */}
          {ending && rankMeta ? (
            <div
              style={{
                borderRadius: 14,
                border: `1px solid ${rankMeta.border}`,
                background:
                  'radial-gradient(circle at 14% 25%, rgba(212,163,89,0.16), transparent 55%), rgba(11, 15, 23, 0.9)',
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
                {/* Giant Embossed Rank Medallion */}
                <div
                  style={{
                    width: 86,
                    height: 86,
                    borderRadius: 16,
                    background: rankMeta.bg,
                    border: `2px solid ${rankMeta.border}`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    boxShadow: `0 0 28px ${rankMeta.border}44`,
                  }}
                >
                  <span
                    className="serif"
                    style={{
                      fontSize: ending.ending.rank === 'CHAOS' ? 20 : 38,
                      fontWeight: 900,
                      color: rankMeta.text,
                      lineHeight: 1,
                    }}
                  >
                    {ending.ending.rank}
                  </span>
                  <span className="mono" style={{ fontSize: 10, color: '#EDE5D2', marginTop: 4 }}>
                    {ending.score} PTS
                  </span>
                </div>

                {/* Title & Verdict */}
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span
                      className="pill"
                      style={{ borderColor: rankMeta.border, color: rankMeta.text, fontSize: 10.5 }}
                    >
                      {rankMeta.label}
                    </span>
                    <span className="pill mono" style={{ fontSize: 10.5 }}>
                      {ending.worldlineLabel} · 第{ending.unlockedAtTick}刻
                    </span>
                    {ending.missionCompleted && (
                      <span
                        className="pill"
                        style={{
                          borderColor: '#4BA39B',
                          background: 'rgba(75,163,155,0.2)',
                          color: '#8EE0D8',
                          fontSize: 10.5,
                        }}
                      >
                        <CheckCircle2 size={11} />
                        角色使命达成！
                      </span>
                    )}
                  </div>
                  <h2 className="serif" style={{ margin: '2px 0 4px', fontSize: 22, color: '#F7EFE0' }}>
                    {ending.ending.title}
                  </h2>
                  <div className="mono" style={{ fontSize: 10.5, letterSpacing: '0.1em', color: '#9AA5B8' }}>
                    {ending.ending.subtitle}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 13.5, color: '#EFE6D2', lineHeight: 1.65, fontWeight: 500 }}>
                {ending.ending.verdict}
              </div>

              <div
                className="serif"
                style={{
                  fontSize: 12.8,
                  color: '#B6C0D1',
                  lineHeight: 1.7,
                  padding: '10px 13px',
                  background: 'rgba(255,255,255,0.03)',
                  borderLeft: `3px solid ${rankMeta.border}`,
                  borderRadius: '0 8px 8px 0',
                }}
              >
                {ending.ending.epilogue}
              </div>

              {/* Run Key Telemetry Strip */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {[
                  { label: '秩序', val: ending.keyStats.order, color: '#5B9BD5' },
                  { label: '信任', val: ending.keyStats.trust, color: '#4BA39B' },
                  { label: '资源', val: ending.keyStats.resources, color: '#D4A359' },
                  { label: '恐慌', val: ending.keyStats.panic, color: '#E05A47' },
                  { label: '士气', val: ending.keyStats.morale, color: '#9AD6A5' },
                  { label: '关键线索', val: `${ending.keyStats.cluesFound} 条`, color: '#A688F2' },
                  { label: '危机抉择', val: `${ending.keyStats.dilemmasResolved} 次`, color: '#E8BE76' },
                ].map((s) => (
                  <span
                    key={s.label}
                    className="pill mono"
                    style={{ borderColor: `${s.color}55`, color: '#EDE5D2', fontSize: 11 }}
                  >
                    <span style={{ color: '#9BA4B5' }}>{s.label}</span>
                    <strong style={{ color: s.color }}>{s.val}</strong>
                  </span>
                ))}
              </div>

              {/* One-Click Replay / Chronicle / Extend CTAs */}
              <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', paddingTop: 4 }}>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    onClose();
                    onOpenPoster();
                  }}
                >
                  <Newspaper size={14} />
                  一键生成《时代特刊》海报
                </button>
                <button
                  className="btn btn-teal"
                  onClick={async () => {
                    await onForkReplay();
                    onClose();
                  }}
                >
                  <GitBranch size={14} />
                  分裂平行世界线冲击新结局
                </button>
                <button
                  className="btn"
                  onClick={async () => {
                    await onContinueSandbox();
                    onClose();
                  }}
                >
                  <Play size={14} />
                  延长沙盒继续推演 (+16刻)
                </button>
              </div>
            </div>
          ) : (
            <div
              className="section-card"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                borderColor: 'var(--border-gold)',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5, color: '#F2E9D6', marginBottom: 4 }}>
                  当前世界线尚在推演中（第 {world.environment.tick} / {world.environment.maxTicks} 刻）
                </div>
                <div style={{ fontSize: 12, color: '#9BA4B5' }}>
                  抵达终局刻数时将自动解锁对应结局奖杯；你也可以随时点击右上角「立即结算当前结局」提前预览并收藏。
                </div>
              </div>
              <button className="btn btn-primary" onClick={handleEvaluateNow} disabled={evaluating}>
                <Sparkles size={13} />
                {evaluating ? '结算中…' : '立即结算结局'}
              </button>
            </div>
          )}

          {/* 12-Ending Codex Grid */}
          <div>
            <div className="section-title" style={{ marginBottom: 10 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Award size={13} />
                全结局收藏墙（共 {catalog.length || 12} 种 · 分叉世界线可跨分支累计收集）
              </span>
            </div>

            {loading ? (
              <div style={{ fontSize: 12.5, color: '#8F9BB0', padding: 14 }}>正在加载结局图鉴…</div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))',
                  gap: 10,
                }}
              >
                {catalog.map((item) => {
                  const isUnlocked = unlockedSet.has(item.id);
                  const isCurrent = ending?.ending.id === item.id;
                  const rStyle = RANK_STYLE[item.rank];

                  return (
                    <div
                      key={item.id}
                      style={{
                        borderRadius: 10,
                        padding: '11px 12px',
                        background: isUnlocked
                          ? 'rgba(22, 29, 42, 0.92)'
                          : 'rgba(13, 17, 25, 0.72)',
                        border: `1px solid ${
                          isCurrent
                            ? rStyle.border
                            : isUnlocked
                              ? `${item.badgeColor}66`
                              : 'rgba(232, 223, 200, 0.08)'
                        }`,
                        boxShadow: isCurrent ? `0 0 18px ${rStyle.border}33` : undefined,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        opacity: isUnlocked ? 1 : 0.72,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span
                          className="pill mono"
                          style={{
                            borderColor: isUnlocked ? rStyle.border : 'var(--border-subtle)',
                            color: isUnlocked ? rStyle.text : '#7D879A',
                            fontSize: 10,
                            padding: '2px 7px',
                          }}
                        >
                          {item.rank}
                        </span>
                        {isCurrent ? (
                          <span style={{ fontSize: 10, color: '#FFE299', fontWeight: 700 }}>★ 当前达成</span>
                        ) : isUnlocked ? (
                          <span style={{ fontSize: 10, color: '#8EE0D8' }}>✓ 已解锁</span>
                        ) : (
                          <span style={{ fontSize: 10, color: '#707B90', display: 'flex', alignItems: 'center', gap: 3 }}>
                            <Lock size={10} />
                            未解锁
                          </span>
                        )}
                      </div>

                      <div
                        className="serif"
                        style={{
                          fontWeight: 700,
                          fontSize: 13.5,
                          color: isUnlocked ? '#F5ECDA' : '#8D98AB',
                        }}
                      >
                        {item.title}
                      </div>

                      <div style={{ fontSize: 11.2, color: isUnlocked ? '#B7C1D2' : '#768298', lineHeight: 1.5 }}>
                        {isUnlocked ? item.verdict : `解锁条件：${item.unlockHint}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
