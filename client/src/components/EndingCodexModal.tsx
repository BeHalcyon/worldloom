import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Compass,
  Eye,
  FileText,
  Flame,
  GitBranch,
  Lock,
  MessageSquare,
  Newspaper,
  Play,
  Scale,
  Search,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  getDomainLawPack,
  type EndingDefinition,
  type EndingRank,
  type MarkdownExportFormat,
  type UnlockedEndingRecord,
  type VitalsHistoryPoint,
  type WorldState,
} from '@worldloom/shared';
import { api } from '../api/client.js';
import { MOOD_VISUALS } from '../art/characterArt.js';
import { CharacterPortrait } from './CharacterPortrait.js';

interface Props {
  world: WorldState;
  onClose: () => void;
  onOpenPoster: () => void;
  onOpenExport?: (format?: MarkdownExportFormat) => void;
  onOpenFogReveal?: () => void;
  onOpenMonteCarlo?: () => void;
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

// ============================================================================
// Reusable Interactive SVG 「📈 局势演变趋势图」 (Used in Tab 3 & EndingCodexModal)
// ============================================================================

export interface VitalsTrendChartProps {
  world: WorldState;
  compact?: boolean;
}

interface ChartPointMeta {
  point: VitalsHistoryPoint;
  x: number;
  yTrust: number;
  yOrder: number;
  yPanic: number;
  isMilestone: boolean;
  milestoneTag?: string;
  headline: string;
  detail?: string;
}

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export const VitalsTrendChart: React.FC<VitalsTrendChartProps> = ({ world, compact = false }) => {
  const series = useMemo<VitalsHistoryPoint[]>(() => {
    if (world.vitalsHistory && world.vitalsHistory.length > 0) {
      return world.vitalsHistory;
    }
    return [
      {
        tick: world.environment.tick,
        clockLabel: world.environment.clockLabel,
        order: world.environment.vitals.order,
        trust: world.environment.vitals.trust,
        resources: world.environment.vitals.resources,
        panic: world.environment.vitals.panic,
        morale: world.environment.vitals.morale,
        activeRumors: world.rumors.length,
      },
    ];
  }, [world.vitalsHistory, world.environment, world.rumors.length]);

  const width = 560;
  const height = compact ? 168 : 196;
  const pad = { top: 16, right: 20, bottom: 26, left: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const beatByTick = useMemo(
    () => new Map((world.turnBeats || []).map((b) => [b.tick, b])),
    [world.turnBeats]
  );
  const dilemmaByTick = useMemo(
    () => new Map((world.resolvedDilemmas || []).map((d) => [d.tick, d])),
    [world.resolvedDilemmas]
  );
  const confrontationByTick = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of world.confrontations || []) {
      map.set(c.tick, `${c.initiatorName} × ${c.targetName} 正面交锋：${c.outcomeSummary}`);
    }
    return map;
  }, [world.confrontations]);
  const groupByTick = useMemo(() => {
    const map = new Map<number, string>();
    for (const g of world.groupDialogues || []) {
      map.set(
        g.tick,
        `多人对质（${g.targetNpcNames.join('、')}）：${g.clashSummary || g.playerText}`
      );
    }
    return map;
  }, [world.groupDialogues]);

  const points = useMemo<ChartPointMeta[]>(() => {
    const count = series.length;
    const toY = (val: number) =>
      pad.top + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;

    return series.map((pt, idx) => {
      const x =
        count <= 1
          ? pad.left + plotW / 2
          : pad.left + (idx / (count - 1)) * plotW;

      const dil = dilemmaByTick.get(pt.tick);
      const conf = confrontationByTick.get(pt.tick);
      const grp = groupByTick.get(pt.tick);
      const beat = beatByTick.get(pt.tick);
      const isEndingTick = Boolean(world.ending && world.ending.unlockedAtTick === pt.tick);

      const prev = idx > 0 ? series[idx - 1] : null;
      const bigSwing = prev
        ? Math.abs(pt.trust - prev.trust) +
            Math.abs(pt.order - prev.order) +
            Math.abs(pt.panic - prev.panic) >=
          18
        : false;

      let milestoneTag: string | undefined;
      if (isEndingTick) milestoneTag = '终局落定';
      else if (dil) milestoneTag = '危机拍板';
      else if (grp) milestoneTag = '多人对质';
      else if (conf) milestoneTag = '正面交锋';
      else if (bigSwing) milestoneTag = '剧烈转折';

      const headline = isEndingTick
        ? `终局达成：《${world.ending!.ending.title}》（${world.ending!.ending.rank}级）`
        : dil
          ? `拍板《${dil.title}》→ ${dil.choiceLabel}`
          : beat?.headline ||
            (pt.tick === 0 ? `序幕开场：${world.environment.headline}` : `第 ${pt.tick} 幕局势演化`);

      const detail =
        dil?.outcomeSummary ||
        beat?.bridgeFromPrevAct ||
        grp ||
        conf ||
        beat?.changes[0]?.summary;

      return {
        point: pt,
        x,
        yTrust: toY(pt.trust),
        yOrder: toY(pt.order),
        yPanic: toY(pt.panic),
        isMilestone: Boolean(milestoneTag),
        milestoneTag,
        headline,
        detail,
      };
    });
  }, [
    series,
    pad.left,
    pad.top,
    plotW,
    plotH,
    dilemmaByTick,
    confrontationByTick,
    groupByTick,
    beatByTick,
    world.ending,
    world.environment.headline,
  ]);

  const [selectedIdx, setSelectedIdx] = useState<number>(Math.max(0, points.length - 1));

  useEffect(() => {
    setSelectedIdx(Math.max(0, points.length - 1));
  }, [points.length, world.worldId]);

  const activeMeta = points[Math.min(selectedIdx, Math.max(0, points.length - 1))] || points[0];

  const trustPath = buildSmoothPath(points.map((p) => ({ x: p.x, y: p.yTrust })));
  const orderPath = buildSmoothPath(points.map((p) => ({ x: p.x, y: p.yOrder })));
  const panicPath = buildSmoothPath(points.map((p) => ({ x: p.x, y: p.yPanic })));

  const baseLineY = pad.top + plotH;
  const trustArea =
    points.length > 1
      ? `${trustPath} L ${points[points.length - 1].x.toFixed(1)} ${baseLineY} L ${points[0].x.toFixed(1)} ${baseLineY} Z`
      : '';
  const panicArea =
    points.length > 1
      ? `${panicPath} L ${points[points.length - 1].x.toFixed(1)} ${baseLineY} L ${points[0].x.toFixed(1)} ${baseLineY} Z`
      : '';

  const gradSuffix = compact ? 'compact' : 'modal';

  return (
    <div className="trend-chart-card" data-testid={compact ? 'story-trend-chart' : 'modal-trend-chart'}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <TrendingUp size={14} color="#E8BE76" />
          <strong className="serif" style={{ fontSize: compact ? 13 : 14.5, color: '#FAF3E3' }}>
            局势演变趋势图
          </strong>
          <span style={{ fontSize: 11, color: '#8A98AF' }}>
            （悬停或点击节点查看当幕转折）
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#8EE6DC' }}>
            <span style={{ width: 8, height: 2.5, borderRadius: 9, background: '#4BA39B' }} />
            信任
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#9AC7F2' }}>
            <span style={{ width: 8, height: 2.5, borderRadius: 9, background: '#5B9BD5' }} />
            秩序
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#FF9A8B' }}>
            <span style={{ width: 8, height: 2.5, borderRadius: 9, background: '#E05A47' }} />
            危机
          </span>
        </div>
      </div>

      <svg
        className="trend-chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="信任、秩序与危机走势图"
      >
        <defs>
          <linearGradient id={`trustFill_${gradSuffix}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4BA39B" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#4BA39B" stopOpacity="0.01" />
          </linearGradient>
          <linearGradient id={`panicFill_${gradSuffix}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E05A47" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#E05A47" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {[0, 25, 50, 75, 100].map((v) => {
          const y = pad.top + plotH - (v / 100) * plotH;
          return (
            <g key={v}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke={v === 50 ? 'rgba(232,223,200,0.16)' : 'rgba(232,223,200,0.07)'}
                strokeDasharray={v === 0 ? undefined : '3 4'}
                strokeWidth={1}
              />
              <text
                x={pad.left - 6}
                y={y + 3.5}
                textAnchor="end"
                fontSize={9.5}
                fill="#76849B"
                fontFamily="var(--font-mono)"
              >
                {v}
              </text>
            </g>
          );
        })}

        {/* Area fills */}
        {trustArea && <path d={trustArea} fill={`url(#trustFill_${gradSuffix})`} />}
        {panicArea && <path d={panicArea} fill={`url(#panicFill_${gradSuffix})`} />}

        {/* Active vertical crosshair */}
        {activeMeta && (
          <line
            x1={activeMeta.x}
            y1={pad.top}
            x2={activeMeta.x}
            y2={baseLineY}
            stroke="rgba(232, 190, 118, 0.45)"
            strokeDasharray="3 3"
            strokeWidth={1.2}
          />
        )}

        {/* Trend Lines */}
        {points.length > 1 && (
          <>
            <path d={orderPath} fill="none" stroke="#5B9BD5" strokeWidth={2} strokeLinecap="round" />
            <path d={panicPath} fill="none" stroke="#E05A47" strokeWidth={2.2} strokeLinecap="round" />
            <path d={trustPath} fill="none" stroke="#4BA39B" strokeWidth={2.4} strokeLinecap="round" />
          </>
        )}

        {/* Data points & X-axis labels */}
        {points.map((pm, idx) => {
          const isActive = idx === selectedIdx;
          const showLabel =
            points.length <= 10 ||
            idx === 0 ||
            idx === points.length - 1 ||
            idx % Math.ceil(points.length / 8) === 0 ||
            pm.isMilestone;
          const colW = points.length > 1 ? plotW / (points.length - 1) : plotW;

          return (
            <g
              key={`pt_${pm.point.tick}_${idx}`}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setSelectedIdx(idx)}
              onClick={() => setSelectedIdx(idx)}
              data-testid={`trend-point-${pm.point.tick}`}
            >
              {/* Wide invisible hover/click column */}
              <rect
                x={Math.max(pad.left, pm.x - colW / 2)}
                y={pad.top}
                width={Math.max(18, colW)}
                height={plotH + 22}
                fill="transparent"
              />

              {/* Glowing milestone halo */}
              {pm.isMilestone && (
                <circle
                  cx={pm.x}
                  cy={pm.yTrust}
                  r={isActive ? 9 : 7}
                  fill="rgba(232, 190, 118, 0.22)"
                  stroke="#E8BE76"
                  strokeWidth={1}
                />
              )}

              {/* Order dot */}
              <circle
                cx={pm.x}
                cy={pm.yOrder}
                r={isActive ? 4 : 2.6}
                fill="#5B9BD5"
                stroke="#0D121B"
                strokeWidth={1.2}
              />
              {/* Panic dot */}
              <circle
                cx={pm.x}
                cy={pm.yPanic}
                r={isActive ? 4.3 : 2.8}
                fill="#E05A47"
                stroke="#0D121B"
                strokeWidth={1.2}
              />
              {/* Trust dot */}
              <circle
                cx={pm.x}
                cy={pm.yTrust}
                r={isActive ? 4.6 : pm.isMilestone ? 3.8 : 3}
                fill={pm.isMilestone ? '#F5D68E' : '#4BA39B'}
                stroke="#0D121B"
                strokeWidth={1.3}
              />

              {showLabel && (
                <text
                  x={pm.x}
                  y={height - 7}
                  textAnchor="middle"
                  fontSize={9.5}
                  fontWeight={isActive ? 700 : 500}
                  fill={isActive ? '#F5D68E' : '#7E8BA3'}
                  fontFamily="var(--font-mono)"
                >
                  {pm.point.tick === 0 ? '序' : `M${pm.point.tick}`}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Interactive Selected Tick Inspector */}
      {activeMeta && (
        <div className="trend-point-inspector" data-testid="trend-point-inspector">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: '#E8BE76' }}>
                {activeMeta.point.tick === 0
                  ? `序幕 · ${activeMeta.point.clockLabel}`
                  : `第 ${activeMeta.point.tick} 幕 · ${activeMeta.point.clockLabel}`}
              </span>
              {activeMeta.milestoneTag && (
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '1px 6px',
                    borderRadius: 99,
                    background: 'rgba(232, 190, 118, 0.18)',
                    border: '1px solid rgba(232, 190, 118, 0.45)',
                    color: '#F5D692',
                  }}
                >
                  ★ {activeMeta.milestoneTag}
                </span>
              )}
            </div>

            <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11 }}>
              <span style={{ color: '#8EE6DC' }}>信任 {Math.round(activeMeta.point.trust)}</span>
              <span style={{ color: '#9AC7F2' }}>秩序 {Math.round(activeMeta.point.order)}</span>
              <span style={{ color: '#FF9A8B' }}>危机 {Math.round(activeMeta.point.panic)}</span>
            </div>
          </div>

          <div style={{ fontSize: 12, fontWeight: 700, color: '#F4ECDB', lineHeight: 1.45 }}>
            {activeMeta.headline}
          </div>
          {activeMeta.detail && (
            <div
              style={{
                fontSize: 11.4,
                color: '#A9B6CA',
                lineHeight: 1.45,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {activeMeta.detail}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Reusable 「🧭 本局操盘复盘」 Summary + Key Turning Points + 全员命运定格
// ============================================================================

export interface RunReviewSummaryProps {
  world: WorldState;
  compact?: boolean;
  showCastFates?: boolean;
  onSelectNpc?: (npcId: string) => void;
  onOpenEndingCodex?: () => void;
  onOpenPoster?: () => void;
}

export const RunReviewSummary: React.FC<RunReviewSummaryProps> = ({
  world,
  compact = false,
  showCastFates = false,
  onSelectNpc,
  onOpenEndingCodex,
  onOpenPoster,
}) => {
  const stats = useMemo(() => {
    const totalChats = world.npcs.reduce(
      (sum, npc) => sum + (npc.playerConversationHistory?.length || 0),
      0
    );
    const groupCount = (world.groupDialogues || []).length;
    const dilemmasCount = (world.resolvedDilemmas || []).length;
    const cluesCount = (world.clues || []).length;
    return { totalChats, groupCount, dilemmasCount, cluesCount };
  }, [world.npcs, world.groupDialogues, world.resolvedDilemmas, world.clues]);

  const turningPoints = useMemo(() => {
    const items: Array<{
      id: string;
      tick: number;
      tag: string;
      color: string;
      title: string;
      summary: string;
      priority: number;
    }> = [];

    for (const d of world.resolvedDilemmas || []) {
      items.push({
        id: `dil_${d.dilemmaId}_${d.tick}`,
        tick: d.tick,
        tag: '危机拍板',
        color: '#E8BE76',
        title: `第 ${d.tick} 幕 · ${d.title}（${d.choiceLabel}）`,
        summary: d.outcomeSummary,
        priority: 100 + d.tick,
      });
    }

    for (const g of (world.groupDialogues || []).slice(-3)) {
      items.push({
        id: `grp_${g.id}`,
        tick: g.tick,
        tag: '多人对质',
        color: '#FF9A8B',
        title: `第 ${g.tick} 幕 · 拉 ${g.targetNpcNames.join('、')} 当面对质`,
        summary: g.clashSummary || `你当面发难：“${g.playerText.slice(0, 42)}”`,
        priority: 85 + g.tick,
      });
    }

    const beatsSorted = [...(world.turnBeats || [])]
      .map((b) => ({
        beat: b,
        swing:
          Math.abs(b.vitalDeltas.trust) +
          Math.abs(b.vitalDeltas.order) +
          Math.abs(b.vitalDeltas.panic),
      }))
      .sort((a, b) => b.swing - a.swing);

    for (const { beat, swing } of beatsSorted.slice(0, 4)) {
      if (items.some((it) => it.tick === beat.tick && it.tag === '危机拍板')) continue;
      items.push({
        id: `beat_${beat.tick}`,
        tick: beat.tick,
        tag: '关键转折',
        color: '#8EE6DC',
        title: `第 ${beat.tick} 幕 · ${beat.headline}`,
        summary: beat.bridgeFromPrevAct || beat.changes[0]?.summary || beat.actTitle,
        priority: 50 + swing,
      });
    }

    return items
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 3)
      .sort((a, b) => a.tick - b.tick);
  }, [world.resolvedDilemmas, world.groupDialogues, world.turnBeats]);

  const factionById = useMemo(
    () => new Map(world.factions.map((f) => [f.id, f])),
    [world.factions]
  );
  const playedNpcId = world.playerPersona?.mode === 'role' ? world.playerPersona.npcId : undefined;
  const activeRoleName =
    world.playerPersona?.roleName || (world.playMode === 'player' ? world.player.name : '幕后导演');

  return (
    <div className="review-summary-card" data-testid={compact ? 'story-review-summary' : 'modal-review-summary'}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Compass size={14} color="#E8BE76" />
          <strong className="serif" style={{ fontSize: compact ? 13 : 14.5, color: '#FAF3E3' }}>
            本局操盘复盘
          </strong>
          <span
            className="pill"
            style={{
              fontSize: 10.5,
              padding: '1.5px 7px',
              borderColor: 'rgba(212,163,89,0.4)',
              color: '#F3D28B',
            }}
          >
            {world.playerPersona?.mode === 'god' ? activeRoleName : `扮演 ${activeRoleName}`}
          </span>
        </div>

        {compact && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {onOpenPoster && (
              <button
                type="button"
                className="btn btn-sm btn-teal"
                onClick={onOpenPoster}
                style={{ padding: '3px 8px', fontSize: 11 }}
              >
                🎨 分享海报
              </button>
            )}
            {onOpenEndingCodex && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={onOpenEndingCodex}
                style={{ padding: '3px 8px', fontSize: 11 }}
              >
                <BarChart3 size={11} />
                完整复盘
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4 Crisp Player Action Telemetry Counters */}
      <div className="review-stats-grid">
        <div className="review-stat-pill">
          <MessageSquare size={12} color="#8EE6DC" />
          <span style={{ color: '#9BA8BC' }}>交锋</span>
          <strong className="mono" style={{ color: '#FAF3E3' }}>
            {stats.totalChats} 轮
          </strong>
        </div>
        <div className="review-stat-pill">
          <Flame size={12} color="#FF9A8B" />
          <span style={{ color: '#9BA8BC' }}>多人对质</span>
          <strong className="mono" style={{ color: '#FAF3E3' }}>
            {stats.groupCount} 场
          </strong>
        </div>
        <div className="review-stat-pill">
          <Zap size={12} color="#E8BE76" />
          <span style={{ color: '#9BA8BC' }}>拍板</span>
          <strong className="mono" style={{ color: '#FAF3E3' }}>
            {stats.dilemmasCount} 次
          </strong>
        </div>
        <div className="review-stat-pill">
          <Search size={12} color="#CFC5FF" />
          <span style={{ color: '#9BA8BC' }}>查获线索</span>
          <strong className="mono" style={{ color: '#FAF3E3' }}>
            {stats.cluesCount} 条
          </strong>
        </div>
      </div>

      {/* 3 Key Turning Points */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 11.2, fontWeight: 700, color: '#C8B796', letterSpacing: '0.03em' }}>
          关键转折点复盘
        </div>
        {turningPoints.length === 0 ? (
          <div style={{ fontSize: 11.8, color: '#8E9CB3', lineHeight: 1.5 }}>
            你刚开场不久——与角色交锋、组织多人对质或在危机节点拍板后，本局三大关键转折将自动凝练在此。
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {turningPoints.map((tp, idx) => (
              <div key={tp.id} className="review-turning-item">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span
                    className="mono"
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      color: '#110E08',
                      background: tp.color,
                      borderRadius: 4,
                      padding: '1px 5px',
                    }}
                  >
                    0{idx + 1} · {tp.tag}
                  </span>
                  <strong style={{ fontSize: 12, color: '#F5ECDA' }}>{tp.title}</strong>
                </div>
                <div style={{ fontSize: 11.5, color: '#B3C0D4', lineHeight: 1.48 }}>
                  {tp.summary}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Full Cast Fate Snapshots (Shown in EndingCodexModal) */}
      {showCastFates && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 11.5,
              fontWeight: 700,
              color: '#C8B796',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Users size={12} color="#E8BE76" />
              全员命运定格（{world.npcs.length} 人）
            </span>
            <span style={{ fontSize: 10.8, color: '#8391A8', fontWeight: 500 }}>
              {world.status === 'completed' ? '终局立场与心境' : '当前立场与心境'}
            </span>
          </div>

          <div className="review-fate-grid" data-testid="review-cast-fates">
            {world.npcs.map((npc) => {
              const fac = factionById.get(npc.factionId);
              const mood = MOOD_VISUALS[npc.dominantMood] || MOOD_VISUALS.calm;
              const isSelf = playedNpcId === npc.id;
              const chatCnt = npc.playerConversationHistory?.length || 0;
              const trustScore = Math.round(npc.emotions.trust);
              const isHighEnding =
                world.ending?.ending.rank === 'S' || world.ending?.ending.rank === 'A';
              const recoveredFromBreak =
                Boolean(npc.breakingPointTriggered) &&
                (((npc.dominantMood === 'calm' || npc.dominantMood === 'hopeful') &&
                  npc.emotions.stress < 60 &&
                  npc.emotions.fear < 55) ||
                  (isHighEnding &&
                    npc.emotions.stress < 65 &&
                    npc.emotions.fear < 60 &&
                    npc.emotions.anger < 65));
              const stanceNote = isSelf
                ? `主角视角 · ${world.playerPersona?.goalSummary || npc.role}`
                : npc.breakingPointTriggered
                  ? recoveredFromBreak
                    ? `化险为夷 · 稳住阵脚（信任 ${trustScore}）`
                    : `⚡ ${npc.breakingPointLabel || '情绪突破临界点'}`
                  : chatCnt > 0
                    ? `与你交锋 ${chatCnt} 轮 · 信任 ${trustScore}`
                    : trustScore >= 60
                      ? `偏向稳健合作 · 信任 ${trustScore}`
                      : trustScore <= 35
                        ? `高度戒备对立 · 信任 ${trustScore}`
                        : `观望试探中 · 信任 ${trustScore}`;

              return (
                <div
                  key={npc.id}
                  className="review-fate-card"
                  style={{ cursor: onSelectNpc ? 'pointer' : 'default' }}
                  onClick={() => onSelectNpc?.(npc.id)}
                >
                  <CharacterPortrait
                    npc={npc}
                    theme={world.theme}
                    factionColor={fac?.color}
                    size="xs"
                    shape="circle"
                    showMoodBadge={false}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 12.5, color: '#F7EFE0' }}>{npc.name}</strong>
                      {isSelf && (
                        <span
                          style={{
                            fontSize: 9.5,
                            fontWeight: 800,
                            padding: '0.5px 5px',
                            borderRadius: 99,
                            background: '#E8BE76',
                            color: '#120E07',
                          }}
                        >
                          你
                        </span>
                      )}
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: 99,
                          border: `1px solid ${mood.color}55`,
                          color: mood.color,
                        }}
                      >
                        {mood.label}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: '#9AA8BE',
                        marginTop: 2,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={stanceNote}
                    >
                      {stanceNote}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Main Ending & Full Post-Game / Mid-Game Review Modal
// ============================================================================

export const EndingCodexModal: React.FC<Props> = ({
  world,
  onClose,
  onOpenPoster,
  onOpenExport,
  onOpenFogReveal,
  onOpenMonteCarlo,
  onForkReplay,
  onContinueSandbox,
  onEndingUpdated,
}) => {
  const [catalog, setCatalog] = useState<EndingDefinition[]>([]);
  const [ending, setEnding] = useState<UnlockedEndingRecord | null>(world.ending || null);
  const [unlockedIds, setUnlockedIds] = useState<string[]>(world.unlockedEndingIds || []);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);

  const activeDomainPack = getDomainLawPack(world.domainPackId);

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
  const isCompletedView = world.status === 'completed' || Boolean(ending);

  return (
    <div className="modal-backdrop" style={{ zIndex: 115 }} onClick={onClose} data-testid="ending-codex-modal">
      <div
        className="modal-card"
        style={{ width: 'min(960px, 95vw)', maxHeight: '92vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {isCompletedView ? <Trophy size={18} color="#E8BE76" /> : <BarChart3 size={18} color="#4BA39B" />}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div className="serif" style={{ fontSize: 17.5, fontWeight: 900, color: '#F5ECDA' }}>
                  {isCompletedView ? '终局完整复盘 · 镜界终章' : '当前阶段复盘 · 局势走势档案'}
                </div>
                <span
                  className="pill mono"
                  style={{
                    fontSize: 10.5,
                    borderColor: isCompletedView ? 'rgba(232,190,118,0.48)' : 'rgba(75,163,155,0.48)',
                    color: isCompletedView ? '#F4D58F' : '#8EE6DC',
                  }}
                >
                  第 {world.environment.tick}/{world.environment.maxTicks} 幕
                </span>
                {activeDomainPack && (
                  <span
                    className="pill"
                    data-testid="ending-domain-pack-badge"
                    title={`${activeDomainPack.name}（${activeDomainPack.subtitle}）\n${activeDomainPack.summary}`}
                    style={{
                      fontSize: 10.5,
                      borderColor: `${activeDomainPack.badgeColor}88`,
                      background: `${activeDomainPack.badgeColor}20`,
                      color: '#F6E8CC',
                    }}
                  >
                    <Scale size={11} color={activeDomainPack.badgeColor} />
                    {activeDomainPack.name}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA4B5', marginTop: 2 }}>
                {(() => {
                  const scenarioCatalog = catalog.filter((c) => c.scenarioId === world.scenarioId);
                  if (scenarioCatalog.length > 0) {
                    const scenarioUnlocked = scenarioCatalog.filter((c) => unlockedIds.includes(c.id)).length;
                    return `《${world.title}》 · 本剧本已解锁 ${scenarioUnlocked} / ${scenarioCatalog.length} 种结局 · 全剧场累计 ${unlockedIds.length} / ${catalog.length} 种`;
                  }
                  return `《${world.title}》 · 已跨世界线解锁 ${unlockedIds.length} / ${catalog.length || 12} 种命运结局`;
                })()}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              data-testid="ending-open-poster-btn"
              onClick={() => {
                onClose();
                onOpenPoster();
              }}
            >
              <Newspaper size={13} />
              🎨 生成电影级分享海报
            </button>
            {onOpenExport && (
              <button
                type="button"
                className="btn btn-sm"
                data-testid="ending-open-export-btn"
                style={{
                  borderColor: 'rgba(139, 127, 214, 0.5)',
                  background: 'rgba(139, 127, 214, 0.14)',
                  color: '#E3DCFF',
                }}
                onClick={() => {
                  onClose();
                  onOpenExport('novel');
                }}
              >
                <FileText size={13} />
                📖 导出小说 / 简报 (.md)
              </button>
            )}
            {!ending && (
              <button
                type="button"
                className="btn btn-sm btn-teal"
                onClick={handleEvaluateNow}
                disabled={evaluating}
              >
                <Award size={13} />
                {evaluating ? '正在结算…' : '立即结算结局'}
              </button>
            )}
            <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Active / Current Run Ending Showcase OR Mid-Game Status Strip */}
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
                gap: 13,
              }}
            >
              <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
                {/* Giant Embossed Rank Medallion */}
                <div
                  style={{
                    width: 84,
                    height: 84,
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
                      fontSize: ending.ending.rank === 'CHAOS' ? 19 : 36,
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
                      {ending.worldlineLabel} · 第{ending.unlockedAtTick}幕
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

              {/* One-Click Replay / Chronicle / V4 Warroom CTAs */}
              <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', paddingTop: 2 }}>
                {onOpenFogReveal && (
                  <button
                    type="button"
                    className="btn"
                    data-testid="ending-fog-reveal-btn"
                    style={{
                      borderColor: 'rgba(167, 148, 252, 0.65)',
                      background: 'linear-gradient(135deg, rgba(139, 127, 214, 0.24), rgba(66, 56, 132, 0.28))',
                      color: '#EFEAFF',
                      fontWeight: 700,
                    }}
                    onClick={() => {
                      onClose();
                      onOpenFogReveal();
                    }}
                  >
                    <Eye size={14} color="#D4C7FF" />
                    揭开迷雾：幕后罗生门真相回放
                  </button>
                )}
                {onOpenMonteCarlo && (
                  <button
                    type="button"
                    className="btn"
                    data-testid="ending-montecarlo-btn"
                    style={{
                      borderColor: 'rgba(232, 152, 79, 0.62)',
                      background: 'linear-gradient(135deg, rgba(224, 122, 71, 0.22), rgba(212, 163, 89, 0.16))',
                      color: '#FCE2B8',
                      fontWeight: 700,
                    }}
                    onClick={() => {
                      onClose();
                      onOpenMonteCarlo();
                    }}
                  >
                    <Zap size={14} color="#F2B86B" />
                    20 路蒙特卡洛压力测试
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onClose();
                    onOpenPoster();
                  }}
                >
                  <Newspaper size={14} />
                  🎨 生成电影级分享海报
                </button>
                {onOpenExport && (
                  <button
                    type="button"
                    className="btn"
                    style={{
                      borderColor: 'rgba(139, 127, 214, 0.52)',
                      background: 'rgba(139, 127, 214, 0.14)',
                      color: '#E3DCFF',
                    }}
                    onClick={() => {
                      onClose();
                      onOpenExport('briefing');
                    }}
                  >
                    <FileText size={14} />
                    导出局势简报 / 小说 (.md)
                  </button>
                )}
                <button
                  type="button"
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
                  type="button"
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
                flexDirection: 'column',
                gap: 11,
                borderColor: 'rgba(75, 163, 155, 0.45)',
                background: 'linear-gradient(135deg, rgba(20, 34, 42, 0.85), rgba(16, 22, 33, 0.92))',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: '#F2E9D6', marginBottom: 4 }}>
                    当前阶段复盘 · 推演至第 {world.environment.tick} / {world.environment.maxTicks} 幕
                  </div>
                  <div style={{ fontSize: 12, color: '#A5B4C8', lineHeight: 1.5 }}>
                    下方已汇总你的走势曲线、关键操盘与全员状态；抵达终局将自动定格结局，也可随时揭雾回放、发起压力测试或提前结算。
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-teal"
                    onClick={() => {
                      onClose();
                      onOpenPoster();
                    }}
                  >
                    <Newspaper size={13} />
                    🎨 生成阶段海报
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleEvaluateNow}
                    disabled={evaluating}
                  >
                    <Sparkles size={13} />
                    {evaluating ? '结算中…' : '提前结算结局'}
                  </button>
                </div>
              </div>

              {(onOpenFogReveal || onOpenMonteCarlo) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {onOpenFogReveal && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      data-testid="ending-fog-reveal-btn"
                      style={{
                        borderColor: 'rgba(167, 148, 252, 0.62)',
                        background: 'rgba(139, 127, 214, 0.18)',
                        color: '#EDE7FF',
                        fontWeight: 700,
                      }}
                      onClick={() => {
                        onClose();
                        onOpenFogReveal();
                      }}
                    >
                      <Eye size={13} color="#D4C7FF" />
                      揭开迷雾：幕后罗生门真相回放
                    </button>
                  )}
                  {onOpenMonteCarlo && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      data-testid="ending-montecarlo-btn"
                      style={{
                        borderColor: 'rgba(232, 152, 79, 0.58)',
                        background: 'rgba(224, 122, 71, 0.16)',
                        color: '#FCE2B8',
                        fontWeight: 700,
                      }}
                      onClick={() => {
                        onClose();
                        onOpenMonteCarlo();
                      }}
                    >
                      <Zap size={13} color="#F2B86B" />
                      20 路蒙特卡洛压力测试
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Interactive SVG Vitals Trend Chart */}
          <VitalsTrendChart world={world} />

          {/* Comprehensive Run Review Summary + 3 Key Turning Points + All Cast Fates */}
          <RunReviewSummary world={world} showCastFates />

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
