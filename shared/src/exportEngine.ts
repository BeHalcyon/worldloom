// ============================================================================
// Worldloom (织世沙盘) - Creator Literary Novel & Strategic Briefing Engine
// Pure, zero-dependency exporter shared by server, client, and GitHub Pages.
// Converts any live or completed WorldState into:
//   1. True Literary Prose Novel Chapters (.md) — ZERO game UI/stat/list noise
//   2. Executive Situation & Stakeholder Analysis Briefing (.md)
// ============================================================================

import { buildRashomonRevealTimeline } from './fogOfWar.js';
import type {
  ClueItem,
  ConfrontationScene,
  DominantMood,
  GroupDialogueEntry,
  NpcAgent,
  PlayerDialogueTurn,
  PlayerPromiseStance,
  PlayerPromiseStatus,
  PovTimelineEntry,
  ResolvedDilemmaRecord,
  RumorEntity,
  ScenarioLedgerItem,
  SocialPost,
  TurnBeat,
  VitalsHistoryPoint,
  WorldEvent,
  WorldState,
} from './types.js';

export type MarkdownExportFormat = 'novel' | 'briefing';

export interface MarkdownExportOptions {
  /** Weave characters' hidden inner thoughts naturally into psychological prose (default true) */
  includeInnerThoughts?: boolean;
  /** Include institutional hard ledger tables/snapshots in briefings or woven into prose (default true) */
  includeLedger?: boolean;
  /** Optional starting chapter number override for serialized writers */
  chapterIndex?: number;
}

export interface MarkdownExportStats {
  acts: number;
  dialogues: number;
  groupConfrontations: number;
  npcConfrontations: number;
  dilemmas: number;
  clues: number;
  rumors: number;
  branches: number;
}

export interface MarkdownExportResult {
  format: MarkdownExportFormat;
  title: string;
  filename: string;
  markdown: string;
  wordCount: number;
  stats: MarkdownExportStats;
  engineUsed: string;
  isAiPolished: boolean;
  fallbackReason?: string;
  latencyMs?: number;
}

export interface NovelChapterDossier {
  chapterNumber: number;
  chapterTitle: string;
  tickRange: [number, number];
  timeSpanLabel: string;
  atmosphereHint: string;
  sceneFacts: string[];
  dialogues: Array<{
    kind: 'private' | 'roundtable' | 'npc_clash' | 'public_voice';
    zoneName?: string;
    context: string;
    lines: Array<{ speaker: string; role: string; speech: string; innerThought?: string }>;
    aftermath?: string;
  }>;
  dilemmas: Array<{ title: string; choiceLabel: string; outcome: string }>;
  isFinalChapter: boolean;
  povRoleName?: string;
  povRoleTitle?: string;
}

const MOOD_ZH: Record<DominantMood, string> = {
  calm: '克制沉稳',
  anxious: '忧虑紧绷',
  angry: '激愤强硬',
  hopeful: '希冀振奋',
  scheming: '城府深藏',
  panicked: '惊惶动摇',
  determined: '决绝果断',
};

const RELIABILITY_ZH: Record<ClueItem['reliability'], string> = {
  smoking_gun: '决定性铁证',
  verified: '核实证词',
  rumor: '风闻线索',
};

const EMOTION_CHARGE_ZH: Record<RumorEntity['emotionalCharge'], string> = {
  fear: '恐慌扩散',
  anger: '激愤对抗',
  hope: '希望寄托',
  scandal: '丑闻引爆',
};

const PROMISE_STANCE_ZH: Record<PlayerPromiseStance, string> = {
  pro_relief: '兜底救济',
  pro_order: '强硬控局',
  pro_reform: '透明革新',
  pro_coverup: '封锁压事',
  pro_expose: '揭穿追责',
  pro_alliance: '结盟站队',
  threat: '强硬威慑',
};

const PROMISE_STATUS_ZH: Record<PlayerPromiseStatus, string> = {
  active: '🟢 履约中',
  kept: '✅ 已兑现',
  contradicted: '🟠 口径冲突',
  exposed: '🔴 当场拆穿',
};

const CN_NUMERALS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];

function toChineseNumber(n: number): string {
  if (n >= 1 && n < CN_NUMERALS.length) return CN_NUMERALS[n];
  return String(n);
}

function cleanText(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Strip game-engine brackets, meta prefixes, stat deltas, and trailing truncated fragments for pure literary prose */
function sanitizeProseText(raw: string | undefined | null): string {
  if (!raw) return '';
  let s = cleanText(raw);
  // Remove leading game-system tags like 【表里不一 · 真实想法】、【风波骤起】、命运卡牌触发：etc.
  s = s.replace(/^(?:【[^】]{1,22}】\s*)+/g, '');
  s = s.replace(/^(?:命运卡牌触发|线索入档|孤注一掷|局势演化|推演启幕|突破防线|临界破局|突发事件)\s*[：:]\s*/g, '');
  // Remove trailing double punctuation
  s = s.replace(/。{2,}/g, '。').replace(/！{2,}/g, '！').replace(/？{2,}/g, '？');
  // Remove embedded engine telemetry like （压力+10 · 恐惧+6） or 双方关系恶化至 -68
  s = s.replace(/[（(][^）)]*(?:压力|恐惧|信任|希望|秩序|恐慌|紧张度|互信)[+\-−]?\d+[^）)]*[）)]/g, '');
  s = s.replace(/，?(?:双方)?(?:互信|关系)(?:再降|恶化至|跌至|升至)\s*[-−+]?\d+/g, '');
  s = s.replace(/，?[^，。；]*紧张度(?:飙升至|升至|达到)\s*\d+/g, '');
  // Strip 2nd-person game-prompt cliffhangers from opening premise (e.g. "——七日之内，你能守住……反事实活路吗？")
  s = s.replace(/[—\-]{1,2}[^。！？]*你能[^。！？]*[吗么][？?]/g, '。');
  s = s.replace(/。{2,}/g, '。');
  s = s.trim();
  return s;
}

/** Detect low-quality deterministic local-engine debug thoughts that should NEVER appear in a novel */
function isRoboticDebugThought(raw: string | undefined | null): boolean {
  if (!raw) return true;
  const s = cleanText(raw);
  if (s.length < 8) return true;
  if (
    /互信跌穿底线|最契合我的筹谋|紧张度飙升|把围观者的立场彻底拉向我这边|与其继续缠斗泄底，不如放句硬话|当众逼宫最契合|已经没法体面收场了/.test(
      s
    )
  ) {
    return true;
  }
  return false;
}

/** Clean a character's quoted speech so it integrates naturally with Chinese “” quotes */
function formatQuotedSpeech(raw: string): string {
  let s = sanitizeProseText(raw);
  // Strip outer quotation marks so we don't double-quote
  s = s.replace(/^[「“"『]+/, '').replace(/[」”"』]+$/, '').trim();
  // Convert inner corner brackets to standard Chinese single quotes for cleaner literary flow
  s = s.replace(/「/g, '‘').replace(/」/g, '’');
  // Ensure terminal punctuation inside quotes
  if (s && !/[。！？…—]$/.test(s)) {
    s += '。';
  }
  return s;
}

/** Clean inner monologue so truncated fragments (e.g. cut off mid-clause) don't read broken */
function formatInnerProse(raw: string | undefined | null): string {
  if (!raw || isRoboticDebugThought(raw)) return '';
  let s = sanitizeProseText(raw);
  if (s.length < 10) return '';
  // If truncated mid-sentence without ending punctuation, trim cleanly back to the last complete clause
  if (!/[。！？…]$/.test(s)) {
    const lastStop = Math.max(s.lastIndexOf('。'), s.lastIndexOf('！'), s.lastIndexOf('？'), s.lastIndexOf('……'));
    if (lastStop >= Math.floor(s.length * 0.45)) {
      s = s.slice(0, lastStop + 1);
    } else {
      const lastComma = Math.max(s.lastIndexOf('，'), s.lastIndexOf('；'));
      if (lastComma >= 18) {
        s = `${s.slice(0, lastComma)}……`;
      } else {
        s = `${s}……`;
      }
    }
  }
  return s.replace(/^[「“"]+/, '').replace(/[」”"]+$/, '').trim();
}

function extractLeadingStageDirection(speech: string): { action?: string; dialogue: string } {
  const cleaned = speech.replace(/^[「“"]+/, '').replace(/[」”"]+$/, '').trim();
  const match = /^[（(]([^）)]{2,24})[）)]\s*(.+)$/.exec(cleaned);
  if (match) {
    return { action: match[1].trim(), dialogue: match[2].trim() };
  }
  return { dialogue: cleaned };
}

function escapeTableCell(raw: string | undefined | null): string {
  return cleanText(raw).replace(/\|/g, '｜');
}

function sanitizeFilenameSegment(raw: string): string {
  const cleaned = cleanText(raw)
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 28);
  return cleaned || 'worldloom';
}

function isHistoricalScenario(world: WorldState): boolean {
  return (
    world.theme === 'changan' ||
    world.scenarioId === 'ming_silk_reform' ||
    world.scenarioId === 'palace_tea' ||
    world.scenarioId === 'chibi_eve' ||
    world.scenarioId === 'changan_grain'
  );
}

function getPlayerRoleLabel(world: WorldState): string {
  if (world.playerPersona) {
    if (world.playerPersona.mode === 'role') {
      return `${world.playerPersona.roleName}（${world.playerPersona.title}）`;
    }
    return `${world.playerPersona.roleName}（上帝推演视角）`;
  }
  if (world.playMode === 'player' && world.player?.name) {
    return `${world.player.name}（${world.player.role}）`;
  }
  return '幕后造物主 / 全局推演视角';
}

function getShortRoleName(world: WorldState): string {
  if (world.playerPersona?.roleName) return world.playerPersona.roleName;
  if (world.playMode === 'player' && world.player?.name) return world.player.name;
  return '局中人';
}

function resolveActivePovForTick(world: WorldState, tick: number): PovTimelineEntry | undefined {
  const timeline = world.povTimeline;
  if (!timeline || timeline.length === 0) return undefined;
  let matched: PovTimelineEntry | undefined;
  for (const entry of timeline) {
    if (entry.fromTick <= tick && (entry.toTick === undefined || tick <= entry.toTick)) {
      matched = entry;
    }
  }
  if (matched) return matched;
  const prior = [...timeline].reverse().find((entry) => entry.fromTick <= tick);
  return prior || timeline[0];
}

function resolveChapterPov(
  world: WorldState,
  fromTick: number,
  toTick: number
): PovTimelineEntry | undefined {
  const timeline = world.povTimeline;
  if (!timeline || timeline.length <= 1) return undefined;
  // Prefer a fresh POV handoff that begins inside this chapter (excluding tick 0 initial entry if another started inside)
  const startedInChapter = [...timeline]
    .reverse()
    .find((entry) => entry.fromTick >= fromTick && entry.fromTick <= toTick && entry.fromTick > 0);
  if (startedInChapter) return startedInChapter;
  return resolveActivePovForTick(world, fromTick);
}

function ensureProseSentence(raw: string): string {
  const s = sanitizeProseText(raw)
    .replace(/（公信力\s*[-−+]\d+）/g, '')
    .replace(/公信力\s*[-−+]\d+/g, '')
    .trim();
  if (!s) return '';
  return /[。！？…]$/.test(s) ? s : `${s}。`;
}

function getActiveBranchLabel(world: WorldState): string {
  const active = world.branches.find((b) => b.id === world.activeBranchId);
  return active?.label || '世界线 α · 原点';
}

function getFactionMap(world: WorldState) {
  return new Map(world.factions.map((f) => [f.id, f]));
}

function getZoneMap(world: WorldState): Map<string, string> {
  return new Map(world.zones.map((z) => [z.id, z.name]));
}

function collectPlayerDialogues(world: WorldState): Array<{ npc: NpcAgent; turn: PlayerDialogueTurn }> {
  const items: Array<{ npc: NpcAgent; turn: PlayerDialogueTurn }> = [];
  for (const npc of world.npcs) {
    for (const turn of npc.playerConversationHistory || []) {
      items.push({ npc, turn });
    }
  }
  items.sort((a, b) => a.turn.tick - b.turn.tick);
  return items;
}

function computeStats(world: WorldState): MarkdownExportStats {
  const dialogues = collectPlayerDialogues(world).length;
  return {
    acts: Math.max(world.environment.tick, (world.turnBeats || []).length),
    dialogues,
    groupConfrontations: (world.groupDialogues || []).length,
    npcConfrontations: (world.confrontations || []).length,
    dilemmas: (world.resolvedDilemmas || []).length,
    clues: (world.clues || []).length,
    rumors: (world.rumors || []).length,
    branches: Math.max(1, (world.branches || []).length),
  };
}

function countReadableWords(text: string): number {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const latinWords = (text.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9_]+/g) || []).length;
  return cjk + latinWords;
}

function formatLedgerStatus(item: ScenarioLedgerItem): string {
  const v = Math.round(item.value);
  if (item.invertTone) {
    if (item.dangerAt !== undefined && v >= item.dangerAt) return '🔴 极危';
    if (item.warnAt !== undefined && v >= item.warnAt) return '🟠 警戒';
    return '🟢 可控';
  }
  if (item.dangerAt !== undefined && v <= item.dangerAt) return '🔴 告急';
  if (item.warnAt !== undefined && v <= item.warnAt) return '🟠 偏低';
  return '🟢 稳健';
}

function formatSignedDelta(delta: number): string {
  const rounded = Math.round(delta);
  if (rounded > 0) return `+${rounded}`;
  return `${rounded}`;
}

function pickStartAndEndVitals(world: WorldState): {
  start: VitalsHistoryPoint;
  end: VitalsHistoryPoint;
} {
  const hist = world.vitalsHistory || [];
  const fallback: VitalsHistoryPoint = {
    tick: world.environment.tick,
    clockLabel: world.environment.clockLabel,
    order: world.environment.vitals.order,
    trust: world.environment.vitals.trust,
    resources: world.environment.vitals.resources,
    panic: world.environment.vitals.panic,
    morale: world.environment.vitals.morale,
    activeRumors: world.rumors.length,
  };
  if (hist.length === 0) return { start: fallback, end: fallback };
  return {
    start: hist[0],
    end: hist[hist.length - 1],
  };
}

function getTickClockLabel(world: WorldState, tick: number): string {
  const beat = (world.turnBeats || []).find((b) => b.tick === tick);
  if (beat?.clockLabel) return beat.clockLabel;
  const hist = (world.vitalsHistory || []).find((h) => h.tick === tick);
  if (hist?.clockLabel) return hist.clockLabel;
  if (world.environment.clockLabels && world.environment.clockLabels[tick]) {
    return world.environment.clockLabels[tick];
  }
  return tick === 0 ? '序幕' : `第 ${tick} 刻`;
}

// ============================================================================
// Literary Chapter Structuring (Used by BOTH 1ms Novel Prose & AI Novelist)
// Groups raw simulation ticks into 1..4 breathing narrative chapters (起承转合)
// and strips every single piece of game telemetry / engine debug noise.
// ============================================================================

function getAtmosphereProse(world: WorldState, chapterIdx: number, clockLabel: string): string {
  const timeText = cleanText(clockLabel.split('·')[0] || clockLabel);
  if (world.scenarioId === 'ming_silk_reform') {
    const mingScenes = [
      `${timeText}，浙江的春雨下得又冷又急。杭城檐角滴水成线，新安江上雾气沉沉，一纸五十万匹西洋丝绸的死单，压得浙西官场与淳安田垄喘不过气来。`,
      `雨势未歇，风声却已在杭州与严州之间来回倒卷。官仓里的余粮一日少似一日，运河码头的灯火亮了整夜，暗地里的账本与手谕开始各自寻主。`,
      `天色沉得发铅。随着各方底牌接连翻开，布政使司、按察司与江南织造局之间那层客套彻底裂了缝，谁都明白，这一步踏错便是抄家掉头的祸事。`,
      `${timeText}，八百里加急的马蹄声仿佛已在青石长街尽头隐隐作响。七日博弈走到最后关头，所有的权谋、妥协与孤直，都将落进最后那道朱批与民心之中。`,
    ];
    return mingScenes[Math.min(chapterIdx, mingScenes.length - 1)];
  }
  if (world.scenarioId === 'palace_tea') {
    const palaceScenes = [
      `${timeText}，凤仪宫外的宫灯在风里轻轻摇晃，一盏尚有余温的贡茶，悄无声息地掀开了后宫最深的一道暗涌。`,
      `深宫墙高，风声却比人走得更快。各宫眼线暗中递话，笑脸之下皆是试探与杀机。`,
      `夜色沉沉压在琉璃瓦上，人证、药渣与旧账一步步合拢，谁能全身而退，就在一念之间。`,
      `${timeText}，宫门将启，所有算计与隐忍终于到了见分晓的时刻。`,
    ];
    return palaceScenes[Math.min(chapterIdx, palaceScenes.length - 1)];
  }
  if (world.theme === 'changan') {
    const ancientScenes = [
      `${timeText}，长街灯火摇曳，市井与衙署之间暗流涌动，一场牵动众人生死的风暴悄然合围。`,
      `消息像夜风一样穿巷而过，往日维持体面的各路人马渐渐坐不住了，桌底下的筹码一件件亮了出来。`,
      `局势越绷越紧，退路一条条被封死，台面上的一句轻言慢语，背后都藏着你死我活的较量。`,
      `${timeText}，尘埃将落未落，所有人的选择终究要在这一刻见出真章。`,
    ];
    return ancientScenes[Math.min(chapterIdx, ancientScenes.length - 1)];
  }
  if (world.theme === 'frostpunk') {
    const frostScenes = [
      `${timeText}，穹顶外的极夜暴风雪发出低沉的呜咽，金属管道在零下数十度的严寒里微微震颤。`,
      `供暖与配给的紧绷像寒气一样渗进每一条走廊，流言比冷空气蔓延得更快，人心开始出现细密的裂纹。`,
      `红灯在各区接连亮起，妥协的空间所剩无几，每个人手里攥着的不只是立场，还有活过今晚的筹码。`,
      `${timeText}，极夜尚未退去，但这座庇护所往后的命运，已在这一刻被亲手改写。`,
    ];
    return frostScenes[Math.min(chapterIdx, frostScenes.length - 1)];
  }
  const modernScenes = [
    `${timeText}，落地窗外的城市霓虹冷冽刺眼，会议室与茶水间里表面风平浪静，手机屏幕却在一条条匿名消息中不断亮起。`,
    `传闻在各个小群里迅速发酵，原本客客气气的同事与利益方开始各自站队，每一句客套话背后都带着试探。`,
    `局面彻底摊上了台面，退无可退之际，藏在暗处的筹码与底牌接连翻出，空气紧绷得几乎一触即燃。`,
    `${timeText}，喧嚣渐近尾声，这场风暴留下的代价与格局，终于定格成无法撤回的现实。`,
  ];
  return modernScenes[Math.min(chapterIdx, modernScenes.length - 1)];
}

function buildChapterHeadingTitle(
  world: WorldState,
  chapterIdx: number,
  totalChapters: number,
  dilemmas: ResolvedDilemmaRecord[],
  groups: GroupDialogueEntry[],
  isFinal: boolean
): string {
  const historical = isHistoricalScenario(world);
  const dil = dilemmas[0];
  if (isFinal && world.ending?.ending.title) {
    return world.ending.ending.title;
  }
  if (dil) {
    // Extract the dramatic core before colon/question mark cleanly
    const cleanDil = cleanText(dil.title).replace(/[？?！!]+$/, '');
    const parts = cleanDil.split(/[：:]/);
    if (parts[0] && parts[0].length >= 4 && parts[0].length <= 16) {
      return parts[0];
    }
    return cleanDil.slice(0, 16);
  }
  if (groups.length > 0) {
    return historical ? '公堂三方对质，暗流初露锋芒' : '当面摊牌，底牌尽露';
  }
  const defaultsHist = [
    '风雨夜未眠，暗潮初起',
    '暗线交锋，人心难测',
    '步步紧逼，孤注一掷',
    '风波定局，余韵悠长',
  ];
  const defaultsMod = [
    '暗流初涌，风暴前夜',
    '明枪暗箭，各怀筹码',
    '僵局撕裂，危机临界',
    '尘埃落定，新局伊始',
  ];
  const list = historical ? defaultsHist : defaultsMod;
  if (chapterIdx === totalChapters - 1) return list[3];
  return list[Math.min(chapterIdx, list.length - 1)];
}

/** Build structured, clean, game-jargon-free chapter dossiers from any WorldState */
export function buildNovelChapterDossiers(
  world: WorldState,
  opts: MarkdownExportOptions = {}
): NovelChapterDossier[] {
  const includeInner = opts.includeInnerThoughts !== false;
  const startNum = opts.chapterIndex || 1;
  const zoneMap = getZoneMap(world);
  const shortRole = getShortRoleName(world);

  const dialoguesByTick = new Map<number, Array<{ npc: NpcAgent; turn: PlayerDialogueTurn }>>();
  for (const d of collectPlayerDialogues(world)) {
    const arr = dialoguesByTick.get(d.turn.tick) || [];
    arr.push(d);
    dialoguesByTick.set(d.turn.tick, arr);
  }

  const groupByTick = new Map<number, GroupDialogueEntry[]>();
  for (const g of world.groupDialogues || []) {
    const arr = groupByTick.get(g.tick) || [];
    arr.push(g);
    groupByTick.set(g.tick, arr);
  }

  const confByTick = new Map<number, ConfrontationScene[]>();
  for (const c of world.confrontations || []) {
    const arr = confByTick.get(c.tick) || [];
    arr.push(c);
    confByTick.set(c.tick, arr);
  }

  const dilemmaByTick = new Map<number, ResolvedDilemmaRecord[]>();
  for (const d of world.resolvedDilemmas || []) {
    const arr = dilemmaByTick.get(d.tick) || [];
    arr.push(d);
    dilemmaByTick.set(d.tick, arr);
  }

  const eventsByTick = new Map<number, WorldEvent[]>();
  for (const ev of world.events || []) {
    const arr = eventsByTick.get(ev.tick) || [];
    arr.push(ev);
    eventsByTick.set(ev.tick, arr);
  }

  const postsByTick = new Map<number, SocialPost[]>();
  for (const p of world.posts || []) {
    const arr = postsByTick.get(p.tick) || [];
    arr.push(p);
    postsByTick.set(p.tick, arr);
  }

  // Determine active tick span
  const maxActiveTick = Math.max(
    world.environment.tick,
    ...(world.turnBeats || []).map((b) => b.tick),
    ...(world.resolvedDilemmas || []).map((d) => d.tick)
  );

  // Partition ticks into 1..4 balanced narrative chapters (起承转合)
  let buckets: Array<[number, number]>;
  if (maxActiveTick <= 2) {
    buckets = [[0, maxActiveTick]];
  } else if (maxActiveTick <= 5) {
    const mid = Math.ceil(maxActiveTick / 2);
    buckets = [
      [0, mid],
      [mid + 1, maxActiveTick],
    ];
  } else if (maxActiveTick <= 8) {
    buckets = [
      [0, 2],
      [3, 5],
      [6, maxActiveTick],
    ];
  } else {
    const q1 = Math.max(2, Math.floor(maxActiveTick * 0.25));
    const q2 = Math.max(q1 + 2, Math.floor(maxActiveTick * 0.55));
    const q3 = Math.max(q2 + 2, Math.floor(maxActiveTick * 0.85));
    buckets = [
      [0, q1],
      [q1 + 1, q2],
      [q2 + 1, q3],
      [q3 + 1, maxActiveTick],
    ];
  }

  const dossiers: NovelChapterDossier[] = [];

  for (let idx = 0; idx < buckets.length; idx++) {
    const [fromTick, toTick] = buckets[idx];
    const isFinalChapter = idx === buckets.length - 1;
    const chapterDilemmas: ResolvedDilemmaRecord[] = [];
    const chapterGroups: GroupDialogueEntry[] = [];
    const sceneFacts: string[] = [];
    const dialogues: NovelChapterDossier['dialogues'] = [];
    const seenEventSummaries = new Set<string>();

    for (let t = fromTick; t <= toTick; t++) {
      // 1. Key narrative events (strictly skip noisy clue-log / system-init duplicates except opening premise)
      for (const ev of eventsByTick.get(t) || []) {
        if (ev.kind === 'clue_found') continue;
        if (t === 0 && ev.title.startsWith('推演启幕')) {
          const cleanPremise = sanitizeProseText(ev.description);
          if (cleanPremise && !seenEventSummaries.has(cleanPremise)) {
            seenEventSummaries.add(cleanPremise);
            sceneFacts.push(cleanPremise);
          }
          continue;
        }
        if (ev.kind === 'milestone' || ev.kind === 'breaking_point' || ev.kind === 'intervention' || ev.kind === 'crisis') {
          const desc = sanitizeProseText(ev.description);
          if (desc && desc.length >= 16 && !seenEventSummaries.has(desc)) {
            seenEventSummaries.add(desc);
            sceneFacts.push(desc);
          }
        }
      }

      // 2. Player 1v1 private dialogues (HIGHEST value — always keep verbatim!)
      for (const { npc, turn } of dialoguesByTick.get(t) || []) {
        const zName = zoneMap.get(npc.zoneId);
        const inner = includeInner ? formatInnerProse(turn.innerMonologue) : undefined;
        const tickPov = resolveActivePovForTick(world, t);
        const activeSpeakerName = tickPov?.roleName || shortRole;
        const activeSpeakerRole = tickPov?.title || world.playerPersona?.title || world.player?.role || '';
        dialogues.push({
          kind: 'private',
          zoneName: zName,
          context: `${activeSpeakerName}与${npc.name}私下交谈`,
          lines: [
            {
              speaker: activeSpeakerName,
              role: activeSpeakerRole,
              speech: formatQuotedSpeech(turn.playerText),
            },
            {
              speaker: npc.name,
              role: npc.role,
              speech: formatQuotedSpeech(turn.npcReply),
              innerThought: inner || undefined,
            },
          ],
          aftermath: turn.discoveredClueTitle
            ? `这一番试探并非徒劳，隐在暗处的「${cleanText(turn.discoveredClueTitle)}」终于露出端倪。`
            : undefined,
        });
      }

      // 3. Multi-NPC Roundtables (HIGHEST value — keep verbatim!)
      for (const grp of groupByTick.get(t) || []) {
        chapterGroups.push(grp);
        dialogues.push({
          kind: 'roundtable',
          context: `${grp.senderName}当面约见${grp.targetNpcNames.join('、')}同室对质`,
          lines: [
            {
              speaker: grp.senderName,
              role: world.playerPersona?.title || '',
              speech: formatQuotedSpeech(grp.playerText),
            },
            ...grp.reactions.map((rx) => ({
              speaker: rx.npcName,
              role: rx.npcRole,
              speech: formatQuotedSpeech(rx.speech),
              innerThought: includeInner ? formatInnerProse(rx.innerThought) || undefined : undefined,
            })),
          ],
          aftermath: grp.clashSummary ? sanitizeProseText(grp.clashSummary) : undefined,
        });
      }

      // 4. High-signal LLM autonomous NPC speeches (prefer real LLM posts over noisy local confrontations!)
      const llmPosts = (postsByTick.get(t) || []).filter(
        (p) => p.engineUsed === 'system2_acp' || p.engineUsed === 'system2_llm'
      );
      for (const post of llmPosts.slice(0, 2)) {
        const speech = formatQuotedSpeech(post.content);
        if (speech.length < 16) continue;
        const zName = zoneMap.get(post.zoneId);
        dialogues.push({
          kind: 'public_voice',
          zoneName: zName,
          context: `${post.authorName}在${zName || '场中'}公开表态`,
          lines: [
            {
              speaker: post.authorName,
              role: post.authorRole,
              speech,
              innerThought: includeInner ? formatInnerProse(post.innerSubtext) || undefined : undefined,
            },
          ],
        });
      }

      // 5. NPC-to-NPC Confrontations: include cleanly ONLY when no player dialogue/LLM post already dominates this tick,
      // and ALWAYS filter out robotic debug inner thoughts & stat numbers!
      const tickConfs = confByTick.get(t) || [];
      if (tickConfs.length > 0 && llmPosts.length === 0 && (dialoguesByTick.get(t) || []).length === 0) {
        const conf = tickConfs[0];
        const cleanExchanges = conf.exchanges.slice(0, 2).map((ex) => ({
          speaker: ex.speakerName,
          role: ex.speakerRole,
          speech: formatQuotedSpeech(ex.speech),
          innerThought: includeInner ? formatInnerProse(ex.innerThought) || undefined : undefined,
        }));
        if (cleanExchanges.length > 0) {
          dialogues.push({
            kind: 'npc_clash',
            zoneName: conf.zoneName,
            context: `${conf.initiatorName}与${conf.targetName}在${conf.zoneName}狭路相逢`,
            lines: cleanExchanges,
            aftermath: sanitizeProseText(conf.outcomeSummary) || undefined,
          });
        }
      }

      // 6. Crisis Dilemmas (Climax Decisions!)
      for (const dil of dilemmaByTick.get(t) || []) {
        chapterDilemmas.push(dil);
      }
    }

    const startClock = getTickClockLabel(world, Math.max(fromTick, fromTick === 0 && toTick > 0 ? 1 : fromTick));
    const endClock = getTickClockLabel(world, toTick);
    const timeSpanLabel = startClock === endClock ? startClock : `${startClock} 至 ${endClock}`;
    const chapterTitle = buildChapterHeadingTitle(
      world,
      idx,
      buckets.length,
      chapterDilemmas,
      chapterGroups,
      isFinalChapter
    );

    const chapterPov = resolveChapterPov(world, fromTick, toTick);
    dossiers.push({
      chapterNumber: startNum + idx,
      chapterTitle,
      tickRange: [fromTick, toTick],
      timeSpanLabel,
      atmosphereHint: getAtmosphereProse(world, idx, startClock),
      sceneFacts: sceneFacts.slice(0, 4),
      dialogues,
      dilemmas: chapterDilemmas.map((d) => ({
        title: sanitizeProseText(d.title),
        choiceLabel: sanitizeProseText(d.choiceLabel),
        outcome: sanitizeProseText(d.outcomeSummary),
      })),
      isFinalChapter,
      povRoleName: chapterPov?.roleName,
      povRoleTitle: chapterPov?.title,
    });
  }

  return dossiers;
}

// ============================================================================
// 1. Pure Literary Novel Prose Exporter (1ms Zero-LLM Instant Fiction Draft)
// ZERO game UI badges, ZERO bullet lists, ZERO stat tooltips, ZERO spoilers!
// ============================================================================

const SPEECH_VERBS_FIRST = ['沉声道', '开口道', '直视对方，缓缓说道', '径直发问'];
const SPEECH_VERBS_REPLY = ['听罢，不动声色地回道', '神色微凝，答道', '略作沉吟，淡淡说道', '迎上目光，冷然答道'];
const INNER_BRIDGES = [
  '话虽如此，他心底却早已转过另一层念头：',
  '面上滴水不漏，暗地里他却冷冷盘算着：',
  '出口之言滴水不沾，可他心里比谁都清楚：',
  '表面稳如泰山，心下却已暗生警觉：',
];

function weaveDialogueIntoProse(
  block: NovelChapterDossier['dialogues'][number],
  seqIdx: number
): string[] {
  const paras: string[] = [];

  if (block.kind === 'private' && block.lines.length >= 2) {
    const [asker, responder] = block.lines;
    const locLead = block.zoneName ? `在${block.zoneName}一隅，` : '';
    const askVerb = SPEECH_VERBS_FIRST[seqIdx % SPEECH_VERBS_FIRST.length];
    paras.push(`${locLead}${asker.speaker}看着眼前的${responder.speaker}，${askVerb}：“${asker.speech}”`);

    const { action, dialogue } = extractLeadingStageDirection(responder.speech);
    if (action) {
      paras.push(`${responder.speaker}${action}，缓缓答道：“${dialogue}”`);
    } else {
      const replyVerb = SPEECH_VERBS_REPLY[seqIdx % SPEECH_VERBS_REPLY.length];
      paras.push(`${responder.speaker}${replyVerb}：“${dialogue}”`);
    }

    if (responder.innerThought) {
      const bridge = INNER_BRIDGES[seqIdx % INNER_BRIDGES.length];
      paras.push(`${bridge}${responder.innerThought}`);
    }
    if (block.aftermath) {
      paras.push(block.aftermath);
    }
    return paras;
  }

  if (block.kind === 'roundtable' && block.lines.length >= 2) {
    const [opener, ...others] = block.lines;
    const names = others.map((o) => o.speaker).join('、');
    paras.push(
      `堂内灯影沉沉，${opener.speaker}索性将${names}一并请进同一间屋子摊牌。不等众人寒暄落座，${opener.speaker}便先声夺人：“${opener.speech}”`
    );

    others.forEach((o, i) => {
      const { action, dialogue } = extractLeadingStageDirection(o.speech);
      const lead =
        i === 0
          ? `${o.speaker}率先接过话头`
          : i === others.length - 1
            ? `一旁的${o.speaker}终于按捺不住`
            : `${o.speaker}听罢，顺势插话`;
      if (action) {
        paras.push(`${lead}，${action}：“${dialogue}”`);
      } else {
        paras.push(`${lead}：“${dialogue}”`);
      }
      if (o.innerThought) {
        paras.push(`旁人只听见这番说辞，却无人知晓${o.speaker}心底真正算计的是——${o.innerThought}`);
      }
    });

    if (block.aftermath) {
      paras.push(`一室之内暗锋交错，${block.aftermath}${/[。！？]$/.test(block.aftermath) ? '' : '。'}`);
    }
    return paras;
  }

  if (block.kind === 'npc_clash' && block.lines.length >= 2) {
    const [first, second] = block.lines;
    const loc = block.zoneName ? `在${block.zoneName}` : '当场';
    paras.push(`另一头，${first.speaker}与${second.speaker}${loc}狭路相逢，气氛骤然降至冰点。`);
    const p1 = extractLeadingStageDirection(first.speech);
    paras.push(`${first.speaker}${p1.action ? p1.action : '冷声发难'}：“${p1.dialogue}”`);
    const p2 = extractLeadingStageDirection(second.speech);
    paras.push(`${second.speaker}${p2.action ? p2.action : '寸步不让，回敬道'}：“${p2.dialogue}”`);
    if (block.aftermath) {
      paras.push(`${block.aftermath}${/[。！？]$/.test(block.aftermath) ? '' : '。'}`);
    }
    return paras;
  }

  // Public voice / monologue scene
  for (const line of block.lines) {
    const { action, dialogue } = extractLeadingStageDirection(line.speech);
    const loc = block.zoneName ? `${block.zoneName}里，` : '';
    if (action) {
      paras.push(`${loc}${line.speaker}${action}：“${dialogue}”`);
    } else {
      paras.push(`${loc}${line.speaker}环视左右，说道：“${dialogue}”`);
    }
    if (line.innerThought) {
      paras.push(`可转身之后，${line.speaker}心头暗忖：${line.innerThought}`);
    }
  }
  return paras;
}

export function buildNovelChapterMarkdown(
  world: WorldState,
  opts: MarkdownExportOptions = {}
): MarkdownExportResult {
  const historical = isHistoricalScenario(world);
  const stats = computeStats(world);
  const shortRole = getShortRoleName(world);
  const dossiers = buildNovelChapterDossiers(world, opts);

  const endingTitle = world.ending?.ending.title;
  const docTitle = endingTitle ? `《${world.title}》· ${endingTitle}` : `《${world.title}》`;

  const lines: string[] = [];

  // Clean book-style title page — NO game scores, NO emojis, NO spoiler verdict
  lines.push(`# ${world.title}`);
  lines.push('');
  const epigraph = world.playerPersona?.goalSummary
    ? `以${shortRole}之眼入局——${cleanText(world.playerPersona.goalSummary)}。`
    : cleanText(world.subtitle || world.environment.headline);
  lines.push(`> *${epigraph}*`);
  lines.push('');

  let seqCounter = 0;
  const hasMultiPov = Boolean(world.povTimeline && world.povTimeline.length > 1);
  let prevChapterPovName: string | undefined;

  for (const ch of dossiers) {
    const numZh = toChineseNumber(ch.chapterNumber);
    const heading = historical
      ? `## 第${numZh}回　${ch.chapterTitle}`
      : `## 第${numZh}章　${ch.chapterTitle}`;

    lines.push(heading);
    lines.push('');

    // Multi-POV literary perspective transition (pure prose, zero game jargon)
    if (hasMultiPov && ch.povRoleName) {
      if (!prevChapterPovName) {
        lines.push(
          historical
            ? `这一段风云，且先从${ch.povRoleName}眼中所见落笔。`
            : `这一程风浪，先从${ch.povRoleName}的眼中所见缓缓展开。`
        );
        lines.push('');
      } else if (ch.povRoleName !== prevChapterPovName) {
        lines.push(
          historical
            ? `笔锋一转，且将目光移至${ch.povRoleName}身侧。同一场压城风雨，落在不同人眼中，竟是截然不同的光景。`
            : `目光悄然移向${ch.povRoleName}这边。同一场风暴，换作站在另一侧回望，台面下的风向早已全然不同。`
        );
        lines.push('');
      }
      prevChapterPovName = ch.povRoleName;
    }

    // Opening atmosphere paragraph
    lines.push(ch.atmosphereHint);
    lines.push('');

    // Opening historical / situational facts woven as narrative prose (NO bullets!)
    if (ch.sceneFacts.length > 0) {
      lines.push(ch.sceneFacts.slice(0, 2).join(''));
      lines.push('');
    }

    // All dialogues, roundtables & clashes woven as clean Chinese fiction paragraphs
    for (const dlg of ch.dialogues) {
      const paras = weaveDialogueIntoProse(dlg, seqCounter++);
      for (const p of paras) {
        lines.push(p);
        lines.push('');
      }
    }

    // Additional mid-chapter plot turns (if any remain)
    if (ch.sceneFacts.length > 2) {
      lines.push(`风波并未就此停歇。${ch.sceneFacts.slice(2).join('')}`);
      lines.push('');
    }

    // Climax decision moments woven as dramatic narrative turning points
    const chapterActor = ch.povRoleName || shortRole;
    for (const dil of ch.dilemmas) {
      lines.push(
        `局势逼至绝境，再无半分退让余地。面对“${dil.title}”的生死抉择，${chapterActor}权衡再三，终究咬牙落子——${dil.choiceLabel}。`
      );
      lines.push('');
      if (dil.outcome) {
        lines.push(`${dil.outcome}${/[。！？]$/.test(dil.outcome) ? '' : '。'}`);
        lines.push('');
      }
    }

    // Final chapter resolution & literary epilogue
    if (ch.isFinalChapter) {
      if (world.ending) {
        lines.push(cleanText(world.ending.ending.epilogue));
        lines.push('');
      }
      if (world.latestReport?.futureForecast) {
        lines.push(
          `风声暂歇，却无人敢言此事已了。${sanitizeProseText(world.latestReport.futureForecast)}`
        );
        lines.push('');
      }
    }
  }

  // Literary Rashomon Appendix when Fog of War was enabled and hidden truths exist
  if (world.fogOfWarEnabled) {
    const rashomonItems = buildRashomonRevealTimeline(world);
    if (rashomonItems.length > 0) {
      lines.push('## 番外　拨云见日（幕后罗生门）');
      lines.push('');
      lines.push(
        historical
          ? '身在局中者，目力终究限于一室一隅。待风浪暂歇、迷雾散尽，那些曾隔着高墙、雨夜与客套寒暄悄然落下的暗棋与真心，方才一一浮出水面。'
          : '置身风暴中心的人，往往只能听见眼前的只言片语。待尘埃落定、迷雾褪去，那些曾在紧闭的门后、深夜私聊与客套笑容背后悄然发生的一切，才真正拼出完整的真相。'
      );
      lines.push('');

      const shockRank = { bombshell: 3, high: 2, medium: 1 } as const;
      const featured = [...rashomonItems]
        .sort((a, b) => shockRank[b.shockLevel] - shockRank[a.shockLevel] || a.tick - b.tick)
        .slice(0, 14)
        .sort((a, b) => a.tick - b.tick);

      const rashomonBridges = [
        '然而帷幕背后真正的实情却是——',
        '可无人知晓的是，门后真正发生过的却是另一番光景——',
        '待事后追根溯源，众人才惊觉彼时暗处真正的算计原是——',
        '直到云开雾散，藏在表象之下的真相才水落石出——',
      ];

      featured.forEach((item, idx) => {
        const surface = ensureProseSentence(item.whatYouSaw);
        const reality = ensureProseSentence(item.whatActuallyHappened);
        if (!reality) return;
        const zonePhrase =
          item.zoneName && item.zoneName !== '暗处风声' ? `在${item.zoneName}一带，` : '彼时暗潮之下，';
        const rawTime = cleanText(item.clockLabel.split('·')[0] || '');
        const timePhrase = rawTime && !/^第\d+幕$/.test(rawTime) ? `${rawTime}，` : '';
        const bridge = rashomonBridges[idx % rashomonBridges.length];
        if (surface) {
          lines.push(`${timePhrase}${zonePhrase}当时落入耳目中的风声不过是：${surface}${bridge}${reality}`);
        } else {
          lines.push(`${timePhrase}${zonePhrase}${bridge}${reality}`);
        }
        lines.push('');
      });
    }
  }

  // Subtle book-end colophon (clean, unintrusive, 1 line)
  lines.push('---');
  lines.push('');
  lines.push(
    `*（本卷据 Worldloom 织世沙盘 · ${getActiveBranchLabel(world)} 推演实录自动编排；如需更高文学润色，可点击右侧「AI 作家逐回执笔」生成出版级长篇成稿。）*`
  );

  const markdown = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  const filename = `Worldloom_${sanitizeFilenameSegment(world.title)}_${sanitizeFilenameSegment(shortRole)}_小说正文_第${world.environment.tick}幕.md`;

  return {
    format: 'novel',
    title: docTitle,
    filename,
    markdown,
    wordCount: countReadableWords(markdown),
    stats,
    engineUsed: 'local_deterministic',
    isAiPolished: false,
  };
}

// ============================================================================
// 2. Executive Situation & Stakeholder Analysis Briefing Exporter
// ============================================================================

export function buildSituationBriefingMarkdown(
  world: WorldState,
  opts: MarkdownExportOptions = {}
): MarkdownExportResult {
  const includeInnerThoughts = opts.includeInnerThoughts !== false;
  const includeLedger = opts.includeLedger !== false;
  const stats = computeStats(world);
  const branchLabel = getActiveBranchLabel(world);
  const roleLabel = getPlayerRoleLabel(world);
  const shortRole = getShortRoleName(world);
  const factionMap = getFactionMap(world);
  const zoneMap = getZoneMap(world);
  const { start, end } = pickStartAndEndVitals(world);
  const dateStr = new Date().toISOString().slice(0, 10);

  const docTitle = `《${world.title}》局势复盘与利益分析简报`;
  const lines: string[] = [];

  lines.push(`# 局势复盘与多方利益分析简报：${world.title}`);
  lines.push('');
  lines.push('| 分析维度 | 核心信息 |');
  lines.push('|---|---|');
  lines.push(`| **推演标的** | ${escapeTableCell(world.title)}${world.subtitle ? `（${escapeTableCell(world.subtitle)}）` : ''} |`);
  lines.push(`| **操盘 / 观察视角** | ${escapeTableCell(roleLabel)} |`);
  lines.push(`| **世界线分支** | ${escapeTableCell(branchLabel)}（共 ${stats.branches} 条分支） |`);
  lines.push(`| **时间进度** | 第 ${world.environment.tick} / ${world.environment.maxTicks} 幕（${escapeTableCell(world.environment.clockLabel)}） |`);
  lines.push(
    `| **当前定性 / 结局** | ${world.ending ? `\`[${world.ending.ending.rank}] ${escapeTableCell(world.ending.ending.title)}\`（评分 ${world.ending.score}/1000）` : '阶段性推演复盘（尚未锁定终局）'} |`
  );
  lines.push(
    `| **交互取证密度** | 1v1 交锋 ${stats.dialogues} 轮 · 多人圆桌 ${stats.groupConfrontations} 场 · 关键拍板 ${stats.dilemmas} 次 · 铁证线索 ${stats.clues} 条 |`
  );
  lines.push(`| **报告生成日期** | ${dateStr}（Worldloom · 织世沙盘） |`);
  lines.push('');

  lines.push('## 一、执行摘要与全局态势演变');
  lines.push('');
  if (world.latestReport?.aiVerdict) {
    lines.push(`> **核心判词**：${cleanText(world.latestReport.aiVerdict)}`);
    lines.push('');
  } else if (world.ending) {
    lines.push(`> **核心判词**：${cleanText(world.ending.ending.verdict)}`);
    lines.push('');
  }
  lines.push(`- **当前核心态势**：${cleanText(world.environment.headline)}`);
  if (world.latestReport?.executiveSummary) {
    lines.push(`- **全局复盘综述**：${cleanText(world.latestReport.executiveSummary)}`);
  }
  if (world.activeMission) {
    const mStatus =
      world.activeMission.status === 'completed'
        ? '✅ 已达成'
        : world.activeMission.status === 'failed'
          ? '❌ 未达成'
          : `⏳ 推进中（${world.activeMission.progressPercent}%）`;
    lines.push(`- **核心使命状态**：《${world.activeMission.title}》— ${mStatus}`);
  }
  lines.push('');

  lines.push('### 宏观五维态势起止对照');
  lines.push('');
  lines.push('| 核心指标 | 起始值（序幕） | 当前 / 终盘值 | 净变动 | 态势判读 |');
  lines.push('|---|---:|---:|---:|---|');
  const vitalsRows: Array<{ label: string; s: number; e: number; invert?: boolean }> = [
    { label: '社会秩序 (Order)', s: start.order, e: end.order },
    { label: '群体信任 (Trust)', s: start.trust, e: end.trust },
    { label: '关键资源 (Resources)', s: start.resources, e: end.resources },
    { label: '危机恐慌 (Panic)', s: start.panic, e: end.panic, invert: true },
    { label: '士气凝聚 (Morale)', s: start.morale, e: end.morale },
  ];
  for (const row of vitalsRows) {
    const delta = Math.round(row.e - row.s);
    const eRounded = Math.round(row.e);
    let assessment = '平稳可控';
    if (row.invert) {
      assessment = eRounded >= 70 ? '🔴 高危承压，易触发次生失控' : eRounded >= 50 ? '🟠 暗流涌动，需防扩散' : '🟢 情绪受控';
    } else {
      assessment = eRounded <= 35 ? '🔴 严重透支，防线脆弱' : eRounded >= 65 ? '🟢 稳健充足' : '🟡 脆弱平衡';
    }
    lines.push(
      `| ${row.label} | ${Math.round(row.s)} | **${eRounded}** | \`${formatSignedDelta(delta)}\` | ${assessment} |`
    );
  }
  lines.push('');

  if (includeLedger && ((world.scenarioLedger && world.scenarioLedger.length > 0) || (world.institutionalRules && world.institutionalRules.length > 0))) {
    lines.push('## 二、硬账本约束与制度红线审计');
    lines.push('');
    if (world.scenarioLedger && world.scenarioLedger.length > 0) {
      lines.push('| 硬账本指标 | 当前读数 | 目标 / 基准 | 风险评级 | 制度约束说明 |');
      lines.push('|---|---:|---|---|---|');
      for (const item of world.scenarioLedger) {
        const cleanTarget = item.targetLabel ? item.targetLabel.replace(/^\/\s*/, '') : '—';
        lines.push(
          `| **${escapeTableCell(item.label)}** | \`${Math.round(item.value)}${escapeTableCell(item.unit)}\` | ${escapeTableCell(cleanTarget)} | ${formatLedgerStatus(item)} | ${escapeTableCell(item.hint)} |`
        );
      }
      lines.push('');
    }
    if (world.institutionalRules && world.institutionalRules.length > 0) {
      lines.push('### 支配本局博弈的制度铁律');
      lines.push('');
      for (const rule of world.institutionalRules) {
        lines.push(`- ${cleanText(rule)}`);
      }
      lines.push('');
    }
  }

  lines.push('## 三、关键干系人利益矩阵与阵营格局');
  lines.push('');
  lines.push('### 阵营势力一览');
  lines.push('');
  lines.push('| 阵营 | 核心主张 / 诉求 | 内部凝聚力 | 局势影响力 |');
  lines.push('|---|---|---:|---:|');
  for (const f of world.factions) {
    lines.push(
      `| **${escapeTableCell(f.name)}** | ${escapeTableCell(f.agenda || f.ideology)} | ${Math.round(f.cohesion)} | ${Math.round(f.influence)} |`
    );
  }
  lines.push('');

  lines.push('### 人物筹码、心智与隐藏风险表');
  lines.push('');
  if (includeInnerThoughts) {
    lines.push('| 人物 | 职位 / 阵营 | 所在区域 | 心态 / 压力 / 信任 | 互动轮次 | 隐藏议程与关键软肋 |');
    lines.push('|---|---|---|---|---:|---|');
  } else {
    lines.push('| 人物 | 职位 / 阵营 | 所在区域 | 心态 / 压力 / 信任 | 互动轮次 | 公开定位与动态状态 |');
    lines.push('|---|---|---|---|---:|---|');
  }

  const playerNpcId = world.playerPersona?.mode === 'role' ? world.playerPersona.npcId : undefined;
  for (const npc of world.npcs) {
    const fac = factionMap.get(npc.factionId);
    const zName = zoneMap.get(npc.zoneId) || '未知';
    const moodText = MOOD_ZH[npc.dominantMood] || npc.dominantMood;
    const chatCnt = (npc.playerConversationHistory || []).length;
    const breakFlag = npc.breakingPointTriggered ? ` ⚡已突破防线(${npc.breakingPointLabel || '临界'})` : '';
    const nameCol = npc.id === playerNpcId ? `**${escapeTableCell(npc.name)}**（主视角）` : `**${escapeTableCell(npc.name)}**`;
    const hiddenCol = includeInnerThoughts
      ? `${escapeTableCell(npc.secretAgenda)}${npc.vulnerability ? `；软肋：${escapeTableCell(npc.vulnerability)}` : ''}${breakFlag}`
      : `${escapeTableCell(npc.bio)}${breakFlag}`;
    lines.push(
      `| ${nameCol} | ${escapeTableCell(npc.role)}${fac ? ` · ${escapeTableCell(fac.name)}` : ''} | ${escapeTableCell(zName)} | ${moodText} · 压${Math.round(npc.emotions.stress)} / 信${Math.round(npc.emotions.trust)} | ${chatCnt} 轮 | ${hiddenCol} |`
    );
  }
  lines.push('');

  lines.push('## 四、关键决策链、圆桌博弈与转折复盘');
  lines.push('');
  if (world.resolvedDilemmas && world.resolvedDilemmas.length > 0) {
    lines.push('### 核心两难拍板清单');
    lines.push('');
    lines.push('| 幕次 | 危机议题 | 最终方案 | 直接因果后果 |');
    lines.push('|---|---|---|---|');
    for (const d of world.resolvedDilemmas) {
      lines.push(
        `| 第 ${d.tick} 幕（${escapeTableCell(getTickClockLabel(world, d.tick))}） | **${escapeTableCell(d.title)}** | ${escapeTableCell(d.choiceLabel)} | ${escapeTableCell(d.outcomeSummary)} |`
      );
    }
    lines.push('');
  }

  if (world.groupDialogues && world.groupDialogues.length > 0) {
    lines.push('### 多方圆桌对质纪要');
    lines.push('');
    for (const grp of world.groupDialogues) {
      lines.push(
        `- **第 ${grp.tick} 幕（${grp.clockLabel}）｜${grp.senderName} 召集 ${grp.targetNpcNames.join('、')}**：议题「${cleanText(grp.playerText)}」`
      );
      if (grp.clashSummary) {
        lines.push(`  - **博弈结论**：${cleanText(grp.clashSummary)}`);
      }
      for (const rx of grp.reactions) {
        const deltaStr =
          typeof rx.attitudeDelta === 'number' ? `（态度 ${formatSignedDelta(rx.attitudeDelta)}）` : '';
        lines.push(`  - ${rx.npcName}${deltaStr}：「${cleanText(rx.speech)}」`);
      }
    }
    lines.push('');
  }

  const allDialogues = collectPlayerDialogues(world);
  if (allDialogues.length > 0) {
    lines.push('### 关键 1v1 试探与口风摘要');
    lines.push('');
    for (const { npc, turn } of allDialogues.slice(0, 12)) {
      const decTag = turn.isDeceptive ? ' `⚠️ 表里不一`' : '';
      lines.push(`- **第 ${turn.tick} 幕 · 对 ${npc.name}（${npc.role}）**${decTag}`);
      lines.push(`  - 追问：${cleanText(turn.playerText)}`);
      lines.push(`  - 公开回应：${cleanText(turn.npcReply)}`);
      if (includeInnerThoughts && turn.innerMonologue) {
        lines.push(`  - 真实盘算：${cleanText(turn.innerMonologue)}`);
      }
    }
    lines.push('');
  }

  lines.push('## 五、信息隔离审计：关键证据与谣言谱系');
  lines.push('');
  if (world.clues && world.clues.length > 0) {
    lines.push('### 已掌握关键线索 / 证据链');
    lines.push('');
    lines.push('| 获证幕次 | 线索标题 | 可靠度 | 来源人物 | 证据摘要 |');
    lines.push('|---|---|---|---|---|');
    for (const c of world.clues) {
      lines.push(
        `| 第 ${c.discoveredAtTick} 幕 | **${escapeTableCell(c.title)}** | ${RELIABILITY_ZH[c.reliability] || c.reliability} | ${escapeTableCell(c.sourceNpcName)} | ${escapeTableCell(c.summary)} |`
      );
    }
    lines.push('');
  } else {
    lines.push('- 本局尚未正式归档独立实证线索。');
    lines.push('');
  }

  if (world.rumors && world.rumors.length > 0) {
    lines.push('### 舆情与谣言传染谱系');
    lines.push('');
    lines.push('| 议题 / 谣言 | 源头 | 真实度 | 知晓人数 / 相信人数 | 情绪指向 | 核心内容 |');
    lines.push('|---|---|---:|---|---|---|');
    for (const r of world.rumors) {
      const total = Math.max(1, world.npcs.length);
      const reachPct = Math.round((r.carrierIds.length / total) * 100);
      lines.push(
        `| **${escapeTableCell(r.title)}** | ${escapeTableCell(r.originActorName)} | ${Math.round(r.truthfulness)}% | ${r.carrierIds.length} 人知晓（${reachPct}%） / ${r.believerIds.length} 人轻信 | ${EMOTION_CHARGE_ZH[r.emotionalCharge] || r.emotionalCharge} | ${escapeTableCell(r.content)} |`
      );
    }
    lines.push('');
  }

  if (world.playerPromises && world.playerPromises.length > 0) {
    const exposures = world.hypocrisyExposures || [];
    const exposedCount = world.playerPromises.filter(
      (p) => p.status === 'exposed' || p.status === 'contradicted'
    ).length;
    lines.push('### 玩家言行反噬与信用审计');
    lines.push('');
    lines.push(
      `- **信用盘点**：当前公信力 \`${Math.round(world.player.credibility)}/100\` · 已追踪关键表态与承诺 \`${world.playerPromises.length}\` 条 · 触发口径冲突/拆穿 \`${exposedCount}\` 条 · 现场反噬事件 \`${exposures.length}\` 次。`
    );
    lines.push('');
    lines.push('| 幕次 | 承诺对象 | 立场与议题 | 承诺原话 | 信用状态 |');
    lines.push('|---|---|---|---|---|');
    for (const p of world.playerPromises) {
      const aud = p.audienceNames.length > 0 ? p.audienceNames.join('、') : '在场众人';
      const stanceTag = PROMISE_STANCE_ZH[p.stance] || p.stance;
      const statusTag = PROMISE_STATUS_ZH[p.status] || p.status;
      lines.push(
        `| 第 ${p.tick} 幕 | ${escapeTableCell(aud)} | ${escapeTableCell(stanceTag)} · ${escapeTableCell(p.topic)} | ${escapeTableCell(p.quote)} | ${statusTag} |`
      );
    }
    lines.push('');
    if (exposures.length > 0) {
      lines.push('**当场揭穿与言行反噬实录**：');
      lines.push('');
      for (const exp of exposures) {
        lines.push(
          `- **第 ${exp.tick} 幕 · ${escapeTableCell(exp.exposerNpcName)}（${escapeTableCell(exp.exposerRole)}）当面拆穿**（公信力 \`-${exp.credibilityPenalty}\`）：此前对 ${escapeTableCell(exp.earlierAudience)} 承诺「${cleanText(exp.earlierPromiseQuote)}」，随后改口「${cleanText(exp.laterContradictionQuote)}」。`
        );
      }
      lines.push('');
    }
  }

  lines.push('## 六、平行世界线对照、二阶风险预警与反事实建议');
  lines.push('');
  if (world.branches.length > 1) {
    lines.push('### 多世界线方案对照表');
    lines.push('');
    lines.push('| 世界线 | 分叉节点与假设 | 推进幕数 | 秩序 / 信任 / 资源 / 恐慌 | 阶段标题 |');
    lines.push('|---|---|---:|---|---|');
    for (const b of world.branches) {
      const mark = b.id === world.activeBranchId ? ' ★当前' : '';
      lines.push(
        `| **${escapeTableCell(b.label)}**${mark} | 第 ${b.forkTick} 幕 · ${escapeTableCell(b.forkReason)} | ${b.currentTick} | ${Math.round(b.vitals.order)} / ${Math.round(b.vitals.trust)} / ${Math.round(b.vitals.resources)} / ${Math.round(b.vitals.panic)} | ${escapeTableCell(b.headline)} |`
      );
    }
    lines.push('');
  }

  if (world.latestReport?.futureForecast) {
    lines.push(`- **二阶风险与未来展望**：${cleanText(world.latestReport.futureForecast)}`);
  } else {
    const topStressNpcs = [...world.npcs]
      .sort((a, b) => b.emotions.stress - a.emotions.stress)
      .slice(0, 2)
      .map((n) => `${n.name}（压力 ${Math.round(n.emotions.stress)}）`)
      .join('、');
    lines.push(
      `- **即时风险预警**：当前高压人物集中在 ${topStressNpcs}；若危机恐慌（${Math.round(end.panic)}）或低信任（${Math.round(end.trust)}）持续发酵，极易诱发阵营倒戈或公开失控。`
    );
  }

  if (world.latestReport?.counterfactualSuggestion) {
    lines.push(`- **反事实破局建议**：${cleanText(world.latestReport.counterfactualSuggestion)}`);
  } else {
    lines.push(
      `- **反事实复盘建议**：建议在关键拍板节点「分裂平行世界线」，分别测试「信息透明与结盟兜底」与「强硬压制与切割止损」两套路径，用蝴蝶效应偏移指数对比长期代价。`
    );
  }

  if (world.graph) {
    lines.push(
      `- **时序知识图谱覆盖**：已记录 \`${world.graph.nodes.length}\` 个实体节点与 \`${world.graph.edges.length}\` 条因果关系边（本地 Temporal GraphRAG 可随时溯源）。`
    );
  }

  const markdown = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  const filename = `Worldloom_${sanitizeFilenameSegment(world.title)}_${sanitizeFilenameSegment(shortRole)}_局势简报_第${world.environment.tick}幕.md`;

  return {
    format: 'briefing',
    title: docTitle,
    filename,
    markdown,
    wordCount: countReadableWords(markdown),
    stats,
    engineUsed: 'local_deterministic',
    isAiPolished: false,
  };
}

export function buildWorldMarkdownExport(
  world: WorldState,
  format: MarkdownExportFormat,
  opts: MarkdownExportOptions = {}
): MarkdownExportResult {
  return format === 'novel'
    ? buildNovelChapterMarkdown(world, opts)
    : buildSituationBriefingMarkdown(world, opts);
}
