import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  KeyRound,
  MapPin,
  Scale,
  Sparkles,
} from 'lucide-react';
import type { CrisisDilemma, DilemmaChoice, WorldState } from '@worldloom/shared';
import { CharacterPortrait } from './CharacterPortrait.js';

interface Props {
  world: WorldState;
  dilemma: CrisisDilemma;
  onResolve: (dilemmaId: string, choiceId: string) => Promise<void>;
  onMinimize: () => void;
}

function stanceAccent(tag: string): string {
  if (/透明|共识|共治|求真|破晓|明讯|仁政|双赢|共情|契约/.test(tag)) return '#4BA39B';
  if (/证据|护证|孤勇|反杀|移花|请君|破局/.test(tag)) return '#A688F2';
  if (/铁腕|强硬|强行|戒严|宵禁|限价|封口|血/.test(tag)) return '#E05A47';
  return '#D4A359';
}

export const DilemmaModal: React.FC<Props> = ({ world, dilemma, onResolve, onMinimize }) => {
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const speakerNpc = world.npcs.find((n) => n.id === dilemma.speakerNpcId);
  const faction = speakerNpc ? world.factions.find((f) => f.id === speakerNpc.factionId) : undefined;
  const zone = dilemma.zoneId ? world.zones.find((z) => z.id === dilemma.zoneId) : undefined;
  const budget = world.fateBudget;
  const ownedClueIds = new Set((world.clues || []).map((c) => c.id));

  const isCritical = dilemma.urgency === 'critical';
  const isSelfSpeaker =
    world.playerPersona?.mode === 'role' &&
    world.playerPersona.npcId === dilemma.speakerNpcId;

  const getChoiceEligibility = (choice: DilemmaChoice) => {
    const hasClue = choice.requiredClueId ? ownedClueIds.has(choice.requiredClueId) : false;
    const effectiveCost = hasClue ? 0 : choice.fateCost ?? 0;

    if (choice.requiredClueId && !hasClue && !choice.fateCost) {
      return { disabled: true, reason: '需先搜集关键铁证', hasClue, effectiveCost };
    }
    if (budget && !budget.unlimitedSandbox && effectiveCost > budget.points) {
      return {
        disabled: true,
        reason: `命运点不足（需 ${effectiveCost} / 剩 ${budget.points}）`,
        hasClue,
        effectiveCost,
      };
    }
    return { disabled: false, reason: null, hasClue, effectiveCost };
  };

  const handleChoose = async (choice: DilemmaChoice) => {
    if (resolvingId) return;
    setErrorMsg(null);
    setResolvingId(choice.id);
    try {
      await onResolve(dilemma.id, choice.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 120, background: 'rgba(4, 6, 11, 0.84)' }}
      data-testid="dilemma-modal"
    >
      <div
        className="modal-card"
        style={{
          width: 'min(840px, 94vw)',
          borderColor: isCritical ? 'rgba(224, 90, 71, 0.72)' : 'var(--border-gold)',
          boxShadow: isCritical
            ? '0 28px 90px rgba(0, 0, 0, 0.78), 0 0 42px rgba(224, 90, 71, 0.18)'
            : '0 28px 90px rgba(0, 0, 0, 0.75)',
        }}
      >
        {/* Top Urgency Header */}
        <div
          className="modal-header"
          style={{
            background: isCritical
              ? 'linear-gradient(90deg, rgba(224, 90, 71, 0.18), rgba(212, 163, 89, 0.06))'
              : 'linear-gradient(90deg, rgba(212, 163, 89, 0.15), rgba(17, 22, 31, 0.35))',
            padding: '13px 18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
            <span
              className="pill"
              data-testid="dilemma-header-badge"
              style={{
                borderColor: isSelfSpeaker ? '#E8BE76' : isCritical ? '#E05A47' : '#D4A359',
                background: isSelfSpeaker
                  ? 'rgba(212, 163, 89, 0.22)'
                  : isCritical
                    ? 'rgba(224, 90, 71, 0.2)'
                    : 'rgba(212, 163, 89, 0.16)',
                color: isSelfSpeaker ? '#F9DF9F' : isCritical ? '#FF9B8D' : '#F2CF88',
                fontWeight: 700,
              }}
            >
              <AlertTriangle size={12} />
              {isSelfSpeaker
                ? `你的生死拍板 · 作为 ${dilemma.speakerName}`
                : isCritical
                  ? '临界危机抉择 · 推演已暂停'
                  : '关键命运抉择 · 推演已暂停'}
            </span>
            {isSelfSpeaker && (
              <span
                className="pill"
                style={{
                  borderColor: 'rgba(224, 90, 71, 0.45)',
                  background: 'rgba(224, 90, 71, 0.14)',
                  color: '#FFA598',
                  fontSize: 10.5,
                  fontWeight: 600,
                }}
              >
                推演已暂停
              </span>
            )}
            <span className="pill mono" style={{ fontSize: 10.5, color: '#B7C0D0' }}>
              <Clock size={11} />
              {world.environment.clockLabel} · 第{dilemma.triggeredAtTick ?? world.environment.tick}刻
            </span>
            {zone && (
              <span className="pill" style={{ fontSize: 10.5, color: '#9FD9D2', borderColor: 'rgba(75,163,155,0.4)' }}>
                <MapPin size={11} />
                {zone.name}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {budget && (
              <span
                className="pill mono"
                style={{
                  borderColor: 'rgba(212, 163, 89, 0.45)',
                  color: '#E8BE76',
                  fontSize: 11,
                }}
              >
                <Sparkles size={11} />
                {budget.unlimitedSandbox ? '命运点 ∞' : `命运点 ${budget.points}/${budget.maxPoints}`}
              </span>
            )}
            <button
              className="btn btn-sm btn-ghost"
              onClick={onMinimize}
              title="暂时收起以查看地图或角色心智面板，可随时从顶部横幅重新打开"
            >
              <Eye size={13} />
              先看局势
            </button>
          </div>
        </div>

        {/* Body: Editorial Character Scene + Branching Decision Cards */}
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Illustrated Character + Story Briefing */}
          <div
            style={{
              display: 'flex',
              gap: 18,
              alignItems: 'flex-start',
              background: 'rgba(9, 13, 20, 0.65)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 12,
              padding: 16,
            }}
          >
            <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <CharacterPortrait
                npc={speakerNpc}
                npcId={dilemma.speakerNpcId}
                name={dilemma.speakerName}
                role={dilemma.speakerRole}
                theme={world.theme}
                factionColor={faction?.color}
                size="lg"
                showVipBadge
                showMoodBadge
              />
              <div style={{ textAlign: 'center', maxWidth: 118 }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    fontWeight: 700,
                    fontSize: 13,
                    color: '#F3EAD7',
                  }}
                >
                  <span>{dilemma.speakerName}</span>
                  {isSelfSpeaker && (
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 800,
                        padding: '1px 5px',
                        borderRadius: 99,
                        background: 'linear-gradient(135deg, #F5D68E, #D49E48)',
                        color: '#140E06',
                      }}
                    >
                      你
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 10.5, color: '#8F9BB0', lineHeight: 1.3 }}>{dilemma.speakerRole}</div>
              </div>
            </div>

            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <div
                  className="mono"
                  style={{ fontSize: 10.5, letterSpacing: '0.12em', color: '#D4A359', marginBottom: 4 }}
                >
                  {dilemma.subtitle}
                </div>
                <h2
                  className="serif"
                  style={{ margin: 0, fontSize: 19, fontWeight: 800, color: '#F6EEDF', lineHeight: 1.35 }}
                >
                  {dilemma.title}
                </h2>
              </div>

              <p style={{ margin: 0, fontSize: 13.2, color: '#CFD6E3', lineHeight: 1.7 }}>{dilemma.story}</p>

              <blockquote
                className="serif"
                style={{
                  margin: 0,
                  padding: '9px 13px',
                  borderLeft: `3px solid ${faction?.color || '#D4A359'}`,
                  background: 'rgba(212, 163, 89, 0.06)',
                  borderRadius: '0 8px 8px 0',
                  fontSize: 13.5,
                  color: '#F2E5C9',
                  fontStyle: 'italic',
                  lineHeight: 1.55,
                }}
              >
                {dilemma.quote}
              </blockquote>
            </div>
          </div>

          {errorMsg && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                background: 'rgba(224, 90, 71, 0.16)',
                border: '1px solid rgba(224, 90, 71, 0.5)',
                color: '#FFA89B',
                fontSize: 12,
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Tactical Choice Cards */}
          <div>
            <div className="section-title" style={{ marginBottom: 10 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Scale size={13} />
                {isSelfSpeaker
                  ? `以「${dilemma.speakerName}」身份拍板（每项抉择均将触发即时后果与后续因果余波）`
                  : '做出你的裁决（每项抉择均将触发即时后果与后续因果余波）'}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {dilemma.choices.map((choice, idx) => {
                const accent = stanceAccent(choice.stanceTag);
                const { disabled, reason, hasClue, effectiveCost } = getChoiceEligibility(choice);
                const isBusyThis = resolvingId === choice.id;

                return (
                  <button
                    key={choice.id}
                    type="button"
                    data-testid={`dilemma-choice-${idx}`}
                    disabled={disabled || resolvingId !== null}
                    onClick={() => handleChoose(choice)}
                    style={{
                      textAlign: 'left',
                      width: '100%',
                      padding: '13px 15px',
                      borderRadius: 11,
                      background: hasClue
                        ? 'linear-gradient(135deg, rgba(139, 127, 214, 0.16), rgba(212, 163, 89, 0.1))'
                        : 'rgba(20, 26, 38, 0.88)',
                      border: `1px solid ${disabled ? 'rgba(232,223,200,0.08)' : `${accent}66`}`,
                      cursor: disabled ? 'not-allowed' : 'pointer',
                      opacity: disabled ? 0.52 : 1,
                      transition: 'transform 0.14s ease, border-color 0.14s ease, background 0.14s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                    }}
                    onMouseEnter={(e) => {
                      if (!disabled) {
                        e.currentTarget.style.borderColor = accent;
                        e.currentTarget.style.transform = 'translateY(-1px)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!disabled) {
                        e.currentTarget.style.borderColor = `${accent}66`;
                        e.currentTarget.style.transform = 'translateY(0)';
                      }
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          className="pill"
                          style={{
                            borderColor: `${accent}88`,
                            background: `${accent}22`,
                            color: accent,
                            fontSize: 10.5,
                          }}
                        >
                          {choice.stanceTag}
                        </span>
                        <span style={{ fontWeight: 700, fontSize: 14, color: '#F5ECDA' }}>
                          {isBusyThis ? '正在落子推演…' : choice.label}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {hasClue && (
                          <span
                            className="pill"
                            style={{
                              borderColor: '#A688F2',
                              background: 'rgba(166, 136, 242, 0.2)',
                              color: '#DFD2FF',
                              fontSize: 10.5,
                            }}
                          >
                            <KeyRound size={11} />
                            铁证解锁 · 免费
                          </span>
                        )}
                        {!hasClue && effectiveCost > 0 && (
                          <span
                            className="pill mono"
                            style={{
                              borderColor: 'rgba(212,163,89,0.55)',
                              color: '#E8BE76',
                              fontSize: 10.5,
                            }}
                          >
                            <Sparkles size={10} />
                            {budget?.unlimitedSandbox ? '沙盒免耗' : `消耗 ${effectiveCost} 命运点`}
                          </span>
                        )}
                        {choice.delayedRipple && (
                          <span
                            className="pill"
                            style={{
                              borderColor: 'rgba(232,223,200,0.16)',
                              color: '#9BA4B5',
                              fontSize: 10,
                            }}
                          >
                            含 {choice.delayedRipple.delayTicks} 刻后余波
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ fontSize: 12.2, color: '#B5BFCF', lineHeight: 1.55 }}>{choice.description}</div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        paddingTop: 6,
                        borderTop: '1px dashed rgba(232, 223, 200, 0.1)',
                        fontSize: 11.2,
                      }}
                    >
                      <span style={{ color: '#D4A359', display: 'flex', alignItems: 'center', gap: 5 }}>
                        <CheckCircle2 size={12} color={accent} />
                        预估权衡：{choice.riskHint}
                      </span>
                      {reason && <span style={{ color: '#FF8E7E', fontWeight: 600 }}>{reason}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
