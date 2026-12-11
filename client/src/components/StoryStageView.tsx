import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Eye,
  EyeOff,
  Flame,
  GitBranch,
  Link2,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Play,
  RotateCcw,
  Scale,
  ScrollText,
  Send,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  getDomainLawPack,
  isFogOfWarActive,
  isNpcVisibleToPlayer,
  isZoneShrouded,
  type ConfrontationScene,
  type EpistemicIntelReliability,
  type GroupDialogueEntry,
  type InterventionPayload,
  type NpcAgent,
  type PlayerPromiseStatus,
  type SocialPost,
  type TurnBeat,
  type TurnBeatChange,
  type Vec2,
  type WorldEvent,
  type WorldState,
} from '@worldloom/shared';
import { MOOD_VISUALS } from '../art/characterArt.js';
import { getScenarioGuide, type QuickReplyChip } from '../data/scenarioGuides.js';
import { CharacterPortrait } from './CharacterPortrait.js';
import { RunReviewSummary, VitalsTrendChart } from './EndingCodexModal.js';
import { WorldCanvas2D } from './WorldCanvas2D.js';

export interface StoryDialogueResult {
  reply: string;
  innerThought?: string;
  isDeceptive?: boolean;
  discoveredClueTitle?: string;
  attitudeNote?: string;
}

interface ChatTurnEntry {
  tick: number;
  playerText: string;
  npcReply: string;
  claimSummary?: string;
  innerMonologue?: string;
  engineUsed?: string;
  fallbackReason?: string;
  latencyMs?: number;
  moodShiftNote?: string;
  discoveredClueTitle?: string;
  isDeceptive?: boolean;
  /** Local fallback attitude note from StoryDialogueResult when moodShiftNote is absent */
  attitudeNote?: string;
}

interface PendingTurnState {
  npcId: string;
  tick: number;
  playerText: string;
  startedAt: number;
  initialToastText: string;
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
  onGroupSpeak: (targetNpcIds: string[], message: string) => Promise<GroupDialogueEntry | null>;
  onInvestigateClue: (zoneId?: string) => Promise<void>;
  onForkBranch: (label?: string, reason?: string) => Promise<void>;
  onSwitchBranch: (branchId: string) => Promise<void>;
  onOpenEndingCodex: () => void;
  onOpenPoster?: () => void;
  onOpenStoryBriefing: () => void;
  onReopenDilemma: () => void;
  onOpenFogReveal?: () => void;
  onOpenHotSeat?: () => void;
  onHotSeatNextTurn?: () => Promise<void>;
  hotSeatBusy?: boolean;
}

type RightTab = 'chat' | 'feed' | 'timeline';

interface GroupQuickReplyChip {
  label: string;
  tone: 'pressure' | 'probe' | 'ally';
  template: string;
}

const GROUP_QUICK_REPLIES: GroupQuickReplyChip[] = [
  {
    label: '当面对质拆穿',
    tone: 'pressure',
    template: '{names}，别在背后各说各话了！今天当着彼此的面，到底是谁在隐瞒真相，直接对质！',
  },
  {
    label: '把底牌摊上桌面',
    tone: 'probe',
    template: '{names}，拖下去只会全员陪葬。把你们各自手里的底牌和真实条件全摊在桌面上吧。',
  },
  {
    label: '联合施压逼表态',
    tone: 'ally',
    template: '{names}，时间不等人，今天你们必须当场表态——谁愿意联手破局，谁打算硬扛到底？',
  },
];

const MING_GROUP_QUICK_REPLIES: GroupQuickReplyChip[] = [
  {
    label: '当堂核对银粮真账',
    tone: 'probe',
    template: '{names}，今天当堂把五十万匹丝绸、浙西官仓余粮与抗倭军饷摊开来算——谁在虚报账目，当场对质！',
  },
  {
    label: '追问分水堤密令',
    tone: 'pressure',
    template: '{names}，新安江分水堤夜半异动到底是谁递的手谕？别拿「改稻为桑」搪塞，今天必须给东南百姓一个交代！',
  },
  {
    label: '以东南大局逼表态',
    tone: 'ally',
    template: '{names}，题本与揭帖随时要呈通政司与西苑——谁愿借粮保堤走活路，谁想拉全浙江陪葬，当面表态！',
  },
];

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
  insider_channel: { label: '圈内传闻', color: '#C8BCFF', bg: 'rgba(139,127,214,0.16)' },
  player_voice: { label: '公开介入', color: '#F7D78C', bg: 'rgba(232,190,118,0.2)' },
};

const EVENT_KIND_BADGE: Record<string, { label: string; color: string; bg: string }> = {
  dilemma: { label: '危机拍板', color: '#FF9A8B', bg: 'rgba(224,90,71,0.16)' },
  intervention: { label: '剧情出招', color: '#F3D28B', bg: 'rgba(212,163,89,0.18)' },
  breaking_point: { label: '心态崩溃', color: '#FF8675', bg: 'rgba(224,90,71,0.2)' },
  clue_found: { label: '发现线索', color: '#8EE0D8', bg: 'rgba(75,163,155,0.18)' },
  ending: { label: '终局落定', color: '#F5D896', bg: 'rgba(212,163,89,0.22)' },
  turning_point: { label: '局势转折', color: '#CFC5FF', bg: 'rgba(139,127,214,0.18)' },
  rumor_outbreak: { label: '流言发酵', color: '#FFAC9A', bg: 'rgba(224,90,71,0.15)' },
  crisis: { label: '危机爆发', color: '#FF9282', bg: 'rgba(224,90,71,0.18)' },
};

const PROMISE_STATUS_STYLE: Record<
  PlayerPromiseStatus,
  { label: string; color: string; bg: string; border: string }
> = {
  active: {
    label: '待兑现',
    color: '#8EE6DC',
    bg: 'rgba(75, 163, 155, 0.16)',
    border: 'rgba(75, 163, 155, 0.45)',
  },
  kept: {
    label: '已兑现',
    color: '#F5D892',
    bg: 'rgba(212, 163, 89, 0.18)',
    border: 'rgba(232, 190, 118, 0.48)',
  },
  contradicted: {
    label: '口风矛盾',
    color: '#FFC078',
    bg: 'rgba(232, 146, 79, 0.18)',
    border: 'rgba(232, 146, 79, 0.5)',
  },
  exposed: {
    label: '当堂反噬',
    color: '#FF9687',
    bg: 'rgba(224, 90, 71, 0.22)',
    border: 'rgba(224, 90, 71, 0.6)',
  },
};

const INTEL_RELIABILITY_LABEL: Record<EpistemicIntelReliability, string> = {
  witnessed: '亲眼目击',
  rumor: '街巷风声',
  intercepted: '截获密报',
  distorted: '失真驿报',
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

function getRelationToPlayer(
  world: WorldState,
  npc: NpcAgent,
  playedNpcId?: string
): { label: string; story?: string; tone: 'ally' | 'rival' | 'complex' } {
  if (playedNpcId) {
    const playedNpc = world.npcs.find((n) => n.id === playedNpcId);
    const directBond = npc.bonds?.find((b) => b.targetId === playedNpcId);
    if (directBond) {
      return {
        label: `与你：${directBond.relationTag}`,
        story: directBond.story,
        tone: directBond.sentiment,
      };
    }
    const reverseBond = playedNpc?.bonds?.find((b) => b.targetId === npc.id);
    if (reverseBond) {
      return {
        label: `与你：${reverseBond.relationTag}`,
        story: reverseBond.story,
        tone: reverseBond.sentiment,
      };
    }
    const score = Math.round(npc.relationships[playedNpcId] ?? 0);
    if (score >= 30) return { label: '与你：信任度较高', tone: 'ally' };
    if (score >= 12) return { label: '与你：偏向合作', tone: 'ally' };
    if (score <= -30) return { label: '与你：关系紧张对立', tone: 'rival' };
    if (score <= -12) return { label: '与你：心存戒备', tone: 'rival' };
    return { label: '与你：立场微妙 · 可试探', tone: 'complex' };
  }

  const topBond = npc.bonds?.[0];
  if (topBond) {
    const other = world.npcs.find((n) => n.id === topBond.targetId);
    const otherName = topBond.targetName || other?.name;
    return {
      label: otherName ? `与 ${otherName}：${topBond.relationTag}` : topBond.relationTag,
      story: topBond.story,
      tone: topBond.sentiment,
    };
  }
  const fac = world.factions.find((f) => f.id === npc.factionId);
  return {
    label: fac ? `阵营：${fac.name}` : '独立角色',
    tone: 'complex',
  };
}

function isRealExternalEngine(engineUsed?: string): boolean {
  return engineUsed === 'system2_acp' || engineUsed === 'system2_llm';
}

function isFallbackWarningReason(reason?: string): boolean {
  if (!reason) return false;
  return /超时|失败|fallback|timeout|error|断开|异常|不可用|降级|未响应|重试|拒绝|中断/i.test(reason);
}

function formatActDividerLabel(tick: number, clockLabel: string, matchedBeat?: TurnBeat): string {
  if (tick === 0) return `序幕 · ${clockLabel}`;
  if (matchedBeat?.actTitle) {
    if (matchedBeat.actTitle.includes(`第 ${tick} 幕`) || matchedBeat.actTitle.includes(`第${tick}幕`)) {
      return matchedBeat.actTitle;
    }
    return `第 ${tick} 幕 · ${matchedBeat.actTitle}`;
  }
  return `第 ${tick} 幕 · ${clockLabel}`;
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
  onGroupSpeak,
  onInvestigateClue,
  onForkBranch,
  onSwitchBranch,
  onOpenEndingCodex,
  onOpenPoster,
  onOpenStoryBriefing,
  onReopenDilemma,
  onOpenFogReveal,
  onOpenHotSeat,
  onHotSeatNextTurn,
  hotSeatBusy = false,
}) => {
  const [rightTab, setRightTab] = useState<RightTab>('chat');
  const [chatMode, setChatMode] = useState<'single' | 'group'>('single');
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [groupInput, setGroupInput] = useState('');
  const [sendingGroup, setSendingGroup] = useState(false);
  const [pendingGroupTurn, setPendingGroupTurn] = useState<{
    targetNpcIds: string[];
    targetNpcNames: string[];
    playerText: string;
    tick: number;
    startedAt: number;
  } | null>(null);
  const [groupElapsedSec, setGroupElapsedSec] = useState(0);
  const [lastFailedGroup, setLastFailedGroup] = useState<{
    targetNpcIds: string[];
    text: string;
    error: string;
  } | null>(null);
  const [groupThoughtOverrides, setGroupThoughtOverrides] = useState<Record<string, boolean>>({});
  const [hasUnreadFeed, setHasUnreadFeed] = useState(false);
  const [showCardsPopover, setShowCardsPopover] = useState(false);
  const [revealedSubtexts, setRevealedSubtexts] = useState<Record<string, boolean>>({});
  const [monologueOverrides, setMonologueOverrides] = useState<Record<string, boolean>>({});

  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [pendingTurn, setPendingTurn] = useState<PendingTurnState | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [lastFailedChat, setLastFailedChat] = useState<{
    npcId: string;
    text: string;
    error: string;
  } | null>(null);
  const [turnEnrichments, setTurnEnrichments] = useState<
    Record<
      string,
      {
        attitudeNote?: string;
        innerThought?: string;
        discoveredClueTitle?: string;
        isDeceptive?: boolean;
      }
    >
  >({});
  const [fallbackTurnByNpc, setFallbackTurnByNpc] = useState<
    Record<string, { expectedIndex: number; turn: ChatTurnEntry }>
  >({});

  const [actedInTick, setActedInTick] = useState<number | null>(null);
  const [lastActionRipple, setLastActionRipple] = useState<{
    tick: number;
    summary: string;
  } | null>(null);
  const [investigating, setInvestigating] = useState(false);
  const [forking, setForking] = useState(false);
  const [promiseDrawerOpen, setPromiseDrawerOpen] = useState(false);
  const [fogIntelOpen, setFogIntelOpen] = useState(false);
  const [dismissedExposureId, setDismissedExposureId] = useState<string | null>(null);

  const feedScrollRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const groupScrollRef = useRef<HTMLDivElement>(null);
  const lastWorldIdRef = useRef<string>(world.worldId);
  const lastSeenFeedTickRef = useRef<number>(world.environment.tick);
  const prevSelectedNpcIdRef = useRef<string | null>(selectedNpcId);

  // Unified helper: clicking any NPC anywhere selects them AND switches to Tab 1 Single Chat
  const handleSelectNpcAndChat = (npcId: string | null) => {
    onSelectNpc(npcId);
    if (npcId) {
      setChatMode('single');
      setRightTab('chat');
    }
  };

  // Reset transient UI state when switching to a brand-new world
  useEffect(() => {
    if (lastWorldIdRef.current !== world.worldId) {
      lastWorldIdRef.current = world.worldId;
      lastSeenFeedTickRef.current = world.environment.tick;
      setHasUnreadFeed(false);
      setRevealedSubtexts({});
      setMonologueOverrides({});
      setGroupThoughtOverrides({});
      setShowCardsPopover(false);
      setChatInput('');
      setGroupInput('');
      setPendingTurn(null);
      setPendingGroupTurn(null);
      setLastFailedChat(null);
      setLastFailedGroup(null);
      setTurnEnrichments({});
      setFallbackTurnByNpc({});
      setActedInTick(null);
      setLastActionRipple(null);
      setChatMode('single');
      setSelectedGroupIds([]);
      setRightTab('chat');
      setPromiseDrawerOpen(false);
      setFogIntelOpen(false);
      setDismissedExposureId(null);
    }
  }, [world.worldId, world.environment.tick]);

  // Automatically switch to Tab 1 Chat whenever external selection changes to an NPC
  useEffect(() => {
    if (selectedNpcId && selectedNpcId !== prevSelectedNpcIdRef.current) {
      setChatMode('single');
      setRightTab('chat');
    }
    prevSelectedNpcIdRef.current = selectedNpcId;
  }, [selectedNpcId]);

  // Show unread dot on Tab 2 ("📰 全场动态") whenever tick advances while not viewing Feed
  useEffect(() => {
    if (world.environment.tick > lastSeenFeedTickRef.current) {
      if (rightTab === 'feed') {
        lastSeenFeedTickRef.current = world.environment.tick;
        setHasUnreadFeed(false);
      } else {
        setHasUnreadFeed(true);
      }
    }
  }, [world.environment.tick, rightTab]);

  // Clear unread dot when user opens Tab 2
  useEffect(() => {
    if (rightTab === 'feed') {
      lastSeenFeedTickRef.current = world.environment.tick;
      setHasUnreadFeed(false);
      if (feedScrollRef.current) {
        feedScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [rightTab, world.environment.tick]);

  // Live elapsed-seconds ticker while waiting for LLM / dialogue response
  useEffect(() => {
    if (!sendingChat || !pendingTurn) {
      setElapsedSec(0);
      return;
    }
    setElapsedSec(Math.max(0, Math.floor((Date.now() - pendingTurn.startedAt) / 1000)));
    const timer = window.setInterval(() => {
      setElapsedSec(Math.max(1, Math.floor((Date.now() - pendingTurn.startedAt) / 1000)));
    }, 500);
    return () => window.clearInterval(timer);
  }, [sendingChat, pendingTurn]);

  // Live elapsed-seconds ticker while waiting for multi-NPC group confrontation
  useEffect(() => {
    if (!sendingGroup || !pendingGroupTurn) {
      setGroupElapsedSec(0);
      return;
    }
    setGroupElapsedSec(Math.max(0, Math.floor((Date.now() - pendingGroupTurn.startedAt) / 1000)));
    const timer = window.setInterval(() => {
      setGroupElapsedSec(Math.max(1, Math.floor((Date.now() - pendingGroupTurn.startedAt) / 1000)));
    }, 500);
    return () => window.clearInterval(timer);
  }, [sendingGroup, pendingGroupTurn]);

  const guide = useMemo(
    () => getScenarioGuide(world.scenarioId, world.title),
    [world.scenarioId, world.title]
  );

  const persona = world.playerPersona || null;
  const playedNpcId = persona?.mode === 'role' ? persona.npcId : undefined;
  const latestBeat = world.latestTurnBeat || null;
  const turnBeats = world.turnBeats || [];
  const fogActive = isFogOfWarActive(world);
  const activeDomainPack = getDomainLawPack(world.domainPackId);
  const playerPromises = world.playerPromises || [];
  const hypocrisyExposures = world.hypocrisyExposures || [];
  const latestExposure = hypocrisyExposures.length > 0 ? hypocrisyExposures[hypocrisyExposures.length - 1] : null;
  const epistemicIntelLog = world.epistemicIntelLog || [];
  const hotSeatPlayers = world.hotSeatPlayers && world.hotSeatPlayers.length >= 2 ? world.hotSeatPlayers : null;
  const activeSeatIndex = hotSeatPlayers
    ? Math.min(Math.max(0, world.activeSeatIndex ?? 0), hotSeatPlayers.length - 1)
    : 0;
  const activeSeat = hotSeatPlayers ? hotSeatPlayers[activeSeatIndex] : null;
  const nextSeat = hotSeatPlayers
    ? hotSeatPlayers[(activeSeatIndex + 1) % hotSeatPlayers.length]
    : null;
  const exposedPromiseCount = playerPromises.filter(
    (p) => p.status === 'exposed' || p.status === 'contradicted'
  ).length;
  const showHypocrisyCard = Boolean(latestExposure && dismissedExposureId !== latestExposure.id);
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
  const playedNpc = playedNpcId ? npcById.get(playedNpcId) || null : null;
  const talkableNpcs = useMemo(
    () => world.npcs.filter((n) => n.id !== playedNpcId),
    [world.npcs, playedNpcId]
  );
  const groupDialogues = world.groupDialogues || [];
  const talkableNpcKey = useMemo(
    () => talkableNpcs.map((n) => n.id).join(','),
    [talkableNpcs]
  );

  // Keep selectedGroupIds valid (never includes playedNpcId) and pre-select 3 default characters in group mode
  useEffect(() => {
    const validIds = new Set(talkableNpcs.map((n) => n.id));
    setSelectedGroupIds((prev) => {
      const cleaned = prev.filter((id) => validIds.has(id));
      if (cleaned.length >= 2) {
        return cleaned.length === prev.length ? prev : cleaned;
      }
      if (chatMode === 'group') {
        const ordered = selectedNpcId && validIds.has(selectedNpcId)
          ? [selectedNpcId, ...talkableNpcs.map((n) => n.id).filter((id) => id !== selectedNpcId)]
          : talkableNpcs.map((n) => n.id);
        return ordered.slice(0, Math.min(3, ordered.length));
      }
      return cleaned;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talkableNpcKey, chatMode]);

  // Auto-scroll group chat history to bottom whenever a new roundtable turn starts or finishes
  useEffect(() => {
    if (rightTab !== 'chat' || chatMode !== 'group') return;
    const el = groupScrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [rightTab, chatMode, groupDialogues.length, sendingGroup]);

  // Quick reply chips for current scenario (max 3 crisp buttons)
  const quickReplies: QuickReplyChip[] = useMemo(() => {
    const raw =
      guide.quickReplies && guide.quickReplies.length > 0
        ? guide.quickReplies
        : FALLBACK_QUICK_REPLIES;
    return raw.slice(0, 3);
  }, [guide]);

  // Full multi-turn conversation history for the selected NPC (oldest -> newest)
  const chatTurns: ChatTurnEntry[] = useMemo(() => {
    if (!selectedNpc || isSelectedSelf) return [];
    const rawHistory = (selectedNpc.playerConversationHistory || []) as ChatTurnEntry[];
    const merged: ChatTurnEntry[] = rawHistory.map((item, idx) => {
      const enrich = turnEnrichments[`${selectedNpc.id}:${idx}`];
      return {
        ...item,
        innerMonologue: item.innerMonologue || enrich?.innerThought,
        discoveredClueTitle: item.discoveredClueTitle || enrich?.discoveredClueTitle,
        isDeceptive: item.isDeceptive ?? enrich?.isDeceptive,
        attitudeNote: enrich?.attitudeNote,
      };
    });
    const fallback = fallbackTurnByNpc[selectedNpc.id];
    if (fallback && merged.length <= fallback.expectedIndex) {
      merged.push(fallback.turn);
    }
    return merged;
  }, [selectedNpc, isSelectedSelf, turnEnrichments, fallbackTurnByNpc]);

  const isSendingForSelected = Boolean(
    sendingChat && pendingTurn && selectedNpc && pendingTurn.npcId === selectedNpc.id
  );

  // Auto-scroll multi-turn chat history to bottom whenever new turns or live streaming arrive
  useEffect(() => {
    if (rightTab !== 'chat' || !selectedNpc || isSelectedSelf) return;
    const el = chatScrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [
    rightTab,
    selectedNpc?.id,
    isSelectedSelf,
    chatTurns.length,
    isSendingForSelected,
    liveThoughtToast?.text,
  ]);

  // Build clean Public World Evolution Feed grouped by Act (newest act first, ZERO private 1-on-1 chat spam)
  const dramaActGroups = useMemo(() => {
    const entries: DramaFeedEntry[] = [];
    const normalizeForDedup = (s: string) =>
      s.replace(/[\s“”"'「」『』【】《》：:]/g, '');

    const recentConfrontations = (world.confrontations || []).slice(-12);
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

    for (const post of world.posts.slice(0, 48)) {
      // Strictly exclude raw private 1-on-1 player_voice chat clutter from Public Feed
      if (post.channel === 'player_voice') continue;
      if (/^对[^：:]{1,12}说[：:]/.test(post.content.trim())) continue;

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

    // Only public world evolution events (explicitly excludes player_action & private dialogue)
    const featuredKinds = new Set([
      'dilemma',
      'intervention',
      'breaking_point',
      'clue_found',
      'ending',
      'turning_point',
      'rumor_outbreak',
      'crisis',
    ]);
    for (const ev of world.events.slice(-32)) {
      if (!featuredKinds.has(ev.kind)) continue;
      if (ev.kind === 'intervention' && /私聊|一对一|交谈/.test(ev.title)) continue;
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
      items.sort((a, b) => {
        const prio = (e: DramaFeedEntry) => {
          if (e.kind === 'confrontation') return 0;
          if (e.kind === 'event' && (e.event.kind === 'breaking_point' || e.event.kind === 'dilemma')) return 1;
          if (e.kind === 'event') return 2;
          return 3;
        };
        return prio(a) - prio(b);
      });
      const matchedBeat = beatByTick.get(tick);
      const fallbackClock = items[0]?.clockLabel || world.environment.clockLabel;
      return {
        tick,
        actLabel: formatActDividerLabel(tick, fallbackClock, matchedBeat),
        items: items.slice(0, 10),
      };
    });
  }, [world.posts, world.confrontations, world.events, turnBeats, world.environment.clockLabel]);

  const handleSendDialogue = async (rawText: string) => {
    if (!selectedNpc || isSelectedSelf || !rawText.trim() || sendingChat) return;
    const text = rawText.trim();
    const targetId = selectedNpc.id;
    const targetName = selectedNpc.name;
    const currentTick = world.environment.tick;
    const prevLen = selectedNpc.playerConversationHistory?.length || 0;

    setChatInput('');
    setLastFailedChat(null);
    setSendingChat(true);
    setPendingTurn({
      npcId: targetId,
      tick: currentTick,
      playerText: text,
      startedAt: Date.now(),
      initialToastText:
        liveThoughtToast && liveThoughtToast.npcName === targetName ? liveThoughtToast.text : '',
    });

    try {
      const res = await onSpeakToNpc(targetId, text);
      setActedInTick(currentTick);
      setLastActionRipple({
        tick: currentTick,
        summary: `你刚与 ${targetName} 交锋已写入本幕记忆`,
      });
      if (res) {
        setTurnEnrichments((prev) => ({
          ...prev,
          [`${targetId}:${prevLen}`]: {
            attitudeNote: res.attitudeNote,
            innerThought: res.innerThought,
            discoveredClueTitle: res.discoveredClueTitle,
            isDeceptive: res.isDeceptive,
          },
        }));
        setFallbackTurnByNpc((prev) => ({
          ...prev,
          [targetId]: {
            expectedIndex: prevLen,
            turn: {
              tick: currentTick,
              playerText: text,
              npcReply: res.reply,
              innerMonologue: res.innerThought,
              isDeceptive: res.isDeceptive,
              discoveredClueTitle: res.discoveredClueTitle,
              attitudeNote: res.attitudeNote,
            },
          },
        }));
      }
    } catch (err) {
      setLastFailedChat({
        npcId: targetId,
        text,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setPendingTurn(null);
      setSendingChat(false);
    }
  };

  const handleToggleGroupParticipant = (npcId: string) => {
    setSelectedGroupIds((prev) => {
      if (prev.includes(npcId)) {
        return prev.filter((id) => id !== npcId);
      }
      if (prev.length >= 5 && talkableNpcs.length > 5) {
        return [...prev.slice(1), npcId];
      }
      return [...prev, npcId];
    });
  };

  const allGroupLimit = Math.min(6, talkableNpcs.length);
  const isAllGroupSelected =
    allGroupLimit >= 2 &&
    selectedGroupIds.length >= allGroupLimit;

  const handleSelectAllGroup = () => {
    if (isAllGroupSelected) {
      setSelectedGroupIds(talkableNpcs.slice(0, Math.min(2, talkableNpcs.length)).map((n) => n.id));
    } else {
      setSelectedGroupIds(talkableNpcs.slice(0, allGroupLimit).map((n) => n.id));
    }
  };

  const handleSendGroupDialogue = async (rawText: string, overrideIds?: string[]) => {
    const targetIds = (overrideIds || selectedGroupIds).filter(
      (id) => id !== playedNpcId && npcById.has(id)
    );
    if (targetIds.length < 2 || !rawText.trim() || sendingGroup) return;
    const text = rawText.trim();
    const targetNames = targetIds
      .map((id) => npcById.get(id)?.name || id)
      .filter(Boolean);
    const currentTick = world.environment.tick;

    setGroupInput('');
    setLastFailedGroup(null);
    setSendingGroup(true);
    setPendingGroupTurn({
      targetNpcIds: targetIds,
      targetNpcNames: targetNames,
      playerText: text,
      tick: currentTick,
      startedAt: Date.now(),
    });

    try {
      await onGroupSpeak(targetIds, text);
      setActedInTick(currentTick);
      setLastActionRipple({
        tick: currentTick,
        summary: `你刚拉 ${targetNames.join('、')} 完成了 ${targetNames.length} 人当面对质`,
      });
    } catch (err) {
      setLastFailedGroup({
        targetNpcIds: targetIds,
        text,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setPendingGroupTurn(null);
      setSendingGroup(false);
    }
  };

  const handlePlayCard = async (cardId: string, cardTitle: string) => {
    setShowCardsPopover(false);
    await onIntervene({ kind: 'fate_card', cardId });
    setActedInTick(world.environment.tick);
    setLastActionRipple({
      tick: world.environment.tick,
      summary: `已打出剧情牌《${cardTitle}》`,
    });
  };

  const handleInvestigate = async () => {
    if (investigating) return;
    setInvestigating(true);
    try {
      await onInvestigateClue(selectedZoneId || world.player.zoneId);
      setActedInTick(world.environment.tick);
      setLastActionRipple({
        tick: world.environment.tick,
        summary: '已完成现场暗访搜证',
      });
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
        `在第 ${world.environment.tick} 幕分裂另一条结局线`
      );
    } finally {
      setForking(false);
    }
  };

  const topFateCards = world.fateCards;
  const clues = world.clues || [];
  const budget = world.fateBudget;
  const mySpeakerLabel =
    persona?.mode === 'role' ? persona.roleName : '幕后导演';

  // Detect whether player has interacted (chatted / group-spoken / played card / investigated) during the current tick
  const chattedThisTick = useMemo(
    () =>
      world.npcs.some((n) =>
        (n.playerConversationHistory || []).some((t) => t.tick === world.environment.tick)
      ) || groupDialogues.some((g) => g.tick === world.environment.tick),
    [world.npcs, groupDialogues, world.environment.tick]
  );
  const hasActedThisTick = chattedThisTick || actedInTick === world.environment.tick;
  const activeRippleForTick =
    lastActionRipple && lastActionRipple.tick === world.environment.tick ? lastActionRipple : null;

  // Dynamic 1-line contextual director suggestion bar (adapts to act, clues, chat, dilemma)
  const contextualActHint = useMemo(() => {
    const tick = world.environment.tick;
    const maxTicks = world.environment.maxTicks || 8;
    if (world.status === 'completed') {
      return {
        text: '本局已收官 — 点右上角「📊 复盘」看完整趋势与结局，或一键生成电影级分享海报 / 分裂平行世界线！',
        ctaLabel: '查看完整复盘',
        onCta: onOpenEndingCodex,
      };
    }
    if (world.activeDilemma) {
      return {
        text: `危机抉择《${world.activeDilemma.title}》正在等待你拍板 — 可先拉当事人当面对质摸底，再做最终决断！`,
        ctaLabel: '去拍板',
        onCta: onReopenDilemma,
      };
    }
    if (hasActedThisTick) {
      if (clues.length > 0 && groupDialogues.length === 0 && talkableNpcs.length >= 2) {
        return {
          text: `本幕已落子且手握 ${clues.length} 条线索 — 试试切到「🔥 多人对质」把关键人物拉上同一张桌摊牌，或直接推进第 ${tick + 1} 幕！`,
          ctaLabel: '拉人对质',
          onCta: () => {
            setRightTab('chat');
            setChatMode('group');
          },
        };
      }
      return {
        text: `本幕行动已写入因果链 — 可继续试探其他角色，或点下方「推进第 ${tick + 1} 幕」看全员如何接招！`,
        ctaLabel: undefined,
        onCta: undefined,
      };
    }

    const actHints = guide.actHints;
    const stageIdx =
      tick <= 1 ? 0 : tick <= 3 ? 1 : tick < Math.max(5, maxTicks - 1) ? 2 : 3;
    if (actHints && actHints.length > 0) {
      const picked = actHints[Math.min(stageIdx, actHints.length - 1)];
      if (picked) {
        return {
          text: picked,
          ctaLabel:
            stageIdx >= 1 && groupDialogues.length === 0 && talkableNpcs.length >= 2
              ? '试多人对质'
              : undefined,
          onCta:
            stageIdx >= 1 && groupDialogues.length === 0 && talkableNpcs.length >= 2
              ? () => {
                  setRightTab('chat');
                  setChatMode('group');
                }
              : undefined,
        };
      }
    }

    if (tick === 0) {
      return {
        text: guide.firstMoveTip || '开局先在右侧挑一位关键人物私聊摸底，或直接推进第 1 幕引爆第一波变故！',
        ctaLabel: undefined,
        onCta: undefined,
      };
    }
    if (tick <= 2) {
      return {
        text:
          clues.length === 0
            ? '前两幕是搜集情报的黄金窗口 — 分别找不同阵营套话，或点「⚡ 出招 / 搜证」先握住实锤！'
            : `已握有《${clues[clues.length - 1].title}》— 去找涉事人物正面试探，看看谁先露马脚！`,
        ctaLabel: undefined,
        onCta: undefined,
      };
    }
    if (tick < maxTicks - 1) {
      return {
        text: '中盘博弈白热化 — 强烈建议试试「🔥 多人对质」，把两三个利益冲突的人拉到一起当面拆台！',
        ctaLabel: '拉人对质',
        onCta: () => {
          setRightTab('chat');
          setChatMode('group');
        },
      };
    }
    return {
      text: `最后 ${Math.max(1, maxTicks - tick)} 幕决胜阶段！亮出底牌、稳住关键人物立场，锁定你想要的大结局！`,
      ctaLabel: undefined,
      onCta: undefined,
    };
  }, [
    world.environment.tick,
    world.environment.maxTicks,
    world.status,
    world.activeDilemma,
    hasActedThisTick,
    clues,
    groupDialogues.length,
    talkableNpcs.length,
    guide.actHints,
    guide.firstMoveTip,
    onOpenEndingCodex,
    onReopenDilemma,
  ]);

  const beatDeltaPills = latestBeat ? formatVitalDeltaPills(latestBeat.vitalDeltas) : [];
  const selectedRelation =
    selectedNpc && !isSelectedSelf
      ? getRelationToPlayer(world, selectedNpc, playedNpcId)
      : null;
  const selectedZone = selectedNpc ? zoneById.get(selectedNpc.zoneId) : undefined;
  const selectedFaction = selectedNpc ? factionById.get(selectedNpc.factionId) : undefined;
  const selectedMoodSpec = selectedNpc
    ? MOOD_VISUALS[selectedNpc.dominantMood] || MOOD_VISUALS.calm
    : MOOD_VISUALS.calm;

  const liveStreamTextForSelected =
    isSendingForSelected &&
    pendingTurn &&
    liveThoughtToast &&
    selectedNpc &&
    liveThoughtToast.npcName === selectedNpc.name &&
    liveThoughtToast.text &&
    liveThoughtToast.text !== pendingTurn.initialToastText
      ? liveThoughtToast.text
      : '';

  return (
    <main className="story-stage-layout" data-testid="story-stage-view">
      {/* ====================================================================
          LEFT COLUMN (58%): Turn Beat Card + 2.5D Theater + Clean Action Dock
          ==================================================================== */}
      <section
        className="story-left-stage"
        style={{
          gap: showHypocrisyCard || Boolean(hotSeatPlayers) ? 6 : 8,
          padding: '9px 12px 10px 14px',
        }}
      >
        {/* A0. V4 #5 Hot-Seat Multi-Human Seat Bar (Only when 2+ human seats active) */}
        {hotSeatPlayers && activeSeat && (
          <div
            data-testid="hotseat-seat-bar"
            style={{
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '6px 11px',
              borderRadius: 10,
              background:
                'linear-gradient(120deg, rgba(22, 42, 46, 0.94), rgba(24, 28, 42, 0.95) 60%, rgba(44, 34, 20, 0.92))',
              border: `1px solid ${activeSeat.accentColor || '#4BA39B'}88`,
              boxShadow: '0 6px 18px rgba(0, 0, 0, 0.3)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
              <span
                className="pill mono"
                style={{
                  fontSize: 10.5,
                  padding: '2px 8px',
                  borderColor: `${activeSeat.accentColor || '#4BA39B'}99`,
                  background: `${activeSeat.accentColor || '#4BA39B'}24`,
                  color: '#FAF3E3',
                  fontWeight: 800,
                }}
              >
                <Users size={11} />
                席位 {activeSeatIndex + 1}/{hotSeatPlayers.length}
              </span>
              <span
                style={{
                  fontSize: 12.2,
                  fontWeight: 700,
                  color: '#FAF3E3',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                当前执子：{activeSeat.seatName} · {activeSeat.roleName}
              </span>
              {activeSeat.title && (
                <span style={{ fontSize: 11, color: '#A5B4C9', whiteSpace: 'nowrap' }}>
                  （{activeSeat.title}）
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              {onOpenHotSeat && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={onOpenHotSeat}
                  style={{ padding: '3px 7px', fontSize: 10.8, color: '#B8C6DA' }}
                >
                  管理席位
                </button>
              )}
              {onHotSeatNextTurn && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={hotSeatBusy}
                  onClick={() => void onHotSeatNextTurn()}
                  data-testid="hotseat-next-turn-btn"
                  title={nextSeat ? `交棒给 ${nextSeat.seatName} · ${nextSeat.roleName}（将拉起防窥幕布）` : '交棒给下一位玩家'}
                  style={{ padding: '4px 10px', fontSize: 11.2, fontWeight: 800 }}
                >
                  {hotSeatBusy ? <Loader2 size={11} className="story-spin" /> : null}
                  换下一位玩家 →
                </button>
              )}
            </div>
          </div>
        )}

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
                    fontSize: 12.8,
                    fontWeight: 600,
                    color: '#F3EBDC',
                    lineHeight: 1.45,
                  }}
                >
                  {hasActedThisTick
                    ? `✓ ${activeRippleForTick?.summary || '你已先手落子'} — 可继续找别人聊，或按下方「推进第 1 幕 · 看连锁反应」看全员接招！`
                    : '序幕已开 · 先在右侧选人私聊套话或打一张剧情牌，再点下方「推进第 1 幕」看你的行动引爆连锁反应！'}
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
                fontSize: 14.5,
                fontWeight: 800,
                color: '#FAF3E3',
                lineHeight: 1.38,
              }}
            >
              {latestBeat.headline}
            </div>

            {/* Causal Bridge From Previous Act */}
            {latestBeat.bridgeFromPrevAct && (
              <div className="turn-beat-bridge" data-testid="turn-beat-bridge">
                <Link2 size={12} color="#8EE6DC" style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  <strong style={{ color: '#F3D28B' }}>因果承接：</strong>
                  {latestBeat.bridgeFromPrevAct}
                </span>
              </div>
            )}

            {/* Top 2 Punchy Causal Change Bullets (clean vertical rhythm for lush canvas space) */}
            {latestBeat.changes.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {latestBeat.changes.slice(0, 2).map((ch, idx) => {
                  const toneStyle = CHANGE_TONE_STYLE[ch.tone] || CHANGE_TONE_STYLE.drama;
                  const matchedActor = world.npcs.find((n) => n.name === ch.actorName);
                  return (
                    <div
                      key={`${latestBeat.tick}_chg_${idx}`}
                      onClick={() => {
                        if (matchedActor) handleSelectNpcAndChat(matchedActor.id);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: 7,
                        fontSize: 12,
                        color: '#E5DCCB',
                        lineHeight: 1.45,
                        cursor: matchedActor ? 'pointer' : 'default',
                      }}
                      title={matchedActor ? `点击与 ${matchedActor.name} 一对一对话` : undefined}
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

            {/* 1-Line Vivid Sandbox Loop Feedback Cue when Player Acted in Current Tick */}
            {hasActedThisTick && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  paddingTop: 5,
                  borderTop: '1px dashed rgba(75, 163, 155, 0.3)',
                  fontSize: 11.5,
                  color: '#9BE8E0',
                  lineHeight: 1.4,
                }}
              >
                <span className="story-cta-ripple-dot" />
                <span>
                  {activeRippleForTick?.summary || '你本幕的私聊与干预已生效'} — 可继续找其他人试探，或点下方「推进第{' '}
                  {world.environment.tick + 1} 幕 · 看连锁反应」看全员如何接招！
                </span>
              </div>
            )}
          </div>
        )}

        {/* A1.5. Generic Hard Institutional Ledger Strip (Powered by Domain Law Pack or Scenario Ledger) */}
        {world.scenarioLedger && world.scenarioLedger.length > 0 && (
          <div className="scenario-ledger-strip" data-testid="scenario-ledger-strip">
            <span
              className="scenario-ledger-badge"
              data-testid="domain-pack-ledger-badge"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                ...(activeDomainPack
                  ? {
                      borderColor: `${activeDomainPack.badgeColor}88`,
                      background: `${activeDomainPack.badgeColor}24`,
                      color: '#F8E7C4',
                    }
                  : {}),
              }}
              title={
                activeDomainPack
                  ? `${activeDomainPack.name}（${activeDomainPack.subtitle}）\n${activeDomainPack.summary}\n\n${(world.institutionalRules || activeDomainPack.institutionalRules).join('\n')}`
                  : world.institutionalRules?.join('\n') || '本局制度硬账本'
              }
            >
              <Scale size={11} color={activeDomainPack?.badgeColor || '#E8BE76'} style={{ flexShrink: 0 }} />
              {activeDomainPack
                ? `${activeDomainPack.name}硬账本`
                : world.scenarioId === 'ming_silk_reform'
                  ? '大明财政与官场硬账本'
                  : '领域规律硬账本'}
            </span>
            <div className="scenario-ledger-items">
              {world.scenarioLedger.map((item) => (
                <div
                  key={item.id}
                  className={`scenario-ledger-pill scenario-ledger-pill--${item.tone}`}
                  title={item.hint || `${item.label}：${item.value}${item.targetLabel || item.unit}`}
                  data-testid={`ledger-item-${item.id}`}
                >
                  <span className="scenario-ledger-label">{item.label}</span>
                  <strong className="scenario-ledger-val mono">
                    {item.value}
                    {item.targetLabel || item.unit}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* A1.6. V4 #2 Hypocrisy Exposure Dramatic Alert Card (Compact so Action Dock never clips @ 1440x900) */}
        {showHypocrisyCard && latestExposure && (
          <div
            data-testid="hypocrisy-exposure-card"
            style={{
              flexShrink: 0,
              borderRadius: 10,
              padding: '6px 10px',
              background:
                'linear-gradient(135deg, rgba(78, 17, 22, 0.94) 0%, rgba(36, 17, 24, 0.96) 65%, rgba(44, 30, 16, 0.94) 100%)',
              border: '1px solid rgba(242, 170, 96, 0.72)',
              borderLeft: '4px solid #FF5E47',
              boxShadow: '0 8px 20px rgba(224, 68, 48, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <AlertTriangle size={13} color="#FF9678" style={{ flexShrink: 0 }} />
                <strong className="serif" style={{ fontSize: 12, color: '#FFE0B8' }}>
                  言行反噬！你的前话已被当堂翻出
                </strong>
                <span
                  className="pill mono"
                  style={{
                    fontSize: 9.8,
                    padding: '1px 6px',
                    borderColor: 'rgba(255, 134, 114, 0.65)',
                    background: 'rgba(224, 90, 71, 0.24)',
                    color: '#FFC0B4',
                  }}
                >
                  {latestExposure.exposerNpcName} 拆穿 · 公信力 -{latestExposure.credibilityPenalty}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setDismissedExposureId(latestExposure.id)}
                title="收起本条反噬警报"
                style={{ padding: 1.5, color: '#E6B8A8' }}
              >
                <X size={12.5} />
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 6,
                fontSize: 10.8,
                lineHeight: 1.38,
              }}
            >
              <div
                style={{
                  padding: '4px 7px',
                  borderRadius: 6,
                  background: 'rgba(12, 14, 22, 0.55)',
                  border: '1px solid rgba(232, 190, 118, 0.28)',
                  color: '#EBD9B7',
                }}
                title={latestExposure.earlierPromiseQuote}
              >
                <div style={{ fontSize: 9.8, color: '#E8BE76', fontWeight: 700, marginBottom: 1 }}>
                  前话承诺（对 {latestExposure.earlierAudience}）
                </div>
                <div
                  style={{
                    overflowWrap: 'anywhere',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  “{latestExposure.earlierPromiseQuote}”
                </div>
              </div>
              <div
                style={{
                  padding: '4px 7px',
                  borderRadius: 6,
                  background: 'rgba(12, 14, 22, 0.55)',
                  border: '1px solid rgba(224, 90, 71, 0.4)',
                  color: '#FFD0C7',
                }}
                title={latestExposure.laterContradictionQuote}
              >
                <div style={{ fontSize: 9.8, color: '#FF9888', fontWeight: 700, marginBottom: 1 }}>
                  最新改口（第 {latestExposure.tick} 幕）
                </div>
                <div
                  style={{
                    overflowWrap: 'anywhere',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  “{latestExposure.laterContradictionQuote}”
                </div>
              </div>
            </div>

            <div
              style={{
                fontSize: 11.1,
                color: '#FFF1DC',
                lineHeight: 1.4,
                padding: '4px 8px',
                borderRadius: 6,
                background: 'rgba(224, 90, 71, 0.16)',
                borderLeft: '2.5px solid #F5C26B',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
              title={latestExposure.confrontationLine}
            >
              <strong style={{ color: '#F6D38A' }}>{latestExposure.exposerNpcName} 当堂质问：</strong>
              “{latestExposure.confrontationLine}”
            </div>
          </div>
        )}

        {/* A1.7. Compact Expandable V4 Status Strips: only show Promise Ledger when promises exist, and Fog Intel ONLY when Fog Mode is enabled */}
        {(playerPromises.length > 0 || (Boolean(world.fogOfWarEnabled) && epistemicIntelLog.length > 0)) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {playerPromises.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  data-testid="promise-ledger-bar"
                  onClick={() => setPromiseDrawerOpen((v) => !v)}
                  style={{
                    flex: Boolean(world.fogOfWarEnabled) && epistemicIntelLog.length > 0 ? '1 1 220px' : '1 1 100%',
                    justifyContent: 'space-between',
                    padding: '3.5px 9px',
                    fontSize: 11,
                    borderColor:
                      exposedPromiseCount > 0
                        ? 'rgba(224, 90, 71, 0.55)'
                        : 'rgba(212, 163, 89, 0.42)',
                    background:
                      exposedPromiseCount > 0
                        ? 'rgba(54, 20, 24, 0.85)'
                        : 'rgba(22, 27, 39, 0.88)',
                    color: '#F5E8CE',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                    <ScrollText size={12} color="#E8BE76" style={{ flexShrink: 0 }} />
                    <strong style={{ whiteSpace: 'nowrap' }}>
                      我的言行信用账本（{playerPromises.length} 条承诺）
                    </strong>
                    {exposedPromiseCount > 0 && (
                      <span
                        className="mono"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          fontSize: 9.8,
                          padding: '0.5px 6px',
                          borderRadius: 99,
                          background: 'rgba(224, 90, 71, 0.26)',
                          color: '#FFA89A',
                          border: '1px solid rgba(224, 90, 71, 0.5)',
                        }}
                      >
                        <AlertTriangle size={9.5} />
                        {exposedPromiseCount} 条反噬
                      </span>
                    )}
                  </span>
                  {promiseDrawerOpen ? <ChevronUp size={12.5} /> : <ChevronDown size={12.5} />}
                </button>
              )}

              {Boolean(world.fogOfWarEnabled) && epistemicIntelLog.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  data-testid="fog-intel-strip"
                  onClick={() => setFogIntelOpen((v) => !v)}
                  style={{
                    flex: playerPromises.length > 0 ? '1 1 220px' : '1 1 100%',
                    justifyContent: 'space-between',
                    padding: '3.5px 9px',
                    fontSize: 11,
                    borderColor: 'rgba(156, 139, 240, 0.5)',
                    background: 'rgba(24, 21, 48, 0.9)',
                    color: '#E6E0FF',
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      minWidth: 0,
                      overflow: 'hidden',
                    }}
                  >
                    <EyeOff size={12} color="#C3B4FF" style={{ flexShrink: 0 }} />
                    <strong style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
                      迷雾情报简报（{epistemicIntelLog.length}）
                    </strong>
                    <span
                      style={{
                        color: '#B8B0DF',
                        fontSize: 10.6,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {epistemicIntelLog[epistemicIntelLog.length - 1].publicRumoredVersion}
                    </span>
                  </span>
                  {fogIntelOpen ? <ChevronUp size={12.5} /> : <ChevronDown size={12.5} />}
                </button>
              )}
            </div>

            {/* Expanded Promise Credit Ledger Drawer */}
            {promiseDrawerOpen && playerPromises.length > 0 && (
              <div
                data-testid="promise-ledger-list"
                style={{
                  maxHeight: 132,
                  overflowY: 'auto',
                  borderRadius: 9,
                  padding: '7px 9px',
                  background: 'rgba(13, 18, 28, 0.95)',
                  border: '1px solid rgba(212, 163, 89, 0.36)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}
              >
                {[...playerPromises].reverse().map((pr) => {
                  const st = PROMISE_STATUS_STYLE[pr.status] || PROMISE_STATUS_STYLE.active;
                  return (
                    <div
                      key={pr.id}
                      style={{
                        padding: '5px 8px',
                        borderRadius: 7,
                        background: 'rgba(22, 28, 42, 0.85)',
                        border: `1px solid ${st.border}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2.5,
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
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontSize: 9.8,
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: 99,
                              background: st.bg,
                              color: st.color,
                              border: `1px solid ${st.border}`,
                            }}
                          >
                            {st.label}
                          </span>
                          <strong style={{ fontSize: 11.2, color: '#F5ECDA' }}>
                            对 {pr.audienceNames.join('、') || '众人'} · {pr.topic}
                          </strong>
                        </div>
                        <span className="mono" style={{ fontSize: 9.8, color: '#8A98AF' }}>
                          第 {pr.tick} 幕
                        </span>
                      </div>
                      <div style={{ fontSize: 11.1, color: '#D6DFEE', lineHeight: 1.4 }}>
                        “{pr.quote}”
                      </div>
                      {pr.exposedByNpcName && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 10.3,
                            color: '#FF9F8F',
                          }}
                        >
                          <AlertTriangle size={10} />
                          已被 {pr.exposedByNpcName} 当堂翻出旧账
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Expanded Fog of War Epistemic Intel Briefing (Strictly publicRumoredVersion ONLY while shrouded!) */}
            {fogIntelOpen && epistemicIntelLog.length > 0 && (
              <div
                data-testid="fog-intel-list"
                style={{
                  maxHeight: 132,
                  overflowY: 'auto',
                  borderRadius: 9,
                  padding: '7px 9px',
                  background: 'rgba(17, 15, 36, 0.95)',
                  border: '1px solid rgba(156, 139, 240, 0.45)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 10.6,
                    color: '#C7BEFA',
                  }}
                >
                  <span>
                    {world.fogRevealed
                      ? '迷雾已揭开：可一键打开罗生门对照幕后真相'
                      : '当前仅汇总远地驿报与市井风声（真实内幕已受战争迷雾保护，终局揭晓）'}
                  </span>
                  {world.fogRevealed && onOpenFogReveal && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={onOpenFogReveal}
                      style={{
                        padding: '2px 8px',
                        fontSize: 10.4,
                        borderColor: 'rgba(232, 190, 118, 0.6)',
                        color: '#F5DB9C',
                      }}
                    >
                      打开真相回放 →
                    </button>
                  )}
                </div>
                {[...epistemicIntelLog].reverse().map((intel) => (
                  <div
                    key={intel.id}
                    style={{
                      padding: '5px 8px',
                      borderRadius: 7,
                      background: 'rgba(29, 26, 58, 0.78)',
                      border: '1px solid rgba(156, 139, 240, 0.28)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2.5,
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
                      <strong
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11.2,
                          color: '#EDE7FF',
                        }}
                      >
                        <EyeOff size={11} color="#C3B4FF" />
                        {intel.zoneName} · {intel.headline}
                      </strong>
                      <span
                        className="mono"
                        style={{
                          fontSize: 9.6,
                          padding: '1px 6px',
                          borderRadius: 99,
                          background: 'rgba(139, 127, 214, 0.22)',
                          color: '#CFC5FF',
                        }}
                      >
                        {INTEL_RELIABILITY_LABEL[intel.reliability] || '驿报传闻'} · {intel.clockLabel}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.2, color: '#D3CCF0', lineHeight: 1.42 }}>
                      {intel.publicRumoredVersion}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* A2. Urgent Contextual Cue Bar — ONLY shown when a dilemma is waiting or story is completed (keeps normal stage airy!) */}
        {!showHypocrisyCard && (Boolean(world.activeDilemma) || world.status === 'completed') && (
          <div className="act-director-hint" data-testid="act-director-hint">
            <span className="act-director-hint-badge">本幕行动建议</span>
            <span className="act-director-hint-text" title={contextualActHint.text}>
              {contextualActHint.text}
            </span>
            {contextualActHint.ctaLabel && contextualActHint.onCta && (
              <button
                type="button"
                className="act-director-hint-cta"
                onClick={contextualActHint.onCta}
              >
                {contextualActHint.ctaLabel} →
              </button>
            )}
          </div>
        )}

        {/* B. Spacious 2.5D Interactive Theater Stage (shrinks gracefully so action dock stays inside 1440x900) */}
        <div className="story-canvas-frame" style={{ minHeight: 155 }}>
          <WorldCanvas2D
            world={world}
            selectedNpcId={selectedNpcId}
            selectedZoneId={selectedZoneId}
            liveThoughtToast={liveThoughtToast}
            compactStoryMode={true}
            onSelectNpc={handleSelectNpcAndChat}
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
                    出招 · 精选剧情牌与搜证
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
                  gridTemplateColumns:
                    topFateCards.length <= 3
                      ? `repeat(${Math.max(1, topFateCards.length)}, minmax(0, 1fr))`
                      : 'repeat(auto-fit, minmax(175px, 1fr))',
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
                        onClick={() => void handlePlayCard(card.id, card.title)}
                        style={{ width: '100%', padding: '5px 8px' }}
                      >
                        {cdLeft > 0 ? `冷却 ${cdLeft} 幕` : notEnoughPoints ? '命运点不足' : '打出此牌'}
                      </button>
                    </div>
                  );
                })}
              </div>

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
                <div style={{ fontSize: 11.5, color: '#A6B5C8', minWidth: 0 }}>
                  {clues.length > 0 ? (
                    <>
                      已搜集 <strong style={{ color: '#8EE0D8' }}>{clues.length}</strong> 条线索 · 最新：
                      <span style={{ color: '#F3E8D2' }}>《{clues[clues.length - 1].title}》</span>
                    </>
                  ) : (
                    '在当前场景暗中排查，寻找能扭转局势的关键实证'
                  )}
                </div>
                <button
                  className="btn btn-sm btn-teal"
                  disabled={investigating}
                  onClick={() => void handleInvestigate()}
                  data-testid="story-investigate-btn"
                  style={{ flexShrink: 0 }}
                >
                  {investigating && <Loader2 size={12} className="story-spin" />}
                  🔍 搜证
                </button>
              </div>
            </div>
          )}

          {/* Top Row: Quick Cast Avatar Strip with Chat Count Badges */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
            <span
              style={{
                fontSize: 10.8,
                fontWeight: 600,
                color: '#8E9BB0',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
              title="点头像一对一私聊"
            >
              点人私聊
            </span>
            <div className="story-cast-strip">
              {world.npcs.map((npc) => {
                const isSelf = Boolean(playedNpcId && npc.id === playedNpcId);
                const isSel = selectedNpcId === npc.id;
                const isSpot = spotlightSet.has(npc.id);
                const fac = factionById.get(npc.factionId);
                const chatCount = npc.playerConversationHistory?.length || 0;
                const npcVisibleInFog = !fogActive || isNpcVisibleToPlayer(world, npc);
                return (
                  <button
                    key={npc.id}
                    type="button"
                    className={`story-cast-chip ${isSel ? 'active' : ''} ${isSelf ? 'self' : ''} ${isSpot && npcVisibleInFog ? 'spotlight' : ''}`}
                    onClick={() => handleSelectNpcAndChat(npc.id)}
                    data-testid={`story-cast-chip-${npc.id}`}
                    title={
                      isSelf
                        ? `${npc.name}（你当前扮演的角色）`
                        : fogActive
                          ? `${npc.name}（${npcVisibleInFog ? '同处现场' : '远地（仅靠驿报/传闻）'}）`
                          : chatCount > 0
                            ? `点击查看与 ${npc.name} 的 ${chatCount} 轮对话记录`
                            : `点击与 ${npc.name}（${npc.role}）一对一对话`
                    }
                  >
                    <CharacterPortrait
                      npc={npc}
                      theme={world.theme}
                      factionColor={fac?.color}
                      size="xs"
                      shape="circle"
                      showMoodBadge={false}
                      style={{ width: 24, height: 24, opacity: fogActive && !isSelf && !npcVisibleInFog ? 0.72 : 1 }}
                    />
                    <span style={{ fontSize: 11.5, fontWeight: isSel || isSelf ? 700 : 500 }}>
                      {npc.name}
                    </span>
                    {!isSelf && fogActive && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          color: npcVisibleInFog ? '#8EE6DC' : '#B8ADEC',
                        }}
                        title={npcVisibleInFog ? '同处现场' : '远地（仅靠驿报/传闻）'}
                      >
                        {npcVisibleInFog ? <MapPin size={10} /> : <EyeOff size={10} />}
                      </span>
                    )}
                    {isSelf && (
                      <span
                        style={{
                          fontSize: 9.5,
                          fontWeight: 800,
                          padding: '1px 4px',
                          borderRadius: 99,
                          background: 'linear-gradient(135deg, #F5D68E, #D49E48)',
                          color: '#140E06',
                        }}
                      >
                        你
                      </span>
                    )}
                    {!isSelf && chatCount > 0 && (
                      <span
                        className="story-cast-chat-count mono"
                        data-testid={`cast-chat-count-${npc.id}`}
                        title={`已对话 ${chatCount} 轮`}
                      >
                        💬{chatCount}
                      </span>
                    )}
                    {!isSelf && isSpot && chatCount === 0 && (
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

          {/* Bottom Row: ONLY 2 Unmistakable Actions */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <button
              type="button"
              className={`btn ${showCardsPopover ? 'btn-teal' : ''}`}
              onClick={() => setShowCardsPopover((v) => !v)}
              style={{
                borderColor: showCardsPopover ? '#4BA39B' : 'rgba(212, 163, 89, 0.38)',
                padding: '8px 14px',
              }}
              data-testid="story-cards-toggle-btn"
            >
              ⚡ 出招 / 剧情牌
              {clues.length > 0 && (
                <span
                  className="mono"
                  style={{
                    fontSize: 10,
                    padding: '1px 6px',
                    borderRadius: 99,
                    background: 'rgba(75, 163, 155, 0.2)',
                    color: '#8EE6DC',
                    marginLeft: 2,
                  }}
                >
                  🔍 {clues.length}
                </span>
              )}
            </button>

            {/* BIG GOLD PRIMARY CTA */}
            {world.status === 'completed' ? (
              <button
                type="button"
                className="btn btn-primary story-next-cta"
                onClick={onOpenEndingCodex}
                data-testid="next-act-btn"
              >
                <Trophy size={15} />
                查看大结局
              </button>
            ) : world.activeDilemma ? (
              <button
                type="button"
                className="btn btn-primary story-next-cta"
                onClick={onReopenDilemma}
                data-testid="next-act-btn"
              >
                <AlertTriangle size={15} />
                拍板本幕危机抉择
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
                ) : hasActedThisTick ? (
                  <>
                    <span className="story-cta-ripple-dot story-cta-ripple-dot--dark" />
                    <Play size={14} fill="currentColor" />
                    推进第 {world.environment.tick + 1} 幕 · 看连锁反应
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
          RIGHT COLUMN (42%): 3 Crystal-Clear, Non-Overlapping Views
          Tab 1: 💬 一对一对话 (Full-Height) | Tab 2: 📰 全场动态 | Tab 3: 📜 人物与回溯
          ==================================================================== */}
      <aside className="story-right-feed">
        {/* Clean 3-Tab Header */}
        <div className="story-tab-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'chat'}
            className={`story-tab-pill ${rightTab === 'chat' ? 'active' : ''}`}
            onClick={() => setRightTab('chat')}
            data-testid="story-tab-chat"
          >
            <span className="story-tab-label">
              {chatMode === 'group'
                ? `🔥 多人对质 (${selectedGroupIds.length}人)`
                : `💬 对话 · ${selectedNpc && !isSelectedSelf ? selectedNpc.name : '选人开聊'}`}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'feed'}
            className={`story-tab-pill ${rightTab === 'feed' ? 'active' : ''}`}
            onClick={() => setRightTab('feed')}
            data-testid="story-tab-feed"
          >
            <span className="story-tab-label">📰 全场动态</span>
            {hasUnreadFeed && (
              <span
                className="story-tab-unread-dot"
                data-testid="feed-unread-dot"
                title="有新一幕公开剧情动态"
              />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'timeline'}
            className={`story-tab-pill ${rightTab === 'timeline' ? 'active' : ''}`}
            onClick={() => setRightTab('timeline')}
            data-testid="story-tab-timeline"
          >
            <span className="story-tab-label">📜 走势与复盘</span>
          </button>
        </div>

        {/* ==================================================================
            TAB 1: FULL-HEIGHT 「💬 对话」 (单人私聊 | 🔥 多人对质 / 拉人)
            ================================================================== */}
        {rightTab === 'chat' && (
          <div className="story-chat-panel" data-testid="story-chat-panel">
            {/* Crystal-Clear Mode Switcher Pill Bar */}
            <div className="story-chat-mode-bar" data-testid="chat-mode-switcher">
              <button
                type="button"
                className={`story-chat-mode-pill ${chatMode === 'single' ? 'active' : ''}`}
                onClick={() => setChatMode('single')}
                data-testid="toggle-single-chat-btn"
              >
                <MessageSquare size={12} />
                <span>单人私聊</span>
              </button>
              <button
                type="button"
                className={`story-chat-mode-pill story-chat-mode-pill--group ${chatMode === 'group' ? 'active' : ''}`}
                onClick={() => setChatMode('group')}
                data-testid="toggle-group-chat-btn"
              >
                <Flame size={12} />
                <span>🔥 多人对质 / 拉人</span>
                {groupDialogues.length > 0 && (
                  <span className="mono story-chat-mode-count">{groupDialogues.length}</span>
                )}
              </button>
            </div>

            {chatMode === 'group' ? (
              <div
                style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
                data-testid="group-chat-panel"
              >
                {/* 1. Selectable Participant Avatar Chip Row + 1-Click 全员喊话 */}
                <div className="group-participant-bar" data-testid="group-participant-bar">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <span style={{ fontSize: 11.2, fontWeight: 700, color: '#E8C587' }}>
                      已拉入{' '}
                      <strong className="mono" style={{ color: '#FAF3E3' }}>
                        {selectedGroupIds.length}
                      </strong>{' '}
                      人（勾选 2~5 人同场对质）
                    </span>
                    <button
                      type="button"
                      className={`group-all-chip ${isAllGroupSelected ? 'active' : ''}`}
                      onClick={handleSelectAllGroup}
                      data-testid="group-select-all-btn"
                    >
                      <Users size={11} />
                      {isAllGroupSelected ? '已选全员' : '全员喊话'}
                    </button>
                  </div>

                  <div className="group-participant-chips">
                    {talkableNpcs.map((npc) => {
                      const checked = selectedGroupIds.includes(npc.id);
                      const fac = factionById.get(npc.factionId);
                      return (
                        <button
                          key={npc.id}
                          type="button"
                          className={`group-participant-chip ${checked ? 'selected' : ''}`}
                          onClick={() => handleToggleGroupParticipant(npc.id)}
                          data-testid={`group-chip-${npc.id}`}
                          aria-pressed={checked}
                          title={`${checked ? '取消勾选' : '拉入对质'}：${npc.name}（${npc.role}）`}
                        >
                          <CharacterPortrait
                            npc={npc}
                            theme={world.theme}
                            factionColor={fac?.color}
                            size="xs"
                            shape="circle"
                            showMoodBadge={false}
                            style={{ width: 22, height: 22 }}
                          />
                          {checked && <Check size={11} strokeWidth={3} color="#F5D68E" />}
                          <span style={{ fontSize: 11.6, fontWeight: checked ? 700 : 500 }}>
                            {npc.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Scrollable Multi-Character Group Chat History */}
                <div
                  className="story-chat-thread"
                  ref={groupScrollRef}
                  data-testid="group-chat-history"
                >
                  {groupDialogues.length === 0 && !sendingGroup && (
                    <div className="story-chat-opener" data-testid="group-chat-opener">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#FF9E8D', fontWeight: 700, fontSize: 12.4 }}>
                        <Flame size={14} />
                        圆桌多人对质 · 把关键人物拉上同一张桌
                      </div>
                      <div style={{ fontSize: 12.2, color: '#EAE1CE', lineHeight: 1.58 }}>
                        同时勾选 2~5 位角色（或一键「全员喊话」），你发出的每一句话都会同时激起全场多方反应——他们不只回答你，还会当场互相拆台、反咬或联手施压！
                      </div>
                      <div style={{ fontSize: 11.3, color: '#9BA8BC', lineHeight: 1.5 }}>
                        当前已选中：
                        <strong style={{ color: '#F3D28B' }}>
                          {selectedGroupIds
                            .map((id) => npcById.get(id)?.name)
                            .filter(Boolean)
                            .join('、') || '请先至少勾选 2 位角色'}
                        </strong>
                      </div>
                    </div>
                  )}

                  {groupDialogues.map((entry, entryIdx) => {
                    const isLatestEntry = entryIdx === groupDialogues.length - 1;
                    const realLlm = isRealExternalEngine(entry.engineUsed);
                    const showFallbackWarn =
                      !realLlm && isFallbackWarningReason(entry.fallbackReason);

                    return (
                      <div
                        key={entry.id}
                        className="chat-turn-block group-turn-block"
                        data-testid="group-turn-item"
                      >
                        {/* Right-Aligned Gold Player Message Showing Recipients */}
                        <div className="chat-row-player">
                          <div className="chat-bubble-player">
                            <div className="chat-bubble-meta chat-bubble-meta--player">
                              <span>你（{entry.senderName || mySpeakerLabel}）</span>
                              <span className="mono">第 {entry.tick} 幕</span>
                            </div>
                            <div className="group-recipients-tag">
                              对 {entry.targetNpcNames.join('、')} 当面说道：
                            </div>
                            <div className="chat-bubble-text">{entry.playerText}</div>
                          </div>
                        </div>

                        {/* Ordered Multi-Avatar Reaction Cards */}
                        <div className="group-reactions-stack">
                          {entry.reactions.map((rx, rxIdx) => {
                            const matchedNpc = npcById.get(rx.npcId);
                            const matchedFac = matchedNpc
                              ? factionById.get(matchedNpc.factionId)
                              : undefined;
                            const thoughtKey = `${entry.id}:${rx.npcId}:${rxIdx}`;
                            const thoughtOpen =
                              groupThoughtOverrides[thoughtKey] !== undefined
                                ? groupThoughtOverrides[thoughtKey]
                                : isLatestEntry && rxIdx === 0;
                            const delta = rx.attitudeDelta;

                            return (
                              <div
                                key={thoughtKey}
                                className="group-reaction-card"
                                data-testid={`group-reaction-${rx.npcId}`}
                              >
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
                                  <div
                                    style={{ flexShrink: 0, marginTop: 1, cursor: matchedNpc ? 'pointer' : 'default' }}
                                    onClick={() => {
                                      if (matchedNpc) handleSelectNpcAndChat(matchedNpc.id);
                                    }}
                                    title={matchedNpc ? `点此切换与 ${matchedNpc.name} 私聊` : undefined}
                                  >
                                    {matchedNpc ? (
                                      <CharacterPortrait
                                        npc={matchedNpc}
                                        theme={world.theme}
                                        factionColor={matchedFac?.color}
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
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          fontSize: 12,
                                          fontWeight: 800,
                                          color: '#F3D28B',
                                        }}
                                      >
                                        {rx.npcName.slice(0, 1)}
                                      </div>
                                    )}
                                  </div>

                                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                                    <div
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 6,
                                        flexWrap: 'wrap',
                                      }}
                                    >
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                                        <strong style={{ fontSize: 12.6, color: '#93E5DD' }}>
                                          {rx.npcName}
                                        </strong>
                                        <span style={{ fontSize: 10.6, color: '#8694AC' }}>
                                          {rx.npcRole}
                                        </span>
                                      </div>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                                        {rx.moodShiftNote && (
                                          <span className="chat-impact-chip chat-impact-chip--mood" style={{ fontSize: 10 }}>
                                            {rx.moodShiftNote}
                                          </span>
                                        )}
                                        {typeof delta === 'number' && delta !== 0 && !rx.moodShiftNote && (
                                          <span
                                            className="chat-impact-chip mono"
                                            style={{
                                              fontSize: 10,
                                              background:
                                                delta > 0
                                                  ? 'rgba(75, 163, 155, 0.16)'
                                                  : 'rgba(224, 90, 71, 0.16)',
                                              border: `1px solid ${delta > 0 ? 'rgba(75,163,155,0.45)' : 'rgba(224,90,71,0.45)'}`,
                                              color: delta > 0 ? '#8EE6DC' : '#FF9A8B',
                                            }}
                                          >
                                            态度 {delta > 0 ? `+${delta}` : delta}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    <div className="chat-bubble-text" style={{ fontSize: 12.6 }}>
                                      “{rx.speech.replace(/^[“"「]+|[”"」]+$/g, '')}”
                                    </div>

                                    {rx.innerThought && (
                                      <div>
                                        {fogActive ? (
                                          <span
                                            className="pill"
                                            data-testid="fog-locked-monologue"
                                            style={{
                                              fontSize: 10.4,
                                              padding: '2px 8px',
                                              borderColor: 'rgba(156, 139, 240, 0.42)',
                                              background: 'rgba(139, 127, 214, 0.14)',
                                              color: '#CFC5FF',
                                            }}
                                          >
                                            <Lock size={10} />
                                            迷雾模式已隐藏真实内心（终局可一键揭雾回放）
                                          </span>
                                        ) : (
                                          <>
                                            <button
                                              type="button"
                                              className="chat-monologue-toggle"
                                              onClick={() =>
                                                setGroupThoughtOverrides((prev) => ({
                                                  ...prev,
                                                  [thoughtKey]: !thoughtOpen,
                                                }))
                                              }
                                            >
                                              <span>💭 真实心声</span>
                                              {thoughtOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                                            </button>
                                            {thoughtOpen && (
                                              <div className="chat-monologue-box">{rx.innerThought}</div>
                                            )}
                                          </>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Highlighted 现场化学反应 Clash/Alliance Summary Pill */}
                        {entry.clashSummary && (
                          <div className="group-clash-summary" data-testid="group-clash-summary">
                            <Zap size={13} color="#F5C976" style={{ flexShrink: 0, marginTop: 1 }} />
                            <div>
                              <strong style={{ color: '#F6D78F', marginRight: 5 }}>现场化学反应：</strong>
                              <span>{entry.clashSummary}</span>
                            </div>
                          </div>
                        )}

                        {/* Honest Engine Attribution */}
                        <div className="chat-meta-footer">
                          {realLlm ? (
                            <span
                              className="chat-engine-tag chat-engine-tag--llm mono"
                              data-testid="group-engine-tag"
                            >
                              🟢 真实大模型
                              {entry.latencyMs ? ` · ${(entry.latencyMs / 1000).toFixed(1)}s` : ''}
                            </span>
                          ) : (
                            <span
                              className="chat-engine-tag chat-engine-tag--local mono"
                              data-testid="group-engine-tag"
                            >
                              ⚡ 本地推演
                            </span>
                          )}
                          <span className="mono" style={{ fontSize: 10.2, color: '#7D8BA2' }}>
                            {entry.reactions.length} 人当场接招 · {entry.clockLabel}
                          </span>
                        </div>

                        {showFallbackWarn && (
                          <div className="chat-fallback-warn">
                            <span style={{ flex: 1, minWidth: 0 }}>
                              ⚠️ 大模型暂未响应（{entry.fallbackReason}），本场为本地兜底推演
                            </span>
                            <button
                              type="button"
                              className="chat-retry-btn"
                              disabled={sendingGroup}
                              onClick={() =>
                                void handleSendGroupDialogue(entry.playerText, entry.targetNpcIds)
                              }
                            >
                              <RotateCcw size={11} />
                              重试对质
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Optimistic In-Flight Group Turn with Live Elapsed Timer */}
                  {sendingGroup && pendingGroupTurn && (
                    <div className="chat-turn-block" data-testid="group-turn-pending">
                      <div className="chat-row-player">
                        <div className="chat-bubble-player">
                          <div className="chat-bubble-meta chat-bubble-meta--player">
                            <span>你（{mySpeakerLabel}）</span>
                            <span className="mono">第 {pendingGroupTurn.tick} 幕</span>
                          </div>
                          <div className="group-recipients-tag">
                            对 {pendingGroupTurn.targetNpcNames.join('、')} 当面说道：
                          </div>
                          <div className="chat-bubble-text">{pendingGroupTurn.playerText}</div>
                        </div>
                      </div>

                      <div className="group-reaction-card group-reaction-card--thinking">
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: 12.4,
                            color: '#F4CE82',
                            fontWeight: 700,
                          }}
                        >
                          <Loader2 size={14} className="story-spin" />
                          <span>
                            正在组织 {pendingGroupTurn.targetNpcIds.length} 人当面对质… ({groupElapsedSec}s)
                          </span>
                        </div>
                        <div style={{ fontSize: 11.4, color: '#A5B2C6', marginTop: 4 }}>
                          {pendingGroupTurn.targetNpcNames.join('、')} 正在互相交换眼神并组织反击措辞…
                        </div>
                      </div>
                    </div>
                  )}

                  {lastFailedGroup && (
                    <div className="chat-fallback-warn">
                      <span style={{ flex: 1, minWidth: 0 }}>
                        ⚠️ 对质发起失败：{lastFailedGroup.error}
                      </span>
                      <button
                        type="button"
                        className="chat-retry-btn"
                        disabled={sendingGroup}
                        onClick={() =>
                          void handleSendGroupDialogue(
                            lastFailedGroup.text,
                            lastFailedGroup.targetNpcIds
                          )
                        }
                      >
                        <RotateCcw size={11} />
                        重试对质
                      </button>
                    </div>
                  )}
                </div>

                {/* 3. Anchored Group Footer: 3 Tailor-Made Confrontation Quick-Replies + Input */}
                <div className="story-chat-footer">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {(world.scenarioId === 'ming_silk_reform' ? MING_GROUP_QUICK_REPLIES : GROUP_QUICK_REPLIES).map((chip, idx) => {
                      const namesStr =
                        selectedGroupIds
                          .map((id) => npcById.get(id)?.name)
                          .filter(Boolean)
                          .join('、') || '各位';
                      const resolvedLine = chip.template.replace(/\{names\}/g, namesStr);
                      return (
                        <button
                          key={`grp_qr_${idx}`}
                          type="button"
                          disabled={sendingGroup || selectedGroupIds.length < 2}
                          className={`quick-reply-chip quick-reply-chip--${chip.tone}`}
                          onClick={() => void handleSendGroupDialogue(resolvedLine)}
                          title={resolvedLine}
                          data-testid="group-quick-reply-chip"
                        >
                          <Flame size={10} />
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendGroupDialogue(groupInput);
                    }}
                    style={{ display: 'flex', gap: 7 }}
                  >
                    <input
                      className="input"
                      value={groupInput}
                      onChange={(e) => setGroupInput(e.target.value)}
                      disabled={sendingGroup}
                      placeholder={
                        selectedGroupIds.length < 2
                          ? '请先在上方至少勾选 2 位角色…'
                          : `对 ${selectedGroupIds
                              .map((id) => npcById.get(id)?.name)
                              .filter(Boolean)
                              .slice(0, 3)
                              .join('、')}${selectedGroupIds.length > 3 ? ` 等${selectedGroupIds.length}人` : ''} 当面发难或喊话…`
                      }
                      style={{ padding: '8px 11px', fontSize: 12.6 }}
                      data-testid="group-dialogue-input"
                    />
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={sendingGroup || selectedGroupIds.length < 2 || !groupInput.trim()}
                      style={{ padding: '8px 13px', flexShrink: 0 }}
                      data-testid="group-dialogue-send-btn"
                    >
                      <Send size={13} />
                      对质
                    </button>
                  </form>
                </div>
              </div>
            ) : !selectedNpc || isSelectedSelf ? (
              <div className="story-feed-scroll">
                {/* Compact "你的角色与目标" Card */}
                <div
                  className="story-drama-card story-drama-card--player"
                  data-testid="story-self-goal-card"
                  style={{ padding: '13px 14px', gap: 10 }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      {playedNpc ? (
                        <CharacterPortrait
                          npc={playedNpc}
                          theme={world.theme}
                          factionColor={factionById.get(playedNpc.factionId)?.color}
                          size="sm"
                          shape="circle"
                          showMoodBadge={false}
                        />
                      ) : (
                        <div
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: '50%',
                            background: 'rgba(212,163,89,0.2)',
                            border: '1px solid rgba(232,190,118,0.55)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#F5D68E',
                            flexShrink: 0,
                          }}
                        >
                          <Crown size={18} />
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: 13.8, color: '#F9E1A4' }}>
                            {persona?.mode === 'role'
                              ? `★ 你正在扮演：${persona.roleName}`
                              : '🎬 幕后导演模式'}
                          </strong>
                          {persona?.title && (
                            <span style={{ fontSize: 11.2, color: '#B3BDCE' }}>
                              {persona.title}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12.2, color: '#EFE5D0', marginTop: 3, lineHeight: 1.5 }}>
                          <strong style={{ color: '#E8BE76' }}>本局目标：</strong>
                          {persona?.goalSummary || guide.hookOneLiner}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={onOpenStoryBriefing}
                      style={{ flexShrink: 0, borderColor: 'rgba(232,190,118,0.4)' }}
                    >
                      切换身份
                    </button>
                  </div>

                  {/* Crystal-clear 3-step sandbox loop guide */}
                  <div className="story-loop-guide">
                    <span>① 选人私聊套话 / 施压</span>
                    <span className="story-loop-arrow">→</span>
                    <span>② 打出剧情牌 / 搜证</span>
                    <span className="story-loop-arrow">→</span>
                    <span>③ 点左下角推进下一幕看连锁反应</span>
                  </div>
                </div>

                {/* Clickable Character Cards to Start Chatting Immediately */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 11.8,
                      fontWeight: 700,
                      color: '#C7B695',
                      letterSpacing: '0.03em',
                    }}
                  >
                    <span>挑一位关键人物，立刻开始一对一对话</span>
                    <span className="mono" style={{ fontSize: 11, color: '#8391A8' }}>
                      共 {talkableNpcs.length} 人
                    </span>
                  </div>

                  {talkableNpcs.map((npc) => {
                    const fac = factionById.get(npc.factionId);
                    const mood = MOOD_VISUALS[npc.dominantMood] || MOOD_VISUALS.calm;
                    const rel = getRelationToPlayer(world, npc, playedNpcId);
                    const zone = zoneById.get(npc.zoneId);
                    const count = npc.playerConversationHistory?.length || 0;
                    const lastLine =
                      count > 0
                        ? npc.playerConversationHistory![count - 1].npcReply
                        : null;
                    const npcVisibleInFog = !fogActive || isNpcVisibleToPlayer(world, npc);

                    return (
                      <div
                        key={npc.id}
                        className="story-picker-card"
                        onClick={() => handleSelectNpcAndChat(npc.id)}
                        data-testid={`chat-picker-card-${npc.id}`}
                      >
                        <CharacterPortrait
                          npc={npc}
                          theme={world.theme}
                          factionColor={fac?.color}
                          size="sm"
                          shape="circle"
                          showMoodBadge={false}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              flexWrap: 'wrap',
                              marginBottom: 2,
                            }}
                          >
                            <strong style={{ fontSize: 13.5, color: '#F7EFE0' }}>{npc.name}</strong>
                            <span style={{ fontSize: 11.2, color: '#97A5BC' }}>{npc.role}</span>
                            {(!fogActive || npcVisibleInFog) && (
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
                            )}
                            {fogActive && (
                              <span
                                data-testid={`fog-presence-badge-${npc.id}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 3,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: '1px 7px',
                                  borderRadius: 99,
                                  background: npcVisibleInFog
                                    ? 'rgba(75, 163, 155, 0.18)'
                                    : 'rgba(139, 127, 214, 0.18)',
                                  border: `1px solid ${
                                    npcVisibleInFog
                                      ? 'rgba(75, 163, 155, 0.5)'
                                      : 'rgba(156, 139, 240, 0.45)'
                                  }`,
                                  color: npcVisibleInFog ? '#93E8DF' : '#CFC5FF',
                                }}
                              >
                                {npcVisibleInFog ? <MapPin size={10} /> : <EyeOff size={10} />}
                                {npcVisibleInFog ? '同处现场' : '远地（仅靠驿报/传闻）'}
                              </span>
                            )}
                            {count > 0 && (
                              <span className="story-cast-chat-count mono">已聊 {count} 轮</span>
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: 11.5,
                              color: '#B8C4D8',
                              lineHeight: 1.45,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {lastLine
                              ? `上次回复：“${lastLine}”`
                              : fogActive && !npcVisibleInFog
                                ? `${rel.label} · 仅靠驿报传闻与飞鸽往来`
                                : `${rel.label}${zone ? ` · ${zone.name}` : ''}`}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          style={{ flexShrink: 0, padding: '5px 10px' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectNpcAndChat(npc.id);
                          }}
                        >
                          找 {npc.name} 说话
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                {/* 1. Compact Character Header */}
                <div className="story-chat-header" data-testid="story-chat-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                    <CharacterPortrait
                      npc={selectedNpc}
                      theme={world.theme}
                      factionColor={selectedFaction?.color}
                      size="sm"
                      shape="circle"
                      showMoodBadge={false}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 14, color: '#FAF3E3' }}>{selectedNpc.name}</strong>
                        <span style={{ fontSize: 11.5, color: '#9BA9C0' }}>{selectedNpc.role}</span>
                        <span
                          style={{
                            fontSize: 10.2,
                            fontWeight: 700,
                            padding: '1px 7px',
                            borderRadius: 99,
                            border: `1px solid ${selectedMoodSpec.color}66`,
                            color: selectedMoodSpec.color,
                            background: `${selectedMoodSpec.color}16`,
                          }}
                        >
                          {selectedMoodSpec.label}
                        </span>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          marginTop: 3,
                          fontSize: 11.2,
                          color: '#B5C2D6',
                          minWidth: 0,
                          flexWrap: 'wrap',
                        }}
                      >
                        {selectedRelation && (
                          <span
                            style={{
                              color:
                                selectedRelation.tone === 'ally'
                                  ? '#8CE3DA'
                                  : selectedRelation.tone === 'rival'
                                    ? '#FFA495'
                                    : '#E9C682',
                              fontWeight: 600,
                            }}
                          >
                            {selectedRelation.label}
                          </span>
                        )}
                        {fogActive ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                              fontSize: 10.2,
                              fontWeight: 700,
                              padding: '1px 7px',
                              borderRadius: 99,
                              background: isNpcVisibleToPlayer(world, selectedNpc)
                                ? 'rgba(75, 163, 155, 0.18)'
                                : 'rgba(139, 127, 214, 0.18)',
                              border: `1px solid ${
                                isNpcVisibleToPlayer(world, selectedNpc)
                                  ? 'rgba(75, 163, 155, 0.5)'
                                  : 'rgba(156, 139, 240, 0.48)'
                              }`,
                              color: isNpcVisibleToPlayer(world, selectedNpc) ? '#93E8DF' : '#CFC5FF',
                            }}
                          >
                            {isNpcVisibleToPlayer(world, selectedNpc) ? <MapPin size={10} /> : <EyeOff size={10} />}
                            {isNpcVisibleToPlayer(world, selectedNpc)
                              ? `同处现场${selectedZone ? ` · ${selectedZone.name}` : ''}`
                              : '远地（仅靠驿报/传闻）'}
                          </span>
                        ) : (
                          selectedZone && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                color: '#8D9CB3',
                              }}
                            >
                              <MapPin size={11} />
                              {selectedZone.name}
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onSelectNpc(null)}
                    style={{ flexShrink: 0, fontSize: 11.5, padding: '4px 8px' }}
                    title="返回选人列表"
                  >
                    <Users size={12} />
                    换人
                  </button>
                </div>

                {/* 2. Full Scrollable Multi-Turn Chat History */}
                <div
                  className="story-chat-thread"
                  ref={chatScrollRef}
                  data-testid="story-chat-history"
                >
                  {chatTurns.length === 0 && !isSendingForSelected && (
                    <div className="story-chat-opener" data-testid="story-chat-opener">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#E8BE76', fontWeight: 700, fontSize: 12 }}>
                        <Sparkles size={13} />
                        尚未与 {selectedNpc.name} 交谈 · 人物底细
                      </div>
                      <div style={{ fontSize: 12.6, color: '#EAE1CE', lineHeight: 1.58 }}>
                        {selectedNpc.bio}
                      </div>
                      {selectedRelation?.story && (
                        <div
                          style={{
                            fontSize: 11.8,
                            color: '#B8C6DB',
                            padding: '6px 9px',
                            borderRadius: 7,
                            background: 'rgba(212, 163, 89, 0.08)',
                            borderLeft: '2.5px solid rgba(232, 190, 118, 0.55)',
                            lineHeight: 1.5,
                          }}
                        >
                          {selectedRelation.story}
                        </div>
                      )}
                      <div style={{ fontSize: 11.4, color: '#8F9EB5', lineHeight: 1.45 }}>
                        点下方快捷话术立刻开场，或在输入框自由发问——TA 会记住你们聊过的每一句，并把影响带进下一幕！
                      </div>
                    </div>
                  )}

                  {chatTurns.map((turn, idx) => {
                    const turnKey = `${selectedNpc.id}:${idx}`;
                    const isLatest = idx === chatTurns.length - 1;
                    const monologueOpen =
                      monologueOverrides[turnKey] !== undefined
                        ? monologueOverrides[turnKey]
                        : isLatest;
                    const realLlm = isRealExternalEngine(turn.engineUsed);
                    const showFallbackWarn = !realLlm && isFallbackWarningReason(turn.fallbackReason);
                    const impactNote = turn.moodShiftNote || turn.attitudeNote;

                    return (
                      <div
                        key={turnKey}
                        className="chat-turn-block"
                        data-testid="chat-turn-item"
                      >
                        {/* Player Message (Right-aligned Warm Gold Bubble) */}
                        <div className="chat-row-player">
                          <div className="chat-bubble-player">
                            <div className="chat-bubble-meta chat-bubble-meta--player">
                              <span>你（{mySpeakerLabel}）</span>
                              <span className="mono">第 {turn.tick} 幕</span>
                            </div>
                            <div className="chat-bubble-text">{turn.playerText}</div>
                          </div>
                        </div>

                        {/* NPC Reply (Left-aligned Dark Glass Bubble) */}
                        <div className="chat-row-npc">
                          <div style={{ flexShrink: 0, marginTop: 2 }}>
                            <CharacterPortrait
                              npc={selectedNpc}
                              theme={world.theme}
                              factionColor={selectedFaction?.color}
                              size="xs"
                              shape="circle"
                              showMoodBadge={false}
                            />
                          </div>

                          <div className="chat-bubble-npc-wrap">
                            <div className="chat-bubble-npc">
                              <div className="chat-bubble-meta chat-bubble-meta--npc">
                                <strong>{selectedNpc.name}</strong>
                                <span className="mono" style={{ color: '#7F8DA5' }}>
                                  第 {turn.tick} 幕
                                </span>
                              </div>
                              <div className="chat-bubble-text">{turn.npcReply}</div>

                              {/* Collapsible Inner Monologue (Locked cleanly under active Fog of War) */}
                              {turn.innerMonologue && (
                                <div style={{ marginTop: 6 }}>
                                  {fogActive ? (
                                    <span
                                      className="pill"
                                      data-testid="fog-locked-monologue"
                                      style={{
                                        fontSize: 10.4,
                                        padding: '2.5px 8px',
                                        borderColor: 'rgba(156, 139, 240, 0.45)',
                                        background: 'rgba(139, 127, 214, 0.14)',
                                        color: '#CFC5FF',
                                        whiteSpace: 'normal',
                                      }}
                                    >
                                      <Lock size={10} style={{ flexShrink: 0 }} />
                                      迷雾模式已隐藏真实内心（终局可一键揭雾回放）
                                    </span>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        className="chat-monologue-toggle"
                                        onClick={() =>
                                          setMonologueOverrides((prev) => ({
                                            ...prev,
                                            [turnKey]: !monologueOpen,
                                          }))
                                        }
                                      >
                                        <span>💭 TA 心里真想的是…</span>
                                        {monologueOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                      </button>
                                      {monologueOpen && (
                                        <div className="chat-monologue-box">
                                          {turn.innerMonologue}
                                        </div>
                                      )}
                                    </>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Honest Engine Attribution + Concrete Sandbox Impact Chips */}
                            <div className="chat-meta-footer">
                              {realLlm ? (
                                <span
                                  className="chat-engine-tag chat-engine-tag--llm mono"
                                  data-testid="chat-engine-tag"
                                >
                                  🟢 真实大模型
                                  {turn.latencyMs ? ` · ${(turn.latencyMs / 1000).toFixed(1)}s` : ''}
                                </span>
                              ) : (
                                <span
                                  className="chat-engine-tag chat-engine-tag--local mono"
                                  data-testid="chat-engine-tag"
                                >
                                  ⚡ 本地推演
                                </span>
                              )}

                              {impactNote && (
                                <span
                                  className="chat-impact-chip chat-impact-chip--mood"
                                  data-testid="chat-impact-chip"
                                >
                                  {impactNote}
                                </span>
                              )}

                              {turn.discoveredClueTitle && (
                                <span
                                  className="chat-impact-chip chat-impact-chip--clue"
                                  data-testid="chat-clue-chip"
                                >
                                  🔍 获线索《{turn.discoveredClueTitle}》
                                </span>
                              )}

                              {turn.isDeceptive && !fogActive && (
                                <span className="chat-impact-chip chat-impact-chip--deceptive">
                                  🎭 话中有保留
                                </span>
                              )}
                            </div>

                            {/* Unmistakable Fallback Warning Strip with 1-Click Retry */}
                            {showFallbackWarn && (
                              <div className="chat-fallback-warn" data-testid="chat-fallback-warn">
                                <span style={{ flex: 1, minWidth: 0 }}>
                                  ⚠️ 大模型暂未响应（{turn.fallbackReason}），本条为本地兜底
                                </span>
                                <button
                                  type="button"
                                  className="chat-retry-btn"
                                  disabled={sendingChat}
                                  onClick={() => void handleSendDialogue(turn.playerText)}
                                >
                                  <RotateCcw size={11} />
                                  重试本句
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Optimistic In-Flight Turn & Live Streaming Thinking Bubble */}
                  {isSendingForSelected && pendingTurn && (
                    <div className="chat-turn-block" data-testid="chat-turn-pending">
                      <div className="chat-row-player">
                        <div className="chat-bubble-player">
                          <div className="chat-bubble-meta chat-bubble-meta--player">
                            <span>你（{mySpeakerLabel}）</span>
                            <span className="mono">第 {pendingTurn.tick} 幕</span>
                          </div>
                          <div className="chat-bubble-text">{pendingTurn.playerText}</div>
                        </div>
                      </div>

                      <div className="chat-row-npc">
                        <div style={{ flexShrink: 0, marginTop: 2 }}>
                          <CharacterPortrait
                            npc={selectedNpc}
                            theme={world.theme}
                            factionColor={selectedFaction?.color}
                            size="xs"
                            shape="circle"
                            showMoodBadge={false}
                          />
                        </div>
                        <div className="chat-bubble-npc-wrap">
                          <div className="chat-bubble-npc chat-bubble-npc--thinking">
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 7,
                                fontSize: 12.2,
                                color: '#E8BE76',
                                fontWeight: 600,
                              }}
                            >
                              <Loader2 size={13} className="story-spin" />
                              <span>
                                {selectedNpc.name} 正在思考… ({elapsedSec}s)
                              </span>
                            </div>
                            {liveStreamTextForSelected && !fogActive && (
                              <div
                                style={{
                                  marginTop: 6,
                                  fontSize: 12,
                                  color: '#D2C8FF',
                                  lineHeight: 1.5,
                                  paddingTop: 6,
                                  borderTop: '1px dashed rgba(212, 163, 89, 0.22)',
                                }}
                              >
                                {liveStreamTextForSelected}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Hard Request Error with Retry */}
                  {lastFailedChat && lastFailedChat.npcId === selectedNpc.id && (
                    <div className="chat-fallback-warn">
                      <span style={{ flex: 1, minWidth: 0 }}>
                        ⚠️ 发送失败：{lastFailedChat.error}
                      </span>
                      <button
                        type="button"
                        className="chat-retry-btn"
                        disabled={sendingChat}
                        onClick={() => void handleSendDialogue(lastFailedChat.text)}
                      >
                        <RotateCcw size={11} />
                        重试本句
                      </button>
                    </div>
                  )}
                </div>

                {/* 3. Anchored Input Footer (Quick-Reply Chips + Free-Text Input + Send) */}
                <div className="story-chat-footer">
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
                      style={{ padding: '8px 11px', fontSize: 12.6 }}
                      data-testid="story-dialogue-input"
                    />
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={sendingChat || !chatInput.trim()}
                      style={{ padding: '8px 14px', flexShrink: 0 }}
                      data-testid="story-dialogue-send-btn"
                    >
                      <Send size={13} />
                      发送
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        )}

        {/* ==================================================================
            TAB 2: 「📰 全场动态」 Public World Evolution Feed (NO Private Chat Clutter)
            ================================================================== */}
        {rightTab === 'feed' && (
          <div
            className="story-feed-scroll"
            ref={feedScrollRef}
            data-testid="story-public-feed"
          >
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
                  这里只播报全场的公开风波：正面交锋、心态崩溃、危机拍板与公开舆论。点击左下角「推进第 1 幕」即可看到第一波变故！
                </div>
              </div>
            ) : (
              dramaActGroups.map((group) => (
                <div key={`act_${group.tick}`} style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  <div className="story-act-divider serif">{group.actLabel}</div>

                  {group.items.map((entry) => {
                    if (entry.kind === 'confrontation') {
                      const sc = entry.scene;
                      const shroudedClash = fogActive && isZoneShrouded(world, sc.zoneId);
                      if (shroudedClash) {
                        return (
                          <div
                            key={entry.id}
                            className="story-drama-card"
                            style={{
                              borderColor: 'rgba(156, 139, 240, 0.42)',
                              background: 'rgba(22, 19, 46, 0.85)',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.2, color: '#D8CEFF' }}>
                                <EyeOff size={12} color="#C3B4FF" />
                                远地风声 · {sc.zoneName}
                              </strong>
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: 99,
                                  background: 'rgba(139, 127, 214, 0.22)',
                                  color: '#CFC5FF',
                                }}
                              >
                                迷雾遮蔽
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: '#B7B0DB', lineHeight: 1.5 }}>
                              外间隐约传闻「{sc.zoneName}」有人激烈争执，但你未在现场，具体交锋实录须待揭雾后方可回放。
                            </div>
                          </div>
                        );
                      }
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                              <Swords size={13} color="#FF8E7E" style={{ flexShrink: 0 }} />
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
                                flexShrink: 0,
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
                                  lineHeight: 1.52,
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
                          className={`story-drama-card ${ev.kind === 'intervention' ? 'story-drama-card--player' : ev.kind === 'breaking_point' ? 'story-drama-card--clash' : ''}`}
                          style={{ padding: '10px 12px', gap: 4 }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                            }}
                          >
                            <strong style={{ fontSize: 12.6, color: '#F5ECDA' }}>{ev.title}</strong>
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
                              WebkitLineClamp: 3,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {ev.description}
                          </div>
                        </div>
                      );
                    }

                    // Public SocialPost card
                    const post = entry.post;
                    const authorNpc = npcById.get(post.authorId);
                    const authorFac = authorNpc ? factionById.get(authorNpc.factionId) : undefined;
                    const zone = zoneById.get(post.zoneId);
                    const badge =
                      POST_CHANNEL_BADGE[post.channel] || POST_CHANNEL_BADGE.public_square;
                    const subtextOpen = Boolean(revealedSubtexts[post.id]);

                    return (
                      <div key={entry.id} className="story-drama-card">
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
                              if (authorNpc) handleSelectNpcAndChat(authorNpc.id);
                            }}
                            title={authorNpc ? `点击找 ${authorNpc.name} 一对一对话` : undefined}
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

                        <div
                          style={{
                            fontSize: 13,
                            color: '#EFE6D5',
                            lineHeight: 1.56,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {post.content}
                        </div>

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

                        {post.innerSubtext && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            {fogActive ? (
                              <span
                                className="pill"
                                data-testid="fog-locked-monologue"
                                style={{
                                  fontSize: 10.4,
                                  padding: '2.5px 8px',
                                  borderColor: 'rgba(156, 139, 240, 0.42)',
                                  background: 'rgba(139, 127, 214, 0.14)',
                                  color: '#CFC5FF',
                                  alignSelf: 'flex-start',
                                  whiteSpace: 'normal',
                                }}
                              >
                                <Lock size={10} style={{ flexShrink: 0 }} />
                                迷雾模式已隐藏真实内心（终局可一键揭雾回放）
                              </span>
                            ) : (
                              <>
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
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        )}

        {/* ==================================================================
            TAB 3: 「📜 走势与复盘」 Interactive Trend Chart + Run Review + Cast + Timeline
            ================================================================== */}
        {rightTab === 'timeline' && (
          <div className="story-feed-scroll" data-testid="story-timeline-panel">
            {/* Section 0A: Interactive SVG 「局势演变趋势图」 */}
            <VitalsTrendChart world={world} compact />

            {/* Section 0B: 「🧭 本局操盘复盘」 Summary Card */}
            <RunReviewSummary
              world={world}
              compact
              onOpenEndingCodex={onOpenEndingCodex}
              onOpenPoster={onOpenPoster}
            />

            {/* Section 1: Compact Cast Relations & Chat Count Badges */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 11.8,
                  fontWeight: 700,
                  color: '#E8BE76',
                  letterSpacing: '0.04em',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Users size={13} />
                  人物关系卡（{world.npcs.length} 人）
                </span>
                <span style={{ fontSize: 11, color: '#8A98AF', fontWeight: 500 }}>
                  点「去对话」续聊历史
                </span>
              </div>

              {world.npcs.map((npc) => {
                const isSelf = Boolean(playedNpcId && npc.id === playedNpcId);
                const fac = factionById.get(npc.factionId);
                const zone = zoneById.get(npc.zoneId);
                const moodSpec = MOOD_VISUALS[npc.dominantMood] || MOOD_VISUALS.calm;
                const relTags = getNpcRelationsSummary(world, npc);
                const isSel = selectedNpcId === npc.id;
                const chatCount = npc.playerConversationHistory?.length || 0;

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
                      padding: '10px 12px',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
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
                            marginBottom: 2,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: 13.2, color: '#F7EFE0' }}>{npc.name}</strong>
                            {isSelf && (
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
                            <span
                              style={{
                                fontSize: 10,
                                padding: '1px 6px',
                                borderRadius: 99,
                                border: `1px solid ${moodSpec.color}55`,
                                color: moodSpec.color,
                              }}
                            >
                              {moodSpec.label}
                            </span>
                            {!isSelf && fogActive && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 3,
                                  fontSize: 9.8,
                                  fontWeight: 700,
                                  padding: '1px 6px',
                                  borderRadius: 99,
                                  background: isNpcVisibleToPlayer(world, npc)
                                    ? 'rgba(75, 163, 155, 0.16)'
                                    : 'rgba(139, 127, 214, 0.16)',
                                  color: isNpcVisibleToPlayer(world, npc) ? '#8EE6DC' : '#CFC5FF',
                                }}
                              >
                                {isNpcVisibleToPlayer(world, npc) ? <MapPin size={9.5} /> : <EyeOff size={9.5} />}
                                {isNpcVisibleToPlayer(world, npc) ? '同处现场' : '远地（仅靠驿报/传闻）'}
                              </span>
                            )}
                            {!isSelf && chatCount > 0 && (
                              <span
                                className="story-cast-chat-count mono"
                                data-testid={`timeline-chat-count-${npc.id}`}
                              >
                                已聊 {chatCount} 轮
                              </span>
                            )}
                          </div>

                          {isSelf ? (
                            <span
                              className="pill"
                              style={{
                                borderColor: 'rgba(232, 190, 118, 0.45)',
                                color: '#F4D799',
                                fontSize: 10.2,
                                padding: '2px 7px',
                              }}
                            >
                              当前扮演
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              style={{ padding: '3px 9px', fontSize: 11.2, flexShrink: 0 }}
                              onClick={() => handleSelectNpcAndChat(npc.id)}
                            >
                              去对话
                            </button>
                          )}
                        </div>

                        <div style={{ fontSize: 11.2, color: '#9BA8BC', marginBottom: relTags.length > 0 ? 5 : 0 }}>
                          {npc.role}
                          {zone ? ` · ${zone.name}` : ''}
                        </div>

                        {relTags.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {relTags.slice(0, 2).map((tag) => {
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
                                    fontSize: 10.5,
                                    padding: '1.5px 6px',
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

            {/* Section 2: Parallel Worldline Branching (moved cleanly here out of bottom dock!) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 11.8,
                  fontWeight: 700,
                  color: '#E8BE76',
                  letterSpacing: '0.04em',
                  paddingTop: 4,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <GitBranch size={13} />
                  平行世界线分支
                </span>
                <span className="mono" style={{ fontSize: 10.8, color: '#8A98AF' }}>
                  共 {world.branches.length} 条线
                </span>
              </div>

              {world.branches.length > 1 && (
                <div
                  className="story-drama-card"
                  style={{ borderColor: 'rgba(212, 163, 89, 0.35)', gap: 7 }}
                >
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

              <div
                className="story-drama-card"
                style={{
                  borderColor: 'rgba(75, 163, 155, 0.36)',
                  background: 'linear-gradient(135deg, rgba(24, 38, 44, 0.8), rgba(17, 23, 34, 0.9))',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontSize: 11.8, color: '#C6D4E3', lineHeight: 1.45, flex: 1, minWidth: 160 }}>
                  想试试在当前节点走完全相反的选择？锁定这一幕分裂平行世界线对比结局。
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-teal"
                  disabled={forking}
                  onClick={() => void handleFork()}
                  style={{ flexShrink: 0 }}
                  data-testid="story-fork-btn"
                >
                  {forking ? <Loader2 size={12} className="story-spin" /> : <GitBranch size={12} />}
                  从第 {world.environment.tick} 幕分裂另一条结局线
                </button>
              </div>
            </div>

            {/* Section 3: Vertical TurnBeat Chronicle Timeline */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 11.8,
                  fontWeight: 700,
                  color: '#E8BE76',
                  letterSpacing: '0.04em',
                  paddingTop: 4,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Clock size={13} />
                  逐幕史记时间轴
                </span>
                <span className="mono" style={{ fontSize: 10.8, color: '#8A98AF' }}>
                  {turnBeats.length} 幕
                </span>
              </div>

              {turnBeats.length === 0 ? (
                <div className="story-drama-card" style={{ color: '#9BA8BC', fontSize: 12.2, lineHeight: 1.6 }}>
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
                    gap: 11,
                  }}
                  data-testid="story-turnbeat-timeline"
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

                        {beat.bridgeFromPrevAct && (
                          <div className="turn-beat-bridge" style={{ padding: '4px 8px', fontSize: 11.2 }}>
                            <Link2 size={11} color="#8EE6DC" style={{ flexShrink: 0, marginTop: 1 }} />
                            <span>
                              <strong style={{ color: '#F3D28B' }}>因果承接：</strong>
                              {beat.bridgeFromPrevAct}
                            </span>
                          </div>
                        )}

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
          </div>
        )}
      </aside>
    </main>
  );
};
