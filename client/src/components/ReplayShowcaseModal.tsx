import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  Eye,
  EyeOff,
  Feather,
  Flame,
  GitBranch,
  Loader2,
  MessageSquare,
  Play,
  Scale,
  ScrollText,
  Sparkles,
  SplitSquareHorizontal,
  Swords,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { CheckpointForkPayload } from '@worldloom/shared';
import {
  FEATURED_NOVEL_EXCERPT,
  FEATURED_REPLAY_RUNS,
  TWO_FACES_CONTRASTS,
  type FeaturedLedgerBadge,
  type FeaturedReplayRun,
} from '../data/featuredReplays.js';

export interface ReplayShowcaseModalProps {
  initialTab?: 'runs' | 'contrast' | 'novel';
  initialRunId?: string;
  onClose: () => void;
  onForkCheckpoint: (payload: CheckpointForkPayload) => Promise<void>;
  onOpenProviderSettings: () => void;
}

function getLedgerToneColors(tone: FeaturedLedgerBadge['statusTone']): {
  bg: string;
  border: string;
  valueColor: string;
} {
  if (tone === 'good') {
    return {
      bg: 'rgba(75, 163, 155, 0.12)',
      border: 'rgba(75, 163, 155, 0.36)',
      valueColor: '#8EE0D8',
    };
  }
  if (tone === 'danger') {
    return {
      bg: 'rgba(224, 90, 71, 0.13)',
      border: 'rgba(224, 90, 71, 0.42)',
      valueColor: '#FF9A8B',
    };
  }
  if (tone === 'warn') {
    return {
      bg: 'rgba(212, 163, 89, 0.13)',
      border: 'rgba(212, 163, 89, 0.4)',
      valueColor: '#F2CC7E',
    };
  }
  return {
    bg: 'rgba(255, 255, 255, 0.04)',
    border: 'rgba(232, 223, 200, 0.16)',
    valueColor: '#EDE5D2',
  };
}

export const ReplayShowcaseModal: React.FC<ReplayShowcaseModalProps> = ({
  initialTab = 'runs',
  initialRunId,
  onClose,
  onForkCheckpoint,
  onOpenProviderSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'runs' | 'contrast' | 'novel'>(initialTab);
  const [selectedRunId, setSelectedRunId] = useState<FeaturedReplayRun['id']>(() => {
    const matched = FEATURED_REPLAY_RUNS.find((r) => r.id === initialRunId);
    return matched ? matched.id : FEATURED_REPLAY_RUNS[0].id;
  });
  const [expandedMonologues, setExpandedMonologues] = useState<Record<string, boolean>>({
    ming_huzongxian_1: true,
    ming_hairui_1: true,
    ming_yangjinshui_1: true,
  });
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);
  const [forkingKey, setForkingKey] = useState<string | null>(null);
  const [forkError, setForkError] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialRunId) {
      const matched = FEATURED_REPLAY_RUNS.find((r) => r.id === initialRunId);
      if (matched) setSelectedRunId(matched.id);
    }
  }, [initialRunId]);

  useEffect(() => {
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const activeRun = useMemo(
    () => FEATURED_REPLAY_RUNS.find((r) => r.id === selectedRunId) || FEATURED_REPLAY_RUNS[0],
    [selectedRunId]
  );

  const toggleMonologue = (key: string) => {
    setExpandedMonologues((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleFork = async (key: string, payload: CheckpointForkPayload) => {
    if (forkingKey) return;
    setForkingKey(key);
    setForkError(null);
    try {
      await onForkCheckpoint(payload);
    } catch (err) {
      setForkError(err instanceof Error ? err.message : String(err));
    } finally {
      setForkingKey(null);
    }
  };

  const activeChapter =
    FEATURED_NOVEL_EXCERPT.chapters[activeChapterIdx] || FEATURED_NOVEL_EXCERPT.chapters[0];

  const hairuiAct1 = FEATURED_REPLAY_RUNS[1].keyMoments[0].forkCheckpoint;
  const yangAct1 = FEATURED_REPLAY_RUNS[2].keyMoments[0].forkCheckpoint;
  const hairuiAct5 =
    FEATURED_REPLAY_RUNS[1].keyMoments.find((m) => m.tick === 5)?.forkCheckpoint || hairuiAct1;

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 135 }}
      onClick={onClose}
      data-testid="replay-showcase-modal"
    >
      <div
        className="modal-card"
        style={{
          width: 'min(1120px, 96vw)',
          maxHeight: '93vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div
          className="modal-header"
          style={{
            gap: 12,
            flexWrap: 'wrap',
            borderBottom: '1px solid rgba(212, 163, 89, 0.22)',
            background:
              'linear-gradient(135deg, rgba(22, 28, 42, 0.96), rgba(14, 19, 29, 0.96))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0, flex: 1 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background:
                  'linear-gradient(135deg, rgba(212, 163, 89, 0.28), rgba(75, 163, 155, 0.2))',
                border: '1px solid rgba(212, 163, 89, 0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Award size={18} color="#F2CC7E" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  className="serif"
                  style={{ fontSize: 16.8, fontWeight: 900, color: '#FAF1DD' }}
                >
                  真模型高光战报馆 · 《改稻为桑：嘉靖四十年浙江七日》
                </span>
                <span
                  className="pill mono"
                  style={{
                    fontSize: 10.2,
                    borderColor: 'rgba(75, 163, 155, 0.45)',
                    background: 'rgba(75, 163, 155, 0.14)',
                    color: '#9AE3DA',
                  }}
                >
                  <Cpu size={11} />
                  gemini-4-neon-medium 全程实录
                </span>
              </div>
              <div style={{ fontSize: 11.4, color: '#9BA5B8', marginTop: 2 }}>
                100% 真实 10 幕大模型推演原稿 · 任意高光幕一键接管世界线，直接下场改写大明东南结局
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClose}
            title="关闭战报馆"
            data-testid="replay-modal-close-btn"
          >
            <X size={16} />
          </button>
        </div>

        {/* 3 Sleek Top Tabs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 18px',
            borderBottom: '1px solid rgba(232, 223, 200, 0.1)',
            background: 'rgba(13, 18, 28, 0.94)',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'runs' ? 'btn-primary' : ''}`}
            data-testid="replay-tab-runs"
            onClick={() => setActiveTab('runs')}
            style={{ padding: '7px 13px', fontSize: 12.2 }}
          >
            <Swords size={13} />
            三线实测战报 & 接管世界线
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'contrast' ? 'btn-teal' : ''}`}
            data-testid="replay-tab-contrast"
            onClick={() => setActiveTab('contrast')}
            style={{ padding: '7px 13px', fontSize: 12.2 }}
          >
            <SplitSquareHorizontal size={13} />
            同室两副面孔对照
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'novel' ? 'btn-primary' : ''}`}
            data-testid="replay-tab-novel"
            onClick={() => setActiveTab('novel')}
            style={{ padding: '7px 13px', fontSize: 12.2 }}
          >
            <BookOpen size={13} />
            AI 逐回成书小说试读
          </button>

          {forkError && (
            <div
              style={{
                marginLeft: 'auto',
                fontSize: 11.5,
                color: '#FF9A8B',
                background: 'rgba(224, 90, 71, 0.14)',
                border: '1px solid rgba(224, 90, 71, 0.38)',
                borderRadius: 8,
                padding: '4px 10px',
              }}
            >
              接管失败：{forkError}
            </div>
          )}
        </div>

        {/* Scrollable Content Area */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            padding: '16px 20px 22px',
            background: 'rgba(10, 14, 22, 0.96)',
          }}
        >
          {/* ================================================================ */}
          {/* TAB 1: 三线实测战报 & 接管世界线                                    */}
          {/* ================================================================ */}
          {activeTab === 'runs' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* 3 Flagship Role Selector Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: 10,
                }}
              >
                {FEATURED_REPLAY_RUNS.map((run) => {
                  const isSelected = run.id === activeRun.id;
                  const silk = run.finalLedger.find((l) => l.id === 'silk_quota');
                  const alert = run.finalLedger.find((l) => l.id === 'court_alert');
                  return (
                    <button
                      key={run.id}
                      type="button"
                      data-testid={`replay-run-switch-${run.id}`}
                      onClick={() => setSelectedRunId(run.id)}
                      style={{
                        textAlign: 'left',
                        cursor: 'pointer',
                        padding: '12px 14px',
                        borderRadius: 11,
                        border: isSelected
                          ? `1.5px solid ${run.accentColor}`
                          : '1px solid rgba(232, 223, 200, 0.13)',
                        background: isSelected
                          ? `linear-gradient(135deg, ${run.accentColor}26, rgba(17, 23, 35, 0.95))`
                          : 'rgba(17, 23, 34, 0.78)',
                        boxShadow: isSelected
                          ? `0 8px 24px ${run.accentColor}24`
                          : 'none',
                        transition: 'all 0.16s ease',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: '50%',
                              background: run.accentColor,
                              boxShadow: `0 0 10px ${run.accentColor}`,
                              flexShrink: 0,
                            }}
                          />
                          <span
                            className="serif"
                            style={{ fontSize: 15, fontWeight: 900, color: '#FAF1DD' }}
                          >
                            {run.roleName}线
                          </span>
                        </div>
                        <span
                          className="mono"
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: 99,
                            background: 'rgba(242, 201, 107, 0.18)',
                            border: '1px solid rgba(242, 201, 107, 0.45)',
                            color: '#FFE299',
                          }}
                        >
                          {run.endingRank} · {run.score}
                        </span>
                      </div>
                      <div
                        className="serif"
                        style={{ fontSize: 13, fontWeight: 700, color: '#E8BE76' }}
                      >
                        {run.endingTitle}
                      </div>
                      <div
                        className="mono"
                        style={{
                          fontSize: 11,
                          color: '#A4AEC0',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        <span>
                          丝绸 {silk?.value ?? 0}/50万匹
                        </span>
                        <span>·</span>
                        <span>西苑警觉 {alert?.value ?? 0}度</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Run Overview: Hard Ledger + AI Verdict / Forecast / Counterfactual */}
              <div
                style={{
                  borderRadius: 13,
                  border: `1px solid ${activeRun.accentColor}55`,
                  background:
                    'linear-gradient(180deg, rgba(20, 26, 39, 0.94), rgba(14, 19, 29, 0.94))',
                  padding: '15px 17px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                {/* Title Row + Decision Trail */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span
                        className="serif"
                        style={{ fontSize: 18, fontWeight: 900, color: '#FAF1DD' }}
                      >
                        {activeRun.roleName} · {activeRun.endingTitle}
                      </span>
                      <span
                        className="pill mono"
                        style={{
                          borderColor: 'rgba(242, 201, 107, 0.5)',
                          background: 'rgba(242, 201, 107, 0.16)',
                          color: '#FFE299',
                        }}
                      >
                        {activeRun.endingRank} 级结局 · {activeRun.score} / 1000
                      </span>
                      <span
                        className="pill"
                        style={{
                          borderColor: `${activeRun.accentColor}55`,
                          color: '#DCE3EE',
                        }}
                      >
                        <User size={11} color={activeRun.accentColor} />
                        {activeRun.roleTitle}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#9BA5B8', marginTop: 4 }}>
                      {activeRun.runDurationLabel} · 关键拍板路线：
                      {activeRun.decisionsPath.join(' → ')}
                    </div>
                  </div>

                  {/* Final Vitals Compact Strip */}
                  <div
                    className="mono"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                      fontSize: 11,
                      color: '#B8C3D6',
                      padding: '6px 10px',
                      borderRadius: 8,
                      background: 'rgba(9, 13, 20, 0.72)',
                      border: '1px solid rgba(232, 223, 200, 0.1)',
                    }}
                  >
                    <span>秩序 {activeRun.finalVitals.order}</span>
                    <span>·</span>
                    <span>信任 {activeRun.finalVitals.trust}</span>
                    <span>·</span>
                    <span>资源 {activeRun.finalVitals.resources}</span>
                    <span>·</span>
                    <span>恐慌 {activeRun.finalVitals.panic}</span>
                    <span>·</span>
                    <span>士气 {activeRun.finalVitals.morale}</span>
                  </div>
                </div>

                {/* 4 Hard Ledger Badges */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
                    gap: 9,
                  }}
                >
                  {activeRun.finalLedger.map((item) => {
                    const palette = getLedgerToneColors(item.statusTone);
                    return (
                      <div
                        key={item.id}
                        style={{
                          padding: '9px 12px',
                          borderRadius: 9,
                          background: palette.bg,
                          border: `1px solid ${palette.border}`,
                          display: 'flex',
                          alignItems: 'baseline',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <span style={{ fontSize: 11.6, color: '#CFD8E6', fontWeight: 600 }}>
                          {item.label}
                        </span>
                        <span
                          className="mono"
                          style={{ fontSize: 15, fontWeight: 800, color: palette.valueColor }}
                        >
                          {item.value}
                          <span style={{ fontSize: 11, fontWeight: 600, opacity: 0.88 }}>
                            {item.targetLabel || item.unit}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Real AI Verdict + Forecast + Counterfactual */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      padding: '11px 13px',
                      borderRadius: 10,
                      background: 'rgba(212, 163, 89, 0.08)',
                      border: '1px solid rgba(212, 163, 89, 0.28)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: '#F2CC7E',
                        marginBottom: 6,
                      }}
                    >
                      <Flame size={13} />
                      真模型 AI 毒舌判词（原文）
                    </div>
                    <div style={{ fontSize: 12.4, lineHeight: 1.68, color: '#EFE7D6' }}>
                      {activeRun.aiVerdict}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '11px 13px',
                      borderRadius: 10,
                      background: 'rgba(75, 163, 155, 0.08)',
                      border: '1px solid rgba(75, 163, 155, 0.28)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: '#9AE3DA',
                        marginBottom: 6,
                      }}
                    >
                      <Compass size={13} />
                      历史余波与未来展望
                    </div>
                    <div style={{ fontSize: 12.4, lineHeight: 1.68, color: '#DCE7EE' }}>
                      {activeRun.futureForecast}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '11px 13px',
                      borderRadius: 10,
                      background: 'rgba(139, 127, 214, 0.09)',
                      border: '1px solid rgba(139, 127, 214, 0.3)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: '#D5CBFF',
                        marginBottom: 6,
                      }}
                    >
                      <GitBranch size={13} />
                      反事实复盘破局建议
                    </div>
                    <div style={{ fontSize: 12.4, lineHeight: 1.68, color: '#E3DFF5' }}>
                      {activeRun.counterfactualSuggestion}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Dramatic Key Acts with 1-Click Take-Over */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <ScrollText size={15} color="#E8BE76" />
                    <span
                      className="serif"
                      style={{ fontSize: 14.5, fontWeight: 800, color: '#FAF1DD' }}
                    >
                      四幕实测高光节点 · 任意一幕一键空降接管
                    </span>
                  </div>
                  <span style={{ fontSize: 11.4, color: '#8F9BB0' }}>
                    点击「从第 X 幕接管世界线」将按当时真实五维、硬账本与历史旗标创建可玩分支
                  </span>
                </div>

                {activeRun.keyMoments.map((moment) => {
                  const monoKey = `${activeRun.id}_${moment.tick}`;
                  const isExpanded = Boolean(expandedMonologues[monoKey]);
                  const isForking = forkingKey === monoKey;

                  return (
                    <div
                      key={monoKey}
                      style={{
                        borderRadius: 12,
                        border: '1px solid rgba(232, 223, 200, 0.13)',
                        background: 'rgba(17, 23, 35, 0.88)',
                        padding: '14px 16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      {/* Act Header + Fork CTA */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span
                            className="mono"
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              padding: '3px 8px',
                              borderRadius: 6,
                              background: `${activeRun.accentColor}25`,
                              border: `1px solid ${activeRun.accentColor}66`,
                              color: '#FAF1DD',
                            }}
                          >
                            第 {moment.tick} 幕
                          </span>
                          <span className="mono" style={{ fontSize: 11.4, color: '#E8BE76' }}>
                            {moment.clockLabel}
                          </span>
                          <span
                            className="serif"
                            style={{ fontSize: 14.2, fontWeight: 800, color: '#FAF1DD' }}
                          >
                            {moment.actTitle}
                          </span>
                          {moment.isRoundtable && (
                            <span
                              className="pill"
                              style={{
                                fontSize: 10.2,
                                borderColor: 'rgba(91, 155, 213, 0.45)',
                                background: 'rgba(91, 155, 213, 0.14)',
                                color: '#A5D0F7',
                              }}
                            >
                              <Users size={11} />
                              三人圆桌对质
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          data-testid="replay-fork-act-btn"
                          data-act-tick={moment.tick}
                          disabled={Boolean(forkingKey)}
                          onClick={() => handleFork(monoKey, moment.forkCheckpoint)}
                          style={{ padding: '6px 12px', fontSize: 11.8 }}
                        >
                          {isForking ? (
                            <Loader2 size={13} className="spin" />
                          ) : (
                            <Play size={12} />
                          )}
                          {isForking ? '正在展开世界线…' : `从第 ${moment.tick} 幕接管世界线`}
                        </button>
                      </div>

                      <div style={{ fontSize: 12, color: '#A4AEC0', lineHeight: 1.58 }}>
                        {moment.sceneSummary}
                      </div>

                      {/* Optional Player Question */}
                      {moment.playerPrompt && (
                        <div
                          style={{
                            padding: '8px 11px',
                            borderRadius: 8,
                            background: 'rgba(255, 255, 255, 0.03)',
                            borderLeft: `3px solid ${activeRun.accentColor}`,
                            fontSize: 12,
                            color: '#CFD8E6',
                            lineHeight: 1.58,
                          }}
                        >
                          <span style={{ fontWeight: 700, color: '#F2CC7E', marginRight: 6 }}>
                            玩家扮演{activeRun.roleName}发问：
                          </span>
                          「{moment.playerPrompt}」
                        </div>
                      )}

                      {/* Verbatim Real LLM Public Speech */}
                      <div
                        style={{
                          padding: '11px 13px',
                          borderRadius: 10,
                          background: 'rgba(11, 16, 26, 0.9)',
                          border: `1px solid ${moment.speakerAccent}40`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <MessageSquare size={13} color={moment.speakerAccent} />
                            <span style={{ fontSize: 12.6, fontWeight: 800, color: '#FAF1DD' }}>
                              {moment.speakerName}
                            </span>
                            <span style={{ fontSize: 11.2, color: '#8F9BB0' }}>
                              {moment.speakerRole}
                            </span>
                          </div>

                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => toggleMonologue(monoKey)}
                            style={{
                              padding: '3px 8px',
                              fontSize: 11,
                              color: isExpanded ? '#D5CBFF' : '#9BA5B8',
                            }}
                          >
                            <Brain size={12} />
                            {isExpanded ? '收起内心独白' : '窥探隐秘内心独白'}
                            {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          </button>
                        </div>

                        <div
                          className="serif"
                          style={{
                            fontSize: 13.4,
                            lineHeight: 1.72,
                            color: '#F5ECDA',
                          }}
                        >
                          「{moment.publicSpeech}」
                        </div>

                        {isExpanded && (
                          <div
                            style={{
                              padding: '9px 11px',
                              borderRadius: 8,
                              background: 'rgba(139, 127, 214, 0.1)',
                              border: '1px dashed rgba(139, 127, 214, 0.42)',
                              fontSize: 12.1,
                              lineHeight: 1.66,
                              color: '#DCD4FA',
                            }}
                          >
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                fontSize: 11,
                                fontWeight: 700,
                                color: '#C6B9FA',
                                marginRight: 6,
                              }}
                            >
                              <Eye size={11} />
                              真实内心独白：
                            </span>
                            {moment.innerMonologue}
                          </div>
                        )}
                      </div>

                      {/* Roundtable note & decision footer */}
                      {(moment.roundtableNote || moment.decisionMade) && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            flexWrap: 'wrap',
                            fontSize: 11.4,
                            color: '#9AE3DA',
                          }}
                        >
                          {moment.roundtableNote && (
                            <span style={{ color: '#B7C5DB' }}>{moment.roundtableNote}</span>
                          )}
                          {moment.decisionMade && (
                            <span
                              className="pill"
                              style={{
                                borderColor: 'rgba(212, 163, 89, 0.35)',
                                background: 'rgba(212, 163, 89, 0.1)',
                                color: '#F0CB85',
                              }}
                            >
                              <Sparkles size={11} />
                              本幕实测拍板：{moment.decisionMade}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* TAB 2: 同室两副面孔对照                                             */}
          {/* ================================================================ */}
          {activeTab === 'contrast' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
              {/* Intro Banner */}
              <div
                style={{
                  padding: '13px 16px',
                  borderRadius: 12,
                  background:
                    'linear-gradient(135deg, rgba(75, 163, 155, 0.13), rgba(139, 127, 214, 0.13))',
                  border: '1px solid rgba(212, 163, 89, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 14,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div
                    className="serif"
                    style={{
                      fontSize: 15.2,
                      fontWeight: 900,
                      color: '#FAF1DD',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                    }}
                  >
                    <Scale size={16} color="#E8BE76" />
                    同局同室 · 身份决定世界对你的脸色
                  </div>
                  <div style={{ fontSize: 12.2, color: '#C7D1E2', marginTop: 4, lineHeight: 1.6 }}>
                    以下全部台词与内心独白均来自 <span className="mono">gemini-4-neon-medium</span>{' '}
                    双局实测原文：同样的浙江官场，你扮演<strong>正七品知县海瑞</strong>与扮演
                    <strong>司礼监大珰杨金水</strong>时，三位核心人物的称谓、自称、姿态与腹诽彻底两副面孔。
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-teal"
                    disabled={Boolean(forkingKey)}
                    onClick={() => handleFork('contrast_hairui', hairuiAct1)}
                  >
                    <Play size={12} />
                    以海瑞身份入局
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={Boolean(forkingKey)}
                    onClick={() => handleFork('contrast_yang', yangAct1)}
                    style={{
                      borderColor: 'rgba(155, 127, 214, 0.5)',
                      background: 'rgba(155, 127, 214, 0.16)',
                      color: '#E2D8FF',
                    }}
                  >
                    <Play size={12} />
                    以杨金水身份入局
                  </button>
                </div>
              </div>

              {/* 3 Side-by-Side NPC Cards */}
              {TWO_FACES_CONTRASTS.map((entry) => (
                <div
                  key={entry.npcId}
                  style={{
                    borderRadius: 13,
                    border: `1px solid ${entry.accentColor}44`,
                    background: 'rgba(17, 23, 35, 0.9)',
                    overflow: 'hidden',
                  }}
                >
                  {/* NPC Strip Header */}
                  <div
                    style={{
                      padding: '11px 16px',
                      borderBottom: '1px solid rgba(232, 223, 200, 0.1)',
                      background: `linear-gradient(90deg, ${entry.accentColor}22, rgba(17, 23, 35, 0.92))`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: entry.accentColor,
                        }}
                      />
                      <span
                        className="serif"
                        style={{ fontSize: 15.5, fontWeight: 900, color: '#FAF1DD' }}
                      >
                        {entry.npcName}
                      </span>
                      <span style={{ fontSize: 11.8, color: '#A4AEC0' }}>{entry.npcRole}</span>
                    </div>
                    <span style={{ fontSize: 12, color: '#F0CB85', fontWeight: 600 }}>
                      {entry.contrastSummary}
                    </span>
                  </div>

                  {/* Two-Column Split */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                      gap: 12,
                      padding: '14px 16px',
                    }}
                  >
                    {/* Left: Facing Hai Rui */}
                    <div
                      style={{
                        borderRadius: 10,
                        padding: '12px 14px',
                        background: 'rgba(75, 163, 155, 0.07)',
                        border: '1px solid rgba(75, 163, 155, 0.3)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 9,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          className="pill"
                          style={{
                            borderColor: 'rgba(75, 163, 155, 0.5)',
                            background: 'rgba(75, 163, 155, 0.16)',
                            color: '#9AE3DA',
                          }}
                        >
                          面对：正七品淳安知县 · 海瑞
                        </span>
                        <span
                          className="pill"
                          style={{
                            borderColor: entry.vsHairui.deceptive
                              ? 'rgba(224, 90, 71, 0.45)'
                              : 'rgba(75, 163, 155, 0.4)',
                            color: entry.vsHairui.deceptive ? '#FFA596' : '#9AE3DA',
                          }}
                        >
                          {entry.vsHairui.deceptive ? <EyeOff size={10} /> : <Eye size={10} />}
                          {entry.vsHairui.deceptive ? '口是心非' : '言由衷发'}
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          flexWrap: 'wrap',
                          fontSize: 11,
                          color: '#B8C3D6',
                        }}
                      >
                        <span className="pill">{entry.vsHairui.addressingTag}</span>
                        <span className="pill">{entry.vsHairui.selfTitle}</span>
                        <span className="pill" style={{ color: '#F0CB85' }}>
                          {entry.vsHairui.stanceTag}
                        </span>
                      </div>

                      <div
                        className="serif"
                        style={{
                          fontSize: 13.2,
                          lineHeight: 1.72,
                          color: '#F5ECDA',
                          padding: '9px 11px',
                          borderRadius: 8,
                          background: 'rgba(10, 14, 22, 0.72)',
                        }}
                      >
                        「{entry.vsHairui.publicSpeech}」
                      </div>

                      <div
                        style={{
                          padding: '9px 11px',
                          borderRadius: 8,
                          background: 'rgba(139, 127, 214, 0.09)',
                          border: '1px dashed rgba(139, 127, 214, 0.36)',
                          fontSize: 11.9,
                          lineHeight: 1.65,
                          color: '#DCD4FA',
                        }}
                      >
                        <strong style={{ color: '#C6B9FA' }}>内心独白：</strong>
                        {entry.vsHairui.innerMonologue}
                      </div>
                    </div>

                    {/* Right: Facing Yang Jinshui */}
                    <div
                      style={{
                        borderRadius: 10,
                        padding: '12px 14px',
                        background: 'rgba(155, 127, 214, 0.08)',
                        border: '1px solid rgba(155, 127, 214, 0.34)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 9,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          className="pill"
                          style={{
                            borderColor: 'rgba(155, 127, 214, 0.55)',
                            background: 'rgba(155, 127, 214, 0.18)',
                            color: '#DDD1FF',
                          }}
                        >
                          面对：司礼监织造总管 · 杨金水
                        </span>
                        <span
                          className="pill"
                          style={{
                            borderColor: entry.vsYangJinshui.deceptive
                              ? 'rgba(224, 90, 71, 0.45)'
                              : 'rgba(75, 163, 155, 0.4)',
                            color: entry.vsYangJinshui.deceptive ? '#FFA596' : '#9AE3DA',
                          }}
                        >
                          {entry.vsYangJinshui.deceptive ? <EyeOff size={10} /> : <Eye size={10} />}
                          {entry.vsYangJinshui.deceptive ? '口是心非' : '言由衷发'}
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          flexWrap: 'wrap',
                          fontSize: 11,
                          color: '#B8C3D6',
                        }}
                      >
                        <span className="pill">{entry.vsYangJinshui.addressingTag}</span>
                        <span className="pill">{entry.vsYangJinshui.selfTitle}</span>
                        <span className="pill" style={{ color: '#F0CB85' }}>
                          {entry.vsYangJinshui.stanceTag}
                        </span>
                      </div>

                      <div
                        className="serif"
                        style={{
                          fontSize: 13.2,
                          lineHeight: 1.72,
                          color: '#F5ECDA',
                          padding: '9px 11px',
                          borderRadius: 8,
                          background: 'rgba(10, 14, 22, 0.72)',
                        }}
                      >
                        「{entry.vsYangJinshui.publicSpeech}」
                      </div>

                      <div
                        style={{
                          padding: '9px 11px',
                          borderRadius: 8,
                          background: 'rgba(139, 127, 214, 0.09)',
                          border: '1px dashed rgba(139, 127, 214, 0.36)',
                          fontSize: 11.9,
                          lineHeight: 1.65,
                          color: '#DCD4FA',
                        }}
                      >
                        <strong style={{ color: '#C6B9FA' }}>内心独白：</strong>
                        {entry.vsYangJinshui.innerMonologue}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ================================================================ */}
          {/* TAB 3: AI 逐回成书小说试读                                          */}
          {/* ================================================================ */}
          {activeTab === 'novel' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Novel Reader Toolbar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  padding: '11px 15px',
                  borderRadius: 11,
                  background: 'rgba(19, 25, 38, 0.92)',
                  border: '1px solid rgba(212, 163, 89, 0.25)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {FEATURED_NOVEL_EXCERPT.chapters.map((ch, idx) => (
                    <button
                      key={ch.numberLabel}
                      type="button"
                      className={`btn btn-sm ${activeChapterIdx === idx ? 'btn-primary' : ''}`}
                      onClick={() => setActiveChapterIdx(idx)}
                      style={{ padding: '6px 11px', fontSize: 12 }}
                    >
                      <Feather size={12} />
                      {ch.numberLabel} · {ch.title.split('　')[0]}
                    </button>
                  ))}
                  <span className="pill mono" style={{ fontSize: 10.5, color: '#9AE3DA' }}>
                    {FEATURED_NOVEL_EXCERPT.modelUsed} 逐回执笔 · 全书{' '}
                    {FEATURED_NOVEL_EXCERPT.totalBookWordCount.toLocaleString()} 字
                  </span>
                </div>

                <button
                  type="button"
                  className="btn btn-sm btn-teal"
                  disabled={Boolean(forkingKey)}
                  onClick={() => handleFork('novel_fork_hairui5', hairuiAct5)}
                >
                  <Play size={12} />
                  接管海瑞线第 5 幕改写后文
                </button>
              </div>

              {/* Clean E-Reader Paper Card */}
              <article
                style={{
                  maxWidth: 780,
                  width: '100%',
                  margin: '0 auto',
                  padding: '28px 34px 36px',
                  borderRadius: 14,
                  background:
                    'linear-gradient(180deg, rgba(22, 26, 36, 0.96), rgba(16, 20, 29, 0.98))',
                  border: '1px solid rgba(212, 163, 89, 0.28)',
                  boxShadow: '0 14px 36px rgba(0, 0, 0, 0.35)',
                }}
              >
                <div
                  style={{
                    textAlign: 'center',
                    paddingBottom: 18,
                    marginBottom: 22,
                    borderBottom: '1px solid rgba(212, 163, 89, 0.24)',
                  }}
                >
                  <div
                    className="serif"
                    style={{ fontSize: 22, fontWeight: 900, color: '#FAF1DD', letterSpacing: '0.06em' }}
                  >
                    {FEATURED_NOVEL_EXCERPT.title}
                  </div>
                  <div
                    className="serif"
                    style={{
                      fontSize: 12.8,
                      color: '#B8C3D6',
                      fontStyle: 'italic',
                      marginTop: 8,
                    }}
                  >
                    {FEATURED_NOVEL_EXCERPT.epigraph}
                  </div>
                  <div
                    className="serif"
                    style={{
                      fontSize: 17.5,
                      fontWeight: 800,
                      color: '#F2CC7E',
                      marginTop: 18,
                      letterSpacing: '0.05em',
                    }}
                  >
                    {activeChapter.numberLabel}　{activeChapter.title}
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: '#7D899E', marginTop: 6 }}>
                    本章约 {activeChapter.wordCount.toLocaleString()} 字 · 零系统日志纯散文章回
                  </div>
                </div>

                <div
                  className="serif"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 15,
                    fontSize: 15.2,
                    lineHeight: 1.96,
                    color: '#ECE3D2',
                    letterSpacing: '0.02em',
                  }}
                >
                  {activeChapter.paragraphs.map((para, pIdx) => (
                    <p
                      key={pIdx}
                      style={{
                        margin: 0,
                        textIndent: '2em',
                      }}
                    >
                      {para}
                    </p>
                  ))}
                </div>

                {/* Chapter Footer Switcher */}
                <div
                  style={{
                    marginTop: 28,
                    paddingTop: 16,
                    borderTop: '1px solid rgba(232, 223, 200, 0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: 11.8, color: '#8F9BB0' }}>
                    由海瑞线 10 幕真实推演在 Worldloom 导出工坊中一键逐回成书
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {activeChapterIdx > 0 && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setActiveChapterIdx(activeChapterIdx - 1)}
                      >
                        上一回
                      </button>
                    )}
                    {activeChapterIdx < FEATURED_NOVEL_EXCERPT.chapters.length - 1 && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => setActiveChapterIdx(activeChapterIdx + 1)}
                      >
                        续读下一回
                      </button>
                    )}
                  </div>
                </div>
              </article>
            </div>
          )}
        </div>

        {/* Sticky Sleek Footer CTA */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '11px 18px',
            borderTop: '1px solid rgba(212, 163, 89, 0.28)',
            background:
              'linear-gradient(90deg, rgba(22, 27, 40, 0.98), rgba(28, 24, 18, 0.98))',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <Zap size={15} color="#F2CC7E" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: 12.4, color: '#EFE7D6' }}>
              想自己跑出同款真模型剧场？10 秒接入 DeepSeek / 硅基流动 / Gemini Flash（免费额度或 ¥0.15/局）
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            data-testid="replay-open-provider-settings-btn"
            onClick={onOpenProviderSettings}
            style={{
              padding: '7px 14px',
              fontSize: 12.2,
              boxShadow: '0 6px 18px rgba(212, 163, 89, 0.25)',
            }}
          >
            <Zap size={13} />
            配置高速真模型
          </button>
        </div>
      </div>
    </div>
  );
};
