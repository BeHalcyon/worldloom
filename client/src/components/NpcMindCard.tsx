import React, { useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Eye,
  HeartHandshake,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  Send,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import type { NpcAgent, WorldState } from '@worldloom/shared';
import { api } from '../api/client.js';
import { getCharacterVisualProfile, MOOD_VISUALS } from '../art/characterArt.js';
import { CharacterPortrait } from './CharacterPortrait.js';

interface Props {
  world: WorldState;
  npc: NpcAgent;
  onSelectNpc: (npcId: string) => void;
  onWhisper: (npcId: string, text: string) => Promise<void>;
  onOpenInterview: (npcId: string) => void;
  onWorldSync?: (world: WorldState) => void;
}

const OceanRadar: React.FC<{ traits: NpcAgent['traits'] }> = ({ traits }) => {
  const axes = [
    { label: '开放', value: traits.openness },
    { label: '尽责', value: traits.conscientiousness },
    { label: '外向', value: traits.extraversion },
    { label: '宜人', value: traits.agreeableness },
    { label: '敏感', value: traits.neuroticism },
  ];
  const cx = 74;
  const cy = 66;
  const rMax = 44;

  const pointAt = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
    return [cx + Math.cos(angle) * rMax * ratio, cy + Math.sin(angle) * rMax * ratio] as const;
  };

  const polyPoints = axes.map((a, i) => pointAt(i, a.value).join(',')).join(' ');

  return (
    <svg width="148" height="132" viewBox="0 0 148 132" style={{ display: 'block', margin: '0 auto' }}>
      {[0.35, 0.7, 1].map((ring) => (
        <polygon
          key={ring}
          points={axes.map((_, i) => pointAt(i, ring).join(',')).join(' ')}
          fill="none"
          stroke="rgba(232,223,200,0.12)"
          strokeWidth="1"
        />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pointAt(i, 1);
        const [lx, ly] = pointAt(i, 1.24);
        return (
          <g key={a.label}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(232,223,200,0.12)" strokeWidth="1" />
            <text
              x={lx}
              y={ly + 3}
              textAnchor="middle"
              fontSize="9.5"
              fill="#A4AEC0"
              fontFamily="Noto Sans SC, sans-serif"
            >
              {a.label}
            </text>
          </g>
        );
      })}
      <polygon points={polyPoints} fill="rgba(212, 163, 89, 0.25)" stroke="#E8BE76" strokeWidth="1.6" />
      {axes.map((a, i) => {
        const [x, y] = pointAt(i, a.value);
        return <circle key={a.label} cx={x} cy={y} r="2.6" fill="#E8BE76" />;
      })}
    </svg>
  );
};

export const NpcMindCard: React.FC<Props> = ({
  world,
  npc,
  onSelectNpc,
  onWhisper,
  onOpenInterview,
  onWorldSync,
}) => {
  const [viewMode, setViewMode] = useState<'detail' | 'roster'>('detail');
  const [commTab, setCommTab] = useState<'talk' | 'whisper'>('talk');
  const [directText, setDirectText] = useState('');
  const [talkBusy, setTalkBusy] = useState(false);
  const [talkError, setTalkError] = useState<string | null>(null);
  const [lastDirectReply, setLastDirectReply] = useState<{
    npcId: string;
    npcName: string;
    reply: string;
    innerMonologue: string;
    isDeceptive: boolean;
  } | null>(null);
  const [quickWhisper, setQuickWhisper] = useState('');
  const faction = world.factions.find((f) => f.id === npc.factionId);
  const zone = world.zones.find((z) => z.id === npc.zoneId);
  const profile = getCharacterVisualProfile(npc, world.theme);
  const moodSpec = MOOD_VISUALS[npc.dominantMood] || MOOD_VISUALS.calm;
  const factionMap = new Map(world.factions.map((f) => [f.id, f.color]));
  const factionNameMap = new Map(world.factions.map((f) => [f.id, f.name]));
  const zoneNameMap = new Map(world.zones.map((z) => [z.id, z.name]));

  const relations = Object.entries(npc.relationships)
    .map(([id, score]) => ({
      id,
      score: Math.round(score),
      other: world.npcs.find((n) => n.id === id),
    }))
    .filter((r) => r.other)
    .sort((a, b) => Math.abs(b.score) - Math.abs(a.score))
    .slice(0, 6);

  const sendDirectTalk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directText.trim() || talkBusy) return;
    const msg = directText.trim();
    setDirectText('');
    setTalkError(null);
    setTalkBusy(true);
    try {
      const res = await api.intervene(world.worldId, {
        kind: 'player_speak',
        targetNpcId: npc.id,
        message: msg,
      });
      if (res.world) onWorldSync?.(res.world);
      if (res.npcReply) {
        setLastDirectReply({ npcId: npc.id, ...res.npcReply });
      }
    } catch (err) {
      setTalkError(err instanceof Error ? err.message : String(err));
    } finally {
      setTalkBusy(false);
    }
  };

  const sendWhisper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickWhisper.trim()) return;
    const t = quickWhisper.trim();
    setQuickWhisper('');
    await onWhisper(npc.id, t);
  };

  // Full 12-Character Cast Roster ("各个角色都是干嘛的")
  if (viewMode === 'roster') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: '#E8BE76', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Users size={13} />
            全员角色名册（{world.npcs.length} 人职责与底牌一览）
          </span>
          <button className="btn btn-sm btn-primary" onClick={() => setViewMode('detail')}>
            返回单人心智
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {world.npcs.map((item) => {
            const fCol = factionMap.get(item.factionId) || item.avatarColor;
            const fName = factionNameMap.get(item.factionId) || '';
            const zName = zoneNameMap.get(item.zoneId) || item.zoneId;
            const mSpec = MOOD_VISUALS[item.dominantMood] || MOOD_VISUALS.calm;
            return (
              <div
                key={item.id}
                className="section-card"
                style={{
                  padding: '8px 10px',
                  cursor: 'pointer',
                  borderColor: item.id === npc.id ? '#E8BE76' : `${fCol}40`,
                }}
                onClick={() => {
                  onSelectNpc(item.id);
                  setViewMode('detail');
                }}
              >
                <div style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                  <CharacterPortrait
                    npc={item}
                    theme={world.theme}
                    factionColor={fCol}
                    size="sm"
                    shape="editorial"
                    showMoodBadge={false}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: 13, color: '#F5ECDA' }}>
                        {item.name} <span style={{ fontWeight: 400, fontSize: 11, color: '#9BA4B5' }}>· {item.role}</span>
                      </strong>
                      <span className="pill" style={{ borderColor: mSpec.color, color: mSpec.color, fontSize: 9.5 }}>
                        {mSpec.label}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 3, fontSize: 10.5, color: '#A4AEC0' }}>
                      <span style={{ color: fCol }}>{fName}</span>
                      <span>· 📍 {zName}</span>
                      <span>· 影响 {item.influence}</span>
                    </div>
                    <div style={{ fontSize: 11.2, color: '#C4CDDC', marginTop: 4, lineHeight: 1.45 }}>{item.bio}</div>
                    <div style={{ fontSize: 10.5, color: '#BFAFFF', marginTop: 3, lineHeight: 1.4 }}>
                      🔒 底牌：{item.secretAgenda.slice(0, 48)}
                      {item.secretAgenda.length > 48 ? '…' : ''}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {/* Top View Switcher: Single Mind vs All 12 Characters Roster */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 3, flex: 1 }}>
          {world.npcs.map((n) => {
            const active = n.id === npc.id;
            return (
              <button
                key={n.id}
                className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                onClick={() => onSelectNpc(n.id)}
                style={{
                  padding: '3px 7px 3px 4px',
                  fontSize: 11,
                  flexShrink: 0,
                  gap: 4,
                  borderColor: active ? undefined : `${factionMap.get(n.factionId) || n.avatarColor}44`,
                }}
              >
                <CharacterPortrait
                  npc={n}
                  theme={world.theme}
                  factionColor={factionMap.get(n.factionId) || n.avatarColor}
                  size="xs"
                  shape="circle"
                  showMoodBadge={false}
                  style={{ width: 19, height: 19, borderWidth: 1 }}
                />
                {n.name}
              </button>
            );
          })}
        </div>
        <button
          className="btn btn-sm btn-teal"
          style={{ flexShrink: 0, padding: '4px 8px', fontSize: 11 }}
          onClick={() => setViewMode('roster')}
          title="查看全部 12 位角色分别是干嘛的、属于哪个阵营、藏着什么底牌"
        >
          <Users size={11} />
          全员名册
        </button>
      </div>

      {/* Museum-Grade Editorial Character Portrait & Bio Dossier Header */}
      <div
        className="section-card mind-dossier-header"
        style={{
          borderColor: `${faction?.color || npc.avatarColor}66`,
          background: `linear-gradient(155deg, ${profile.backdropTone[0]}D8 0%, rgba(17, 22, 31, 0.94) 62%)`,
        }}
      >
        <div className="mind-hero-grid">
          <CharacterPortrait
            npc={npc}
            theme={world.theme}
            factionColor={faction?.color || npc.avatarColor}
            size="lg"
            shape="editorial"
            showMoodBadge
            showVipBadge
          />

          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, minWidth: 0 }}>
              <span
                className="serif"
                style={{
                  fontSize: npc.name.length > 6 ? 15 : 18.5,
                  fontWeight: 900,
                  color: '#F7EFE0',
                  lineHeight: 1.15,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={npc.name}
              >
                {npc.name}
              </span>
              <span
                className="pill"
                style={{
                  borderColor: `${moodSpec.color}88`,
                  background: moodSpec.bgTint,
                  color: moodSpec.color,
                  fontSize: 10,
                  padding: '2px 7px',
                }}
              >
                {moodSpec.label}
              </span>
            </div>

            <div style={{ fontSize: 12, color: '#D4DCE8', fontWeight: 600 }}>{npc.role}</div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {faction && (
                <span
                  className="pill"
                  style={{
                    borderColor: `${faction.color}66`,
                    color: faction.color,
                    background: `${faction.color}16`,
                    fontSize: 10,
                    padding: '2px 7px',
                  }}
                >
                  {faction.name}
                </span>
              )}
              <span
                className="pill"
                style={{
                  borderColor: 'rgba(232,223,200,0.16)',
                  color: '#B5C0D2',
                  fontSize: 10,
                  padding: '2px 7px',
                }}
              >
                <MapPin size={9} color="#D4A359" />
                {zone?.name || npc.zoneId}
              </span>
            </div>

            {/* Visual Archetype & Influence Signature */}
            <div
              className="mono"
              style={{
                fontSize: 10,
                color: '#C6B48F',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 4,
                marginTop: 1,
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profile.visualArchetypeTag}
              </span>
              <span style={{ color: '#E8BE76', flexShrink: 0 }}>影响 {npc.influence}/10</span>
            </div>

            <button
              className="btn btn-sm btn-teal"
              onClick={() => onOpenInterview(npc.id)}
              style={{ marginTop: 2, width: '100%' }}
            >
              <MessageCircle size={12} />
              与 {npc.name} 深度访谈
            </button>
          </div>
        </div>

        {/* Breaking Point Banner when triggered */}
        {npc.breakingPointTriggered && (
          <div
            style={{
              marginTop: 9,
              padding: '6px 9px',
              borderRadius: 7,
              background: 'rgba(224, 90, 71, 0.16)',
              border: '1px solid rgba(255, 108, 86, 0.55)',
              color: '#FFB4A8',
              fontSize: 11.5,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 600,
            }}
          >
            <AlertTriangle size={13} color="#FF725C" />
            心理临界点爆发：{npc.breakingPointLabel || '情绪失控，采取极端行动'}
          </div>
        )}

        {/* Character Bio, Personal Backstory & Emotional Soft Spot */}
        <p style={{ margin: '9px 0 6px', fontSize: 12, color: '#CBD4E2', lineHeight: 1.56 }}>
          {npc.personalStory || npc.bio}
        </p>
        {npc.vulnerability && (
          <div
            style={{
              fontSize: 11.4,
              color: '#F2C7A6',
              background: 'rgba(208, 125, 85, 0.1)',
              borderLeft: '2px solid rgba(212, 163, 89, 0.65)',
              padding: '5px 8px',
              borderRadius: '0 6px 6px 0',
              marginBottom: 7,
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: '#E8BE76' }}>心底软肋：</strong>
            {npc.vulnerability}
          </div>
        )}
        <div style={{ fontSize: 11, color: '#8F9BB0', marginBottom: 8 }}>
          <span style={{ color: '#D4A359', fontWeight: 600 }}>说话风格：</span>
          {npc.speakingStyle}
        </div>

        {/* Secret Agenda Box (God-View Reveal!) */}
        <div
          style={{
            background: 'rgba(139, 127, 214, 0.13)',
            border: '1px solid rgba(139, 127, 214, 0.38)',
            borderRadius: 8,
            padding: '8px 10px',
            fontSize: 11.8,
            color: '#E0D9FF',
            lineHeight: 1.52,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, marginBottom: 3, fontSize: 11 }}>
            <Lock size={11} color="#B5A8FF" />
            隐藏私心 / 真实底牌（造物主透视）
          </div>
          {npc.secretAgenda}
        </div>
      </div>

      {/* Unified Direct Live Dialogue & Subconscious Whisper Box */}
      <div className="section-card" style={{ borderColor: commTab === 'talk' ? 'rgba(75,163,155,0.45)' : 'rgba(139,127,214,0.45)' }}>
        <div style={{ display: 'flex', gap: 5, marginBottom: 8 }}>
          <button
            className={`btn btn-sm ${commTab === 'talk' ? 'btn-teal' : 'btn-ghost'}`}
            style={{ flex: 1 }}
            onClick={() => setCommTab('talk')}
          >
            <MessageSquare size={11} />
            直接与 {npc.name} 对话（实时改写剧情）
          </button>
          <button
            className={`btn btn-sm ${commTab === 'whisper' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setCommTab('whisper')}
          >
            <Eye size={11} />
            悄悄托梦
          </button>
        </div>

        {commTab === 'talk' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <form onSubmit={sendDirectTalk} style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                value={directText}
                onChange={(e) => setDirectText(e.target.value)}
                placeholder={`直接对 ${npc.name} 说话（劝说、爆料、套话、结盟，TA 会记住并影响后续演化）…`}
                style={{ flex: 1 }}
                disabled={talkBusy}
              />
              <button className="btn btn-sm btn-teal" type="submit" disabled={talkBusy || !directText.trim()}>
                <Send size={11} />
                {talkBusy ? '思考中' : '发送'}
              </button>
            </form>
            {talkError && <div style={{ fontSize: 11, color: '#FF8F80' }}>对话失败：{talkError}</div>}
            {lastDirectReply && lastDirectReply.npcId === npc.id && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(10, 14, 20, 0.78)',
                  border: '1px solid rgba(75,163,155,0.38)',
                  fontSize: 11.8,
                  lineHeight: 1.5,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                  <strong style={{ color: '#8EE0D8' }}>{lastDirectReply.npcName} 回应：</strong>
                  {lastDirectReply.isDeceptive && (
                    <span className="pill" style={{ borderColor: '#9C8BF0', color: '#D3C9FF', fontSize: 9.5 }}>
                      表里不一
                    </span>
                  )}
                </div>
                <div style={{ color: '#F2E9D6', marginBottom: 5 }}>“{lastDirectReply.reply}”</div>
                <div style={{ fontSize: 11, color: '#C7BBFF', paddingTop: 5, borderTop: '1px dashed rgba(139,127,214,0.32)' }}>
                  💭 TA此刻真实心声：{lastDirectReply.innerMonologue}
                </div>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={sendWhisper} style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              value={quickWhisper}
              onChange={(e) => setQuickWhisper(e.target.value)}
              placeholder={`向 ${npc.name} 悄悄托梦植入秘密念头（下刻立即发酵）…`}
              style={{ flex: 1 }}
            />
            <button className="btn btn-sm" type="submit" disabled={!quickWhisper.trim()} style={{ borderColor: '#8B7FD6', color: '#D7CEFF' }}>
              <Eye size={12} />
              植入
            </button>
          </form>
        )}
      </div>

      {/* Live Inner Monologue vs Public Speech Stream */}
      <div className="section-card">
        <div className="section-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Brain size={12} />
            真实内心独白 × 公开发言流
          </span>
          <span className="mono">{npc.thoughtHistory.length} 条记录</span>
        </div>

        {npc.thoughtHistory.length === 0 ? (
          <div style={{ fontSize: 12, color: '#8F9BB0' }}>
            尚未进入深度思考轮次，点击顶部「开始推演」或「单步」即可实时透视 TA 的思绪。
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {[...npc.thoughtHistory].reverse().slice(0, 5).map((th) => (
              <div
                key={th.id}
                style={{
                  background: 'rgba(10, 14, 20, 0.74)',
                  border: `1px solid ${th.isDeceptive ? 'rgba(139,127,214,0.48)' : 'var(--border-subtle)'}`,
                  borderRadius: 8,
                  padding: '8px 10px',
                  fontSize: 11.8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span className="mono" style={{ fontSize: 10.5, color: '#8F9BB0' }}>
                    Tick {th.tick} · {th.chosenAction}
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {th.isDeceptive && (
                      <span className="pill" style={{ borderColor: '#9C8BF0', color: '#D3C9FF', fontSize: 10 }}>
                        表里不一
                      </span>
                    )}
                    {th.engineUsed === 'system2_acp' && (
                      <span className="pill" style={{ borderColor: '#4BA39B', color: '#8EE0D8', fontSize: 10 }}>
                        <Sparkles size={9} /> ACP
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ color: '#C9BFFF', lineHeight: 1.52, marginBottom: 5 }}>
                  💭 <strong>内心独白：</strong>
                  {th.innerMonologue}
                </div>
                {th.causalChain && (
                  <div
                    style={{
                      fontSize: 10.6,
                      color: '#95A2B8',
                      background: 'rgba(212, 163, 89, 0.06)',
                      borderLeft: '2px solid rgba(212, 163, 89, 0.45)',
                      padding: '4px 7px',
                      borderRadius: '0 5px 5px 0',
                      marginBottom: 5,
                      lineHeight: 1.45,
                    }}
                  >
                    <div>观察：{th.causalChain.observedFact}</div>
                    <div>权衡：{th.causalChain.motiveEval}</div>
                    <div>策略：{th.causalChain.strategicChoice}</div>
                  </div>
                )}
                {th.publicSpeech && (
                  <div
                    style={{
                      color: '#EDE5D2',
                      lineHeight: 1.5,
                      paddingTop: 5,
                      borderTop: '1px dashed rgba(232,223,200,0.12)',
                    }}
                  >
                    🗣️ <strong>对外表态：</strong>“{th.publicSpeech}”
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Psyche Telemetry: OCEAN Radar + Emotion Vector */}
      <div className="section-card" style={{ display: 'grid', gridTemplateColumns: '148px 1fr', gap: 10, alignItems: 'center' }}>
        <div>
          <div className="section-title" style={{ marginBottom: 2 }}>
            OCEAN 人格
          </div>
          <OceanRadar traits={npc.traits} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="section-title" style={{ marginBottom: 2 }}>
            实时情绪向量
          </div>
          {(
            [
              { label: '恐慌 Fear', val: npc.emotions.fear, color: '#E8A849' },
              { label: '怒气 Anger', val: npc.emotions.anger, color: '#E05A47' },
              { label: '希望 Hope', val: npc.emotions.hope, color: '#4BA39B' },
              { label: '信任 Trust', val: npc.emotions.trust, color: '#5B9BD5' },
              { label: '压力 Stress', val: npc.emotions.stress, color: '#9C8BF0' },
            ] as const
          ).map((em) => (
            <div key={em.label}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, marginBottom: 2 }}>
                <span style={{ color: '#A4AEC0' }}>{em.label}</span>
                <span className="mono">{Math.round(em.val)}</span>
              </div>
              <div style={{ height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.08)' }}>
                <div style={{ width: `${Math.round(em.val)}%`, height: '100%', borderRadius: 99, background: em.color }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Beliefs & Illustrated Social Relationships */}
      <div className="section-card">
        <div className="section-title">核心信念账本</div>
        {npc.beliefs.map((b) => (
          <div key={b.id} style={{ marginBottom: 6, fontSize: 12 }}>
            <div style={{ color: '#EDE5D2', lineHeight: 1.45 }}>“{b.statement}”</div>
            <div className="mono" style={{ fontSize: 10.5, color: '#9BA4B5', marginTop: 2 }}>
              确信度 {Math.round(b.confidence)}% · 立场 {b.stance >= 0 ? `+${Math.round(b.stance)}` : Math.round(b.stance)} · 来源：{b.source}
            </div>
          </div>
        ))}

        {npc.bonds && npc.bonds.length > 0 && (
          <>
            <div className="section-title" style={{ marginTop: 10 }}>
              人物恩怨与深层羁绊（点击可跳转）
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
              {npc.bonds.map((bond) => {
                const target = world.npcs.find((n) => n.id === bond.targetId);
                const badgeColor =
                  bond.sentiment === 'ally'
                    ? '#4BA39B'
                    : bond.sentiment === 'rival'
                      ? '#E05A47'
                      : '#D4A359';
                return (
                  <div
                    key={bond.targetId}
                    onClick={() => target && onSelectNpc(target.id)}
                    style={{
                      padding: '7px 9px',
                      borderRadius: 8,
                      cursor: target ? 'pointer' : 'default',
                      background: 'rgba(13, 18, 28, 0.72)',
                      border: `1px solid ${badgeColor}44`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 3 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {target && (
                          <CharacterPortrait
                            npc={target}
                            theme={world.theme}
                            factionColor={factionMap.get(target.factionId) || target.avatarColor}
                            size="xs"
                            shape="circle"
                            showMoodBadge={false}
                            style={{ width: 20, height: 20, borderWidth: 1 }}
                          />
                        )}
                        <strong style={{ fontSize: 12, color: '#F5ECDA' }}>
                          {target?.name || bond.targetName || bond.targetId}
                        </strong>
                        {target && <span style={{ fontSize: 10.5, color: '#8F9BB0' }}>· {target.role}</span>}
                      </span>
                      <span
                        className="pill"
                        style={{ borderColor: `${badgeColor}77`, color: badgeColor, fontSize: 9.5, padding: '1px 6px' }}
                      >
                        {bond.relationTag}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.3, color: '#BAC4D6', lineHeight: 1.48 }}>{bond.story}</div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {relations.length > 0 && (
          <>
            <div className="section-title" style={{ marginTop: 8 }}>
              实时信任动向
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {relations.map((r) => (
                <button
                  key={r.id}
                  className="btn btn-sm"
                  onClick={() => onSelectNpc(r.id)}
                  style={{
                    justifyContent: 'space-between',
                    padding: '4px 7px',
                    borderColor: r.score >= 0 ? 'rgba(75,163,155,0.38)' : 'rgba(224,90,71,0.42)',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                    {r.other && (
                      <CharacterPortrait
                        npc={r.other}
                        theme={world.theme}
                        factionColor={factionMap.get(r.other.factionId) || r.other.avatarColor}
                        size="xs"
                        shape="circle"
                        showMoodBadge={false}
                        style={{ width: 20, height: 20, borderWidth: 1 }}
                      />
                    )}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.other?.name}
                    </span>
                  </span>
                  <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: r.score >= 0 ? '#7CE0D6' : '#FF8F80', flexShrink: 0 }}>
                    {r.score >= 0 ? <HeartHandshake size={10} color="#4BA39B" /> : <Swords size={10} color="#E05A47" />}
                    {r.score >= 0 ? `+${r.score}` : r.score}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Episodic Memories */}
      <div className="section-card">
        <div className="section-title">情景记忆时间轴（最近 6 条）</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {[...npc.memories].reverse().slice(0, 6).map((m) => (
            <div key={m.id} style={{ fontSize: 11.5, color: '#B4BECE', lineHeight: 1.45 }}>
              <span className="mono" style={{ color: '#D4A359', marginRight: 6 }}>
                [T{m.tick}]
              </span>
              {m.summary}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
