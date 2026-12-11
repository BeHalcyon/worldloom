import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Flame,
  GitBranch,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserX,
  X,
  Zap,
} from 'lucide-react';
import type {
  EndingRank,
  MonteCarloPolicyPreset,
  MonteCarloReport,
  MonteCarloRunSample,
  WorldState,
} from '@worldloom/shared';
import { api } from '../api/client.js';
import { CharacterPortrait } from './CharacterPortrait.js';

interface Props {
  world: WorldState;
  onClose: () => void;
  onWorldUpdated: (world: WorldState) => void;
}

interface PolicyPresetMeta {
  id: MonteCarloPolicyPreset;
  label: string;
  shortHint: string;
  accent: string;
}

const POLICY_PRESETS: PolicyPresetMeta[] = [
  {
    id: 'baseline',
    label: '当前基线',
    shortHint: '维持现行规则与自然推演',
    accent: '#E8BE76',
  },
  {
    id: 'transparent_relief',
    label: '全面透明安抚',
    shortHint: '公开信息 · 缓解恐慌与疑虑',
    accent: '#4BA39B',
  },
  {
    id: 'iron_crackdown',
    label: '高压铁腕封控',
    shortHint: '强硬秩序 · 压制流言但易反弹',
    accent: '#E05A47',
  },
  {
    id: 'backchannel_deal',
    label: '暗线私下交易',
    shortHint: '稳住资源与关键派系私下妥协',
    accent: '#8B7FD6',
  },
];

const RANK_BADGE: Record<EndingRank, { bg: string; border: string; text: string }> = {
  S: {
    bg: 'rgba(242, 201, 107, 0.22)',
    border: 'rgba(242, 201, 107, 0.65)',
    text: '#FFE299',
  },
  A: {
    bg: 'rgba(75, 163, 155, 0.22)',
    border: 'rgba(75, 163, 155, 0.62)',
    text: '#8EE0D8',
  },
  B: {
    bg: 'rgba(139, 158, 183, 0.18)',
    border: 'rgba(139, 158, 183, 0.45)',
    text: '#CBD7E8',
  },
  C: {
    bg: 'rgba(217, 122, 66, 0.22)',
    border: 'rgba(217, 122, 66, 0.58)',
    text: '#F7B489',
  },
  CHAOS: {
    bg: 'rgba(224, 90, 71, 0.24)',
    border: 'rgba(224, 90, 71, 0.68)',
    text: '#FF9A8B',
  },
};

function clampPercent(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export const MonteCarloModal: React.FC<Props> = ({ world, onClose, onWorldUpdated }) => {
  const [policyPreset, setPolicyPreset] = useState<MonteCarloPolicyPreset>('baseline');
  const [runCount, setRunCount] = useState<10 | 20>(20);
  const [report, setReport] = useState<MonteCarloReport | null>(null);
  const [running, setRunning] = useState(false);
  const [jumpingSeed, setJumpingSeed] = useState<number | null>(null);
  const [selectedSampleSeed, setSelectedSampleSeed] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const autoRanRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const npcById = useMemo(() => new Map(world.npcs.map((n) => [n.id, n])), [world.npcs]);
  const activeBranch = useMemo(
    () => world.branches.find((b) => b.id === world.activeBranchId),
    [world.branches, world.activeBranchId]
  );

  const executeStressTest = useCallback(
    async (count: number, preset: MonteCarloPolicyPreset) => {
      setRunning(true);
      setError(null);
      try {
        const res = await api.runStressTest(world.worldId, {
          runCount: count,
          policyPreset: preset,
        });
        if (!mountedRef.current) return;
        setReport(res.report);
        setSelectedSampleSeed(res.report.worstRun?.seed ?? res.report.samples[0]?.seed ?? null);
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (mountedRef.current) {
          setRunning(false);
        }
      }
    },
    [world.worldId]
  );

  // Auto-run a fast 12-run baseline test on mount if no report yet
  useEffect(() => {
    if (autoRanRef.current) return;
    autoRanRef.current = true;
    void executeStressTest(12, 'baseline');
  }, [executeStressTest]);

  const handleJumpToSample = async (sample: MonteCarloRunSample, customLabel?: string) => {
    if (!report || jumpingSeed !== null) return;
    setJumpingSeed(sample.seed);
    setError(null);
    try {
      const label =
        customLabel ||
        `压测救火·#${sample.runIndex + 1} (${sample.endingRank}·${sample.endingTitle.slice(0, 10)})`;
      const res = await api.jumpToStressTestRun(world.worldId, {
        seed: sample.seed,
        policyPreset: report.policyPreset,
        label,
      });
      if (!mountedRef.current) return;
      onWorldUpdated(res.world);
      onClose();
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : String(err));
      setJumpingSeed(null);
    }
  };

  const selectedSample = useMemo<MonteCarloRunSample | null>(() => {
    if (!report || report.samples.length === 0) return null;
    if (selectedSampleSeed !== null) {
      const found = report.samples.find((s) => s.seed === selectedSampleSeed);
      if (found) return found;
    }
    return report.worstRun || report.samples[0];
  }, [report, selectedSampleSeed]);

  // Stacked bar normalized segment widths (keeps visual bar clean even if collapse & chaos overlap)
  const barSegments = useMemo(() => {
    if (!report) return { survival: 0, collapse: 0, chaos: 0 };
    const s = Math.max(0, report.survivalRate);
    const ch = Math.max(0, report.chaosRate);
    const col = Math.max(0, report.collapseRate);
    const sum = s + col + ch;
    if (sum <= 0) return { survival: 34, collapse: 33, chaos: 33 };
    return {
      survival: (s / sum) * 100,
      collapse: (col / sum) * 100,
      chaos: (ch / sum) * 100,
    };
  }, [report]);

  return (
    <div className="modal-backdrop" onClick={onClose} data-testid="monte-carlo-modal">
      <div
        className="modal-card"
        style={{
          width: 'min(980px, 95vw)',
          maxHeight: '90vh',
          borderColor: 'rgba(212, 163, 89, 0.52)',
          boxShadow: '0 28px 90px rgba(0, 0, 0, 0.76), 0 0 42px rgba(212, 163, 89, 0.08)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="modal-header"
          style={{
            padding: '11px 18px',
            background: 'linear-gradient(135deg, rgba(212, 163, 89, 0.12), rgba(224, 90, 71, 0.07) 55%, rgba(16, 22, 33, 0.6))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'linear-gradient(135deg, rgba(232, 190, 118, 0.22), rgba(224, 90, 71, 0.18))',
                border: '1px solid rgba(232, 190, 118, 0.45)',
                flexShrink: 0,
              }}
            >
              <Activity size={18} color="#E8BE76" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="serif" style={{ fontSize: 17.5, fontWeight: 900, color: '#FAF3E3' }}>
                  蒙特卡洛前瞻压力测试 · 平行世界线推演
                </span>
                <span
                  className="pill mono"
                  style={{
                    fontSize: 10.5,
                    borderColor: 'rgba(212, 163, 89, 0.4)',
                    color: '#E8BE76',
                    background: 'rgba(212, 163, 89, 0.1)',
                  }}
                >
                  第 {world.environment.tick}/{world.environment.maxTicks} 幕 · {activeBranch?.label || '主线'}
                </span>
                {report && (
                  <span
                    className="pill mono"
                    style={{
                      fontSize: 10.5,
                      borderColor: 'rgba(75, 163, 155, 0.4)',
                      color: '#8EE0D8',
                      background: 'rgba(75, 163, 155, 0.1)',
                    }}
                  >
                    已推演 {report.runCount} 路 · {report.elapsedMs}ms
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA6B9', marginTop: 2 }}>
                基于《{world.title}》当前局势并行推演多条随机命运分支，提前揪出崩盘诱因与高危倒戈人物，一键钻入最惨世界线救火
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClose}
            aria-label="关闭压力测试弹窗"
            style={{ flexShrink: 0, padding: 6 }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Control Bar: 4 Policy Presets + Run Count Toggle + Primary CTA */}
        <div
          style={{
            padding: '8px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'rgba(11, 15, 22, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
            <span style={{ fontSize: 11, color: '#8C97AB', fontWeight: 700, marginRight: 2 }}>策略假设</span>
            {POLICY_PRESETS.map((preset) => {
              const active = policyPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPolicyPreset(preset.id)}
                  title={preset.shortHint}
                  data-testid={`mc-policy-${preset.id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 11px',
                    borderRadius: 99,
                    fontSize: 11.5,
                    fontWeight: active ? 700 : 500,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    border: `1px solid ${active ? preset.accent : 'rgba(232, 223, 200, 0.14)'}`,
                    background: active ? `${preset.accent}22` : 'rgba(255,255,255,0.03)',
                    color: active ? '#FAF3E3' : '#A4AEC0',
                  }}
                >
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: preset.accent,
                      opacity: active ? 1 : 0.55,
                    }}
                  />
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <div
              style={{
                display: 'inline-flex',
                borderRadius: 8,
                padding: 2,
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {([10, 20] as const).map((cnt) => {
                const active = runCount === cnt;
                return (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setRunCount(cnt)}
                    data-testid={`mc-runs-${cnt}`}
                    className="mono"
                    style={{
                      padding: '4px 10px',
                      borderRadius: 6,
                      border: 'none',
                      fontSize: 11.5,
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                      background: active ? 'rgba(212, 163, 89, 0.24)' : 'transparent',
                      color: active ? '#F5D592' : '#8F9BB0',
                    }}
                  >
                    {cnt} 路
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="btn btn-primary"
              disabled={running}
              onClick={() => void executeStressTest(runCount, policyPreset)}
              data-testid="mc-run-btn"
              style={{ padding: '7px 14px', fontSize: 12 }}
            >
              {running ? <Loader2 size={14} className="story-spin" /> : <Zap size={14} />}
              {running ? '推演中…' : '立即启动压力测试'}
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 18px' }}>
          {error && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'rgba(224, 90, 71, 0.14)',
                border: '1px solid rgba(224, 90, 71, 0.45)',
                color: '#FFAEA2',
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <span>压力测试执行失败：{error}</span>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => void executeStressTest(runCount, policyPreset)}
              >
                <RefreshCw size={12} />
                重试
              </button>
            </div>
          )}

          {!report && running && (
            <div
              style={{
                padding: '54px 20px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
                color: '#C5CFDF',
              }}
            >
              <Sparkles size={26} color="#E8BE76" />
              <div className="serif" style={{ fontSize: 16, fontWeight: 800, color: '#FAF2DF' }}>
                正在并行推演 12 路基线命运分支…
              </div>
              <div style={{ fontSize: 12, color: '#8F9BB0' }}>
                高速本地认知内核正在独立演化每条时间线的 NPC 压力、谣言扩散与危机抉择
              </div>
            </div>
          )}

          {report && (
            <>
              {/* Executive Verdict + Stacked Probability Bar + Averages */}
              <div
                className="section-card"
                style={{
                  background: 'linear-gradient(160deg, rgba(24, 31, 45, 0.9), rgba(14, 19, 28, 0.94))',
                  borderColor: 'rgba(212, 163, 89, 0.34)',
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 4 }}>
                      <BarChart3 size={14} color="#E8BE76" />
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: '#E8BE76', letterSpacing: '0.04em' }}>
                        战略风险研判 · {report.policyLabel}（{report.runCount} 路并行样本）
                      </span>
                      {report.policyPreset !== policyPreset && (
                        <span
                          className="pill"
                          style={{
                            fontSize: 10,
                            padding: '1px 7px',
                            borderColor: 'rgba(232, 190, 118, 0.5)',
                            color: '#FFE09E',
                            background: 'rgba(212, 163, 89, 0.14)',
                          }}
                        >
                          已切换策略 · 点击右上启动新压测
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 13, lineHeight: 1.55, color: '#F2E9D6', fontWeight: 500 }}>
                      {report.executiveVerdict}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '8px 14px',
                      borderRadius: 10,
                      background: 'rgba(212, 163, 89, 0.1)',
                      border: '1px solid rgba(212, 163, 89, 0.35)',
                      textAlign: 'right',
                      flexShrink: 0,
                    }}
                  >
                    <div style={{ fontSize: 10.5, color: '#A4AEC0' }}>平均综合评分</div>
                    <div className="mono" style={{ fontSize: 22, fontWeight: 800, color: '#FFE09E', lineHeight: 1.15 }}>
                      {Math.round(report.avgScore)}
                      <span style={{ fontSize: 11, fontWeight: 500, color: '#A4AEC0', marginLeft: 3 }}>分</span>
                    </div>
                  </div>
                </div>

                {/* Stacked Probability Bar */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      marginBottom: 6,
                      fontSize: 11.5,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#8EE0D8', fontWeight: 700 }}>
                        <ShieldCheck size={13} color="#4BA39B" />
                        稳态存活率 <span className="mono">{clampPercent(report.survivalRate)}%</span>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#F7B489', fontWeight: 700 }}>
                        <AlertTriangle size={13} color="#D97A42" />
                        危局崩盘率 <span className="mono">{clampPercent(report.collapseRate)}%</span>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#FF9A8B', fontWeight: 700 }}>
                        <ShieldAlert size={13} color="#E05A47" />
                        失控混沌率 <span className="mono">{clampPercent(report.chaosRate)}%</span>
                      </span>
                    </div>
                    <span className="mono" style={{ fontSize: 10.5, color: '#8A95A8' }}>
                      起点第 {report.baseTick} 幕
                    </span>
                  </div>

                  <div
                    style={{
                      width: '100%',
                      height: 14,
                      borderRadius: 99,
                      overflow: 'hidden',
                      display: 'flex',
                      background: 'rgba(255, 255, 255, 0.06)',
                      border: '1px solid rgba(232, 223, 200, 0.14)',
                    }}
                  >
                    {barSegments.survival > 0 && (
                      <div
                        style={{
                          width: `${barSegments.survival}%`,
                          background: 'linear-gradient(90deg, #3A8E86, #5BC2B7)',
                          transition: 'width 0.3s ease',
                        }}
                        title={`稳态存活率 ${clampPercent(report.survivalRate)}%`}
                      />
                    )}
                    {barSegments.collapse > 0 && (
                      <div
                        style={{
                          width: `${barSegments.collapse}%`,
                          background: 'linear-gradient(90deg, #C86A36, #E5924E)',
                          transition: 'width 0.3s ease',
                        }}
                        title={`危局崩盘率 ${clampPercent(report.collapseRate)}%`}
                      />
                    )}
                    {barSegments.chaos > 0 && (
                      <div
                        style={{
                          width: `${barSegments.chaos}%`,
                          background: 'linear-gradient(90deg, #C83E30, #EF6553)',
                          transition: 'width 0.3s ease',
                        }}
                        title={`失控混沌率 ${clampPercent(report.chaosRate)}%`}
                      />
                    )}
                  </div>
                </div>

                {/* Avg Final Vitals + Avg Final Ledger Readouts */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center' }}>
                  <span style={{ fontSize: 10.5, color: '#8A95A8', fontWeight: 700 }}>终局均值指标</span>
                  <span className="pill mono" style={{ color: '#CBD7E8' }}>
                    秩序 {Math.round(report.avgFinalVitals.order)}
                  </span>
                  <span className="pill mono" style={{ color: '#8EE0D8', borderColor: 'rgba(75,163,155,0.35)' }}>
                    信任 {Math.round(report.avgFinalVitals.trust)}
                  </span>
                  <span className="pill mono" style={{ color: '#F0CB85', borderColor: 'rgba(212,163,89,0.35)' }}>
                    资源 {Math.round(report.avgFinalVitals.resources)}
                  </span>
                  <span className="pill mono" style={{ color: '#FF9A8B', borderColor: 'rgba(224,90,71,0.38)' }}>
                    恐慌 {Math.round(report.avgFinalVitals.panic)}
                  </span>
                  <span className="pill mono" style={{ color: '#C6BCFA', borderColor: 'rgba(139,127,214,0.35)' }}>
                    士气 {Math.round(report.avgFinalVitals.morale)}
                  </span>

                  {report.avgFinalLedger && report.avgFinalLedger.length > 0 && (
                    <>
                      <span style={{ width: 1, height: 14, background: 'var(--border-subtle)', margin: '0 2px' }} />
                      <span style={{ fontSize: 10.5, color: '#D4A359', fontWeight: 700 }}>硬账本均值</span>
                      {report.avgFinalLedger.map((item) => (
                        <span
                          key={item.id}
                          className="pill mono"
                          style={{
                            borderColor: 'rgba(212, 163, 89, 0.38)',
                            background: 'rgba(212, 163, 89, 0.08)',
                            color: '#F5DFB0',
                          }}
                        >
                          {item.label} {Number(item.avgValue.toFixed(1))}
                          {item.unit}
                        </span>
                      ))}
                    </>
                  )}
                </div>
              </div>

              {/* Middle 2-Column Dashboard: Ending Distribution + Top Risk NPCs */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
                  gap: 10,
                }}
              >
                {/* Ending Distribution */}
                <div className="section-card" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div className="section-title" style={{ marginBottom: 0 }}>
                    <span>结局概率分布（Ending Distribution）</span>
                    <span className="mono" style={{ color: '#8F9BB0', fontSize: 10.5 }}>
                      {report.endingDistribution.length} 种结局
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {report.endingDistribution.slice(0, 4).map((item) => {
                      const st = RANK_BADGE[item.rank] || RANK_BADGE.B;
                      return (
                        <div
                          key={item.endingId}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            padding: '5px 8px',
                            borderRadius: 7,
                            background: 'rgba(11, 15, 22, 0.56)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                              <span
                                className="mono"
                                style={{
                                  padding: '1px 6px',
                                  borderRadius: 5,
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  background: st.bg,
                                  border: `1px solid ${st.border}`,
                                  color: st.text,
                                  flexShrink: 0,
                                }}
                              >
                                {item.rank}
                              </span>
                              <span
                                style={{
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: '#EDE5D2',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {item.title}
                              </span>
                            </div>
                            <span className="mono" style={{ fontSize: 11, color: st.text, flexShrink: 0 }}>
                              {item.count} 路 · {clampPercent(item.percent)}%
                            </span>
                          </div>
                          <div
                            style={{
                              height: 5,
                              borderRadius: 99,
                              background: 'rgba(255,255,255,0.06)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${Math.max(4, clampPercent(item.percent))}%`,
                                height: '100%',
                                background: st.border,
                                borderRadius: 99,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Top Risk NPCs */}
                <div className="section-card" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div className="section-title" style={{ marginBottom: 0 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#FF9A8B' }}>
                      <UserX size={13} color="#E05A47" />
                      高危倒戈人物榜（Top Risk NPCs）
                    </span>
                    <span style={{ fontSize: 10.5, color: '#8F9BB0' }}>按崩溃概率排序</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {report.topRiskNpcs.slice(0, 4).map((riskNpc) => {
                      const matched = npcById.get(riskNpc.npcId);
                      const bpRate = clampPercent(riskNpc.breakingPointRate);
                      const highDanger = bpRate >= 45 || riskNpc.avgEndStress >= 72;
                      return (
                        <div
                          key={riskNpc.npcId}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '5px 8px',
                            borderRadius: 7,
                            background: highDanger ? 'rgba(224, 90, 71, 0.08)' : 'rgba(11, 15, 22, 0.56)',
                            border: `1px solid ${highDanger ? 'rgba(224, 90, 71, 0.34)' : 'var(--border-subtle)'}`,
                          }}
                        >
                          {matched ? (
                            <CharacterPortrait npc={matched} theme={world.theme} size="xs" shape="circle" />
                          ) : (
                            <div
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                background: 'rgba(224, 90, 71, 0.18)',
                                border: '1px solid rgba(224, 90, 71, 0.45)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 12,
                                fontWeight: 700,
                                color: '#FFACA0',
                                flexShrink: 0,
                              }}
                            >
                              {riskNpc.npcName.slice(0, 1)}
                            </div>
                          )}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                              <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <strong style={{ fontSize: 12, color: '#F4ECDA' }}>{riskNpc.npcName}</strong>
                                <span style={{ fontSize: 10.8, color: '#8F9BB0', marginLeft: 5 }}>{riskNpc.role}</span>
                              </div>
                              <span
                                className="mono"
                                style={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  color: highDanger ? '#FF8F80' : '#E8BE76',
                                  flexShrink: 0,
                                }}
                              >
                                崩溃率 {bpRate}%
                              </span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                              <div
                                style={{
                                  flex: 1,
                                  height: 5,
                                  borderRadius: 99,
                                  background: 'rgba(255,255,255,0.07)',
                                  overflow: 'hidden',
                                }}
                              >
                                <div
                                  style={{
                                    width: `${Math.max(4, bpRate)}%`,
                                    height: '100%',
                                    borderRadius: 99,
                                    background: highDanger
                                      ? 'linear-gradient(90deg, #D97A42, #E05A47)'
                                      : 'linear-gradient(90deg, #B98A42, #E8BE76)',
                                  }}
                                />
                              </div>
                              <span className="mono" style={{ fontSize: 10.2, color: '#A4AEC0', flexShrink: 0 }}>
                                均压 {Math.round(riskNpc.avgEndStress)} · 均信 {Math.round(riskNpc.avgEndTrust)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {report.topRiskNpcs.length === 0 && (
                      <div style={{ fontSize: 12, color: '#8F9BB0', padding: '12px 4px' }}>
                        当前样本中暂无明显崩溃倒戈人物。
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Best vs Worst Run Side-by-Side Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
                  gap: 10,
                }}
              >
                {/* Best Run */}
                {report.bestRun && (
                  <div
                    className="section-card"
                    style={{
                      padding: '10px 12px',
                      background: 'linear-gradient(160deg, rgba(75, 163, 155, 0.12), rgba(16, 22, 32, 0.94))',
                      borderColor: 'rgba(75, 163, 155, 0.42)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, color: '#8EE0D8' }}>
                          <Award size={14} color="#4BA39B" />
                          最佳世界线 · 样本 #{report.bestRun.runIndex + 1}
                        </span>
                        <span
                          className="pill mono"
                          style={{
                            background: RANK_BADGE[report.bestRun.endingRank]?.bg,
                            borderColor: RANK_BADGE[report.bestRun.endingRank]?.border,
                            color: RANK_BADGE[report.bestRun.endingRank]?.text,
                          }}
                        >
                          {report.bestRun.endingRank} · {Math.round(report.bestRun.score)} 分
                        </span>
                      </div>
                      <div className="serif" style={{ fontSize: 15, fontWeight: 800, color: '#FAF2DF' }}>
                        《{report.bestRun.endingTitle}》
                      </div>
                      <div style={{ fontSize: 12, color: '#C8D3E3', lineHeight: 1.5 }}>
                        {report.bestRun.headline}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        <span className="pill mono" style={{ fontSize: 10.5 }}>秩序 {Math.round(report.bestRun.finalVitals.order)}</span>
                        <span className="pill mono" style={{ fontSize: 10.5, color: '#8EE0D8' }}>信任 {Math.round(report.bestRun.finalVitals.trust)}</span>
                        <span className="pill mono" style={{ fontSize: 10.5, color: '#F0CB85' }}>资源 {Math.round(report.bestRun.finalVitals.resources)}</span>
                        <span className="pill mono" style={{ fontSize: 10.5, color: '#FF9A8B' }}>恐慌 {Math.round(report.bestRun.finalVitals.panic)}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-teal"
                        disabled={jumpingSeed !== null}
                        onClick={() =>
                          void handleJumpToSample(
                            report.bestRun,
                            `最佳世界线·#${report.bestRun.runIndex + 1}`
                          )
                        }
                      >
                        <GitBranch size={12} />
                        {jumpingSeed === report.bestRun.seed ? '正在切入分支…' : '切入此线复盘'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Worst Run + Bold Crimson Rescue CTA */}
                {report.worstRun && (
                  <div
                    className="section-card"
                    style={{
                      padding: '10px 12px',
                      background: 'linear-gradient(160deg, rgba(224, 90, 71, 0.16), rgba(24, 15, 20, 0.96))',
                      borderColor: 'rgba(224, 90, 71, 0.56)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, color: '#FF9B8C' }}>
                          <Flame size={14} color="#E05A47" />
                          最惨崩盘世界线 · 样本 #{report.worstRun.runIndex + 1}
                        </span>
                        <span
                          className="pill mono"
                          style={{
                            background: RANK_BADGE[report.worstRun.endingRank]?.bg,
                            borderColor: RANK_BADGE[report.worstRun.endingRank]?.border,
                            color: RANK_BADGE[report.worstRun.endingRank]?.text,
                          }}
                        >
                          {report.worstRun.endingRank} · {Math.round(report.worstRun.score)} 分
                        </span>
                      </div>
                      <div className="serif" style={{ fontSize: 15, fontWeight: 800, color: '#FFE3DD' }}>
                        《{report.worstRun.endingTitle}》
                      </div>
                      {report.worstRun.collapseTrigger && (
                        <div
                          style={{
                            fontSize: 11.5,
                            color: '#FFB7AB',
                            padding: '5px 8px',
                            borderRadius: 6,
                            background: 'rgba(224, 90, 71, 0.14)',
                            border: '1px solid rgba(224, 90, 71, 0.3)',
                          }}
                        >
                          <strong>崩盘导火索：</strong>
                          {report.worstRun.collapseTrigger}
                        </div>
                      )}
                      <div style={{ fontSize: 12, color: '#E3C9C4', lineHeight: 1.5 }}>
                        {report.worstRun.headline}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        <span className="pill mono" style={{ fontSize: 10.5 }}>秩序 {Math.round(report.worstRun.finalVitals.order)}</span>
                        <span className="pill mono" style={{ fontSize: 10.5, color: '#8EE0D8' }}>信任 {Math.round(report.worstRun.finalVitals.trust)}</span>
                        <span className="pill mono" style={{ fontSize: 10.5, color: '#FF9A8B', borderColor: 'rgba(224,90,71,0.45)' }}>
                          恐慌 {Math.round(report.worstRun.finalVitals.panic)}
                        </span>
                        {report.worstRun.defectorNpcIds.length > 0 && (
                          <span className="pill" style={{ fontSize: 10.5, color: '#FFB7AB', borderColor: 'rgba(224,90,71,0.45)' }}>
                            崩裂人物：{report.worstRun.defectorNpcIds.map((id) => npcById.get(id)?.name || id).join('、')}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={jumpingSeed !== null}
                      onClick={() =>
                        void handleJumpToSample(
                          report.worstRun,
                          `最惨崩盘救火·#${report.worstRun.runIndex + 1}`
                        )
                      }
                      data-testid="mc-jump-worst-btn"
                      style={{
                        width: '100%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 7,
                        padding: '9px 14px',
                        borderRadius: 8,
                        border: '1px solid #FF8A7A',
                        background: 'linear-gradient(135deg, #D94835, #A8281D)',
                        color: '#FFF6F2',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: jumpingSeed !== null ? 'not-allowed' : 'pointer',
                        boxShadow: '0 6px 20px rgba(224, 90, 71, 0.32)',
                      }}
                    >
                      {jumpingSeed === report.worstRun.seed ? <Loader2 size={14} className="story-spin" /> : <Flame size={14} />}
                      {jumpingSeed === report.worstRun.seed
                        ? '正在重构崩盘前夜时间线…'
                        : '钻进最惨崩盘世界线亲自救火'}
                    </button>
                  </div>
                )}
              </div>

              {/* Clickable Individual Sample Pills + Inspector */}
              <div className="section-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="section-title" style={{ marginBottom: 0 }}>
                  <span>全部 {report.samples.length} 路样本明细（点击任意编号查看或切入救火）</span>
                  <span className="mono" style={{ fontSize: 10.5, color: '#8F9BB0' }}>
                    Seed 可复现分支
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {report.samples.map((sample) => {
                    const st = RANK_BADGE[sample.endingRank] || RANK_BADGE.B;
                    const isSelected = selectedSample?.seed === sample.seed;
                    const isWorst = report.worstRun?.seed === sample.seed;
                    const isBest = report.bestRun?.seed === sample.seed;
                    return (
                      <button
                        key={sample.seed}
                        type="button"
                        onClick={() => setSelectedSampleSeed(sample.seed)}
                        data-testid={`mc-sample-pill-${sample.runIndex}`}
                        className="mono"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '4px 9px',
                          borderRadius: 7,
                          fontSize: 11,
                          fontWeight: isSelected ? 800 : 600,
                          cursor: 'pointer',
                          background: isSelected ? st.bg : 'rgba(11, 15, 22, 0.65)',
                          border: `1px solid ${isSelected ? st.border : 'rgba(232, 223, 200, 0.14)'}`,
                          color: isSelected ? st.text : '#B9C4D6',
                          boxShadow: isSelected ? `0 0 0 1px ${st.border}` : 'none',
                        }}
                      >
                        <span>#{sample.runIndex + 1}</span>
                        <span style={{ color: st.text }}>{sample.endingRank}</span>
                        <span style={{ opacity: 0.8 }}>{Math.round(sample.score)}</span>
                        {isWorst && <Flame size={10} color="#FF7F6E" aria-label="最惨崩盘" />}
                        {isBest && <Award size={10} color="#FFE09D" aria-label="最佳稳态" />}
                      </button>
                    );
                  })}
                </div>

                {selectedSample && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 9,
                      background: 'rgba(10, 14, 20, 0.72)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 240, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                        <span className="mono" style={{ fontSize: 11, color: '#E8BE76', fontWeight: 700 }}>
                          样本 #{selectedSample.runIndex + 1} · Seed {selectedSample.seed}
                        </span>
                        <span
                          className="pill mono"
                          style={{
                            fontSize: 10.5,
                            background: RANK_BADGE[selectedSample.endingRank]?.bg,
                            borderColor: RANK_BADGE[selectedSample.endingRank]?.border,
                            color: RANK_BADGE[selectedSample.endingRank]?.text,
                          }}
                        >
                          {selectedSample.endingRank} · 《{selectedSample.endingTitle}》 · {Math.round(selectedSample.score)} 分
                        </span>
                        <span className="mono" style={{ fontSize: 10.5, color: '#8F9BB0' }}>
                          终局第 {selectedSample.finalTick} 幕
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: '#E5DCC9', lineHeight: 1.45 }}>
                        {selectedSample.headline}
                      </div>
                      {selectedSample.collapseTrigger && (
                        <div style={{ fontSize: 11.2, color: '#FF9E90' }}>
                          诱因：{selectedSample.collapseTrigger}
                        </div>
                      )}
                      {selectedSample.actionsApplied.length > 0 && (
                        <div style={{ fontSize: 11, color: '#9BA6B9' }}>
                          关键路径：{selectedSample.actionsApplied.slice(0, 4).join(' → ')}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={jumpingSeed !== null}
                      onClick={() => void handleJumpToSample(selectedSample)}
                      style={{ flexShrink: 0 }}
                    >
                      <GitBranch size={13} />
                      {jumpingSeed === selectedSample.seed
                        ? '正在跳转…'
                        : `钻入样本 #${selectedSample.runIndex + 1} 亲自干预`}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
