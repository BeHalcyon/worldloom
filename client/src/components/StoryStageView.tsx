import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Crown,
  Eye,
  EyeOff,
  GitBranch,
  Loader2,
  MessageCircle,
  Play,
  Search,
  Send,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type {
  ConfrontationScene,
  InterventionPayload,
  NpcAgent,
  SocialPost,
  TurnBeat,
  TurnBeatChange,
  Vec2,
  WorldEvent,
  WorldState,
} from '@worldloom/shared';
import { MOOD_VISUALS } from '../art/characterArt.js';
import { getScenarioGuide, type QuickReplyChip } from '../data/scenarioGuides.js';
import { CharacterPortrait } from './CharacterPortrait.js';
import { WorldCanvas2D } from './WorldCanvas2D.js';

export interface StoryDialogueResult {
  reply: string;
  innerThought?: string;
  isDeceptive?: boolean;
  discoveredClueTitle?: string;
  attitudeNote?: string;
}

interface DialogueExchange {
  npcId: string;
  tick: number;
  playerText: string;
  npcReply: string;
  innerThought?: string;
  isDeceptive?: boolean;
  discoveredClueTitle?: string;
  attitudeNote?: string;
}

interface Props {
  world: WorldState;
  selectedNpcId: string | null;
  selectedZoneId: string | null;
  stepping: boolean;
  busyIntervene: boolean;
  dilemmaMinimized: boolean;
  liveThoughtToast: { npcName: string; text: string; kind: 'thought' | 'message' } | null;
  onSelectNpc: (npcId: string | null) => void;
  onSelectZone: (zoneId: string) => void;
  onMovePlayer: (pos: Vec2) => void;
  onStepOnce: () => Promise<void>;
  onIntervene: (payload: InterventionPayload) => Promise<void>;
  onSpeakToNpc: (npcId: string, text: string) => Promise<StoryDialogueResult | null>;
  onInvestigateClue: (zoneId?: string) => Promise<void>;
  onForkBranch: (label?: string, reason?: string) => Promise<void>;
  onSwitchBranch: (branchId: string) => Promise<void>;
  onOpenEndingCodex: () => void;
  onOpenStoryBriefing: () => void;
  onReopenDilemma: () => void;
}

type RightTab = 'feed' | 'cast' | 'timeline';

const FALLBACK_QUICK_REPLIES: QuickReplyChip[] = [
  {
    label: '试探口风',
    tone: 'probe',
    template: '{name}，眼下局面微妙，你心里到底怎么看这件事？',
  },
  {
    label: '直接施压',
    tone: 'pressure',
    template: '{name}，别再绕弯子了，把你藏着的底牌亮出来吧。',
  },
  {
    label: '拉拢结盟',
    tone: 'ally',
    template: '{name}，现在各自为战只会两败俱伤，不如我们联手。',
  },
];

const CHANGE_TONE_STYLE: Record<
  TurnBeatChange['tone'],
  { bg: string; border: string; color: string }
> = {
  drama: {
    bg: 'rgba(212, 163, 89, 0.16)',
    border: 'rgba(232, 190, 118, 0.45)',
    color: '#F3D28B',
  },
  crisis: {
    bg: 'rgba(224, 90, 71, 0.17)',
    border: 'rgba(224, 90, 71, 0.5)',
    color: '#FF9A8B',
  },
  twist: {
    bg: 'rgba(139, 127, 214, 0.18)',
    border: 'rgba(156, 139, 240, 0.5)',
    color: '#CFC5FF',
  },
  positive: {
    bg: 'rgba(75, 163, 155, 0.18)',
    border: 'rgba(75, 163, 155, 0.52)',
    color: '#8EE6DC',
  },
};

const POST_CHANNEL_BADGE: Record<
  SocialPost['channel'],
  { label: string; color: string; bg: string }
> = {
  public_square: { label: '当众发言', color: '#E8BE76', bg: 'rgba(212,163,89,0.14)' },
  official_bulletin: { label: '公开表态', color: '#8EE0D8', bg: 'rgba(75,163,155,0.15)' },
  street_gossip: { label: '暗中放风', color: '#FF9C8B', bg: 'rgba(224,90,71,0.15)' },
  insider_channel: { label: '私下密谈', color: '#C8BCFF', bg: 'rgba(139,127,214,0.16)' },
  player_voice: { label: '你的介入', color: '#F7D78C', bg: 'rgba(232,190,118,0.2)' },
};

const EVENT_KIND_BADGE: Record<string, { label: string; color: string; bg: string }> = {
  dilemma: { label: '危机拍板', color: '#FF9A8B', bg: 'rgba(224,90,71,0.16)' },
  intervention: { label: '你的介入', color: '#F3D28B', bg: 'rgba(212,163,89,0.18)' },
  breaking_point: { label: '心态崩溃', color: '#FF8675', bg: 'rgba(224,90,71,0.2)' },
  clue_found: { label: '发现线索', color: '#8EE0D8', bg: 'rgba(75,163,155,0.18)' },
  ending: { label: '终局落定', color: '#F5D896', bg: 'rgba(212,163,89,0.22)' },
  turning_point: { label: '局势转折', color: '#CFC5FF', bg: 'rgba(139,127,214,0.18)' },
};

type DramaFeedEntry =
  | { id: string; tick: number; clockLabel: string; kind: 'post'; post: SocialPost }
  | { id: string; tick: number; clockLabel: string; kind: 'confrontation'; scene: ConfrontationScene }
  | { id: string; tick: number; clockLabel: string; kind: 'event'; event: WorldEvent };

function formatVitalDeltaPills(deltas: TurnBeat['vitalDeltas']) {
  const items: Array<{ key: string; label: string; value: number; color: string; bg: string }> = [];
  const push = (key: string, name: string, raw: number, invertGood = false) => {
    const val = Math.round(raw);
    if (!val) return;
    const good = invertGood ? val < 0 : val > 0;
    items.push({
      key,
      label: `${name} ${val > 0 ? `+${val}` : val}`,
      value: val,
      color: good ? '#8EE6DC' : '#FF9687',
      bg: good ? 'rgba(75, 163, 155, 0.16)' : 'rgba(224, 90, 71, 0.16)',
    });
  };
  push('trust', '信任', deltas.trust);
  push('order', '秩序', deltas.order);
  push('resources', '资源', deltas.resources);
  push('panic', '恐慌', deltas.panic, true);
  return items;
}

function getNpcRelationsSummary(world: WorldState, npc: NpcAgent) {
  const tags: Array<{ id: string; text: string; tone: 'ally' | 'rival' | 'complex' }> = [];
  const seen = new Set<string>();

  if (npc.bonds && npc.bonds.length > 0) {
    for (const b of npc.bonds.slice(0, 3)) {
      const other = world.npcs.find((n) => n.id === b.targetId);
      const otherName = b.targetName || other?.name;
      if (!otherName) continue;
      seen.add(b.targetId);
      tags.push({
        id: `bond_${b.targetId}`,
        text: `与 ${otherName} ${b.relationTag}`,
        tone: b.sentiment,
      });
    }
  }

  if (tags.length < 2) {
    const rels = Object.entries(npc.relationships)
      .filter(([id]) => !seen.has(id))
      .map(([id, score]) => ({
        id,
        score: Math.round(score),
        other: world.npcs.find((n) => n.id === id),
      }))
      .filter((r) => r.other && (r.score >= 22 || r.score <= -18))
      .sort((a, b) => Math.abs(b.score) - Math.abs(a.score));

    for (const r of rels.slice(0, 3 - tags.length)) {
      if (!r.other) continue;
      tags.push({
        id: `rel_${r.id}`,
        text: r.score >= 22 ? `与 ${r.other.name} 暗中同盟` : `与 ${r.other.name} 针锋相对`,
        tone: r.score >= 22 ? 'ally' : 'rival',
      });
    }
  }

  return tags;
}

export const StoryStageView: React.FC<Props> = ({
  world,
  selectedNpcId,
  selectedZoneId,
  stepping,
  busyIntervene,
  dilemmaMinimized,
  liveThoughtToast,
  onSelectNpc,
  onSelectZone,
  onMovePlayer,
  onStepOnce,
  onIntervene,
  onSpeakToNpc,
  onInvestigateClue,
  onForkBranch,
  onSwitchBranch,
  onOpenEndingCodex,
  onOpenStoryBriefing,
  onReopenDilemma,
}) => {
  const [rightTab, setRightTab] = useState<RightTab>('feed');
  const [showCardsPopover, setShowCardsPopover] = useState(false);
  const [revealedSubtexts, setRevealedSubtexts] = useState<Record<string, boolean>>({});
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [exchangesByNpc, setExchangesByNpc] = useState<Record<string, DialogueExchange>>({});
  const [investigating, setInvestigating] = useState(false);
  const [forking, setForking] = useState(false);

  const feedScrollRef = useRef<HTMLDivElement>(null);
  const lastWorldIdRef = useRef<string>(world.worldId);

  // Reset local transient UI state when switching to a brand-new world
  useEffect(() => {
    if (lastWorldIdRef.current !== world.worldId) {
      lastWorldIdRef.current = world.worldId;
      setExchangesByNpc({});
      setRevealedSubtexts({});
      setShowCardsPopover(false);
      setChatInput('');
      setChatError(null);
      setRightTab('feed');
    }
  }, [world.worldId]);

  // Smoothly return drama feed scroll to top (newest act) when a new turn lands
  useEffect(() => {
    if (rightTab === 'feed' && feedScrollRef.current) {
      feedScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [world.environment.tick, rightTab]);

  const guide = useMemo(
    () => getScenarioGuide(world.scenarioId, world.title),
    [world.scenarioId, world.title]
  );

  const persona = world.playerPersona || null;
  const playedNpcId = persona?.mode === 'role' ? persona.npcId : undefined;
  const latestBeat = world.latestTurnBeat || null;
  const turnBeats = world.turnBeats || [];
  const spotlightSet = useMemo(
    () => new Set(latestBeat?.spotlightNpcIds || []),
    [latestBeat]
  );

  const npcById = useMemo(
    () => new Map(world.npcs.map((n) => [n.id, n])),
    [world.npcs]
  );
  const factionById = useMemo(
    () => new Map(world.factions.map((f) => [f.id, f])),
    [world.factions]
  );
  const zoneById = useMemo(
    () => new Map(world.zones.map((z) => [z.id, z])),
    [world.zones]
  );

  const selectedNpc = selectedNpcId ? npcById.get(selectedNpcId) || null : null;
  const isSelectedSelf = Boolean(selectedNpc && playedNpcId && selectedNpc.id === playedNpcId);
  const firstTalkableNpc = useMemo(
    () => world.npcs.find((n) => n.id !== playedNpcId) || world.npcs[0] || null,
    [world.npcs, playedNpcId]
  );

  // Quick reply chips for current scenario (max 3 crisp buttons)
  const quickReplies: QuickReplyChip[] = useMemo(() => {
    const raw = guide.quickReplies && guide.quickReplies.length > 0 ? guide.quickReplies : FALLBACK_QUICK_REPLIES;
    return raw.slice(0, 3);
  }, [guide]);

  // Build Act-grouped Drama Feed (newest act on top so the player sees what just happened immediately)
  const dramaActGroups = useMemo(() => {
    const entries: DramaFeedEntry[] = [];
    const normalizeForDedup = (s: string) =>
      s.replace(/[\s“”"'「」『』【】《》：:]/g, '');

    const recentConfrontations = (world.confrontations || []).slice(-10);
    const confrontationPrefixesByTick = new Map<number, string[]>();
    for (const scene of recentConfrontations) {
      entries.push({
        id: `conf_${scene.id}`,
        tick: scene.tick,
        clockLabel: scene.clockLabel,
        kind: 'confrontation',
        scene,
      });
      const prefixes = confrontationPrefixesByTick.get(scene.tick) || [];
      for (const ex of scene.exchanges) {
        const norm = normalizeForDedup(ex.speech);
        if (norm.length >= 8) prefixes.push(norm.slice(0, 16));
      }
      confrontationPrefixesByTick.set(scene.tick, prefixes);
    }

    for (const post of world.posts.slice(0, 42)) {
      const tickPrefixes = confrontationPrefixesByTick.get(post.tick);
      if (tickPrefixes && tickPrefixes.length > 0) {
        const normPost = normalizeForDedup(post.content);
        const postPrefix = normPost.slice(0, 16);
        const isDuplicateOfConfrontation = tickPrefixes.some(
          (cp) =>
            (postPrefix.length >= 8 && cp === postPrefix) ||
            normPost.includes(cp) ||
            (postPrefix.length >= 10 && cp.includes(postPrefix))
        );
        if (isDuplicateOfConfrontation) continue;
      }
      entries.push({
        id: `post_${post.id}`,
        tick: post.tick,
        clockLabel: post.clockLabel,
        kind: 'post',
        post,
      });
    }

    const featuredKinds = new Set([
      'dilemma',
      'intervention',
      'breaking_point',
      'clue_found',
      'ending',
      'turning_point',
    ]);
    for (const ev of world.events.slice(-28)) {
      if (!featuredKinds.has(ev.kind)) continue;
      entries.push({
        id: `ev_${ev.id}`,
        tick: ev.tick,
        clockLabel: ev.clockLabel,
        kind: 'event',
        event: ev,
      });
    }

    const byTick = new Map<number, DramaFeedEntry[]>();
    for (const item of entries) {
      const bucket = byTick.get(item.tick) || [];
      bucket.push(item);
      byTick.set(item.tick, bucket);
    }

    const beatByTick = new Map(turnBeats.map((b) => [b.tick, b]));
    const ticksDesc = Array.from(byTick.keys()).sort((a, b) => b - a);

    return ticksDesc.map((tick) => {
      const items = byTick.get(tick) || [];
      // Put confrontations & player voices first within each act so highlights pop
      items.sort((a, b) => {
        const prio = (e: DramaFeedEntry) => {
          if (e.kind === 'post' && e.post.channel === 'player_voice') return 0;
          if (e.kind === 'confrontation') return 1;
          if (e.kind === 'event') return 2;
          return 3;
        };
        return prio(a) - prio(b);
      });
      const matchedBeat = beatByTick.get(tick);
      const fallbackClock = items[0]?.clockLabel || world.environment.clockLabel;
      const actLabel =
        tick === 0
          ? `序幕 · ${fallbackClock}`
          : matchedBeat?.actTitle || `第 ${tick} 幕 · ${fallbackClock}`;
      return {
        tick,
        actLabel,
        items: items.slice(0, 8),
      };
    });
  }, [world.posts, world.confrontations, world.events, turnBeats, world.environment.clockLabel]);

  const handleSendDialogue = async (rawText: string) => {
    if (!selectedNpc || isSelectedSelf || !rawText.trim() || sendingChat) return;
    const text = rawText.trim();
    const targetId = selectedNpc.id;
    setChatInput('');
    setChatError(null);
    setSendingChat(true);
    try {
      const res = await onSpeakToNpc(targetId, text);
      if (res) {
        setExchangesByNpc((prev) => ({
          ...prev,
          [targetId]: {
            npcId: targetId,
            tick: world.environment.tick,
            playerText: text,
            npcReply: res.reply,
            innerThought: res.innerThought,
            isDeceptive: res.isDeceptive,
            discoveredClueTitle: res.discoveredClueTitle,
            attitudeNote: res.attitudeNote,
          },
        }));
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : String(err));
    } finally {
      setSendingChat(false);
    }
  };

  const handlePlayCard = async (cardId: string) => {
    setShowCardsPopover(false);
    await onIntervene({ kind: 'fate_card', cardId });
  };

  const handleInvestigate = async () => {
    if (investigating) return;
    setInvestigating(true);
    try {
      await onInvestigateClue(selectedZoneId || world.player.zoneId);
    } finally {
      setInvestigating(false);
    }
  };

  const handleFork = async () => {
    if (forking) return;
    setForking(true);
    try {
      await onForkBranch(
        undefined,
        `在第 ${world.environment.tick} 幕重演平行世界线`
      );
    } finally {
      setForking(false);
    }
  };

  const topFateCards = world.fateCards.slice(0, 3);
  const clues = world.clues || [];
  const budget = world.fateBudget;
  const isRoleMode = persona?.mode === 'role' || world.playMode === 'player';
  const mySpeakerLabel =
    persona?.mode === 'role' ? persona.roleName : '幕后导演';

  // Resolve latest exchange for the selected NPC (session state first, else persisted history)
  const latestExchange: DialogueExchange | null = useMemo(() => {
    if (!selectedNpc || isSelectedSelf) return null;
    if (exchangesByNpc[selectedNpc.id]) return exchangesByNpc[selectedNpc.id];
    const hist = selectedNpc.playerConversationHistory;
    if (hist && hist.length > 0) {
      const last = hist[hist.length - 1];
      return {
        npcId: selectedNpc.id,
        tick: last.tick,
        playerText: last.playerText,
        npcReply: last.npcReply,
      };
    }
    return null;
  }, [selectedNpc, isSelectedSelf, exchangesByNpc]);

  const beatDeltaPills = latestBeat ? formatVitalDeltaPills(latestBeat.vitalDeltas) : [];

  return (
    <main className="story-stage-layout" data-testid="story-stage-view">
      {/* ====================================================================
          LEFT COLUMN (58%): Turn Beat Card + 2.5D Theater + Tactile Action Dock
          ==================================================================== */}
      <section className="story-left-stage">
        {/* A. 「本幕变故播报卡」 */}
        {world.environment.tick === 0 || !latestBeat ? (
          <div
            key="beat_prologue"
            className="turn-beat-card turn-beat-card--prologue"
            data-testid="turn-beat-card"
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
                <span
                  className="pill"
                  style={{
                    background: 'rgba(75, 163, 155, 0.2)',
                    borderColor: 'rgba(75, 163, 155, 0.55)',
                    color: '#93E8DF',
                    fontSize: 11,
                  }}
                >
                  <Sparkles size={11} />
                  序幕拉开
                </span>
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#F3EBDC',
                    lineHeight: 1.45,
                  }}
                >
                  序幕已拉开 · 你可以先点任意角色聊一句，或直接按下方「推进第 1 幕」看变故发生！
                </span>
              </div>

              {persona?.mode === 'role' && (
                <span
                  className="pill"
                  style={{
                    borderColor: 'rgba(232, 190, 118, 0.45)',
                    background: 'rgba(212, 163, 89, 0.14)',
                    color: '#F5D692',
                    fontSize: 11,
                    maxWidth: 260,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={`本局目标：${persona.goalSummary}`}
                >
                  <Target size={11} />
                  {persona.goalSummary}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div
            key={`beat_tick_${latestBeat.tick}`}
            className="turn-beat-card"
            data-testid="turn-beat-card"
          >
            {/* Header Row: Act Badge + Act Title + Non-zero Delta Pills */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '2.5px 9px',
                    borderRadius: 99,
                    background: 'linear-gradient(135deg, #E8BE76, #C68D3E)',
                    color: '#140E06',
                    fontSize: 11,
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  <Zap size={11} />
                  第 {latestBeat.tick} 幕变故
                </span>
                <span
                  style={{
                    fontSize: 11.5,
                    color: '#C7B89A',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {latestBeat.actTitle}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                {world.activeDilemma && dilemmaMinimized && (
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={onReopenDilemma}
                    style={{ padding: '2px 8px', fontSize: 11, fontWeight: 700 }}
                    data-testid="reopen-dilemma-btn"
                  >
                    <AlertTriangle size={11} />
                    待决危机抉择（点击拍板）
                  </button>
                )}
                {beatDeltaPills.map((d) => (
                  <span
                    key={d.key}
                    className="mono"
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: 99,
                      background: d.bg,
                      color: d.color,
                      border: `1px solid ${d.color}44`,
                    }}
                  >
                    {d.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Bold Headline */}
            <div
              className="serif"
              style={{
                fontSize: 15,
                fontWeight: 800,
                color: '#FAF3E3',
                lineHeight: 1.38,
              }}
            >
              {latestBeat.headline}
            </div>

            {/* 2–3 Punchy Causal Change Bullets */}
            {latestBeat.changes.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {latestBeat.changes.slice(0, 3).map((ch, idx) => {
                  const toneStyle = CHANGE_TONE_STYLE[ch.tone] || CHANGE_TONE_STYLE.drama;
                  const matchedActor = world.npcs.find((n) => n.name === ch.actorName);
                  return (
                    <div
                      key={`${latestBeat.tick}_chg_${idx}`}
                      onClick={() => {
                        if (matchedActor) onSelectNpc(matchedActor.id);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: 7,
                        fontSize: 12.2,
                        color: '#E5DCCB',
                        lineHeight: 1.45,
                        cursor: matchedActor ? 'pointer' : 'default',
                      }}
                      title={matchedActor ? `点击与 ${matchedActor.name} 交谈` : undefined}
                    >
                      <span
                        style={{
                          flexShrink: 0,
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: 5,
                          background: toneStyle.bg,
                          border: `1px solid ${toneStyle.border}`,
                          color: toneStyle.color,
                        }}
                      >
                        {ch.tag}
                      </span>
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                        }}
                      >
                        {ch.summary}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* B. Spacious 2.5D Interactive Theater Stage */}
        <div className="story-canvas-frame">
          <WorldCanvas2D
            world={world}
            selectedNpcId={selectedNpcId}
            selectedZoneId={selectedZoneId}
            liveThoughtToast={liveThoughtToast}
            compactStoryMode={true}
            onSelectNpc={(id) => onSelectNpc(id)}
            onSelectZone={onSelectZone}
            onMovePlayer={onMovePlayer}
          />
        </div>

        {/* C. Clean Bottom Action Dock */}
        <div className="story-action-dock" data-testid="story-action-dock">
          {/* Sleek Floating Fate Cards + Investigate Popover */}
          {showCardsPopover && (
            <div className="story-cards-popover" data-testid="story-cards-popover">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 9,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Zap size={14} color="#E8BE76" />
                  <strong style={{ fontSize: 13, color: '#F6EBD6' }}>
                    出招 · 精选剧情牌
                  </strong>
                  {budget && !budget.unlimitedSandbox && (
                    <span
                      className="pill mono"
                      style={{
                        borderColor: 'rgba(232,190,118,0.4)',
                        color: '#F2CE82',
                        fontSize: 10.5,
                        padding: '1px 7px',
                      }}
                    >
                      命运点 {budget.points}/{budget.maxPoints}
                    </span>
                  )}
                </div>
                <button
                  className="btn btn-sm btn-ghost"
                  style={{ padding: 3 }}
                  onClick={() => setShowCardsPopover(false)}
                >
                  <X size={14} />
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${Math.max(1, topFateCards.length)}, minmax(0, 1fr))`,
                  gap: 9,
                }}
              >
                {topFateCards.map((card) => {
                  const cdLeft =
                    card.lastUsedTick !== undefined
                      ? Math.max(0, card.cooldownTicks - (world.environment.tick - card.lastUsedTick))
                      : 0;
                  const cost = card.fateCost ?? budget?.cardCostDefault ?? 2;
                  const notEnoughPoints = Boolean(
                    budget && !budget.unlimitedSandbox && budget.points < cost
                  );
                  const disabled = busyIntervene || cdLeft > 0 || notEnoughPoints;

                  return (
                    <div
                      key={card.id}
                      style={{
                        borderRadius: 10,
                        padding: '10px 11px',
                        background: 'rgba(22, 29, 43, 0.9)',
                        border: '1px solid rgba(212, 163, 89, 0.28)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 5,
                            marginBottom: 4,
                          }}
                        >
                          <strong style={{ fontSize: 12.5, color: '#F7EFE0' }}>
                            {card.title}
                          </strong>
                          {budget && !budget.unlimitedSandbox && (
                            <span
                              className="mono"
                              style={{ fontSize: 10, color: notEnoughPoints ? '#FF9687' : '#D4A359' }}
                            >
                              -{cost}点
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: 11.3,
                            color: '#A7B3C7',
                            lineHeight: 1.45,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {card.subtitle || card.description}
                        </div>
                      </div>

                      <button
                        className="btn btn-sm btn-primary"
                        disabled={disabled}
                        onClick={() => handlePlayCard(card.id)}
                        style={{ width: '100%', padding: '5px 8px' }}
                      >
                        {cdLeft > 0 ? `冷却 ${cdLeft} 幕` : notEnoughPoints ? '命运点不足' : '打出此牌'}
                      </button>
                    </div>
                  );
                })}
              </div>

              {isRoleMode && (
                <div
                  style={{
                    marginTop: 10,
                    paddingTop: 9,
                    borderTop: '1px solid rgba(232, 223, 200, 0.09)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div style={{ fontSize: 11.5, color: '#A6B5C8' }}>
                    {clues.length > 0 ? (
                      <>
                        已搜集 <strong style={{ color: '#8EE0D8' }}>{clues.length}</strong> 条线索 · 最新：
                        <span style={{ color: '#F3E8D2' }}>《{clues[clues.length - 1].title}》</span>
                      </>
                    ) : (
                      '在当前场景暗中排查，可能找到扭转局面的关键物证'
                    )}
                  </div>
                  <button
                    className="btn btn-sm btn-teal"
                    disabled={investigating}
                    onClick={handleInvestigate}
                    data-testid="story-investigate-btn"
                  >
                    {investigating ? <Loader2 size={12} className="story-spin" /> : <Search size={12} />}
                    🔍 搜查现场线索
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Top Row: Quick Cast Avatar Strip */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: '#8E9BB0',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              点头像对话
            </span>
            <div className="story-cast-strip">
              {world.npcs.map((npc) => {
                const isSelf = Boolean(playedNpcId && npc.id === playedNpcId);
                const isSel = selectedNpcId === npc.id;
                const isSpot = spotlightSet.has(npc.id);
                const fac = factionById.get(npc.factionId);
                return (
                  <button
                    key={npc.id}
                    type="button"
                    className={`story-cast-chip ${isSel ? 'active' : ''} ${isSelf ? 'self' : ''} ${isSpot ? 'spotlight' : ''}`}
                    onClick={() => onSelectNpc(npc.id)}
                    data-testid={`story-cast-chip-${npc.id}`}
                    title={isSelf ? `${npc.name}（你当前扮演的角色）` : `点击与 ${npc.name}（${npc.role}）对话`}
                  >
                    <CharacterPortrait
                      npc={npc}
                      theme={world.theme}
                      factionColor={fac?.color}
                      size="xs"
                      shape="circle"
                      showMoodBadge={false}
                    />
                    <span style={{ fontSize: 12, fontWeight: isSel || isSelf ? 700 : 500 }}>
                      {npc.name}
                    </span>
                    {isSelf && (
                      <span
                        style={{
                          fontSize: 10,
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
                    {!isSelf && isSpot && (
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: '#F2CE82',
                          boxShadow: '0 0 6px #F2CE82',
                        }}
                        title="本幕焦点人物"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Row: 3 Unmistakable Actions */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className={`btn ${showCardsPopover ? 'btn-teal' : ''}`}
                onClick={() => setShowCardsPopover((v) => !v)}
                style={{
                  borderColor: showCardsPopover ? '#4BA39B' : 'rgba(212, 163, 89, 0.36)',
                  padding: '8px 13px',
                }}
                data-testid="story-cards-toggle-btn"
              >
                <Zap size={14} color="#E8BE76" />
                出招 / 剧情牌
              </button>

              <button
                type="button"
                className="btn btn-ghost"
                disabled={forking}
                onClick={handleFork}
                style={{
                  borderColor: 'rgba(232, 223, 200, 0.14)',
                  padding: '8px 12px',
                  color: '#C7D1E0',
                }}
                title="锁定当前这一幕分裂出平行世界线，试试完全不同的改命路径"
                data-testid="story-fork-btn"
              >
                {forking ? <Loader2 size={13} className="story-spin" /> : <GitBranch size={13} color="#D4A359" />}
                悔棋 / 平行重演
              </button>
            </div>

            {/* BIG GOLD PRIMARY CTA */}
            {world.status === 'completed' ? (
              <button
                type="button"
                className="btn btn-primary story-next-cta"
                onClick={onOpenEndingCodex}
                data-testid="next-act-btn"
              >
                <Trophy size={15} />
                🏆 查看大结局
              </button>
            ) : world.activeDilemma ? (
              <button
                type="button"
                className="btn btn-primary story-next-cta"
                onClick={onReopenDilemma}
                data-testid="next-act-btn"
              >
                <AlertTriangle size={15} />
                ⚡ 拍板本幕危机抉择
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary story-next-cta"
                disabled={stepping}
                onClick={() => {
                  setShowCardsPopover(false);
                  void onStepOnce();
                }}
                data-testid="next-act-btn"
              >
                {stepping ? (
                  <>
                    <Loader2 size={15} className="story-spin" />
                    推演第 {world.environment.tick + 1} 幕变故中…
                  </>
                ) : (
                  <>
                    <Play size={14} fill="currentColor" />
                    推进第 {world.environment.tick + 1} 幕
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ====================================================================
          RIGHT COLUMN (42%): Clean Drama Script Feed + Inline Character Dialogue
          ==================================================================== */}
      <aside className="story-right-feed">
        {/* Clean 3-Pill Header ONLY */}
        <div className="story-tab-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'feed'}
            className={`story-tab-pill ${rightTab === 'feed' ? 'active' : ''}`}
            onClick={() => setRightTab('feed')}
            data-testid="story-tab-feed"
          >
            <MessageCircle size={13} />
            剧情实况
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'cast'}
            className={`story-tab-pill ${rightTab === 'cast' ? 'active' : ''}`}
            onClick={() => setRightTab('cast')}
            data-testid="story-tab-cast"
          >
            <Users size={13} />
            人物与关系 ({world.npcs.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'timeline'}
            className={`story-tab-pill ${rightTab === 'timeline' ? 'active' : ''}`}
            onClick={() => setRightTab('timeline')}
            data-testid="story-tab-timeline"
          >
            <Clock size={13} />
            时间回溯 ({turnBeats.length})
          </button>
        </div>

        {/* Tab Body Scroll Area */}
        <div className="story-feed-scroll" ref={feedScrollRef}>
          {/* TAB 1: 「剧情实况」 Clean Act-Grouped Drama Feed */}
          {rightTab === 'feed' && (
            <>
              {dramaActGroups.length === 0 ? (
                <div
                  className="story-drama-card"
                  style={{
                    borderColor: 'rgba(212, 163, 89, 0.34)',
                    background: 'linear-gradient(155deg, rgba(28,34,48,0.88), rgba(16,21,31,0.92))',
                    padding: '16px 16px',
                    gap: 10,
                  }}
                >
                  <div className="serif" style={{ fontSize: 16, fontWeight: 800, color: '#F6EBD6' }}>
                    序幕 · 《{world.title}》
                  </div>
                  <div style={{ fontSize: 13, color: '#DDD3BF', lineHeight: 1.6 }}>
                    {guide.hookOneLiner}
                  </div>
                  <div style={{ fontSize: 12, color: '#9BA9BD', lineHeight: 1.55 }}>
                    点击左下角「推进第 1 幕」看人物开始博弈，或现在就点任意人物头像先探探口风。
                  </div>
                </div>
              ) : (
                dramaActGroups.map((group) => (
                  <div key={`act_${group.tick}`} style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                    <div className="story-act-divider serif">{group.actLabel}</div>

                    {group.items.map((entry) => {
                      if (entry.kind === 'confrontation') {
                        const sc = entry.scene;
                        return (
                          <div key={entry.id} className="story-drama-card story-drama-card--clash">
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <Swords size={13} color="#FF8E7E" />
                                <strong style={{ fontSize: 12.5, color: '#FFD9D1' }}>
                                  {sc.initiatorName} × {sc.targetName}
                                </strong>
                                <span style={{ fontSize: 11, color: '#A5989B' }}>{sc.zoneName}</span>
                              </div>
                              <span
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: 99,
                                  background: 'rgba(224, 90, 71, 0.2)',
                                  color: '#FF9A8B',
                                }}
                              >
                                正面交锋
                              </span>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                              {sc.exchanges.slice(0, 2).map((ex, i) => (
                                <div
                                  key={`${sc.id}_ex_${i}`}
                                  style={{
                                    fontSize: 12.5,
                                    color: '#F2E9D8',
                                    lineHeight: 1.5,
                                  }}
                                >
                                  <strong style={{ color: i === 0 ? '#FFB0A0' : '#D2C7FF' }}>
                                    {ex.speakerName}：
                                  </strong>
                                  “{ex.speech}”
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      }

                      if (entry.kind === 'event') {
                        const ev = entry.event;
                        const badge = EVENT_KIND_BADGE[ev.kind] || {
                          label: '剧情动态',
                          color: '#E8BE76',
                          bg: 'rgba(212,163,89,0.14)',
                        };
                        return (
                          <div
                            key={entry.id}
                            className={`story-drama-card ${ev.kind === 'intervention' ? 'story-drama-card--player' : ''}`}
                            style={{ padding: '9px 12px', gap: 4 }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                              }}
                            >
                              <strong style={{ fontSize: 12.5, color: '#F5ECDA' }}>{ev.title}</strong>
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: 99,
                                  background: badge.bg,
                                  color: badge.color,
                                  flexShrink: 0,
                                }}
                              >
                                {badge.label}
                              </span>
                            </div>
                            <div
                              style={{
                                fontSize: 12.2,
                                color: '#C5CEDD',
                                lineHeight: 1.5,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                            >
                              {ev.description}
                            </div>
                          </div>
                        );
                      }

                      // Standard Drama Beat Card (SocialPost)
                      const post = entry.post;
                      const isPlayerPost = post.channel === 'player_voice';
                      const directAuthorNpc = npcById.get(post.authorId);
                      const authorNpc =
                        directAuthorNpc ||
                        (isPlayerPost && playedNpcId ? npcById.get(playedNpcId) : undefined);
                      const authorFac = authorNpc ? factionById.get(authorNpc.factionId) : undefined;
                      const zone = zoneById.get(post.zoneId);
                      const badge =
                        POST_CHANNEL_BADGE[post.channel] || POST_CHANNEL_BADGE.public_square;
                      const subtextOpen = Boolean(revealedSubtexts[post.id]);

                      return (
                        <div
                          key={entry.id}
                          className={`story-drama-card ${isPlayerPost ? 'story-drama-card--player' : ''}`}
                        >
                          {/* Header: Portrait + Name + Action Badge */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                minWidth: 0,
                                cursor: authorNpc ? 'pointer' : 'default',
                              }}
                              onClick={() => {
                                if (authorNpc) onSelectNpc(authorNpc.id);
                              }}
                              title={authorNpc ? `点击与 ${authorNpc.name} 交谈` : undefined}
                            >
                              {authorNpc ? (
                                <CharacterPortrait
                                  npc={authorNpc}
                                  theme={world.theme}
                                  factionColor={authorFac?.color}
                                  size="xs"
                                  shape="circle"
                                  showMoodBadge={false}
                                />
                              ) : (
                                <div
                                  style={{
                                    width: 30,
                                    height: 30,
                                    borderRadius: '50%',
                                    background: 'rgba(212,163,89,0.2)',
                                    border: '1px solid rgba(232,190,118,0.5)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#F3D28B',
                                    flexShrink: 0,
                                  }}
                                >
                                  <Crown size={14} />
                                </div>
                              )}
                              <div style={{ minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                  <strong
                                    style={{
                                      fontSize: 13,
                                      color: '#F7EFE0',
                                      whiteSpace: 'nowrap',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                    }}
                                  >
                                    {post.authorName}
                                  </strong>
                                  {zone && (
                                    <span style={{ fontSize: 10.5, color: '#7F8CA3', whiteSpace: 'nowrap' }}>
                                      · {zone.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 99,
                                background: badge.bg,
                                color: badge.color,
                                flexShrink: 0,
                              }}
                            >
                              {badge.label}
                            </span>
                          </div>

                          {/* Spoken Quote */}
                          <div
                            style={{
                              fontSize: 13,
                              color: '#EFE6D5',
                              lineHeight: 1.56,
                            }}
                          >
                            {post.content}
                          </div>

                          {/* Concise First Inline Reply */}
                          {post.replies.length > 0 && (
                            <div
                              style={{
                                paddingLeft: 10,
                                borderLeft: '2px solid rgba(212, 163, 89, 0.36)',
                                fontSize: 12,
                                color: '#B6C1D4',
                                lineHeight: 1.48,
                              }}
                            >
                              <strong style={{ color: '#E8BE76' }}>{post.replies[0].authorName}：</strong>
                              {post.replies[0].content}
                            </div>
                          )}

                          {/* Optional Collapsed Inner Subtext Toggle */}
                          {post.innerSubtext && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                              <div>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-ghost"
                                  style={{
                                    padding: '2px 7px',
                                    fontSize: 11,
                                    color: subtextOpen ? '#CFC5FF' : '#8E9BB4',
                                  }}
                                  onClick={() =>
                                    setRevealedSubtexts((prev) => ({
                                      ...prev,
                                      [post.id]: !prev[post.id],
                                    }))
                                  }
                                >
                                  {subtextOpen ? <EyeOff size={11} /> : <Eye size={11} />}
                                  {subtextOpen ? '收起心声' : '💭 偷看心声'}
                                </button>
                              </div>
                              {subtextOpen && (
                                <div
                                  style={{
                                    fontSize: 11.8,
                                    color: '#D2C8FF',
                                    background: 'rgba(139, 127, 214, 0.14)',
                                    border: '1px solid rgba(139, 127, 214, 0.28)',
                                    borderRadius: 8,
                                    padding: '6px 9px',
                                    lineHeight: 1.5,
                                  }}
                                >
                                  💭 {post.innerSubtext}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </>
          )}

          {/* TAB 2: 「人物与关系」 Clean Scannable Cast Cards */}
          {rightTab === 'cast' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {world.npcs.map((npc) => {
                const isSelf = Boolean(playedNpcId && npc.id === playedNpcId);
                const fac = factionById.get(npc.factionId);
                const zone = zoneById.get(npc.zoneId);
                const moodSpec = MOOD_VISUALS[npc.dominantMood] || MOOD_VISUALS.calm;
                const relTags = getNpcRelationsSummary(world, npc);
                const isSel = selectedNpcId === npc.id;

                return (
                  <div
                    key={npc.id}
                    className="story-drama-card"
                    style={{
                      borderColor: isSel
                        ? 'rgba(232, 190, 118, 0.6)'
                        : isSelf
                          ? 'rgba(212, 163, 89, 0.42)'
                          : 'rgba(232, 223, 200, 0.09)',
                      padding: '12px 13px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 11 }}>
                      <CharacterPortrait
                        npc={npc}
                        theme={world.theme}
                        factionColor={fac?.color}
                        size="sm"
                        shape="editorial"
                        showMoodBadge={false}
                      />

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                            marginBottom: 3,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                            <strong style={{ fontSize: 13.5, color: '#F7EFE0' }}>{npc.name}</strong>
                            {isSelf && (
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 800,
                                  padding: '1px 6px',
                                  borderRadius: 99,
                                  background: 'linear-gradient(135deg, #F5D68E, #D49E48)',
                                  color: '#140E06',
                                }}
                              >
                                你
                              </span>
                            )}
                            <span
                              style={{
                                fontSize: 10.5,
                                padding: '1px 7px',
                                borderRadius: 99,
                                border: `1px solid ${moodSpec.color}55`,
                                color: moodSpec.color,
                              }}
                            >
                              {moodSpec.label}
                            </span>
                          </div>

                          {isSelf ? (
                            <span
                              className="pill"
                              style={{
                                borderColor: 'rgba(232, 190, 118, 0.45)',
                                color: '#F4D799',
                                fontSize: 10.5,
                              }}
                            >
                              当前扮演
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              style={{ padding: '4px 10px', fontSize: 11.5 }}
                              onClick={() => onSelectNpc(npc.id)}
                            >
                              找 TA 说话
                            </button>
                          )}
                        </div>

                        <div style={{ fontSize: 11.5, color: '#9BA8BC', marginBottom: 5 }}>
                          {npc.role}
                          {zone ? ` · 现位于 ${zone.name}` : ''}
                        </div>

                        <div
                          style={{
                            fontSize: 12,
                            color: '#D5CCB8',
                            lineHeight: 1.48,
                            marginBottom: relTags.length > 0 ? 7 : 0,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {npc.bio}
                        </div>

                        {relTags.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                            {relTags.map((tag) => {
                              const col =
                                tag.tone === 'ally'
                                  ? '#8CE3DA'
                                  : tag.tone === 'rival'
                                    ? '#FF9E8E'
                                    : '#E9C682';
                              const bg =
                                tag.tone === 'ally'
                                  ? 'rgba(75, 163, 155, 0.14)'
                                  : tag.tone === 'rival'
                                    ? 'rgba(224, 90, 71, 0.14)'
                                    : 'rgba(212, 163, 89, 0.13)';
                              return (
                                <span
                                  key={tag.id}
                                  style={{
                                    fontSize: 10.8,
                                    padding: '2px 7px',
                                    borderRadius: 6,
                                    background: bg,
                                    color: col,
                                    border: `1px solid ${col}38`,
                                  }}
                                >
                                  {tag.text}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: 「时间回溯」 Act Timeline + Worldline Branching */}
          {rightTab === 'timeline' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Worldline Switcher (only shown if player has forked at least one parallel line) */}
              {world.branches.length > 1 && (
                <div
                  className="story-drama-card"
                  style={{ borderColor: 'rgba(212, 163, 89, 0.35)', gap: 8 }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#E8BE76' }}>
                    平行世界线（{world.branches.length} 条）
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {world.branches.map((b) => {
                      const active = b.id === world.activeBranchId;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                          onClick={() => {
                            if (!active) void onSwitchBranch(b.id);
                          }}
                        >
                          <GitBranch size={11} />
                          {b.label} · 第 {b.currentTick} 幕
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Fork CTA Banner */}
              <div
                className="story-drama-card"
                style={{
                  borderColor: 'rgba(75, 163, 155, 0.36)',
                  background: 'linear-gradient(135deg, rgba(24, 38, 44, 0.8), rgba(17, 23, 34, 0.9))',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 12, color: '#C6D4E3', lineHeight: 1.45 }}>
                  想看看如果刚才走了另一条路会怎样？
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-teal"
                  disabled={forking}
                  onClick={handleFork}
                  style={{ flexShrink: 0 }}
                >
                  {forking ? <Loader2 size={12} className="story-spin" /> : <GitBranch size={12} />}
                  从此处分裂平行世界线
                </button>
              </div>

              {/* Vertical Act Timeline */}
              {turnBeats.length === 0 ? (
                <div className="story-drama-card" style={{ color: '#9BA8BC', fontSize: 12.5, lineHeight: 1.6 }}>
                  推进第 1 幕后，每一幕发生的关键变故、人物交锋与局势转折都会按时间沉淀在这里。
                </div>
              ) : (
                <div
                  style={{
                    position: 'relative',
                    paddingLeft: 16,
                    borderLeft: '2px solid rgba(212, 163, 89, 0.28)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  {[...turnBeats].reverse().map((beat) => {
                    const deltas = formatVitalDeltaPills(beat.vitalDeltas);
                    const isLatest = beat.tick === latestBeat?.tick;
                    return (
                      <div
                        key={`tl_${beat.tick}`}
                        className="story-drama-card"
                        style={{
                          position: 'relative',
                          borderColor: isLatest ? 'rgba(232, 190, 118, 0.48)' : 'rgba(232, 223, 200, 0.1)',
                        }}
                      >
                        <span
                          style={{
                            position: 'absolute',
                            left: -23,
                            top: 14,
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: isLatest ? '#E8BE76' : '#4C5970',
                            border: '2px solid #0E131D',
                            boxShadow: isLatest ? '0 0 10px rgba(232,190,118,0.65)' : 'none',
                          }}
                        />
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: '#E8BE76' }}>
                            第 {beat.tick} 幕 · {beat.clockLabel}
                          </span>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {deltas.map((d) => (
                              <span
                                key={d.key}
                                className="mono"
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: '1px 6px',
                                  borderRadius: 99,
                                  background: d.bg,
                                  color: d.color,
                                }}
                              >
                                {d.label}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="serif" style={{ fontSize: 13.5, fontWeight: 800, color: '#F7EFE0' }}>
                          {beat.headline}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {beat.changes.map((ch, idx) => {
                            const tone = CHANGE_TONE_STYLE[ch.tone] || CHANGE_TONE_STYLE.drama;
                            return (
                              <div
                                key={`tl_${beat.tick}_${idx}`}
                                style={{ display: 'flex', alignItems: 'baseline', gap: 6, fontSize: 12, color: '#CFD8E6' }}
                              >
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 700,
                                    padding: '1px 5px',
                                    borderRadius: 4,
                                    background: tone.bg,
                                    color: tone.color,
                                    flexShrink: 0,
                                  }}
                                >
                                  {ch.tag}
                                </span>
                                <span>{ch.summary}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ====================================================================
            ANCHORED BOTTOM INLINE DIALOGUE DRAWER
            ==================================================================== */}
        {selectedNpc && isSelectedSelf && persona ? (
          <div className="story-dialogue-drawer" data-testid="story-self-goal-drawer">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                <CharacterPortrait
                  npc={selectedNpc}
                  theme={world.theme}
                  factionColor={factionById.get(selectedNpc.factionId)?.color}
                  size="xs"
                  shape="circle"
                  showMoodBadge={false}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: 13, color: '#F7DF9F' }}>
                      ★ 你正在扮演：{persona.roleName}
                    </strong>
                    <span style={{ fontSize: 11, color: '#9BA8BC' }}>{persona.title}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#E4D9C3', marginTop: 2 }}>
                    <strong style={{ color: '#E8BE76' }}>你的目标：</strong>
                    {persona.goalSummary}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                style={{ padding: 3 }}
                onClick={() => onSelectNpc(null)}
                title="收起面板"
              >
                <X size={14} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {firstTalkableNpc && firstTalkableNpc.id !== selectedNpc.id && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => onSelectNpc(firstTalkableNpc.id)}
                >
                  <MessageCircle size={12} />
                  找 {firstTalkableNpc.name} 聊一句
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenStoryBriefing}
              >
                切换扮演身份
              </button>
            </div>
          </div>
        ) : selectedNpc ? (
          <div className="story-dialogue-drawer" data-testid="story-dialogue-drawer">
            {/* Drawer Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <CharacterPortrait
                  npc={selectedNpc}
                  theme={world.theme}
                  factionColor={factionById.get(selectedNpc.factionId)?.color}
                  size="xs"
                  shape="circle"
                  showMoodBadge={false}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: 13.5, color: '#F7EFE0' }}>{selectedNpc.name}</strong>
                    <span style={{ fontSize: 11, color: '#97A4BA' }}>{selectedNpc.role}</span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: 99,
                        border: `1px solid ${(MOOD_VISUALS[selectedNpc.dominantMood] || MOOD_VISUALS.calm).color}66`,
                        color: (MOOD_VISUALS[selectedNpc.dominantMood] || MOOD_VISUALS.calm).color,
                      }}
                    >
                      {(MOOD_VISUALS[selectedNpc.dominantMood] || MOOD_VISUALS.calm).label}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: '#8D9BB2',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {selectedNpc.currentActivity}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-sm btn-ghost"
                style={{ padding: 3 }}
                onClick={() => onSelectNpc(null)}
                title="收起对话"
              >
                <X size={14} />
              </button>
            </div>

            {/* Latest Exchange Box */}
            {(latestExchange || sendingChat || chatError) && (
              <div
                style={{
                  borderRadius: 10,
                  padding: '8px 11px',
                  background: 'rgba(10, 14, 21, 0.85)',
                  border: '1px solid rgba(232, 223, 200, 0.1)',
                  maxHeight: 148,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}
                data-testid="story-dialogue-exchange"
              >
                {sendingChat ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      fontSize: 12,
                      color: '#E8BE76',
                      padding: '4px 0',
                    }}
                  >
                    <Loader2 size={13} className="story-spin" />
                    <span>{selectedNpc.name} 正在斟酌回应…</span>
                  </div>
                ) : chatError ? (
                  <div style={{ fontSize: 11.8, color: '#FF9A8B' }}>对话出错：{chatError}</div>
                ) : (
                  latestExchange && (
                    <>
                      <div style={{ fontSize: 11.5, color: '#9BA8BE', lineHeight: 1.45 }}>
                        <strong style={{ color: '#E8BE76' }}>你（{mySpeakerLabel}）：</strong>
                        {latestExchange.playerText}
                      </div>
                      <div style={{ fontSize: 12.6, color: '#F6EEDB', lineHeight: 1.52 }}>
                        <strong style={{ color: '#93E5DD' }}>{selectedNpc.name}：</strong>
                        “{latestExchange.npcReply}”
                      </div>
                      {latestExchange.innerThought && (
                        <div
                          style={{
                            fontSize: 11.2,
                            color: '#C9BFFF',
                            background: 'rgba(139, 127, 214, 0.12)',
                            borderRadius: 6,
                            padding: '4px 8px',
                            lineHeight: 1.45,
                          }}
                        >
                          💭 TA 心里想：{latestExchange.innerThought}
                        </div>
                      )}
                      {(latestExchange.attitudeNote || latestExchange.discoveredClueTitle) && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, paddingTop: 1 }}>
                          {latestExchange.attitudeNote && (
                            <span
                              className="pill"
                              style={{
                                borderColor: 'rgba(232, 190, 118, 0.42)',
                                color: '#F2CE82',
                                fontSize: 10,
                                padding: '1px 7px',
                              }}
                            >
                              {latestExchange.attitudeNote}
                            </span>
                          )}
                          {latestExchange.discoveredClueTitle && (
                            <span
                              className="pill"
                              style={{
                                borderColor: 'rgba(75, 163, 155, 0.5)',
                                color: '#8EE6DC',
                                fontSize: 10,
                                padding: '1px 7px',
                              }}
                            >
                              🔍 获线索《{latestExchange.discoveredClueTitle}》
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  )
                )}
              </div>
            )}

            {/* 3 One-Click Quick-Reply Chips */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {quickReplies.map((chip, idx) => {
                const resolvedLine = chip.template.replace(/\{name\}/g, selectedNpc.name);
                return (
                  <button
                    key={`${chip.label}_${idx}`}
                    type="button"
                    disabled={sendingChat}
                    className={`quick-reply-chip quick-reply-chip--${chip.tone}`}
                    onClick={() => void handleSendDialogue(resolvedLine)}
                    title={resolvedLine}
                    data-testid="quick-reply-chip"
                  >
                    <Sparkles size={10} />
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {/* Free-text Input Row */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendDialogue(chatInput);
              }}
              style={{ display: 'flex', gap: 7 }}
            >
              <input
                className="input"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={sendingChat}
                placeholder={`直接对 ${selectedNpc.name} 说一句话…`}
                style={{ padding: '7px 10px', fontSize: 12.5 }}
                data-testid="story-dialogue-input"
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={sendingChat || !chatInput.trim()}
                style={{ padding: '7px 13px', flexShrink: 0 }}
                data-testid="story-dialogue-send-btn"
              >
                <Send size={13} />
                发送
              </button>
            </form>
          </div>
        ) : (
          <div
            style={{
              flexShrink: 0,
              padding: '9px 14px',
              borderTop: '1px solid rgba(232, 223, 200, 0.08)',
              background: 'rgba(11, 15, 22, 0.82)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              fontSize: 12,
              color: '#8E9CB2',
            }}
          >
            <span>点左侧舞台人物或底部头像，随时一对一试探、结盟或施压</span>
            {firstTalkableNpc && (
              <button
                type="button"
                className="btn btn-sm"
                style={{ borderColor: 'rgba(212, 163, 89, 0.36)', color: '#F2CE82' }}
                onClick={() => onSelectNpc(firstTalkableNpc.id)}
              >
                找 {firstTalkableNpc.name} 说话
              </button>
            )}
          </div>
        )}
      </aside>
    </main>
  );
};
