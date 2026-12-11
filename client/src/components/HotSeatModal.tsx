import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  EyeOff,
  History,
  Loader2,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import type { HotSeatPlayer, NpcAgent, PovTimelineEntry, WorldState } from '@worldloom/shared';
import { api } from '../api/client.js';
import { CharacterPortrait } from './CharacterPortrait.js';

interface Props {
  world: WorldState;
  onClose: () => void;
  onWorldUpdated: (world: WorldState) => void;
}

const SEAT_PALETTE = ['#E8BE76', '#4BA39B', '#E05A47', '#8B7FD6'];

function buildSeatFromNpc(
  world: WorldState,
  npc: NpcAgent,
  seatIndex: number
): HotSeatPlayer {
  const faction = world.factions.find((f) => f.id === npc.factionId);
  const roleOption = world.playableRoles?.find((r) => r.mode === 'role' && r.npcId === npc.id);
  return {
    id: `seat_${npc.id}`,
    seatName: `玩家 ${seatIndex + 1}`,
    npcId: npc.id,
    roleName: npc.name,
    title: roleOption?.title || npc.role,
    goalSummary:
      roleOption?.goalSummary ||
      (npc.secretAgenda ? npc.secretAgenda.slice(0, 44) : npc.bio.slice(0, 44)) ||
      `以${npc.role}身份主导本局博弈`,
    accentColor: roleOption?.accentColor || faction?.color || SEAT_PALETTE[seatIndex % SEAT_PALETTE.length],
  };
}

function buildInitialSeats(world: WorldState): HotSeatPlayer[] {
  if (world.hotSeatPlayers && world.hotSeatPlayers.length >= 2) {
    return world.hotSeatPlayers.map((s) => ({ ...s }));
  }

  const chosen: NpcAgent[] = [];
  const chosenIds = new Set<string>();

  // Prefer curated playable roles first for maximum dramatic opposition
  for (const role of world.playableRoles || []) {
    if (role.mode !== 'role' || !role.npcId) continue;
    const npc = world.npcs.find((n) => n.id === role.npcId);
    if (npc && !chosenIds.has(npc.id)) {
      chosen.push(npc);
      chosenIds.add(npc.id);
    }
    if (chosen.length >= 2) break;
  }

  // Fallback: pick NPCs from contrasting factions
  if (chosen.length < 2) {
    const usedFactions = new Set(chosen.map((n) => n.factionId));
    for (const npc of world.npcs) {
      if (chosenIds.has(npc.id)) continue;
      if (usedFactions.has(npc.factionId) && world.factions.length > 1) continue;
      chosen.push(npc);
      chosenIds.add(npc.id);
      usedFactions.add(npc.factionId);
      if (chosen.length >= 2) break;
    }
  }

  // Final fallback: any remaining NPCs
  for (const npc of world.npcs) {
    if (chosen.length >= 2) break;
    if (!chosenIds.has(npc.id)) {
      chosen.push(npc);
      chosenIds.add(npc.id);
    }
  }

  return chosen.map((npc, idx) => buildSeatFromNpc(world, npc, idx));
}

export const HotSeatModal: React.FC<Props> = ({ world, onClose, onWorldUpdated }) => {
  const isHotSeatActive = Boolean(world.hotSeatPlayers && world.hotSeatPlayers.length >= 2);
  const [seats, setSeats] = useState<HotSeatPlayer[]>(() => buildInitialSeats(world));
  const [enableCurtain, setEnableCurtain] = useState<boolean>(true);
  const [busy, setBusy] = useState<'configure' | 'disable' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const factionById = useMemo(
    () => new Map(world.factions.map((f) => [f.id, f])),
    [world.factions]
  );
  const zoneById = useMemo(() => new Map(world.zones.map((z) => [z.id, z])), [world.zones]);
  const seatIndexByNpcId = useMemo(
    () => new Map(seats.map((s, idx) => [s.npcId, idx])),
    [seats]
  );

  const povEntries = useMemo<PovTimelineEntry[]>(() => {
    if (world.povTimeline && world.povTimeline.length > 0) {
      return world.povTimeline;
    }
    const activeRoleName = world.playerPersona?.roleName || world.player?.name || '主角视角';
    const activeTitle =
      world.playerPersona?.title ||
      (world.playMode === 'god' ? '幕后导演 · 上帝视角' : '当前执子视角');
    return [
      {
        fromTick: 0,
        roleName: activeRoleName,
        npcId: world.playerPersona?.npcId,
        title: activeTitle,
      },
    ];
  }, [world.povTimeline, world.playerPersona, world.player, world.playMode]);

  const toggleNpcSeat = (npc: NpcAgent) => {
    setError(null);
    const existingIdx = seats.findIndex((s) => s.npcId === npc.id);
    if (existingIdx >= 0) {
      setSeats((prev) => prev.filter((s) => s.npcId !== npc.id));
      return;
    }
    if (seats.length >= 4) {
      setError('同屏热座最多支持 4 位真人玩家席位，请先取消一位再更换。');
      return;
    }
    setSeats((prev) => [...prev, buildSeatFromNpc(world, npc, prev.length)]);
  };

  const handleRenameSeat = (npcId: string, nextName: string) => {
    setSeats((prev) =>
      prev.map((s) => (s.npcId === npcId ? { ...s, seatName: nextName } : s))
    );
  };

  const handleMoveSeat = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= seats.length) return;
    setSeats((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleStartHotSeat = async () => {
    if (seats.length < 2 || seats.length > 4) {
      setError('请挑选 2 至 4 位角色作为同屏混战席位。');
      return;
    }
    const sanitizedSeats: HotSeatPlayer[] = seats.map((s, idx) => ({
      ...s,
      id: s.id || `seat_${idx + 1}_${s.npcId}`,
      seatName: s.seatName.trim() || `玩家 ${idx + 1}`,
    }));
    setBusy('configure');
    setError(null);
    try {
      const res = await api.updateHotSeat(world.worldId, {
        action: 'configure',
        seats: sanitizedSeats,
        enableCurtain,
      });
      onWorldUpdated(res.world);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(null);
    }
  };

  const handleDisableHotSeat = async () => {
    setBusy('disable');
    setError(null);
    try {
      const res = await api.updateHotSeat(world.worldId, { action: 'disable' });
      onWorldUpdated(res.world);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(null);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} data-testid="hot-seat-modal">
      <div
        className="modal-card"
        style={{
          width: 'min(960px, 95vw)',
          maxHeight: '90vh',
          borderColor: 'rgba(212, 163, 89, 0.52)',
          boxShadow: '0 28px 90px rgba(0, 0, 0, 0.76), 0 0 40px rgba(75, 163, 155, 0.1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="modal-header"
          style={{
            padding: '14px 20px',
            background:
              'linear-gradient(135deg, rgba(212, 163, 89, 0.14), rgba(75, 163, 155, 0.1) 60%, rgba(16, 22, 33, 0.6))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div
              style={{
                width: 35,
                height: 35,
                borderRadius: 9,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'linear-gradient(135deg, rgba(212, 163, 89, 0.24), rgba(75, 163, 155, 0.22))',
                border: '1px solid rgba(212, 163, 89, 0.48)',
                flexShrink: 0,
              }}
            >
              <Users size={18} color="#FFE09D" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="serif" style={{ fontSize: 17.5, fontWeight: 900, color: '#FAF3E3' }}>
                  2–4 人同屏混战 × AI 生态 · 多视角换魂控制台
                </span>
                {isHotSeatActive ? (
                  <span
                    className="pill"
                    style={{
                      borderColor: 'rgba(75, 163, 155, 0.55)',
                      color: '#8EE0D8',
                      background: 'rgba(75, 163, 155, 0.16)',
                    }}
                  >
                    <UserCheck size={11} />
                    混战进行中 · {world.hotSeatPlayers!.length} 席位
                  </span>
                ) : (
                  <span
                    className="pill"
                    style={{
                      borderColor: 'rgba(212, 163, 89, 0.4)',
                      color: '#E8BE76',
                      background: 'rgba(212, 163, 89, 0.1)',
                    }}
                  >
                    单人推演模式
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA6B9', marginTop: 2 }}>
                多位真人轮流执掌对立阵营核心角色，其余人物由 AI 生态自主博弈；支持换人防窥幕布与完整多视角换魂轨迹
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClose}
            aria-label="关闭多人混战控制台"
            style={{ flexShrink: 0, padding: 6 }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Main 2-Column Body */}
        <div
          className="modal-body"
          style={{
            padding: '16px 20px',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 0.95fr)',
            gap: 14,
            alignItems: 'start',
          }}
        >
          {/* Left Column: NPC Roster Picker */}
          <div className="section-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="section-title" style={{ marginBottom: 0 }}>
              <span>挑选 2–4 位参战角色（点选加入/移除）</span>
              <span
                className="mono"
                style={{
                  color: seats.length >= 2 && seats.length <= 4 ? '#8EE0D8' : '#FF9A8B',
                  fontSize: 11,
                }}
              >
                已选 {seats.length} / 4
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
                gap: 8,
                maxHeight: 440,
                overflowY: 'auto',
                paddingRight: 2,
              }}
            >
              {world.npcs.map((npc) => {
                const seatIdx = seatIndexByNpcId.get(npc.id);
                const selected = seatIdx !== undefined;
                const faction = factionById.get(npc.factionId);
                const zone = zoneById.get(npc.zoneId);
                const seatColor = selected
                  ? seats[seatIdx]?.accentColor || SEAT_PALETTE[seatIdx % SEAT_PALETTE.length]
                  : faction?.color || '#6F7A8F';

                return (
                  <button
                    key={npc.id}
                    type="button"
                    onClick={() => toggleNpcSeat(npc)}
                    data-testid={`hotseat-npc-pick-${npc.id}`}
                    style={{
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      padding: '8px 9px',
                      borderRadius: 9,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      background: selected
                        ? `linear-gradient(145deg, ${seatColor}24, rgba(16, 22, 33, 0.92))`
                        : 'rgba(11, 15, 22, 0.62)',
                      border: `1px solid ${selected ? seatColor : 'var(--border-subtle)'}`,
                      boxShadow: selected ? `0 0 0 1px ${seatColor}55` : 'none',
                    }}
                  >
                    <CharacterPortrait
                      npc={npc}
                      theme={world.theme}
                      factionColor={faction?.color}
                      size="sm"
                      shape="circle"
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <strong
                          style={{
                            fontSize: 12.2,
                            color: '#F5ECDA',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {npc.name}
                        </strong>
                        {selected && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                              padding: '1px 6px',
                              borderRadius: 99,
                              fontSize: 10,
                              fontWeight: 800,
                              background: seatColor,
                              color: '#0B0E14',
                              flexShrink: 0,
                            }}
                          >
                            <Check size={10} />
                            {seats[seatIdx].seatName || `P${seatIdx + 1}`}
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          fontSize: 10.8,
                          color: '#A4AEC0',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          marginTop: 1,
                        }}
                      >
                        {npc.role}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4, flexWrap: 'wrap' }}>
                        {faction && (
                          <span
                            style={{
                              fontSize: 9.8,
                              padding: '1px 5px',
                              borderRadius: 4,
                              background: `${faction.color}20`,
                              color: faction.color,
                              border: `1px solid ${faction.color}44`,
                            }}
                          >
                            {faction.name}
                          </span>
                        )}
                        {zone && (
                          <span style={{ fontSize: 9.8, color: '#7D8A9F' }}>{zone.name}</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Configured Seats + Privacy Curtain + POV Timeline */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            {/* Seat Configuration Card */}
            <div className="section-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="section-title" style={{ marginBottom: 0 }}>
                <span>席位顺序与玩家代号配置</span>
                <span style={{ fontSize: 10.5, color: '#8F9BB0' }}>轮流执子顺序</span>
              </div>

              {seats.length === 0 ? (
                <div
                  style={{
                    padding: '18px 12px',
                    textAlign: 'center',
                    borderRadius: 8,
                    border: '1px dashed rgba(232, 223, 200, 0.18)',
                    fontSize: 12,
                    color: '#8F9BB0',
                  }}
                >
                  请从左侧点选 2 至 4 位角色加入混战席位
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {seats.map((seat, idx) => {
                    const isCurrentSeat = isHotSeatActive && world.activeSeatIndex === idx;
                    return (
                      <div
                        key={seat.npcId}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 9,
                          background: 'rgba(10, 14, 21, 0.72)',
                          border: `1px solid ${seat.accentColor}55`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <span
                            className="mono"
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: 6,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11,
                              fontWeight: 800,
                              background: seat.accentColor,
                              color: '#0A0D12',
                              flexShrink: 0,
                            }}
                          >
                            {idx + 1}
                          </span>

                          <input
                            className="input"
                            value={seat.seatName}
                            onChange={(e) => handleRenameSeat(seat.npcId, e.target.value)}
                            placeholder={`玩家 ${idx + 1}`}
                            aria-label={`席位 ${idx + 1} 玩家名称`}
                            data-testid={`hotseat-seat-name-${idx}`}
                            style={{
                              padding: '4px 8px',
                              fontSize: 12,
                              width: 112,
                              flexShrink: 0,
                            }}
                          />

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 12.2,
                                fontWeight: 700,
                                color: '#FAF2DF',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {seat.roleName}
                              {isCurrentSeat && (
                                <span
                                  style={{
                                    marginLeft: 6,
                                    fontSize: 10,
                                    color: '#8EE0D8',
                                    fontWeight: 700,
                                  }}
                                >
                                  · 当前执子
                                </span>
                              )}
                            </div>
                            <div
                              style={{
                                fontSize: 10.6,
                                color: '#9BA6B9',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {seat.title}
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              style={{ padding: 3 }}
                              disabled={idx === 0}
                              onClick={() => handleMoveSeat(idx, -1)}
                              title="上移顺序"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              style={{ padding: 3 }}
                              disabled={idx === seats.length - 1}
                              onClick={() => handleMoveSeat(idx, 1)}
                              title="下移顺序"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              style={{ padding: 3, color: '#FF9A8B' }}
                              onClick={() =>
                                setSeats((prev) => prev.filter((s) => s.npcId !== seat.npcId))
                              }
                              title="移出该席位"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        <div style={{ fontSize: 10.8, color: '#8F9BB0', paddingLeft: 29, lineHeight: 1.4 }}>
                          暗线诉求：{seat.goalSummary}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Privacy Curtain Toggle */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 9,
                  padding: '9px 11px',
                  borderRadius: 9,
                  background: enableCurtain
                    ? 'rgba(139, 127, 214, 0.12)'
                    : 'rgba(255, 255, 255, 0.03)',
                  border: `1px solid ${
                    enableCurtain ? 'rgba(139, 127, 214, 0.42)' : 'var(--border-subtle)'
                  }`,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={enableCurtain}
                  onChange={(e) => setEnableCurtain(e.target.checked)}
                  data-testid="hotseat-curtain-toggle"
                  style={{ marginTop: 3, accentColor: '#D4A359', cursor: 'pointer' }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#EFE6D2' }}>
                    <EyeOff size={13} color="#C3B7FF" />
                    换人交接防窥幕布
                  </div>
                  <div style={{ fontSize: 11, color: '#9BA6B9', marginTop: 2, lineHeight: 1.45 }}>
                    切换下一位玩家前自动拉下全屏防窥遮罩，防止同屏偷看上一位玩家的秘密密谈与情报
                  </div>
                </div>
              </label>

              {error && (
                <div
                  style={{
                    fontSize: 11.5,
                    color: '#FF9A8B',
                    padding: '7px 10px',
                    borderRadius: 7,
                    background: 'rgba(224, 90, 71, 0.14)',
                    border: '1px solid rgba(224, 90, 71, 0.36)',
                  }}
                >
                  {error}
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={seats.length < 2 || seats.length > 4 || busy !== null}
                  onClick={() => void handleStartHotSeat()}
                  data-testid="hotseat-start-btn"
                  style={{ flex: 1, padding: '9px 14px', fontSize: 12.5 }}
                >
                  {busy === 'configure' ? <Loader2 size={14} className="story-spin" /> : <Sparkles size={14} />}
                  {busy === 'configure'
                    ? '正在部署多人席位…'
                    : isHotSeatActive
                      ? '更新并应用多人混战席位'
                      : '启动多人混战局'}
                </button>

                {isHotSeatActive && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={busy !== null}
                    onClick={() => void handleDisableHotSeat()}
                    data-testid="hotseat-disable-btn"
                    style={{ padding: '9px 12px', fontSize: 12 }}
                  >
                    {busy === 'disable' ? <Loader2 size={13} className="story-spin" /> : <UserMinus size={13} />}
                    切回单人模式
                  </button>
                )}
              </div>
            </div>

            {/* Multi-POV Timeline Track */}
            <div className="section-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="section-title" style={{ marginBottom: 0 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <History size={13} color="#E8BE76" />
                  多视角换魂轨迹（POV Timeline）
                </span>
                <span className="mono" style={{ fontSize: 10.5, color: '#8F9BB0' }}>
                  共 {povEntries.length} 段视角
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  maxHeight: 168,
                  overflowY: 'auto',
                }}
              >
                {povEntries.map((entry, idx) => {
                  const isCurrent = entry.toTick === undefined;
                  return (
                    <div
                      key={`${entry.fromTick}_${entry.roleName}_${idx}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 9px',
                        borderRadius: 8,
                        background: isCurrent ? 'rgba(212, 163, 89, 0.1)' : 'rgba(11, 15, 22, 0.56)',
                        border: `1px solid ${
                          isCurrent ? 'rgba(212, 163, 89, 0.38)' : 'var(--border-subtle)'
                        }`,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: isCurrent ? '#4BA39B' : '#D4A359',
                            flexShrink: 0,
                          }}
                        />
                        {entry.seatName && (
                          <span
                            className="pill"
                            style={{
                              fontSize: 10,
                              padding: '1px 6px',
                              borderColor: 'rgba(212, 163, 89, 0.38)',
                              color: '#F3D28B',
                            }}
                          >
                            {entry.seatName}
                          </span>
                        )}
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            color: '#F4EBDA',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {entry.roleName}
                        </span>
                        <span
                          style={{
                            fontSize: 10.8,
                            color: '#8F9BB0',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {entry.title}
                        </span>
                      </div>

                      <span
                        className="mono"
                        style={{
                          fontSize: 10.5,
                          color: isCurrent ? '#8EE0D8' : '#8F9BB0',
                          flexShrink: 0,
                        }}
                      >
                        第 {entry.fromTick} 幕 →{' '}
                        {entry.toTick !== undefined ? `第 ${entry.toTick} 幕` : '当前执子'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.8, color: '#8A95A8' }}>
                <Shield size={11.5} color="#4BA39B" />
                <span>导出小说章节时，系统将沿此换魂轨迹自动以文学口吻衔接多主角视角切换。</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
