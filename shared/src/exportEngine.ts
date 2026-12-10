// ============================================================================
// Worldloom (织世沙盘) - Creator Narrative & Strategic Briefing Markdown Engine
// Pure, zero-dependency exporter shared by server, client, and GitHub Pages.
// Converts any live or completed WorldState into:
//   1. Literary Serialized Novel Chapter Draft (.md)
//   2. Executive Situation & Stakeholder Analysis Briefing (.md)
// ============================================================================

import type {
  ClueItem,
  ConfrontationScene,
  DominantMood,
  GroupDialogueEntry,
  NpcAgent,
  PlayerDialogueTurn,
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
  /** Include character inner monologues / hidden agendas as annotated subtext (default true) */
  includeInnerThoughts?: boolean;
  /** Include institutional hard ledger tables/snapshots when present (default true) */
  includeLedger?: boolean;
  /** Optional chapter / issue index override for serialized writers */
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

function cleanText(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();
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
  return '全局视角';
}

function getActiveBranchLabel(world: WorldState): string {
  const active = world.branches.find((b) => b.id === world.activeBranchId);
  return active?.label || '世界线 α · 原点';
}

function getFactionMap(world: WorldState): Map<string, { name: string; color: string; ideology: string; agenda: string; cohesion: number; influence: number }> {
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
  return tick === 0 ? '序幕' : `第 ${tick} 幕`;
}

// ============================================================================
// 1. Literary Serialized Novel Chapter Draft Exporter
// ============================================================================

export function buildNovelChapterMarkdown(
  world: WorldState,
  opts: MarkdownExportOptions = {}
): MarkdownExportResult {
  const includeInnerThoughts = opts.includeInnerThoughts !== false;
  const includeLedger = opts.includeLedger !== false;
  const historical = isHistoricalScenario(world);
  const stats = computeStats(world);
  const branchLabel = getActiveBranchLabel(world);
  const roleLabel = getPlayerRoleLabel(world);
  const shortRole = getShortRoleName(world);
  const factionMap = getFactionMap(world);
  const zoneMap = getZoneMap(world);
  const chapterNum = opts.chapterIndex || 1;
  const dateStr = new Date().toISOString().slice(0, 10);

  const endingTitle = world.ending?.ending.title;
  const docTitle = endingTitle
    ? `《${world.title}》· ${endingTitle}`
    : `《${world.title}》· 第 ${world.environment.tick} 幕推演稿`;

  const chapterHeading = historical
    ? `第 ${chapterNum} 回｜${endingTitle || world.environment.headline || world.title}`
    : `第 ${chapterNum} 章｜${endingTitle || world.environment.headline || world.title}`;

  const lines: string[] = [];

  // Frontmatter-style clean metadata header
  lines.push(`# ${chapterHeading}`);
  lines.push('');
  lines.push(`> **出自世界**：${world.title}${world.subtitle ? `（${world.subtitle}）` : ''}`);
  lines.push(
    `> **叙事视角**：${roleLabel} ｜ **世界线**：${branchLabel} ｜ **演进进度**：第 ${world.environment.tick}/${world.environment.maxTicks} 幕（${world.environment.clockLabel}）`
  );
  if (world.ending) {
    lines.push(
      `> **终章定格**：\`[${world.ending.ending.rank}] ${world.ending.ending.title}\`（综合评分 ${world.ending.score}/1000）`
    );
  }
  lines.push(`> **导出时间**：${dateStr} ｜ *由 Worldloom · 织世沙盘自动编织，可直接用于长篇小说连载、影视分场或支线改写*`);
  lines.push('');

  // Opening World Premise & Hard Institutional Constraints
  lines.push('---');
  lines.push('');
  lines.push(historical ? '## 卷首引子 · 时局与暗流' : '## 序幕 · 局势与风暴起点');
  lines.push('');
  lines.push(`风暴落幕时的时局写照：**${cleanText(world.environment.headline)}**。`);
  if (world.playerPersona?.goalSummary) {
    lines.push('');
    lines.push(`在这场博弈之中，以 **${shortRole}** 的视角入局，始终悬在头顶的死题只有一句：**「${cleanText(world.playerPersona.goalSummary)}」**。`);
  }

  if (includeLedger && world.scenarioLedger && world.scenarioLedger.length > 0) {
    lines.push('');
    lines.push('### 铁律与硬账本（支撑剧情不降智的现实约束）');
    lines.push('');
    for (const item of world.scenarioLedger) {
      const cleanTarget = item.targetLabel ? item.targetLabel.replace(/^\/\s*/, '') : '';
      const targetStr = cleanTarget ? `（目标：${cleanTarget}）` : '';
      lines.push(
        `- **${item.label}**：\`${Math.round(item.value)}${item.unit}\`${targetStr} — ${formatLedgerStatus(item)}（${cleanText(item.hint)}）`
      );
    }
  }

  // Cast Dramatis Personae
  lines.push('');
  lines.push('## 登场人物志（立场 · 软肋 · 暗线）');
  lines.push('');
  const playerNpcId = world.playerPersona?.mode === 'role' ? world.playerPersona.npcId : undefined;
  const sortedNpcs = [...world.npcs].sort((a, b) => {
    if (a.id === playerNpcId) return -1;
    if (b.id === playerNpcId) return 1;
    const chatsA = (a.playerConversationHistory || []).length;
    const chatsB = (b.playerConversationHistory || []).length;
    if (chatsB !== chatsA) return chatsB - chatsA;
    return b.influence - a.influence;
  });

  for (const npc of sortedNpcs) {
    const fac = factionMap.get(npc.factionId);
    const zoneName = zoneMap.get(npc.zoneId) || '未知地点';
    const isSelf = npc.id === playerNpcId;
    const selfBadge = isSelf ? ' · **【本篇主视点】**' : '';
    const moodText = MOOD_ZH[npc.dominantMood] || npc.dominantMood;
    const bondSnippet =
      npc.bonds && npc.bonds.length > 0
        ? `；关键纠葛：${npc.bonds
            .slice(0, 2)
            .map((b) => `与${b.targetName || b.targetId}（${b.relationTag}）`)
            .join('、')}`
        : '';

    lines.push(
      `- **${npc.name}**（${npc.role}${fac ? ` · ${fac.name}` : ''}）${selfBadge}：当下位于「${zoneName}」，神态${moodText}。${cleanText(npc.bio)}${bondSnippet}。`
    );
    if (includeInnerThoughts && npc.secretAgenda) {
      lines.push(`  - *【作者暗线注释】隐秘算盘：${cleanText(npc.secretAgenda)}${npc.vulnerability ? ` ｜ 软肋：${cleanText(npc.vulnerability)}` : ''}*`);
    }
  }

  // Chronological Act-by-Act Narrative Body
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push(historical ? '## 正文 · 逐幕风云实录' : '## 正文 · 逐幕剧情演进');
  lines.push('');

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

  const beatByTick = new Map<number, TurnBeat>();
  for (const b of world.turnBeats || []) {
    beatByTick.set(b.tick, b);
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

  const tickSet = new Set<number>();
  for (const k of beatByTick.keys()) tickSet.add(k);
  for (const k of dialoguesByTick.keys()) tickSet.add(k);
  for (const k of groupByTick.keys()) tickSet.add(k);
  for (const k of confByTick.keys()) tickSet.add(k);
  for (const k of dilemmaByTick.keys()) tickSet.add(k);
  for (const k of eventsByTick.keys()) tickSet.add(k);
  if (tickSet.size === 0) tickSet.add(world.environment.tick);

  const orderedTicks = Array.from(tickSet).sort((a, b) => a - b);

  for (const tick of orderedTicks) {
    const beat = beatByTick.get(tick);
    const tickDialogues = dialoguesByTick.get(tick) || [];
    const tickGroups = groupByTick.get(tick) || [];
    const tickConfs = confByTick.get(tick) || [];
    const tickDilemmas = dilemmaByTick.get(tick) || [];
    const tickEvents = (eventsByTick.get(tick) || []).filter(
      (e) =>
        e.kind === 'milestone' ||
        e.kind === 'crisis' ||
        e.kind === 'breaking_point' ||
        e.kind === 'intervention' ||
        e.kind === 'clue_found'
    );
    const tickPosts = (postsByTick.get(tick) || []).filter(
      (p) => p.engineUsed === 'system2_acp' || p.engineUsed === 'system2_llm' || p.channel === 'official_bulletin'
    );

    // Skip empty tick 0 if nothing actually happened on tick 0
    if (
      tick === 0 &&
      !beat &&
      tickDialogues.length === 0 &&
      tickGroups.length === 0 &&
      tickConfs.length === 0 &&
      tickDilemmas.length === 0 &&
      tickEvents.length === 0
    ) {
      continue;
    }

    const clockLabel = getTickClockLabel(world, tick);
    const actSubtitle = beat?.headline
      ? cleanText(beat.headline)
      : tickDilemmas[0]?.title || tickEvents[0]?.title || (tick === 0 ? '风暴初起' : '暗流再起');

    lines.push(`### ${tick === 0 ? '序幕' : `第 ${tick} 幕`} · ${clockLabel} — ${actSubtitle}`);
    lines.push('');

    if (beat?.bridgeFromPrevAct) {
      lines.push(`*${cleanText(beat.bridgeFromPrevAct)}*`);
      lines.push('');
    }

    // Major scene events (milestones, breaking points, interventions)
    for (const ev of tickEvents.slice(0, 3)) {
      const zName = ev.zoneId ? zoneMap.get(ev.zoneId) : undefined;
      const locPrefix = zName ? `【${zName}】` : '';
      lines.push(`${locPrefix}**${cleanText(ev.title)}**——${cleanText(ev.description)}`);
      lines.push('');
    }

    // 1v1 private dialogues (the goldmine for novelists!)
    for (const { npc, turn } of tickDialogues) {
      const zoneName = zoneMap.get(npc.zoneId);
      lines.push(
        `#### 密谈交锋：${shortRole} × ${npc.name}（${npc.role}${zoneName ? ` · ${zoneName}` : ''}）`
      );
      lines.push('');
      lines.push(`**${shortRole}**直言相逼：「${cleanText(turn.playerText)}」`);
      lines.push('');
      const deceptiveHint = turn.isDeceptive ? '（神色不动，话里藏锋）' : '';
      lines.push(`**${npc.name}**${deceptiveHint}答道：「${cleanText(turn.npcReply)}」`);
      if (includeInnerThoughts && turn.innerMonologue) {
        lines.push('');
        lines.push(`> *【${npc.name} · 内心潜台词】* ${cleanText(turn.innerMonologue)}`);
      }
      if (turn.discoveredClueTitle) {
        lines.push('');
        lines.push(`> 🔎 **关键暗扣浮出水面**：交锋之间，撕开了关于「**${cleanText(turn.discoveredClueTitle)}**」的口子。`);
      }
      lines.push('');
    }

    // Multi-NPC Roundtable Confrontations
    for (const grp of tickGroups) {
      lines.push(`#### 当堂对质：${grp.senderName} 召集 ${grp.targetNpcNames.join('、')} 同室摊牌`);
      lines.push('');
      lines.push(`**${grp.senderName}**先声夺人，将矛头直指满座：「${cleanText(grp.playerText)}」`);
      lines.push('');
      for (const rx of grp.reactions) {
        const shiftNote = rx.moodShiftNote ? `（${cleanText(rx.moodShiftNote)}）` : '';
        lines.push(`- **${rx.npcName}**（${rx.npcRole}）${shiftNote}：「${cleanText(rx.speech)}」`);
        if (includeInnerThoughts && rx.innerThought) {
          lines.push(`  > *【潜台词】* ${cleanText(rx.innerThought)}`);
        }
      }
      if (grp.clashSummary) {
        lines.push('');
        lines.push(`> **交锋余波**：${cleanText(grp.clashSummary)}`);
      }
      lines.push('');
    }

    // NPC-to-NPC autonomous confrontations
    for (const conf of tickConfs) {
      lines.push(`#### 群像冲突：${conf.initiatorName} 与 ${conf.targetName} 在「${conf.zoneName}」当面交锋`);
      lines.push('');
      if (conf.triggerReason) {
        lines.push(`*导火索：${cleanText(conf.triggerReason)}*`);
        lines.push('');
      }
      for (const ex of conf.exchanges.slice(0, 4)) {
        lines.push(`- **${ex.speakerName}**（${ex.speakerRole}）：「${cleanText(ex.speech)}」`);
        if (includeInnerThoughts && ex.innerThought) {
          lines.push(`  > *【心底盘算】* ${cleanText(ex.innerThought)}`);
        }
      }
      if (conf.outcomeSummary) {
        lines.push('');
        lines.push(`此番交手过后，${cleanText(conf.outcomeSummary)}。`);
      }
      lines.push('');
    }

    // High-signal autonomous NPC voices (LLM-generated posts or official bulletins)
    if (tickPosts.length > 0 && tickDialogues.length === 0 && tickGroups.length === 0) {
      for (const post of tickPosts.slice(0, 2)) {
        const zName = zoneMap.get(post.zoneId);
        lines.push(
          `**${post.authorName}**（${post.authorRole}${zName ? ` · ${zName}` : ''}）公开表态：「${cleanText(post.content)}」`
        );
        if (includeInnerThoughts && post.innerSubtext) {
          lines.push(`> *【表里不一 · 真实算盘】* ${cleanText(post.innerSubtext)}`);
        }
        lines.push('');
      }
    } else if (beat && beat.changes.length > 0 && tickEvents.length === 0 && tickConfs.length === 0) {
      for (const ch of beat.changes.slice(0, 2)) {
        lines.push(`- **【${ch.tag}】${ch.actorName}**：${cleanText(ch.summary)}`);
      }
      lines.push('');
    }

    // Crisis Dilemma Decisions (Climax Beats!)
    for (const dil of tickDilemmas) {
      lines.push(`#### ⚡ 生死拍板：《${cleanText(dil.title)}》`);
      lines.push('');
      lines.push(`面对进退两难的绝境，**${shortRole}**最终落子：**「${cleanText(dil.choiceLabel)}」**。`);
      lines.push('');
      lines.push(`> ${cleanText(dil.outcomeSummary)}`);
      lines.push('');
    }
  }

  // Ending & Sequel / Multiverse Writing Hooks
  lines.push('---');
  lines.push('');
  if (world.ending) {
    lines.push(`## 终章定格 · ${world.ending.ending.title}`);
    lines.push('');
    lines.push(`**${cleanText(world.ending.ending.verdict)}**`);
    lines.push('');
    lines.push(cleanText(world.ending.ending.epilogue));
    lines.push('');
  } else {
    lines.push('## 阶段暂歇 · 未竟之局');
    lines.push('');
    lines.push(
      `截至第 ${world.environment.tick} 幕（${world.environment.clockLabel}），大局尚未彻底盖棺。当前全局信任 \`${Math.round(world.environment.vitals.trust)}\`、秩序 \`${Math.round(world.environment.vitals.order)}\`、资源 \`${Math.round(world.environment.vitals.resources)}\`、危机恐慌 \`${Math.round(world.environment.vitals.panic)}\`，任何一次密谈或倒戈都可能改写下一回的走向。`
    );
    lines.push('');
  }

  if (world.latestReport?.aiVerdict || world.latestReport?.futureForecast) {
    lines.push('### 案头批注与续写伏笔');
    lines.push('');
    if (world.latestReport.aiVerdict) {
      lines.push(`- **总评批注**：${cleanText(world.latestReport.aiVerdict)}`);
    }
    if (world.latestReport.futureForecast) {
      lines.push(`- **下回暗线 / 未来余波**：${cleanText(world.latestReport.futureForecast)}`);
    }
    if (world.latestReport.counterfactualSuggestion) {
      lines.push(`- **平行支线改写构想**：${cleanText(world.latestReport.counterfactualSuggestion)}`);
    }
    lines.push('');
  }

  if (world.branches.length > 1) {
    lines.push('### 已存档平行支线（可展开多结局连载）');
    lines.push('');
    for (const b of world.branches) {
      const marker = b.id === world.activeBranchId ? '（当前本篇）' : '';
      lines.push(
        `- **${b.label}**${marker}：分叉自第 ${b.forkTick} 幕（${cleanText(b.forkReason)}）→ 当前推至第 ${b.currentTick} 幕，信任 ${Math.round(b.vitals.trust)} / 秩序 ${Math.round(b.vitals.order)} / 危机 ${Math.round(b.vitals.panic)}`
      );
    }
    lines.push('');
  }

  const markdown = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  const filename = `Worldloom_${sanitizeFilenameSegment(world.title)}_${sanitizeFilenameSegment(shortRole)}_小说章节_第${world.environment.tick}幕.md`;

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

  // Title & Metadata Table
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

  // Section 1: Executive Summary & Macro Vitals Delta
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

  // Section 2: Hard Institutional Ledger & Rules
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

  // Section 3: Stakeholder Interest & Power Matrix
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
    const breakFlag = npc.breakingPointTriggered ? ` ⚡已破防(${npc.breakingPointLabel || '临界'})` : '';
    const nameCol = npc.id === playerNpcId ? `**${escapeTableCell(npc.name)}**（主视角）` : `**${escapeTableCell(npc.name)}**`;
    const hiddenCol = includeInnerThoughts
      ? `${escapeTableCell(npc.secretAgenda)}${npc.vulnerability ? `；软肋：${escapeTableCell(npc.vulnerability)}` : ''}${breakFlag}`
      : `${escapeTableCell(npc.bio)}${breakFlag}`;
    lines.push(
      `| ${nameCol} | ${escapeTableCell(npc.role)}${fac ? ` · ${escapeTableCell(fac.name)}` : ''} | ${escapeTableCell(zName)} | ${moodText} · 压${Math.round(npc.emotions.stress)} / 信${Math.round(npc.emotions.trust)} | ${chatCnt} 轮 | ${hiddenCol} |`
    );
  }
  lines.push('');

  // Section 4: Key Decisions, Multi-Party Confrontations & Turning Points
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

  // Section 5: Epistemic Audit (Clues & Rumor Autopsy)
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

  // Section 6: Multiverse Branches, Future Risks & Counterfactual Recommendations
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
