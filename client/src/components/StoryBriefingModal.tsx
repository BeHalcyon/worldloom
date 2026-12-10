import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Play,
  Sparkles,
  Target,
  User,
  Wand2,
  X,
} from 'lucide-react';
import type { PlayMode, PlayableRoleOption, PlayerPersona, WorldState } from '@worldloom/shared';
import { getScenarioGuide } from '../data/scenarioGuides.js';
import { CharacterPortrait } from './CharacterPortrait.js';

interface Props {
  world: WorldState;
  isFirstEntry?: boolean;
  onStartWithMode: (mode: PlayMode, runFirstTick: boolean, persona?: PlayerPersona) => void;
  onClose: () => void;
}

function buildFallbackRoles(world: WorldState): PlayableRoleOption[] {
  const options: PlayableRoleOption[] = [];
  const palette = ['#E8BE76', '#4BA39B'];

  world.npcs.slice(0, 2).forEach((npc, idx) => {
    const fac = world.factions.find((f) => f.id === npc.factionId);
    options.push({
      id: `role_${npc.id}`,
      mode: 'role',
      npcId: npc.id,
      roleName: npc.name,
      title: npc.role,
      oneLiner: npc.bio ? npc.bio.slice(0, 38) : `以${npc.role}的身份卷入这场风波核心`,
      goalSummary: npc.secretAgenda
        ? npc.secretAgenda.slice(0, 28)
        : idx === 0
          ? '查清暗流真相并守住己方局面'
          : '在多方试探中夺取关键主动权',
      accentColor: fac?.color || palette[idx % palette.length],
    });
  });

  options.push({
    id: 'role_director_god',
    mode: 'god',
    roleName: '幕后导演',
    title: '上帝视角 · 自由拨弄命运',
    oneLiner: '俯瞰全局与每人内心算盘，随时出牌改写剧情走向',
    goalSummary: '暗中推波助澜，亲手导演你最想看的大结局',
    accentColor: '#8B7FD6',
  });

  return options;
}

export const StoryBriefingModal: React.FC<Props> = ({
  world,
  isFirstEntry = false,
  onStartWithMode,
  onClose,
}) => {
  const guide = getScenarioGuide(world.scenarioId, world.title);

  const worldviewPillars = useMemo(() => {
    const p = guide.worldviewPillars;
    return {
      setting: p?.setting || guide.hookOneLiner || world.environment.headline,
      spark: p?.spark || guide.conflictParties || '各方暗流已经蓄满，第一波正面冲突一触即发。',
      stakes: p?.stakes || guide.howItUnfolds || '你的一句试探、一张牌或一次对质，都将改写全员命运。',
    };
  }, [guide, world.environment.headline]);

  const roles = useMemo<PlayableRoleOption[]>(() => {
    if (world.playableRoles && world.playableRoles.length > 0) {
      return world.playableRoles;
    }
    if (guide.defaultRoles && guide.defaultRoles.length > 0) {
      return guide.defaultRoles;
    }
    return buildFallbackRoles(world);
  }, [world, guide]);

  const initialRoleId = useMemo(() => {
    if (!isFirstEntry && world.playerPersona) {
      const matched = roles.find(
        (r) =>
          r.id === world.playerPersona?.roleId ||
          (r.npcId && r.npcId === world.playerPersona?.npcId) ||
          (r.mode === 'god' && world.playerPersona?.mode === 'god')
      );
      if (matched) return matched.id;
    }
    return roles[0]?.id || 'role_director_god';
  }, [isFirstEntry, world.playerPersona, roles]);

  const [selectedRoleId, setSelectedRoleId] = useState<string>(initialRoleId);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) || roles[0];
  const isOpeningAct = isFirstEntry && world.environment.tick === 0;

  const handleConfirm = () => {
    if (!selectedRole) return;
    const persona: PlayerPersona = {
      mode: selectedRole.mode,
      roleId: selectedRole.id,
      npcId: selectedRole.npcId,
      roleName: selectedRole.roleName,
      title: selectedRole.title,
      goalSummary: selectedRole.goalSummary,
    };
    onStartWithMode(selectedRole.mode === 'god' ? 'god' : 'player', isOpeningAct, persona);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} data-testid="role-picker-modal">
      <div
        className="modal-card"
        style={{
          width: roles.length >= 4 ? 'min(1040px, 96vw)' : 'min(900px, 95vw)',
          maxHeight: '92vh',
          borderColor: 'rgba(212, 163, 89, 0.52)',
          boxShadow: '0 28px 90px rgba(0, 0, 0, 0.72), 0 0 40px rgba(212, 163, 89, 0.08)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header: Scenario Title + 1-Sentence Punchy Hook */}
        <div
          className="modal-header"
          style={{
            padding: '15px 22px 13px',
            alignItems: 'flex-start',
            background: 'linear-gradient(135deg, rgba(212, 163, 89, 0.12), rgba(16, 22, 33, 0.4))',
          }}
        >
          <div style={{ minWidth: 0, paddingRight: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
              <h2 className="serif" style={{ margin: 0, fontSize: 21, fontWeight: 900, color: '#FAF4E6' }}>
                《{world.title}》
              </h2>
              <span
                className="pill mono"
                style={{
                  borderColor: 'rgba(212, 163, 89, 0.42)',
                  color: '#E8BE76',
                  background: 'rgba(212, 163, 89, 0.1)',
                  fontSize: 11,
                }}
              >
                {world.npcs.length} 位角色 · {world.environment.maxTicks} 幕
              </span>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: 13.5,
                color: '#C5D0E0',
                lineHeight: 1.55,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {guide.hookOneLiner}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClose}
            aria-label="关闭选角窗口"
            style={{ flexShrink: 0, padding: 6 }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Main Body: 3-Column Worldview Briefing + 3-Second Role Picker */}
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 13, padding: '14px 22px 16px' }}>
          {/* 3-Column Scannable Worldview Briefing Strip */}
          <div className="worldview-pillars-grid" data-testid="worldview-pillars-strip">
            <div className="worldview-pillar-card worldview-pillar-card--setting">
              <div className="worldview-pillar-title">🌍 世界观与危机</div>
              <div className="worldview-pillar-text">{worldviewPillars.setting}</div>
            </div>
            <div className="worldview-pillar-card worldview-pillar-card--spark">
              <div className="worldview-pillar-title">🔥 核心引爆点</div>
              <div className="worldview-pillar-text">{worldviewPillars.spark}</div>
            </div>
            <div className="worldview-pillar-card worldview-pillar-card--stakes">
              <div className="worldview-pillar-title">🃏 局中暗战与筹码</div>
              <div className="worldview-pillar-text">{worldviewPillars.stakes}</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
            <div className="serif" style={{ fontSize: 15, fontWeight: 800, color: '#F6EBD6' }}>
              你想以谁的身份走进这场戏？
            </div>
            <span style={{ fontSize: 11.5, color: '#8F9BB0' }}>点选卡片切换身份，开演后随时可换</span>
          </div>

          {/* 3-4 Visual Clickable Role Cards Side-by-Side */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${Math.min(4, Math.max(1, roles.length))}, minmax(0, 1fr))`,
              gap: roles.length >= 4 ? 11 : 14,
            }}
          >
            {roles.slice(0, 4).map((role, idx) => {
              const isSelected = selectedRole?.id === role.id;
              const accent = role.accentColor || (role.mode === 'god' ? '#8B7FD6' : '#D4A359');
              const matchedNpc =
                role.mode === 'role' && role.npcId
                  ? world.npcs.find((n) => n.id === role.npcId)
                  : undefined;
              const npcFaction = matchedNpc
                ? world.factions.find((f) => f.id === matchedNpc.factionId)
                : undefined;

              return (
                <div
                  key={role.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  data-testid={`role-card-${role.id}`}
                  onClick={() => setSelectedRoleId(role.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedRoleId(role.id);
                    }
                  }}
                  style={{
                    position: 'relative',
                    cursor: 'pointer',
                    borderRadius: 14,
                    padding: '13px 14px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    background: isSelected
                      ? `linear-gradient(180deg, ${accent}22 0%, rgba(18, 24, 36, 0.96) 52%, rgba(13, 18, 28, 0.98) 100%)`
                      : 'linear-gradient(180deg, rgba(21, 27, 39, 0.85) 0%, rgba(13, 18, 27, 0.92) 100%)',
                    border: `2px solid ${isSelected ? accent : 'rgba(232, 223, 200, 0.1)'}`,
                    boxShadow: isSelected
                      ? `0 12px 32px rgba(0, 0, 0, 0.45), 0 0 22px ${accent}2E`
                      : '0 6px 18px rgba(0, 0, 0, 0.25)',
                    transform: isSelected ? 'translateY(-2px)' : 'none',
                    transition: 'all 0.18s ease',
                    outline: 'none',
                  }}
                >
                  {/* Top Pill Row */}
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 10,
                    }}
                  >
                    <span
                      className="pill"
                      style={{
                        fontSize: 10.5,
                        padding: '2px 8px',
                        borderColor: role.mode === 'god' ? 'rgba(139,127,214,0.45)' : `${accent}55`,
                        color: role.mode === 'god' ? '#C9BFFF' : '#F3E5C8',
                        background: 'rgba(10, 14, 21, 0.65)',
                      }}
                    >
                      {role.mode === 'god' ? <Wand2 size={10} /> : <User size={10} />}
                      {role.mode === 'god' ? '上帝视角' : '扮演角色'}
                    </span>

                    {isSelected ? (
                      <span
                        className="pill"
                        style={{
                          fontSize: 10.5,
                          padding: '2px 8px',
                          background: accent,
                          borderColor: accent,
                          color: '#0E0B07',
                          fontWeight: 800,
                        }}
                      >
                        <Check size={11} strokeWidth={3} />
                        已选
                      </span>
                    ) : idx === 0 ? (
                      <span
                        style={{
                          fontSize: 10.5,
                          color: '#8F9BB0',
                          fontWeight: 600,
                        }}
                      >
                        推荐首玩
                      </span>
                    ) : null}
                  </div>

                  {/* Visual Centerpiece Portrait or Gilded Director Emblem */}
                  <div
                    style={{
                      borderRadius: '50%',
                      padding: 3,
                      background: isSelected
                        ? `linear-gradient(135deg, ${accent}, rgba(232, 190, 118, 0.55))`
                        : 'rgba(232, 223, 200, 0.14)',
                      boxShadow: isSelected ? `0 0 24px ${accent}44` : 'none',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {matchedNpc ? (
                      <CharacterPortrait
                        npc={matchedNpc}
                        theme={world.theme}
                        factionColor={npcFaction?.color || accent}
                        size="lg"
                        shape="circle"
                        showMoodBadge={false}
                        style={{ width: 72, height: 72 }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 72,
                          height: 72,
                          borderRadius: '50%',
                          background:
                            'radial-gradient(circle at 32% 28%, rgba(232, 190, 118, 0.34), rgba(26, 22, 46, 0.96) 72%)',
                          border: `1.5px solid ${accent}88`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          position: 'relative',
                        }}
                      >
                        <Sparkles
                          size={14}
                          color="#F4D38B"
                          style={{ position: 'absolute', top: 15, right: 17, opacity: 0.9 }}
                        />
                        <Wand2 size={32} color="#E8BE76" />
                      </div>
                    )}
                  </div>

                  {/* Bold Role Name & Short Title */}
                  <div
                    className="serif"
                    style={{
                      marginTop: 12,
                      fontSize: 19,
                      fontWeight: 900,
                      color: '#FAF4E6',
                      lineHeight: 1.2,
                    }}
                  >
                    {role.roleName}
                  </div>
                  <div
                    style={{
                      marginTop: 3,
                      fontSize: 12,
                      fontWeight: 600,
                      color: accent,
                    }}
                  >
                    {role.title}
                  </div>

                  {/* Character Hook */}
                  <p
                    style={{
                      margin: '10px 0 14px',
                      fontSize: 12.2,
                      color: '#B5C0D2',
                      lineHeight: 1.52,
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      minHeight: 37,
                    }}
                  >
                    {role.oneLiner}
                  </p>

                  {/* Highlighted 本局目标 Box */}
                  <div
                    style={{
                      marginTop: 'auto',
                      width: '100%',
                      textAlign: 'left',
                      padding: '9px 11px',
                      borderRadius: 10,
                      background: isSelected ? `${accent}1A` : 'rgba(10, 14, 21, 0.62)',
                      border: `1px solid ${isSelected ? `${accent}55` : 'rgba(232, 223, 200, 0.1)'}`,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 10.5,
                        fontWeight: 800,
                        color: accent,
                        marginBottom: 3,
                        letterSpacing: '0.03em',
                      }}
                    >
                      <Target size={11} />
                      本局目标
                    </div>
                    <div style={{ fontSize: 11.8, color: '#EFE6D2', lineHeight: 1.45 }}>
                      {role.goalSummary}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Minimal 1-Line Rhythm Strip */}
          <div
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              background: 'rgba(9, 13, 20, 0.72)',
              border: '1px solid rgba(232, 223, 200, 0.08)',
              fontSize: 11.8,
              color: '#A6B2C6',
              textAlign: 'center',
              lineHeight: 1.5,
            }}
          >
            玩法很简单：<strong style={{ color: '#F3E7CE' }}>① 单人私聊或拉多人当面对质</strong> →{' '}
            <strong style={{ color: '#F3E7CE' }}>② 点「推进下一幕」看因果连锁</strong> →{' '}
            <strong style={{ color: '#F3E7CE' }}>③ 危机节点亲自拍板改写结局</strong>
          </div>

          {/* Single Bold Gold CTA Footer */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 10,
              paddingTop: 2,
            }}
          >
            {!isFirstEntry && (
              <button type="button" className="btn" onClick={onClose}>
                先不换了
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              data-testid="start-role-btn"
              onClick={handleConfirm}
              style={{
                padding: '11px 22px',
                fontSize: 14,
                borderRadius: 9,
                boxShadow: '0 8px 26px rgba(212, 163, 89, 0.34)',
              }}
            >
              <Play size={14} fill="currentColor" />
              {isOpeningAct
                ? `以「${selectedRole?.roleName || '主角'}」开演第 1 幕`
                : `以「${selectedRole?.roleName || '主角'}」继续演绎`}
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
