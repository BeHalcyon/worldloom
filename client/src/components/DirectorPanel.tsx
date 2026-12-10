import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  CloudRain,
  Compass,
  Eye,
  FileSearch,
  Flame,
  Gavel,
  Infinity as InfinityIcon,
  MessageSquare,
  Search,
  Send,
  ShieldAlert,
  Sliders,
  Sparkles,
  Target,
  User,
  Wand2,
  Zap,
} from 'lucide-react';
import type {
  ClueItem,
  EvidenceConfrontationResponse,
  InterventionPayload,
  WeatherType,
  WorldState,
} from '@worldloom/shared';
import { api } from '../api/client.js';
import { CharacterPortrait } from './CharacterPortrait.js';

interface Props {
  world: WorldState;
  selectedNpcId: string | null;
  busy: boolean;
  onIntervene: (payload: InterventionPayload) => Promise<void>;
  onMovePlayerToZone: (zoneId: string) => void;
  onSelectNpc: (npcId: string) => void;
  onSelectMission: (missionId: string) => Promise<void>;
  onToggleFateMode: (unlimitedSandbox: boolean) => Promise<void>;
  onInvestigateClue: (zoneId?: string) => Promise<void>;
  onConfrontEvidence: (clueId: string, targetNpcId: string) => Promise<EvidenceConfrontationResponse | null>;
  onWorldSync: (world: WorldState) => void;
}

const WEATHER_OPTIONS: Array<{ id: WeatherType; label: string }> = [
  { id: 'clear', label: '晴朗' },
  { id: 'overcast', label: '阴云' },
  { id: 'rain', label: '骤雨' },
  { id: 'snow', label: '风雪' },
  { id: 'storm', label: '雷暴' },
  { id: 'neon_drizzle', label: '霓虹微雨' },
  { id: 'lantern_dusk', label: '暮色灯火' },
];

const RELIABILITY_META: Record<ClueItem['reliability'], { label: string; color: string }> = {
  smoking_gun: { label: '实锤铁证', color: '#E05A47' },
  verified: { label: '核实情报', color: '#4BA39B' },
  rumor: { label: '风声线索', color: '#D4A359' },
};

export const DirectorPanel: React.FC<Props> = ({
  world,
  selectedNpcId,
  busy,
  onIntervene,
  onMovePlayerToZone,
  onSelectNpc,
  onSelectMission,
  onToggleFateMode,
  onInvestigateClue,
  onConfrontEvidence,
  onWorldSync,
}) => {
  const [whisperText, setWhisperText] = useState('');
  const [whisperTarget, setWhisperTarget] = useState<string>('');
  const [shockTitle, setShockTitle] = useState('');
  const [shockDesc, setShockDesc] = useState('');
  const [playerChat, setPlayerChat] = useState('');
  const [speakingBusy, setSpeakingBusy] = useState(false);
  const [investigating, setInvestigating] = useState(false);
  const [confronting, setConfronting] = useState(false);
  const [selectedClueId, setSelectedClueId] = useState<string | null>(null);
  const [confrontTargetId, setConfrontTargetId] = useState<string>('');
  const [confrontResult, setConfrontResult] = useState<EvidenceConfrontationResponse | null>(null);
  const [playerReplyBox, setPlayerReplyBox] = useState<{
    npcName: string;
    reply: string;
    innerMonologue: string;
    isDeceptive: boolean;
    discoveredClueTitle?: string;
  } | null>(null);

  const activeWhisperNpcId = whisperTarget || selectedNpcId || world.npcs[0]?.id || '';
  const playerZone = world.zones.find((z) => z.id === world.player.zoneId) || world.zones[0];
  const nearbyNpcs = world.npcs.filter((n) => n.zoneId === world.player.zoneId);
  const activePlayerNpc =
    world.npcs.find((n) => n.id === selectedNpcId) || nearbyNpcs[0] || world.npcs[0];

  const mission = world.activeMission;
  const missions = world.availableMissions || [];
  const budget = world.fateBudget;
  const clues = world.clues || [];

  const handleWhisperSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whisperText.trim() || !activeWhisperNpcId) return;
    const text = whisperText.trim();
    setWhisperText('');
    await onIntervene({
      kind: 'whisper',
      targetNpcId: activeWhisperNpcId,
      message: text,
    });
  };

  const handleShockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shockDesc.trim()) return;
    const title = shockTitle.trim();
    const message = shockDesc.trim();
    setShockTitle('');
    setShockDesc('');
    await onIntervene({
      kind: 'custom_event',
      title: title || undefined,
      message,
    });
  };

  const handlePlayerSpeak = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerChat.trim() || !activePlayerNpc || speakingBusy) return;
    const msg = playerChat.trim();
    setPlayerChat('');
    setSpeakingBusy(true);
    try {
      const data = await api.intervene(world.worldId, {
        kind: 'player_speak',
        targetNpcId: activePlayerNpc.id,
        message: msg,
      });
      onWorldSync(data.world);
      if (data.npcReply) {
        setPlayerReplyBox({
          ...data.npcReply,
          discoveredClueTitle: data.discoveredClue?.title,
        });
      }
    } finally {
      setSpeakingBusy(false);
    }
  };

  const handleInvestigate = async () => {
    if (investigating) return;
    setInvestigating(true);
    try {
      await onInvestigateClue(world.player.zoneId);
    } finally {
      setInvestigating(false);
    }
  };

  const handleSelectClue = (clue: ClueItem) => {
    if (selectedClueId === clue.id) {
      setSelectedClueId(null);
      return;
    }
    setSelectedClueId(clue.id);
    setConfrontTargetId(clue.targetNpcId || activePlayerNpc?.id || world.npcs[0]?.id || '');
  };

  const handleConfrontSubmit = async (clue: ClueItem) => {
    const targetId = confrontTargetId || clue.targetNpcId || activePlayerNpc?.id || world.npcs[0]?.id;
    if (!targetId || confronting) return;
    setConfronting(true);
    try {
      const res = await onConfrontEvidence(clue.id, targetId);
      if (res) {
        setConfrontResult(res);
        onSelectNpc(targetId);
      }
    } finally {
      setConfronting(false);
    }
  };

  // Shared Mission Objective Card for both God Mode & Player Mode
  const renderMissionCard = () => {
    if (!mission) return null;
    const done = mission.status === 'completed';
    const failed = mission.status === 'failed';
    const barColor = done ? '#4BA39B' : failed ? '#E05A47' : mission.accentColor || '#D4A359';

    return (
      <div
        className="section-card"
        style={{
          borderColor: done
            ? 'rgba(75, 163, 155, 0.55)'
            : failed
              ? 'rgba(224, 90, 71, 0.48)'
              : `${barColor}55`,
          background: done
            ? 'linear-gradient(155deg, rgba(75,163,155,0.12), rgba(18,24,35,0.85))'
            : 'rgba(21, 28, 41, 0.85)',
        }}
        data-testid="mission-objective-card"
      >
        <div className="section-title" style={{ marginBottom: 6 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: barColor }}>
            <Target size={12} />
            当前使命 · {mission.roleName}
          </span>
          <span className="mono" style={{ fontSize: 11, color: done ? '#8EE0D8' : '#E8BE76' }}>
            {done ? '✓ 已达成' : `${mission.progressPercent}%`}
          </span>
        </div>

        {/* Role Mission Switcher */}
        {missions.length > 1 && (
          <select
            className="select"
            value={mission.id}
            onChange={(e) => onSelectMission(e.target.value)}
            style={{ padding: '4px 8px', fontSize: 11.5, marginBottom: 7, fontWeight: 600 }}
            title="切换本局扮演目标或自由沙盒"
            data-testid="mission-selector"
          >
            {missions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}（{m.roleName}）
              </option>
            ))}
          </select>
        )}

        <div style={{ fontSize: 11, color: '#9FA9BA', lineHeight: 1.45, marginBottom: 7 }}>
          {mission.description}
        </div>

        {/* Progress Bar */}
        <div
          style={{
            height: 5,
            borderRadius: 99,
            background: 'rgba(255,255,255,0.08)',
            overflow: 'hidden',
            marginBottom: 8,
          }}
        >
          <div
            style={{
              width: `${Math.max(4, Math.min(100, mission.progressPercent))}%`,
              height: '100%',
              background: barColor,
              transition: 'width 0.35s ease',
            }}
          />
        </div>

        {/* Live Conditions Checklist */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {mission.conditions.map((cond) => (
            <div
              key={cond.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 11,
                color: cond.satisfied ? '#8EE0D8' : '#B5BFCF',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                {cond.satisfied ? (
                  <CheckCircle2 size={11} color="#4BA39B" />
                ) : (
                  <Circle size={11} color="#6E7A90" />
                )}
                {cond.label}
              </span>
              <span className="mono" style={{ fontSize: 10.5, color: cond.satisfied ? '#8EE0D8' : '#E8BE76' }}>
                {cond.currentValue} / {cond.targetValue}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // ---- PROTAGONIST / PLAYER MODE DOCK --------------------------------------
  if (world.playMode === 'player') {
    return (
      <aside className="dock-panel">
        <div
          style={{
            padding: '11px 14px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13 }}>
            <User size={15} color="#E8BE76" />
            潜行者行动面板
          </span>
          <span className="pill mono" style={{ borderColor: '#D4A359', color: '#E8BE76' }}>
            公信力 {Math.round(world.player.credibility)}
          </span>
        </div>

        <div className="dock-scroll">
          {renderMissionCard()}

          {/* Clue & Evidence Dossier */}
          <div
            className="section-card"
            style={{ borderColor: 'rgba(139, 127, 214, 0.4)' }}
            data-testid="clue-dossier-card"
          >
            <div className="section-title" style={{ color: '#C5B8FF' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <FileSearch size={12} />
                线索与铁证档案 ({clues.length})
              </span>
              <button
                className="btn btn-sm btn-teal"
                style={{ padding: '3px 8px', fontSize: 10.5 }}
                onClick={handleInvestigate}
                disabled={investigating || busy}
                data-testid="investigate-zone-btn"
              >
                <Search size={11} />
                {investigating ? '搜查中…' : '搜查本区线索'}
              </button>
            </div>

            {clues.length === 0 ? (
              <div style={{ fontSize: 11.5, color: '#95A0B4', lineHeight: 1.55 }}>
                尚未掌握任何铁证。点击右上角「搜查本区线索」，或前往不同区域与关键角色交谈套出内幕，即可当面出示证据质询！
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {clues.map((clue) => {
                  const meta = RELIABILITY_META[clue.reliability];
                  const isExpanded = selectedClueId === clue.id;
                  const targetNpcDefault = world.npcs.find((n) => n.id === clue.targetNpcId);

                  return (
                    <div
                      key={clue.id}
                      style={{
                        borderRadius: 8,
                        padding: '8px 9px',
                        background: isExpanded ? 'rgba(139, 127, 214, 0.14)' : 'rgba(11, 15, 22, 0.72)',
                        border: `1px solid ${isExpanded ? '#9F8FEF' : `${meta.color}44`}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectClue(clue)}
                        data-testid={`clue-item-${clue.id}`}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          textAlign: 'left',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                          width: '100%',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5 }}>
                          <span style={{ fontWeight: 700, fontSize: 12, color: '#F3EAD7' }}>{clue.title}</span>
                          <span
                            className="pill"
                            style={{
                              borderColor: `${meta.color}77`,
                              color: meta.color,
                              fontSize: 9.5,
                              padding: '1px 6px',
                            }}
                          >
                            {clue.usedInConfrontation ? '已质询' : meta.label}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: '#A5B0C2', lineHeight: 1.45 }}>{clue.summary}</div>
                        <div style={{ fontSize: 10, color: '#7B879D' }}>
                          来源：{clue.sourceNpcName}
                          {targetNpcDefault ? ` · 指向：${targetNpcDefault.name}` : ''}
                        </div>
                      </button>

                      {isExpanded && (
                        <div
                          style={{
                            marginTop: 4,
                            paddingTop: 7,
                            borderTop: '1px dashed rgba(232,223,200,0.14)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                          }}
                        >
                          <select
                            className="select"
                            value={confrontTargetId}
                            onChange={(e) => setConfrontTargetId(e.target.value)}
                            style={{ padding: '4px 7px', fontSize: 11 }}
                          >
                            {world.npcs.map((n) => (
                              <option key={n.id} value={n.id}>
                                质询对象：{n.name}（{n.role}）
                                {n.id === clue.targetNpcId ? ' ★关键嫌疑' : ''}
                              </option>
                            ))}
                          </select>
                          <button
                            className="btn btn-sm btn-primary"
                            type="button"
                            disabled={confronting || busy}
                            onClick={() => handleConfrontSubmit(clue)}
                            data-testid="confront-evidence-btn"
                          >
                            <Gavel size={12} />
                            {confronting ? '正在当面质询…' : '出示证据当面质询'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {confrontResult && (
              <div
                style={{
                  marginTop: 9,
                  padding: 10,
                  borderRadius: 9,
                  background: confrontResult.isExposed
                    ? 'rgba(224, 90, 71, 0.14)'
                    : 'rgba(75, 163, 155, 0.14)',
                  border: `1px solid ${confrontResult.isExposed ? '#E05A47' : '#4BA39B'}`,
                  fontSize: 11.5,
                  lineHeight: 1.55,
                }}
                data-testid="confront-result-box"
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong style={{ color: confrontResult.isExposed ? '#FF9A8B' : '#8EE0D8' }}>
                    <ShieldAlert size={12} style={{ verticalAlign: -2, marginRight: 4 }} />
                    质询结果 · {confrontResult.targetNpcName}
                  </strong>
                  <span className="pill" style={{ fontSize: 9.5 }}>
                    {confrontResult.isExposed ? '铁证击穿' : '情报共享'}
                  </span>
                </div>
                <div style={{ color: '#F3EAD7', marginBottom: 5 }}>“{confrontResult.reactionSpeech}”</div>
                <div style={{ fontSize: 10.8, color: '#D0C4FF', marginBottom: 5 }}>
                  💭 心理动摇：{confrontResult.innerMonologue}
                </div>
                <div style={{ fontSize: 10.5, color: '#E8BE76' }}>{confrontResult.impactSummary}</div>
              </div>
            )}
          </div>

          <div className="section-card">
            <div className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <Compass size={12} />
                当前所在区域
              </span>
              <span style={{ color: '#EDE5D2' }}>{playerZone?.name}</span>
            </div>
            <div style={{ fontSize: 11.2, color: '#9BA4B5', marginBottom: 7, lineHeight: 1.45 }}>
              按 <kbd style={{ padding: '1px 4px', background: '#0a0d12', borderRadius: 4 }}>WASD</kbd> 或点击地图移动，也可一键前往：
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {world.zones.map((z) => (
                <button
                  key={z.id}
                  className={`btn btn-sm ${z.id === world.player.zoneId ? 'btn-primary' : ''}`}
                  onClick={() => onMovePlayerToZone(z.id)}
                  style={{ fontSize: 11, padding: '4px 8px' }}
                >
                  {z.name}
                </button>
              ))}
            </div>
          </div>

          <div className="section-card">
            <div className="section-title">
              <span>本区可交谈角色 ({nearbyNpcs.length})</span>
            </div>
            {nearbyNpcs.length === 0 ? (
              <div style={{ fontSize: 11.5, color: '#8F9BB0' }}>
                此地暂无旁人。点击上方区域前往人群聚集处，或在地图上点击任意角色交谈。
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {nearbyNpcs.map((n) => {
                  const fac = world.factions.find((f) => f.id === n.factionId);
                  return (
                    <button
                      key={n.id}
                      className={`btn ${activePlayerNpc?.id === n.id ? 'btn-teal' : ''}`}
                      style={{ justifyContent: 'space-between', width: '100%', padding: '5px 8px' }}
                      onClick={() => onSelectNpc(n.id)}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <CharacterPortrait
                          npc={n}
                          theme={world.theme}
                          factionColor={fac?.color}
                          size="xs"
                          shape="circle"
                          showMoodBadge={false}
                        />
                        <strong>{n.name}</strong>
                      </span>
                      <span style={{ fontSize: 10.5, color: '#9BA4B5' }}>{n.role}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Direct Face-to-Face Dialogue Composer */}
          <div className="section-card">
            <div className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <MessageSquare size={12} />
                当面对话 → {activePlayerNpc?.name}
              </span>
            </div>
            <form onSubmit={handlePlayerSpeak} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea
                className="textarea"
                rows={3}
                value={playerChat}
                onChange={(e) => setPlayerChat(e.target.value)}
                placeholder={`对 ${activePlayerNpc?.name || '角色'} 追问内幕、劝解或结盟…（可能套出隐藏线索！）`}
              />
              <button className="btn btn-primary" type="submit" disabled={busy || speakingBusy || !playerChat.trim()}>
                <Send size={13} />
                {speakingBusy ? '对方思考中…' : '当面发言（实时改变局势）'}
              </button>
            </form>

            {playerReplyBox && (
              <div
                style={{
                  marginTop: 10,
                  padding: 10,
                  borderRadius: 8,
                  background: 'rgba(10, 14, 20, 0.72)',
                  border: '1px solid rgba(75, 163, 155, 0.4)',
                  fontSize: 12,
                  lineHeight: 1.55,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong style={{ color: '#8EE0D8' }}>{playerReplyBox.npcName} 回应：</strong>
                  {playerReplyBox.isDeceptive && (
                    <span className="pill" style={{ borderColor: '#9C8BF0', color: '#D3C9FF', fontSize: 10 }}>
                      表里不一
                    </span>
                  )}
                </div>
                <div style={{ color: '#EDE5D2', marginBottom: 6 }}>“{playerReplyBox.reply}”</div>
                <div
                  style={{
                    fontSize: 11.2,
                    color: '#C7BBFF',
                    paddingTop: 6,
                    borderTop: '1px dashed rgba(139,127,214,0.35)',
                  }}
                >
                  💭 潜台词：{playerReplyBox.innerMonologue}
                </div>
                {playerReplyBox.discoveredClueTitle && (
                  <div style={{ marginTop: 6, fontSize: 11, color: '#8EE0D8', fontWeight: 700 }}>
                    ✨ 套出新线索：《{playerReplyBox.discoveredClueTitle}》已入档！
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
    );
  }

  // ---- GOD / ARCHITECT MODE DOCK -------------------------------------------
  const whisperCanAfford = !budget || budget.unlimitedSandbox || budget.points >= budget.whisperCost;
  const customCanAfford = !budget || budget.unlimitedSandbox || budget.points >= budget.customEventCost;

  return (
    <aside className="dock-panel">
      <div
        style={{
          padding: '11px 14px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13 }}>
          <Wand2 size={15} color="#D4A359" />
          造物主导演台
        </span>
        <span className="pill" style={{ fontSize: 10.5 }}>
          战术干预引擎
        </span>
      </div>

      <div className="dock-scroll">
        {/* 0. Active Mission Objective Progress */}
        {renderMissionCard()}

        {/* 0.5 Tactical Fate Points Budget + Unlimited Sandbox Toggle */}
        {budget && (
          <div
            className="section-card"
            style={{
              borderColor: budget.unlimitedSandbox
                ? 'rgba(75, 163, 155, 0.45)'
                : 'rgba(212, 163, 89, 0.38)',
            }}
            data-testid="fate-budget-card"
          >
            <div className="section-title" style={{ marginBottom: 6 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={12} />
                命运点数预算
              </span>
              <button
                type="button"
                className={`btn btn-sm ${budget.unlimitedSandbox ? 'btn-teal' : ''}`}
                style={{ padding: '2px 7px', fontSize: 10 }}
                onClick={() => onToggleFateMode(!budget.unlimitedSandbox)}
                data-testid="toggle-sandbox-btn"
              >
                <InfinityIcon size={11} />
                {budget.unlimitedSandbox ? '无限沙盒：开' : '切无限沙盒'}
              </button>
            </div>

            {budget.unlimitedSandbox ? (
              <div style={{ fontSize: 11.2, color: '#8EE0D8', lineHeight: 1.45 }}>
                自由沙盒模式已开启：所有命运卡牌、悄悄托梦与突发设定均不消耗命运点数。
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 5 }}>
                  <span style={{ color: '#CFD6E3' }}>
                    当前可用 <strong className="mono" style={{ color: '#F2C96B' }}>{budget.points}</strong> / {budget.maxPoints} 点
                  </span>
                  <span style={{ fontSize: 10.5, color: '#8F9BB0' }}>每刻 +{budget.regenPerTick} 回复</span>
                </div>
                <div style={{ display: 'flex', gap: 3 }}>
                  {Array.from({ length: budget.maxPoints }).map((_, idx) => (
                    <div
                      key={idx}
                      style={{
                        flex: 1,
                        height: 6,
                        borderRadius: 99,
                        background:
                          idx < budget.points
                            ? 'linear-gradient(90deg, #D4A359, #F2C96B)'
                            : 'rgba(255,255,255,0.09)',
                        transition: 'background 0.25s ease',
                      }}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* 1. Fate Intervention Cards Deck */}
        <div className="section-card">
          <div className="section-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={12} />
              命运干预卡牌 ({world.fateCards.length})
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {world.fateCards.map((card) => {
              const onCooldown =
                card.lastUsedTick !== undefined &&
                world.environment.tick - card.lastUsedTick < card.cooldownTicks;
              const cost = card.fateCost ?? budget?.cardCostDefault ?? 2;
              const lacksFate = Boolean(budget && !budget.unlimitedSandbox && budget.points < cost);
              const catColor =
                card.category === 'rumor'
                  ? '#E8A849'
                  : card.category === 'shock'
                    ? '#E05A47'
                    : card.category === 'relief'
                      ? '#4BA39B'
                      : '#D4A359';
              return (
                <div
                  key={card.id}
                  style={{
                    background: 'rgba(12, 16, 24, 0.72)',
                    border: `1px solid ${onCooldown || lacksFate ? 'var(--border-subtle)' : `${catColor}44`}`,
                    borderRadius: 9,
                    padding: '9px 10px',
                    opacity: onCooldown || lacksFate ? 0.56 : 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 5,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 12.5, color: '#F2E9D6' }}>{card.title}</span>
                    <button
                      className="btn btn-sm"
                      disabled={busy || onCooldown || lacksFate}
                      onClick={() => onIntervene({ kind: 'fate_card', cardId: card.id })}
                      style={{
                        padding: '3px 8px',
                        fontSize: 10.5,
                        borderColor: `${catColor}77`,
                        color: catColor,
                      }}
                    >
                      {onCooldown
                        ? `冷却 ${card.cooldownTicks - (world.environment.tick - (card.lastUsedTick ?? 0))}刻`
                        : budget?.unlimitedSandbox
                          ? '降临'
                          : `降临 · ${cost}点`}
                    </button>
                  </div>
                  <div style={{ fontSize: 11, color: '#9BA4B5', lineHeight: 1.45 }}>{card.description}</div>
                  <div style={{ fontSize: 10.5, fontStyle: 'italic', color: '#828EA3' }}>{card.flavorQuote}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Subconscious Whisper ("悄悄托梦") */}
        <div className="section-card" style={{ borderColor: 'rgba(139, 127, 214, 0.35)' }}>
          <div className="section-title" style={{ color: '#B5A8FF' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Eye size={12} />
              悄悄托梦（潜意识低语）
            </span>
            {budget && !budget.unlimitedSandbox && (
              <span className="mono" style={{ fontSize: 10, color: '#C7BBFF' }}>
                {budget.whisperCost}点
              </span>
            )}
          </div>
          <form onSubmit={handleWhisperSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <select
              className="select"
              value={activeWhisperNpcId}
              onChange={(e) => setWhisperTarget(e.target.value)}
            >
              {world.npcs.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name} · {n.role}
                </option>
              ))}
            </select>
            <input
              className="input"
              value={whisperText}
              onChange={(e) => setWhisperText(e.target.value)}
              placeholder="植入秘密念头，例如：其实对面派系今晚就会倒戈…"
            />
            <button
              className="btn btn-sm"
              type="submit"
              disabled={busy || !whisperText.trim() || !whisperCanAfford}
              style={{
                borderColor: 'rgba(139, 127, 214, 0.55)',
                background: 'rgba(139, 127, 214, 0.16)',
                color: '#DFD8FF',
              }}
            >
              <Sparkles size={12} />
              植入潜意识（下刻立刻发酵）
            </button>
          </form>
        </div>

        {/* 3. Custom Freeform World Shock */}
        <div className="section-card">
          <div className="section-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Zap size={12} />
              自定义实时突发设定
            </span>
            {budget && !budget.unlimitedSandbox && (
              <span className="mono" style={{ fontSize: 10, color: '#E8BE76' }}>
                {budget.customEventCost}点
              </span>
            )}
          </div>
          <form onSubmit={handleShockSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <input
              className="input"
              value={shockTitle}
              onChange={(e) => setShockTitle(e.target.value)}
              placeholder="事件标题（可选）"
            />
            <textarea
              className="textarea"
              rows={2}
              value={shockDesc}
              onChange={(e) => setShockDesc(e.target.value)}
              placeholder="输入任意设定，例如：突然宣布全员涨薪20%，或神秘人物在广场撒下真凭实据…"
            />
            <button
              className="btn btn-sm btn-primary"
              type="submit"
              disabled={busy || !shockDesc.trim() || !customCanAfford}
            >
              <Flame size={12} />
              向全城广播新设定
            </button>
          </form>
        </div>

        {/* 4. Real-Time Environment Physics Sliders */}
        <div className="section-card">
          <div className="section-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Sliders size={12} />
              实时世界法则参数
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(
              [
                { key: 'informationTransparency', label: '信息透明度', desc: '高透明压制谣言、提升信任' },
                { key: 'resourceScarcity', label: '资源稀缺度', desc: '高稀缺诱发囤积与生存恐慌' },
                { key: 'rumorVirality', label: '谣言传染率', desc: '决定流言在人群中裂变的速度' },
                { key: 'orderEnforcement', label: '秩序管控度', desc: '高压维稳但可能激发反弹怒气' },
              ] as const
            ).map((rule) => {
              const val = Math.round(world.environment.rules[rule.key]);
              return (
                <div key={rule.key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 3 }}>
                    <span style={{ color: '#EDE5D2' }}>{rule.label}</span>
                    <span className="mono" style={{ color: '#E8BE76', fontWeight: 600 }}>
                      {val}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={val}
                    className="brass-slider"
                    onChange={(e) =>
                      onIntervene({
                        kind: 'rule_update',
                        rules: { [rule.key]: Number(e.target.value) },
                      })
                    }
                  />
                  <div style={{ fontSize: 10, color: '#79859B', marginTop: 2 }}>{rule.desc}</div>
                </div>
              );
            })}

            {/* Weather Switcher */}
            <div style={{ paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, marginBottom: 6, color: '#A4AEC0' }}>
                <CloudRain size={12} color="#D4A359" />
                实时天气与氛围
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {WEATHER_OPTIONS.map((w) => (
                  <button
                    key={w.id}
                    className={`btn btn-sm ${world.environment.weather === w.id ? 'btn-primary' : ''}`}
                    style={{ padding: '3px 7px', fontSize: 10.5 }}
                    onClick={() => onIntervene({ kind: 'weather_change', weather: w.id })}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
