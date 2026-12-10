import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileJson,
  FileText,
  Film,
  Loader2,
  Newspaper,
  X,
} from 'lucide-react';
import type {
  EndingRank,
  MarkdownExportFormat,
  NpcAgent,
  SimulationReport,
  VitalsHistoryPoint,
  WorldState,
} from '@worldloom/shared';
import { api } from '../api/client.js';
import { MOOD_VISUALS } from '../art/characterArt.js';
import { soundscape } from '../audio/soundscape.js';

interface Props {
  world: WorldState;
  onClose: () => void;
  onReportGenerated: () => void;
  onOpenExport?: (format?: MarkdownExportFormat) => void;
}

type PosterTemplateId = 'obsidian_gold' | 'crimson_magazine';

interface PosterGroupReaction {
  npcId: string;
  npcName: string;
  npcRole: string;
  speech: string;
  innerThought?: string;
  moodShiftNote?: string;
  attitudeDelta?: number;
}

interface PosterGroupDialogue {
  id: string;
  tick: number;
  clockLabel: string;
  senderName: string;
  targetNpcIds: string[];
  targetNpcNames: string[];
  playerText: string;
  reactions: PosterGroupReaction[];
  clashSummary?: string;
}

type WorldWithV3 = WorldState & {
  groupDialogues?: PosterGroupDialogue[];
  narrativeFlags?: string[];
};

interface PosterHighlight {
  actBadge: string;
  title: string;
  summary: string;
  toneTag: string;
  toneColor: string;
}

interface PosterQuoteSpotlight {
  contextLabel: string;
  speakerALabel: string;
  speakerARole: string;
  speakerAIsPlayer: boolean;
  lineA: string;
  transitionLabel: string;
  speakerBLabel: string;
  speakerBRole: string;
  speakerBMood?: string;
  speakerBMoodColor?: string;
  lineB: string;
  subtextTag: string;
  subtext: string;
}

interface PosterCastFate {
  name: string;
  roleShort: string;
  moodLabel: string;
  moodColor: string;
  fateLabel: string;
  isPlayerRole: boolean;
}

interface PosterModel {
  scenarioShortTitle: string;
  scenarioFullTitle: string;
  actStatusTag: string;
  kickerLabel: string;
  branchLabel: string;
  headline: string;
  roleBadge: string;
  archetypeTitle: string;
  rank: EndingRank;
  rankLabel: string;
  rankColor: string;
  score: number;
  scoreScaleLabel: string;
  verdict: string;
  isAiVerdict: boolean;
  totalChats: number;
  groupCount: number;
  dilemmaCount: number;
  clueCount: number;
  vitalsSeries: VitalsHistoryPoint[];
  endTrust: number;
  endOrder: number;
  endPanic: number;
  deltaTrust: number;
  deltaOrder: number;
  deltaPanic: number;
  dilemmaTicks: number[];
  highlights: PosterHighlight[];
  quote: PosterQuoteSpotlight;
  castFates: PosterCastFate[];
  totalNpcCount: number;
  dateStamp: string;
  seedCode: string;
}

const FONT_SERIF =
  '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STZhongsong", "Microsoft YaHei UI", Georgia, serif';
const FONT_SANS =
  '"Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", "Segoe UI", sans-serif';
const FONT_MONO = '"JetBrains Mono", "Cascadia Code", Consolas, "SF Mono", monospace';

const POSTER_W = 1080;
const POSTER_H = 1600;

function cleanLine(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw
    .replace(/\*\*/g, '')
    .replace(/[`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingTag(raw: string): string {
  const cleaned = cleanLine(raw);
  const stripped = cleaned.replace(/^【[^】]{1,14}】\s*/, '').trim();
  return stripped.length >= 6 ? stripped : cleaned;
}

function trimAtBoundary(raw: string, maxChars: number): string {
  const s = cleanLine(raw);
  if (s.length <= maxChars) return s;
  const slice = s.slice(0, maxChars);
  const cut = Math.max(
    slice.lastIndexOf('。'),
    slice.lastIndexOf('！'),
    slice.lastIndexOf('？'),
    slice.lastIndexOf('；'),
    slice.lastIndexOf('，'),
    slice.lastIndexOf('、'),
    slice.lastIndexOf('+'),
    slice.lastIndexOf('＋'),
    slice.lastIndexOf('/'),
    slice.lastIndexOf('·')
  );
  const base = cut >= Math.floor(maxChars * 0.56) ? slice.slice(0, cut) : slice;
  return base.replace(/[，、：；：“"（(—\-·+＋/&\s]+$/, '') + '…';
}

function deriveRankAndScore(
  world: WorldState,
  engagement: { chats: number; groups: number; dilemmas: number; clues: number }
): { rank: EndingRank; score: number; rankLabel: string; rankColor: string } {
  const palette: Record<EndingRank, { label: string; color: string }> = {
    S: { label: '封神破局', color: '#F0C674' },
    A: { label: '高能控场', color: '#4FB8AC' },
    B: { label: '稳健周旋', color: '#6AAAE0' },
    C: { label: '险中求存', color: '#DF9B52' },
    CHAOS: { label: '失控名场面', color: '#E85A47' },
  };

  if (world.ending) {
    const r = world.ending.ending.rank;
    return {
      rank: r,
      score: Math.round(world.ending.score),
      rankLabel: palette[r].label,
      rankColor: palette[r].color,
    };
  }

  const v = world.environment.vitals;
  const baseScore =
    v.trust * 0.34 +
    v.order * 0.26 +
    (100 - v.panic) * 0.25 +
    v.resources * 0.15 +
    Math.min(12, engagement.chats * 0.8 + engagement.groups * 3 + engagement.dilemmas * 3 + engagement.clues * 2);
  const score = Math.max(12, Math.min(98, Math.round(baseScore)));

  let rank: EndingRank = 'B';
  if (v.panic >= 74 && v.order <= 44) rank = 'CHAOS';
  else if (score >= 82 && v.panic <= 45) rank = 'S';
  else if (score >= 68) rank = 'A';
  else if (score >= 52) rank = 'B';
  else rank = 'C';

  return {
    rank,
    score,
    rankLabel: palette[rank].label,
    rankColor: palette[rank].color,
  };
}

function deriveArchetypeTitle(
  world: WorldWithV3,
  rank: EndingRank,
  stats: { chats: number; groups: number; dilemmas: number; clues: number }
): string {
  const v = world.environment.vitals;
  const flags = world.narrativeFlags || [];
  const sc = world.scenarioId;

  if (sc === 'ming_silk_reform') {
    if (flags.includes('eunuch_clean_severance') || world.ending?.ending.id === 'ending_ming_imperial_silk_grace') {
      return '司礼独善 · 织造完差';
    }
    if (flags.includes('ming_counterfactual_reform') || world.ending?.ending.id === 'ending_ming_grain_for_silk') {
      return world.playerPersona?.npcId === 'npc_hairui' ? '青天护堤 · 以粮换桑' : '东南柱石 · 以粮换桑';
    }
    if (flags.includes('ming_expose_yan_faction') || world.ending?.ending.id === 'ending_ming_thunder_memorial') {
      return '铁面直臣 · 震动西苑';
    }
    if (rank === 'CHAOS' || flags.includes('dike_breached')) {
      return '堤毁风急 · 浙西惊变';
    }
    if (world.playerPersona?.npcId === 'npc_yangjinshui') return '内廷暗棋 · 掌丝定局';
    if (world.playerPersona?.npcId === 'npc_huzongxian') return '夹缝定海 · 抗倭督抚';
    if (world.playerPersona?.npcId === 'npc_hairui') return '七品铁骨 · 死守大明律';
    return '嘉靖朝局 · 硬账破局人';
  }
  if (sc === 'celebrity_scandal') {
    if (flags.includes('scandal_reconciled') || (v.trust >= 62 && v.panic <= 45)) return '热搜逆转操盘手';
    if (rank === 'CHAOS' || v.panic >= 70) return '塌房夜吃瓜纵火犯';
    if (world.playerPersona?.npcId === 'npc_ex') return '实锤拆谎讨公道';
    if (stats.groups >= 1) return '修罗场圆桌控盘王';
    return '48小时热搜拆弹师';
  }
  if (sc === 'palace_tea') {
    if (world.playerPersona?.npcId === 'npc_newcomer') return '深宫借刀复仇者';
    if (v.trust >= 58 && v.order >= 62) return '凤仪昭雪掌局人';
    if (rank === 'CHAOS' || v.panic >= 68) return '六宫翻天搅局手';
    return '凤仪宫心计博弈者';
  }
  if (sc === 'chibi_eve') {
    if (v.trust >= 60 && v.panic <= 45) return '东风定鼎奇谋师';
    if (rank === 'CHAOS') return '江东异史改写者';
    return '柴桑堂暗战军师';
  }
  if (sc === 'changan_grain') {
    if (v.order >= 64 && v.panic <= 42) return '西市平粜定盘星';
    if (rank === 'CHAOS') return '长安米潮引爆者';
    return '盛唐粮战操盘手';
  }
  if (sc === 'layoff_eve') {
    if (v.trust >= 60 && v.panic <= 46) return '36小时职场拆弹手';
    if (rank === 'CHAOS') return '星云大厦掀桌王';
    return '裁员风暴谈判官';
  }
  if (sc === 'frost_ring') {
    if (v.trust >= 60 && v.resources >= 44) return '极夜破冰守火人';
    if (v.order >= 68 && v.trust <= 44) return '冰霜铁腕总督';
    return '穹顶生死博弈者';
  }
  if (sc === 'echo_valley') {
    if (v.trust >= 62 && v.panic <= 42) return '破谣止沸真相官';
    if (rank === 'CHAOS') return '公投流量操盘怪';
    return '海湾舆论斡旋者';
  }

  if (stats.groups >= 2) return '多人对质控场王';
  if (stats.chats >= 12) return `舌战狂魔 · ${stats.chats}轮交锋`;
  if (stats.clues >= 3) return '铁证猎手 · 拆谎专家';
  if (rank === 'CHAOS' || v.panic >= 70) return '风暴眼拱火大师';
  if (v.order >= 68 && v.trust <= 44) return '铁腕控局冷面派';
  if (v.trust >= 64 && v.panic <= 42) return '绝境破局操盘手';
  return '暗流织网执棋人';
}

function buildHighlights(world: WorldWithV3): PosterHighlight[] {
  const beats = world.turnBeats || [];
  const dilemmas = world.resolvedDilemmas || [];
  const groups = world.groupDialogues || [];
  const confrontations = world.confrontations || [];
  const clues = world.clues || [];
  const events = world.events || [];
  const usedKeys = new Set<string>();
  const out: PosterHighlight[] = [];

  const pushUnique = (key: string, item: PosterHighlight) => {
    if (usedKeys.has(key)) return false;
    usedKeys.add(key);
    out.push(item);
    return true;
  };

  // 1. Opening Spark (Act 0/1)
  const firstBeat = beats.find((b) => b.tick >= 1) || beats[0];
  if (firstBeat) {
    const firstChange = firstBeat.changes?.[0];
    pushUnique(`beat_${firstBeat.tick}`, {
      actBadge: `第 ${firstBeat.tick} 幕`,
      title: trimAtBoundary(stripLeadingTag(firstBeat.headline), 26),
      summary: trimAtBoundary(
        firstChange?.summary || `${firstBeat.actTitle}打响，多方阵营同步下场试探。`,
        42
      ),
      toneTag: '开局引爆',
      toneColor: '#D4A359',
    });
  } else {
    const firstEvent = events[0];
    pushUnique('opening_spark', {
      actBadge: '开场第 0 幕',
      title: trimAtBoundary(stripLeadingTag(world.environment.headline), 26),
      summary: trimAtBoundary(
        firstEvent?.description || `《${world.title.split('：')[0]}》风暴拉开帷幕，各方人马入局对峙。`,
        42
      ),
      toneTag: '风暴启幕',
      toneColor: '#D4A359',
    });
  }

  // 2. Decisive Mid-Game Turning Point (Prioritize resolved dilemma or group clash!)
  const midDilemma = dilemmas.length >= 2 ? dilemmas[dilemmas.length - 1] : dilemmas[0];
  const bestGroup = [...groups].sort(
    (a, b) => (b.reactions.length + (b.clashSummary ? 2 : 0)) - (a.reactions.length + (a.clashSummary ? 2 : 0))
  )[0];

  if (midDilemma) {
    const combined = `${midDilemma.title} → 「${midDilemma.choiceLabel}」`;
    const cleanTitle =
      combined.length <= 26
        ? combined
        : `拍板「${trimAtBoundary(midDilemma.choiceLabel, 24)}」`;
    pushUnique(`dilemma_${midDilemma.dilemmaId}_${midDilemma.tick}`, {
      actBadge: `第 ${midDilemma.tick} 幕 · 拍板`,
      title: cleanTitle,
      summary: trimAtBoundary(midDilemma.outcomeSummary, 42),
      toneTag: '关键抉择',
      toneColor: '#4BA39B',
    });
  } else if (bestGroup) {
    const names = bestGroup.targetNpcNames.slice(0, 3).join(' / ');
    pushUnique(`group_${bestGroup.id}`, {
      actBadge: `第 ${bestGroup.tick} 幕 · 对质`,
      title: trimAtBoundary(`多人圆桌对质：${names}`, 28),
      summary: trimAtBoundary(
        bestGroup.clashSummary || bestGroup.reactions[0]?.speech || bestGroup.playerText,
        42
      ),
      toneTag: '多人对质',
      toneColor: '#E08E45',
    });
  } else if (beats.length >= 2) {
    const swung = [...beats.slice(1)].sort((a, b) => {
      const magA =
        Math.abs(a.vitalDeltas.trust) + Math.abs(a.vitalDeltas.panic) + Math.abs(a.vitalDeltas.order);
      const magB =
        Math.abs(b.vitalDeltas.trust) + Math.abs(b.vitalDeltas.panic) + Math.abs(b.vitalDeltas.order);
      return magB - magA;
    })[0];
    if (swung) {
      pushUnique(`beat_${swung.tick}`, {
        actBadge: `第 ${swung.tick} 幕`,
        title: trimAtBoundary(stripLeadingTag(swung.headline), 26),
        summary: trimAtBoundary(
          swung.changes?.[0]?.summary || `信任 ${swung.vitalDeltas.trust >= 0 ? '+' : ''}${swung.vitalDeltas.trust} / 危机 ${swung.vitalDeltas.panic >= 0 ? '+' : ''}${swung.vitalDeltas.panic}`,
          42
        ),
        toneTag: '局势骤变',
        toneColor: '#E08E45',
      });
    }
  }

  // If we ALSO have a rich group dialogue and Slot 2 took dilemma, consider putting group or earlier dilemma in Slot 2/3
  // 3. Final Climax / Ending
  if (world.ending) {
    const e = world.ending.ending;
    pushUnique(`ending_${e.id}`, {
      actBadge: `第 ${world.ending.unlockedAtTick} 幕 · 终局`,
      title: trimAtBoundary(`终局落定：${e.title}`, 28),
      summary: trimAtBoundary(e.epilogue || e.verdict || e.subtitle, 42),
      toneTag: e.rank === 'CHAOS' ? '失控终章' : '终局高光',
      toneColor: e.rank === 'CHAOS' ? '#E05A47' : '#F0C674',
    });
  } else if (bestGroup && !usedKeys.has(`group_${bestGroup.id}`)) {
    const names = bestGroup.targetNpcNames.slice(0, 3).join(' / ');
    pushUnique(`group_${bestGroup.id}`, {
      actBadge: `第 ${bestGroup.tick} 幕 · 对质`,
      title: trimAtBoundary(`多方摊牌：${names}`, 28),
      summary: trimAtBoundary(
        bestGroup.clashSummary || bestGroup.reactions[0]?.speech || bestGroup.playerText,
        42
      ),
      toneTag: '圆桌交锋',
      toneColor: '#E08E45',
    });
  } else if (dilemmas.length >= 2) {
    const earlier = dilemmas[0];
    pushUnique(`dilemma_${earlier.dilemmaId}_${earlier.tick}`, {
      actBadge: `第 ${earlier.tick} 幕 · 拍板`,
      title: trimAtBoundary(`${earlier.title} → 「${earlier.choiceLabel}」`, 28),
      summary: trimAtBoundary(earlier.outcomeSummary, 42),
      toneTag: '转折落子',
      toneColor: '#4BA39B',
    });
  } else if (confrontations.length > 0) {
    const c = confrontations[confrontations.length - 1];
    pushUnique(`conf_${c.id}`, {
      actBadge: `第 ${c.tick} 幕 · 交锋`,
      title: trimAtBoundary(`${c.initiatorName} × ${c.targetName} 正面交锋`, 28),
      summary: trimAtBoundary(c.outcomeSummary || c.triggerReason, 42),
      toneTag: '正面交锋',
      toneColor: '#E05A47',
    });
  } else if (beats.length >= 2) {
    const lastBeat = beats[beats.length - 1];
    pushUnique(`beat_${lastBeat.tick}`, {
      actBadge: `第 ${lastBeat.tick} 幕 · 最新`,
      title: trimAtBoundary(stripLeadingTag(lastBeat.headline), 26),
      summary: trimAtBoundary(lastBeat.changes?.[0]?.summary || lastBeat.actTitle, 42),
      toneTag: '高潮演进',
      toneColor: '#F0C674',
    });
  }

  // Ensure exactly 3 crisp highlights with graceful fallbacks (clues, chats, active crisis)
  if (out.length < 3 && clues.length > 0) {
    const c = clues[clues.length - 1];
    pushUnique(`clue_${c.id}`, {
      actBadge: `第 ${c.discoveredAtTick} 幕 · 获证`,
      title: trimAtBoundary(`查获关键铁证：《${c.title}》`, 28),
      summary: trimAtBoundary(c.summary, 42),
      toneTag: '铁证入手',
      toneColor: '#5B9BD5',
    });
  }

  for (const ev of [...events].reverse()) {
    if (out.length >= 3) break;
    if (ev.kind === 'dialogue') continue;
    pushUnique(`ev_${ev.id}`, {
      actBadge: `第 ${ev.tick} 幕`,
      title: trimAtBoundary(stripLeadingTag(ev.title), 26),
      summary: trimAtBoundary(ev.description, 42),
      toneTag: ev.severity === 'critical' ? '局势预警' : '暗流涌动',
      toneColor: ev.severity === 'critical' ? '#E05A47' : '#5B9BD5',
    });
  }

  while (out.length < 3) {
    const idx = out.length;
    out.push({
      actBadge: idx === 1 ? '中盘博弈' : '悬念待解',
      title:
        idx === 1
          ? `围绕「${world.factions[0]?.name || '核心阵营'}」的暗战仍在蓄力`
          : `第 ${world.environment.tick}/${world.environment.maxTicks} 幕：终局筹码尚未摊尽`,
      summary:
        idx === 1
          ? '继续与关键角色私聊或发起多人对质，撬动下一波蝴蝶效应。'
          : `当前信任 ${Math.round(world.environment.vitals.trust)} · 秩序 ${Math.round(world.environment.vitals.order)} · 危机 ${Math.round(world.environment.vitals.panic)}。`,
      toneTag: '推演进行中',
      toneColor: '#8B7FD6',
    });
  }

  // Keep chronological / dramatic flow (1st spark -> mid turn -> climax)
  return out.slice(0, 3);
}

function buildQuoteSpotlight(world: WorldWithV3, playerDisplayName: string, playerRoleShort: string): PosterQuoteSpotlight {
  const groups = world.groupDialogues || [];

  // Priority 1: Best multi-person group confrontation (super shareable!)
  let bestGroupScore = -1;
  let bestGroupSpot: PosterQuoteSpotlight | null = null;
  for (const g of groups) {
    if (!g.playerText || !g.reactions || g.reactions.length === 0) continue;
    const sharpestReaction = [...g.reactions].sort((a, b) => {
      const scoreA =
        Math.abs(a.attitudeDelta || 0) * 2 +
        Math.min(40, a.speech.length) +
        (a.innerThought ? 10 : 0);
      const scoreB =
        Math.abs(b.attitudeDelta || 0) * 2 +
        Math.min(40, b.speech.length) +
        (b.innerThought ? 10 : 0);
      return scoreB - scoreA;
    })[0];
    const score =
      30 +
      g.reactions.length * 6 +
      (g.clashSummary ? 10 : 0) +
      Math.min(16, g.playerText.length * 0.4) +
      g.tick * 1.2;
    if (score > bestGroupScore && sharpestReaction) {
      bestGroupScore = score;
      const npc = world.npcs.find((n) => n.id === sharpestReaction.npcId);
      const moodSpec = npc ? MOOD_VISUALS[npc.dominantMood] || MOOD_VISUALS.calm : undefined;
      bestGroupSpot = {
        contextLabel: `多人对质 · ${g.targetNpcNames.slice(0, 3).join(' × ')} · 第 ${g.tick} 幕`,
        speakerALabel: g.senderName || playerDisplayName,
        speakerARole: playerRoleShort,
        speakerAIsPlayer: true,
        lineA: trimAtBoundary(g.playerText, 64),
        transitionLabel: `${sharpestReaction.npcName} 当场反击`,
        speakerBLabel: sharpestReaction.npcName,
        speakerBRole: sharpestReaction.npcRole,
        speakerBMood: moodSpec?.label,
        speakerBMoodColor: moodSpec?.color,
        lineB: trimAtBoundary(sharpestReaction.speech, 74),
        subtextTag: g.clashSummary ? '现场化学反应' : '真实心声',
        subtext: trimAtBoundary(
          g.clashSummary || sharpestReaction.innerThought || npc?.secretAgenda || '现场气氛骤然紧绷。',
          56
        ),
      };
    }
  }

  // Priority 2: Best 1-on-1 real player dialogue exchange
  let bestChatScore = -1;
  let bestChatSpot: PosterQuoteSpotlight | null = null;
  for (const npc of world.npcs) {
    const history = npc.playerConversationHistory || [];
    for (const turn of history) {
      if (!turn.playerText || !turn.npcReply) continue;
      const score =
        22 +
        (turn.discoveredClueTitle ? 16 : 0) +
        (turn.isDeceptive ? 10 : 0) +
        (turn.innerMonologue ? 8 : 0) +
        (turn.moodShiftNote ? 6 : 0) +
        Math.min(14, turn.playerText.length * 0.35) +
        Math.min(16, turn.npcReply.length * 0.25) +
        turn.tick * 1.1;
      if (score > bestChatScore) {
        bestChatScore = score;
        const moodSpec = MOOD_VISUALS[npc.dominantMood] || MOOD_VISUALS.calm;
        bestChatSpot = {
          contextLabel: `私密交锋 · ${playerDisplayName} × ${npc.name} · 第 ${turn.tick} 幕`,
          speakerALabel: playerDisplayName,
          speakerARole: playerRoleShort,
          speakerAIsPlayer: true,
          lineA: trimAtBoundary(turn.playerText, 64),
          transitionLabel: turn.isDeceptive ? `${npc.name} 口是心非回应` : `${npc.name} 当面回应`,
          speakerBLabel: npc.name,
          speakerBRole: npc.role,
          speakerBMood: moodSpec.label,
          speakerBMoodColor: moodSpec.color,
          lineB: trimAtBoundary(turn.npcReply, 74),
          subtextTag: turn.discoveredClueTitle ? `暗藏线索 · ${turn.discoveredClueTitle}` : '真实心声',
          subtext: trimAtBoundary(
            turn.innerMonologue || turn.moodShiftNote || npc.secretAgenda,
            56
          ),
        };
      }
    }
  }

  if (bestGroupSpot && bestGroupScore >= bestChatScore - 4) {
    return bestGroupSpot;
  }
  if (bestChatSpot) {
    return bestChatSpot;
  }

  // Priority 3: Live Confrontation scene (if player observed without chatting)
  const confs = world.confrontations || [];
  if (confs.length > 0) {
    const c = confs[confs.length - 1];
    const ex0 = c.exchanges[0];
    const ex1 = c.exchanges[1] || c.exchanges[0];
    if (ex0 && ex1) {
      const npcB = world.npcs.find((n) => n.id === ex1.speakerId);
      const moodSpec = npcB ? MOOD_VISUALS[npcB.dominantMood] || MOOD_VISUALS.calm : undefined;
      return {
        contextLabel: `现场对峙 · ${c.zoneName} · 第 ${c.tick} 幕`,
        speakerALabel: ex0.speakerName,
        speakerARole: ex0.speakerRole,
        speakerAIsPlayer: false,
        lineA: trimAtBoundary(ex0.speech, 64),
        transitionLabel: `${ex1.speakerName} 正面硬刚`,
        speakerBLabel: ex1.speakerName,
        speakerBRole: ex1.speakerRole,
        speakerBMood: moodSpec?.label,
        speakerBMoodColor: moodSpec?.color,
        lineB: trimAtBoundary(ex1.speech, 74),
        subtextTag: '真实心声',
        subtext: trimAtBoundary(ex1.innerThought || c.outcomeSummary || c.triggerReason, 56),
      };
    }
  }

  // Priority 4: Sharpest NPC thoughtHistory / opening stance
  const spotlightNpc =
    [...world.npcs].sort(
      (a, b) =>
        (b.thoughtHistory.length > 0 ? 20 : 0) +
        b.influence * 2 -
        ((a.thoughtHistory.length > 0 ? 20 : 0) + a.influence * 2)
    )[0] || world.npcs[0];

  const latestThought = spotlightNpc?.thoughtHistory?.[spotlightNpc.thoughtHistory.length - 1];
  const moodSpec = spotlightNpc ? MOOD_VISUALS[spotlightNpc.dominantMood] || MOOD_VISUALS.calm : MOOD_VISUALS.calm;

  return {
    contextLabel: `幕间风声 · ${world.environment.clockLabel}`,
    speakerALabel: '全场风暴眼',
    speakerARole: world.title.split('：')[0],
    speakerAIsPlayer: false,
    lineA: trimAtBoundary(stripLeadingTag(world.environment.headline), 64),
    transitionLabel: `${spotlightNpc?.name || '核心人物'} 暗中表态`,
    speakerBLabel: spotlightNpc?.name || '局中人',
    speakerBRole: spotlightNpc?.role || '关键角色',
    speakerBMood: moodSpec.label,
    speakerBMoodColor: moodSpec.color,
    lineB: trimAtBoundary(
      latestThought?.publicSpeech ||
        spotlightNpc?.currentBubble?.text ||
        spotlightNpc?.bio ||
        '这场局谁先沉不住气，谁就先输掉底牌。',
      74
    ),
    subtextTag: '真实心声',
    subtext: trimAtBoundary(
      latestThought?.innerMonologue || spotlightNpc?.secretAgenda || '暗流已在台面下加速涌动。',
      56
    ),
  };
}

function buildCastFates(world: WorldState): PosterCastFate[] {
  const playerNpcId = world.playerPersona?.mode === 'role' ? world.playerPersona.npcId : undefined;
  const sorted = [...world.npcs].sort((a, b) => {
    const score = (n: NpcAgent) =>
      (n.id === playerNpcId ? 100 : 0) +
      (n.playerConversationHistory?.length || 0) * 12 +
      (n.breakingPointTriggered ? 18 : 0) +
      n.influence * 2;
    return score(b) - score(a);
  });

  return sorted.slice(0, 6).map((npc) => {
    const isPlayerRole = npc.id === playerNpcId;
    const moodSpec = MOOD_VISUALS[npc.dominantMood] || MOOD_VISUALS.calm;
    const isHighRankEnding =
      world.ending?.ending.rank === 'S' || world.ending?.ending.rank === 'A';
    const isHeroicTriumph =
      npc.emotions.trust >= 70 && npc.emotions.hope >= 70 && npc.emotions.fear <= 38;
    const isMingSWin =
      world.scenarioId === 'ming_silk_reform' &&
      (world.ending?.ending.id === 'ending_ming_grain_for_silk' ||
        world.ending?.ending.id === 'ending_ming_thunder_memorial');
    const isMingEunuchWin =
      world.scenarioId === 'ming_silk_reform' &&
      world.ending?.ending.id === 'ending_ming_imperial_silk_grace';
    const isMingDefeatedYan =
      (isMingSWin && ['npc_yangjinshui', 'npc_zhengmichang', 'npc_hemaocai'].includes(npc.id)) ||
      (isMingEunuchWin && ['npc_zhengmichang', 'npc_hemaocai'].includes(npc.id));
    const isRecoveredMood =
      (npc.dominantMood === 'calm' || npc.dominantMood === 'hopeful') &&
      npc.emotions.stress < 60 &&
      npc.emotions.fear < 58 &&
      npc.emotions.anger < 62;
    const isRecoveredHighRank =
      isHighRankEnding &&
      (isHeroicTriumph ||
        (npc.emotions.stress < 65 && npc.emotions.fear < 60 && npc.emotions.anger < 65));
    const stillBroken = Boolean(
      npc.breakingPointTriggered &&
        !isHeroicTriumph &&
        (world.ending?.ending.rank === 'CHAOS' || (!isRecoveredMood && !isRecoveredHighRank))
    );
    const recoveredAfterShock = Boolean(npc.breakingPointTriggered && !stillBroken);

    let fateLabel = '暗中观望';
    if (isPlayerRole) fateLabel = '由你执掌';
    else if (
      world.scenarioId === 'ming_silk_reform' &&
      npc.id === 'npc_shenyishi' &&
      (world.narrativeFlags || []).includes('shen_scapegoated')
    ) {
      fateLabel = '抄家顶罪';
    } else if (isMingDefeatedYan) {
      fateLabel = npc.id === 'npc_yangjinshui' ? '急忙切割' : stillBroken ? '失势退场' : '被迫收手';
    } else if (stillBroken) fateLabel = '防线崩裂';
    else if (isHeroicTriumph && world.scenarioId === 'ming_silk_reform') {
      fateLabel = npc.id === 'npc_hairui' ? '铁骨定局' : '功成不移';
    } else if (recoveredAfterShock) {
      fateLabel = npc.emotions.trust >= 62 || npc.dominantMood === 'calm' ? '绝境稳盘' : '化险为夷';
    } else if (npc.emotions.trust >= 74 && npc.emotions.hope >= 70) fateLabel = '鼎力力挺';
    else if (npc.emotions.trust >= 68 && npc.dominantMood === 'calm') fateLabel = '稳住阵脚';
    else if (npc.emotions.trust >= 68 && npc.dominantMood === 'hopeful') fateLabel = '化敌为友';
    else if (npc.emotions.trust >= 68) fateLabel = '站队结盟';
    else if (npc.emotions.hope >= 64) fateLabel = '重燃信心';
    else if (npc.emotions.anger >= 68) fateLabel = '公开翻脸';
    else if (npc.emotions.fear >= 64) fateLabel = '被迫退让';
    else if (npc.dominantMood === 'scheming') fateLabel = '暗留后手';
    else if (npc.dominantMood === 'determined') fateLabel = '咬牙死守';
    else if (npc.emotions.trust <= 32) fateLabel = '戒心深重';
    else if (npc.emotions.stress >= 66) fateLabel = '焦头烂额';

    const roleShort = npc.role.split('·')[0].slice(0, 6);
    return {
      name: npc.name,
      roleShort,
      moodLabel: moodSpec.label,
      moodColor: moodSpec.color,
      fateLabel,
      isPlayerRole,
    };
  });
}

function buildPosterModel(worldRaw: WorldState, aiVerdictOverride: string | null): PosterModel {
  const world = worldRaw as WorldWithV3;
  const scenarioShortTitle =
    world.title.length > 13 && world.title.includes('：') ? world.title.split('：')[0] : world.title;

  const isCompleted = world.status === 'completed' || Boolean(world.ending);
  const actStatusTag = isCompleted
    ? `第 ${world.environment.tick} 幕终局档案`
    : `第 ${world.environment.tick}/${world.environment.maxTicks} 幕推演实录`;

  const branchLabel =
    world.branches.find((b) => b.id === world.activeBranchId)?.label || '主世界线 α';

  const totalChats = world.npcs.reduce((sum, n) => sum + (n.playerConversationHistory?.length || 0), 0);
  const groupCount = world.groupDialogues?.length || 0;
  const dilemmaCount = world.resolvedDilemmas?.length || 0;
  const clueCount = world.clues?.length || 0;

  const { rank, score, rankLabel, rankColor } = deriveRankAndScore(world, {
    chats: totalChats,
    groups: groupCount,
    dilemmas: dilemmaCount,
    clues: clueCount,
  });

  const playerDisplayName =
    world.playerPersona?.mode === 'role'
      ? world.playerPersona.roleName
      : world.playerPersona?.roleName || '幕后导演';
  const playerRoleShort =
    world.playerPersona?.mode === 'role'
      ? world.playerPersona.title.split('·')[0].slice(0, 10)
      : '上帝视角';

  const roleBadge =
    world.playerPersona?.mode === 'role'
      ? `扮演 ${world.playerPersona.roleName} · ${world.playerPersona.title.split('·')[0].slice(0, 9)}`
      : '幕后导演 · 上帝视角';

  const archetypeTitle = deriveArchetypeTitle(world, rank, {
    chats: totalChats,
    groups: groupCount,
    dilemmas: dilemmaCount,
    clues: clueCount,
  });

  // Hero Headline
  const latestBeat = world.latestTurnBeat || world.turnBeats?.[world.turnBeats.length - 1];
  const rawHeadline =
    world.ending?.ending.title ||
    (latestBeat?.headline ? stripLeadingTag(latestBeat.headline) : '') ||
    stripLeadingTag(world.environment.headline);
  const headline = trimAtBoundary(rawHeadline, 26);

  // Vitals History & Deltas
  const rawHist = world.vitalsHistory || [];
  const v = world.environment.vitals;
  const vitalsSeries: VitalsHistoryPoint[] =
    rawHist.length >= 2
      ? rawHist
      : [
          {
            tick: 0,
            clockLabel: '开场',
            order: v.order,
            trust: v.trust,
            resources: v.resources,
            panic: v.panic,
            morale: v.morale,
            activeRumors: world.rumors.length,
          },
          {
            tick: Math.max(1, world.environment.tick),
            clockLabel: world.environment.clockLabel,
            order: v.order,
            trust: v.trust,
            resources: v.resources,
            panic: v.panic,
            morale: v.morale,
            activeRumors: world.rumors.length,
          },
        ];

  const startPt = vitalsSeries[0];
  const endPt = vitalsSeries[vitalsSeries.length - 1];
  const endTrust = Math.round(v.trust);
  const endOrder = Math.round(v.order);
  const endPanic = Math.round(v.panic);
  const deltaTrust = endTrust - Math.round(startPt.trust);
  const deltaOrder = endOrder - Math.round(startPt.order);
  const deltaPanic = endPanic - Math.round(startPt.panic);

  // Sharp Verdict (Always prefer dedicated standalone aiVerdict — NEVER truncated behind static ending text!)
  const cachedAiVerdict =
    !aiVerdictOverride &&
    world.latestReport &&
    (world.latestReport.aiVerdict ||
      (world.latestReport.executiveSummary &&
        world.latestReport.engineUsed &&
        !/Local/i.test(world.latestReport.engineUsed)))
      ? world.latestReport.aiVerdict || world.latestReport.executiveSummary
      : null;

  const lastDilemma = world.resolvedDilemmas?.[world.resolvedDilemmas.length - 1];
  let defaultVerdict: string;
  if (world.ending?.ending.verdict) {
    defaultVerdict = world.ending.ending.verdict;
  } else if (totalChats > 0 || groupCount > 0 || dilemmaCount > 0) {
    const actionBits: string[] = [];
    if (totalChats > 0) actionBits.push(`私聊交锋 ${totalChats} 轮`);
    if (groupCount > 0) actionBits.push(`发起 ${groupCount} 场多人对质`);
    if (lastDilemma) actionBits.push(`在「${lastDilemma.title}」拍板「${lastDilemma.choiceLabel}」`);
    const swingNote =
      deltaTrust >= 8 && deltaPanic <= -6
        ? `硬生生把信任拉升 +${deltaTrust}、压下危机 ${deltaPanic}`
        : deltaPanic >= 12
          ? `将全场危机推高至 ${endPanic}，风暴彻底撕裂体面`
          : `眼下信任 ${endTrust} / 秩序 ${endOrder} / 危机 ${endPanic}，胜负悬于一线`;
    defaultVerdict = `以「${playerDisplayName}」入局，${actionBits.join('，')}，${swingNote}。`;
  } else {
    defaultVerdict = `《${scenarioShortTitle}》已行至第 ${world.environment.tick} 幕，信任 ${endTrust} 对峙危机 ${endPanic}——下一个开口的人将撬动终局。`;
  }

  const finalVerdictRaw = aiVerdictOverride || cachedAiVerdict || defaultVerdict;
  const verdict = trimAtBoundary(finalVerdictRaw, 106);

  const now = new Date();
  const dateStamp = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;

  return {
    scenarioShortTitle,
    scenarioFullTitle: world.title,
    actStatusTag,
    kickerLabel: isCompleted ? 'WORLDLINE ARCHIVE · 终局判定' : 'LIVE CHRONICLE · 实时战报',
    branchLabel,
    headline,
    roleBadge,
    archetypeTitle,
    rank,
    rankLabel,
    rankColor,
    score,
    scoreScaleLabel: world.ending ? `${score}/1000` : `${score}/100`,
    verdict,
    isAiVerdict: Boolean(aiVerdictOverride || cachedAiVerdict),
    totalChats,
    groupCount,
    dilemmaCount,
    clueCount,
    vitalsSeries,
    endTrust,
    endOrder,
    endPanic,
    deltaTrust,
    deltaOrder,
    deltaPanic,
    dilemmaTicks: (world.resolvedDilemmas || []).map((d) => d.tick),
    highlights: buildHighlights(world),
    quote: buildQuoteSpotlight(world, playerDisplayName, playerRoleShort),
    castFates: buildCastFates(world),
    totalNpcCount: world.npcs.length,
    dateStamp,
    seedCode: world.worldId.slice(-6).toUpperCase(),
  };
}

// ============================================================================
// High-Craft Canvas Drawing Primitives
// ============================================================================

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = cleanLine(text);
  if (!clean) return [];
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      if (lines.length === maxLines - 1) {
        let truncated = current;
        while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
          truncated = truncated.slice(0, -1);
        }
        truncated = truncated.replace(/[，、：；：“"（(—\-·+＋/&\s]+$/, '');
        lines.push(`${truncated}…`);
        return lines;
      }
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number
): number {
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * lineHeight);
  });
  return y + lines.length * lineHeight;
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: {
    font: string;
    textColor: string;
    bgColor: string;
    borderColor?: string;
    padX?: number;
    height?: number;
    radius?: number;
    dotColor?: string;
  }
): number {
  const padX = opts.padX ?? 14;
  const h = opts.height ?? 32;
  const r = opts.radius ?? h / 2;
  const dotSpace = opts.dotColor ? 16 : 0;

  ctx.save();
  ctx.font = opts.font;
  const textW = ctx.measureText(text).width;
  const w = Math.ceil(textW + padX * 2 + dotSpace);

  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = opts.bgColor;
  ctx.fill();
  if (opts.borderColor) {
    ctx.strokeStyle = opts.borderColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  if (opts.dotColor) {
    ctx.beginPath();
    ctx.arc(x + padX + 4, y + h / 2, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = opts.dotColor;
    ctx.fill();
  }

  ctx.fillStyle = opts.textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX + dotSpace, y + h / 2 + 1);
  ctx.restore();
  return w;
}

function drawSmoothCurve(
  ctx: CanvasRenderingContext2D,
  points: Array<{ x: number; y: number }>,
  baseY: number,
  color: string,
  fillTopAlpha: number,
  lineWidth: number
) {
  if (points.length < 2) return;

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    if (points.length === 2) {
      ctx.lineTo(points[1].x, points[1].y);
      return;
    }
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
  };

  // Gradient area fill
  ctx.save();
  tracePath();
  ctx.lineTo(points[points.length - 1].x, baseY);
  ctx.lineTo(points[0].x, baseY);
  ctx.closePath();
  const minY = Math.min(...points.map((p) => p.y));
  const grad = ctx.createLinearGradient(0, minY - 10, 0, baseY);
  grad.addColorStop(0, hexWithAlpha(color, fillTopAlpha));
  grad.addColorStop(1, hexWithAlpha(color, 0.01));
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  // Luminous crisp stroke
  ctx.save();
  tracePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = hexWithAlpha(color, 0.45);
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.restore();
}

function hexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(212, 163, 89, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function adaptColorForLight(hex: string): string {
  const map: Record<string, string> = {
    '#F0C674': '#A86E14',
    '#D4A359': '#9E6A18',
    '#E8BE76': '#9E6A18',
    '#E8A849': '#AE6412',
    '#E08E45': '#B65B12',
    '#4BA39B': '#1E7A71',
    '#67C5A8': '#1B7B68',
    '#5B9BD5': '#25649C',
    '#E05A47': '#BF3224',
    '#FF4E42': '#BF261E',
    '#9C8BF0': '#5E4BB8',
    '#8B7FD6': '#5B4CB2',
  };
  return map[hex.toUpperCase()] || hex;
}

function drawCropMarks(ctx: CanvasRenderingContext2D, color: string) {
  const m = 22;
  const len = 18;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  const corners: Array<[number, number, number, number]> = [
    [m, m, 1, 1],
    [POSTER_W - m, m, -1, 1],
    [m, POSTER_H - m, 1, -1],
    [POSTER_W - m, POSTER_H - m, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * len);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * len, cy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSectionHeading(
  ctx: CanvasRenderingContext2D,
  title: string,
  enTag: string,
  rightText: string,
  x: number,
  y: number,
  w: number,
  palette: {
    barColor: string;
    titleColor: string;
    subColor: string;
    rightColor: string;
  }
) {
  ctx.save();
  // Accent bar
  roundRectPath(ctx, x, y - 10, 5, 22, 2.5);
  ctx.fillStyle = palette.barColor;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.titleColor;
  ctx.font = `800 22px ${FONT_SERIF}`;
  ctx.fillText(title, x + 16, y + 1);
  const titleW = ctx.measureText(title).width;

  ctx.fillStyle = palette.subColor;
  ctx.font = `600 12.5px ${FONT_MONO}`;
  ctx.fillText(enTag, x + 28 + titleW, y + 2);

  if (rightText) {
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.rightColor;
    ctx.font = `600 14.5px ${FONT_SANS}`;
    ctx.fillText(rightText, x + w, y + 1);
  }
  ctx.restore();
}

function drawVitalsChartCard(
  ctx: CanvasRenderingContext2D,
  model: PosterModel,
  x: number,
  y: number,
  w: number,
  h: number,
  isDarkPoster: boolean
) {
  ctx.save();
  // Card surface (high-contrast obsidian card in both themes so luminous lines pop cleanly!)
  roundRectPath(ctx, x, y, w, h, 16);
  const cardBg = ctx.createLinearGradient(x, y, x, y + h);
  if (isDarkPoster) {
    cardBg.addColorStop(0, 'rgba(20, 27, 42, 0.92)');
    cardBg.addColorStop(1, 'rgba(13, 18, 29, 0.96)');
  } else {
    cardBg.addColorStop(0, '#181B22');
    cardBg.addColorStop(1, '#11141A');
  }
  ctx.fillStyle = cardBg;
  ctx.fill();

  ctx.strokeStyle = isDarkPoster ? 'rgba(212, 163, 89, 0.34)' : 'rgba(20, 22, 27, 0.9)';
  ctx.lineWidth = isDarkPoster ? 1.4 : 2;
  ctx.stroke();

  // Top subtle highlight line
  ctx.strokeStyle = isDarkPoster ? 'rgba(244, 213, 146, 0.25)' : 'rgba(200, 55, 40, 0.85)';
  ctx.lineWidth = isDarkPoster ? 1 : 3;
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 1.5);
  ctx.lineTo(x + w - 18, y + 1.5);
  ctx.stroke();

  // Card header: title + 3 end-state delta pills
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F3EAD7';
  ctx.font = `800 20px ${FONT_SERIF}`;
  ctx.fillText('局势跌宕曲线', x + 24, y + 32);

  ctx.fillStyle = '#7E8BA3';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillText('TRUST · ORDER · CRISIS', x + 158, y + 33);

  const fmtDelta = (d: number) => (d > 0 ? `+${d}` : `${d}`);
  const pills = [
    { label: `信任 ${model.endTrust} (${fmtDelta(model.deltaTrust)})`, color: '#4BA39B' },
    { label: `秩序 ${model.endOrder} (${fmtDelta(model.deltaOrder)})`, color: '#5B9BD5' },
    { label: `危机 ${model.endPanic} (${fmtDelta(model.deltaPanic)})`, color: '#E05A47' },
  ];

  // Draw pills right-aligned
  const pillFont = `700 14px ${FONT_MONO}`;
  ctx.font = pillFont;
  const pillWidths = pills.map((p) => Math.ceil(ctx.measureText(p.label).width + 38));
  const totalPillsW = pillWidths.reduce((s, pw) => s + pw, 0) + (pills.length - 1) * 10;
  let px = x + w - 22 - totalPillsW;
  pills.forEach((p, idx) => {
    drawPill(ctx, p.label, px, y + 17, {
      font: pillFont,
      textColor: '#F3ECE0',
      bgColor: hexWithAlpha(p.color, 0.16),
      borderColor: hexWithAlpha(p.color, 0.55),
      dotColor: p.color,
      padX: 11,
      height: 30,
    });
    px += pillWidths[idx] + 10;
  });

  // Chart plotting bounds
  const gx = x + 52;
  const gy = y + 66;
  const gw = w - 82;
  const gh = h - 102;

  // Horizontal subtle gridlines (25, 50, 75, 100)
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `600 11.5px ${FONT_MONO}`;
  [0, 25, 50, 75, 100].forEach((val) => {
    const ly = gy + gh - (val / 100) * gh;
    ctx.strokeStyle = val === 50 ? 'rgba(232, 223, 200, 0.14)' : 'rgba(232, 223, 200, 0.065)';
    ctx.lineWidth = 1;
    ctx.setLineDash(val === 50 ? [4, 4] : []);
    ctx.beginPath();
    ctx.moveTo(gx, ly);
    ctx.lineTo(gx + gw, ly);
    ctx.stroke();
    ctx.setLineDash([]);
    if (val === 0 || val === 50 || val === 100) {
      ctx.fillStyle = '#6D7A90';
      ctx.fillText(String(val), gx - 10, ly);
    }
  });

  const series = model.vitalsSeries;
  const mapPoints = (key: 'trust' | 'order' | 'panic') =>
    series.map((pt, idx) => ({
      x: gx + (idx / Math.max(1, series.length - 1)) * gw,
      y: gy + gh - (Math.max(0, Math.min(100, pt[key])) / 100) * gh,
      val: Math.round(pt[key]),
      tick: pt.tick,
    }));

  const orderPts = mapPoints('order');
  const trustPts = mapPoints('trust');
  const panicPts = mapPoints('panic');

  // Vertical markers for resolved dilemma ticks
  for (const dTick of model.dilemmaTicks) {
    const idx = series.findIndex((p) => p.tick === dTick);
    if (idx > 0 && idx < series.length) {
      const mx = gx + (idx / Math.max(1, series.length - 1)) * gw;
      ctx.strokeStyle = 'rgba(240, 198, 116, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(mx, gy);
      ctx.lineTo(mx, gy + gh);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Draw smooth filled curves (order -> trust -> panic)
  drawSmoothCurve(ctx, orderPts, gy + gh, '#5B9BD5', 0.16, 2.8);
  drawSmoothCurve(ctx, trustPts, gy + gh, '#4BA39B', 0.22, 3.4);
  drawSmoothCurve(ctx, panicPts, gy + gh, '#E05A47', 0.22, 3.4);

  // Glowing end dots
  [
    { pt: orderPts[orderPts.length - 1], col: '#5B9BD5' },
    { pt: trustPts[trustPts.length - 1], col: '#4BA39B' },
    { pt: panicPts[panicPts.length - 1], col: '#E05A47' },
  ].forEach(({ pt, col }) => {
    if (!pt) return;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = hexWithAlpha(col, 0.28);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = '#0D121D';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });

  // Peak Milestone Badges (max 2, collision-safe)
  const peakPanic = panicPts.reduce((best, p) => (p.val > best.val ? p : best), panicPts[0]);
  const peakTrust = trustPts.reduce((best, p) => (p.val > best.val ? p : best), trustPts[0]);
  const callouts: Array<{ x: number; y: number; text: string; color: string }> = [];

  if (peakPanic && peakPanic.val >= 58) {
    callouts.push({
      x: peakPanic.x,
      y: peakPanic.y,
      text: `危机峰值 ${peakPanic.val}`,
      color: '#E05A47',
    });
  }
  if (
    peakTrust &&
    peakTrust.val >= 55 &&
    (!callouts[0] || Math.abs(peakTrust.x - callouts[0].x) > 125 || Math.abs(peakTrust.y - callouts[0].y) > 34)
  ) {
    callouts.push({
      x: peakTrust.x,
      y: peakTrust.y,
      text: `信任高点 ${peakTrust.val}`,
      color: '#4BA39B',
    });
  }

  for (const c of callouts) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = hexWithAlpha(c.color, 0.24);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(c.x, c.y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = c.color;
    ctx.fill();

    ctx.font = `700 12px ${FONT_MONO}`;
    const bw = ctx.measureText(c.text).width + 18;
    const bx = Math.max(gx + 4, Math.min(gx + gw - bw - 4, c.x - bw / 2));
    const by = c.y < gy + 32 ? c.y + 12 : c.y - 30;
    roundRectPath(ctx, bx, by, bw, 22, 6);
    ctx.fillStyle = 'rgba(11, 15, 24, 0.92)';
    ctx.fill();
    ctx.strokeStyle = hexWithAlpha(c.color, 0.72);
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#F7EFE0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.text, bx + bw / 2, by + 11.5);
  }

  // X-axis clean act labels
  ctx.fillStyle = '#7C89A0';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.textBaseline = 'top';
  const labelIndices =
    series.length <= 5
      ? series.map((_, i) => i)
      : [0, Math.floor((series.length - 1) * 0.33), Math.floor((series.length - 1) * 0.66), series.length - 1];

  labelIndices.forEach((idx, pos) => {
    const pt = series[idx];
    if (!pt) return;
    const lx = gx + (idx / Math.max(1, series.length - 1)) * gw;
    ctx.textAlign = pos === 0 ? 'left' : pos === labelIndices.length - 1 ? 'right' : 'center';
    const txt = idx === 0 ? '开场' : idx === series.length - 1 ? `第 ${pt.tick} 幕` : `T${pt.tick}`;
    ctx.fillText(txt, lx, gy + gh + 10);
  });

  ctx.restore();
}

function drawRankSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  model: PosterModel,
  isDarkPoster: boolean
) {
  ctx.save();
  // Ambient glow behind seal
  const glow = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r * 1.45);
  glow.addColorStop(0, hexWithAlpha(model.rankColor, isDarkPoster ? 0.26 : 0.18));
  glow.addColorStop(1, hexWithAlpha(model.rankColor, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Outer medallion disk
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const disk = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  if (isDarkPoster) {
    disk.addColorStop(0, '#1B2233');
    disk.addColorStop(1, '#0C101A');
  } else {
    disk.addColorStop(0, '#1B1D24');
    disk.addColorStop(1, '#0E1015');
  }
  ctx.fillStyle = disk;
  ctx.fill();

  // Concentric metallic gold/rank rings
  ctx.strokeStyle = model.rankColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 9, 0, Math.PI * 2);
  ctx.strokeStyle = hexWithAlpha(model.rankColor, 0.45);
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Top label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#B8C2D4';
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillText('WORLDLINE RANK', cx, cy - 38);

  // Giant Rank Display
  ctx.fillStyle = model.rankColor;
  const isLongRank = model.rank.length > 2;
  ctx.font = `900 ${isLongRank ? 29 : 54}px ${FONT_SERIF}`;
  ctx.fillText(model.rank, cx, cy + 2);

  // Score micro-badge
  ctx.fillStyle = '#EFE5D0';
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillText(`SCORE ${model.scoreScaleLabel}`, cx, cy + 40);

  // Small tag underneath medallion
  ctx.fillStyle = isDarkPoster ? '#C9B896' : '#3C3630';
  ctx.font = `700 14px ${FONT_SANS}`;
  ctx.fillText(model.rankLabel, cx, cy + r + 19);

  ctx.restore();
}

function renderPosterCanvas(
  canvas: HTMLCanvasElement,
  model: PosterModel,
  template: PosterTemplateId
) {
  canvas.width = POSTER_W;
  canvas.height = POSTER_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = template === 'obsidian_gold';
  const PAD = 56;
  const CW = POSTER_W - PAD * 2; // 968px

  // ==========================================================================
  // 1. LAYERED EDITORIAL CANVAS BACKDROP + ARCHITECTURAL FRAME
  // ==========================================================================
  if (isDark) {
    // Obsidian & Gold Cinema Poster
    const bg = ctx.createLinearGradient(0, 0, 0, POSTER_H);
    bg.addColorStop(0, '#090C13');
    bg.addColorStop(0.45, '#111827');
    bg.addColorStop(1, '#080B11');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);

    // Warm-gold cinema spotlight behind hero
    const spot = ctx.createRadialGradient(POSTER_W * 0.36, 240, 20, POSTER_W * 0.36, 240, 560);
    spot.addColorStop(0, 'rgba(218, 169, 92, 0.17)');
    spot.addColorStop(0.55, 'rgba(212, 163, 89, 0.045)');
    spot.addColorStop(1, 'rgba(9, 12, 19, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, POSTER_W, 800);

    // Subtle cool teal atmosphere glow near lower quote card
    const lowerGlow = ctx.createRadialGradient(POSTER_W * 0.82, 1180, 10, POSTER_W * 0.82, 1180, 440);
    lowerGlow.addColorStop(0, 'rgba(75, 163, 155, 0.09)');
    lowerGlow.addColorStop(1, 'rgba(9, 12, 19, 0)');
    ctx.fillStyle = lowerGlow;
    ctx.fillRect(0, 820, POSTER_W, 780);

    // Double-hairline architectural gold borders
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(28, 28, POSTER_W - 56, POSTER_H - 56);
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(38, 38, POSTER_W - 76, POSTER_H - 76);

    drawCropMarks(ctx, 'rgba(232, 190, 118, 0.65)');
  } else {
    // Editorial Crimson & Ivory Magazine Cover (Monocle / TIME aesthetic)
    const bg = ctx.createLinearGradient(0, 0, 0, POSTER_H);
    bg.addColorStop(0, '#F8F4EC');
    bg.addColorStop(1, '#EFE8DA');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);

    // Crisp dark ink outer magazine trim
    ctx.strokeStyle = '#181A20';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, POSTER_W - 48, POSTER_H - 48);

    // Bold Full-Width Charcoal Masthead Block
    ctx.fillStyle = '#14161C';
    ctx.fillRect(24, 24, POSTER_W - 48, 92);

    // Vermilion Editorial Accent Bar under Masthead
    ctx.fillStyle = '#C83728';
    ctx.fillRect(24, 116, POSTER_W - 48, 5);
  }

  // ==========================================================================
  // 2. TOP MASTHEAD (Y = 48 .. 124)
  // ==========================================================================
  ctx.save();
  if (isDark) {
    // Left monogram diamond + WORLDLOOM
    ctx.fillStyle = '#E8BE76';
    ctx.beginPath();
    ctx.moveTo(PAD + 8, 72);
    ctx.lineTo(PAD + 16, 80);
    ctx.lineTo(PAD + 8, 88);
    ctx.lineTo(PAD, 80);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#E8BE76';
    ctx.font = `800 18px ${FONT_MONO}`;
    ctx.fillText('WORLDLOOM', PAD + 26, 80);

    ctx.fillStyle = '#9BA7BC';
    ctx.font = `600 16px ${FONT_SERIF}`;
    ctx.fillText('·  织世沙盘', PAD + 148, 80);

    // Right scenario + act tag pill
    const tagText = `《${model.scenarioShortTitle}》 · ${model.actStatusTag}`;
    ctx.font = `700 15px ${FONT_SANS}`;
    const tw = ctx.measureText(tagText).width + 28;
    drawPill(ctx, tagText, POSTER_W - PAD - tw, 64, {
      font: `700 15px ${FONT_SANS}`,
      textColor: '#F3E5C8',
      bgColor: 'rgba(212, 163, 89, 0.12)',
      borderColor: 'rgba(212, 163, 89, 0.42)',
      padX: 14,
      height: 32,
    });

    // Hairline rule with centered gold lozenge
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD, 114);
    ctx.lineTo(POSTER_W - PAD, 114);
    ctx.stroke();

    ctx.fillStyle = '#D4A359';
    ctx.beginPath();
    ctx.moveTo(POSTER_W / 2, 109);
    ctx.lineTo(POSTER_W / 2 + 7, 114);
    ctx.lineTo(POSTER_W / 2, 119);
    ctx.lineTo(POSTER_W / 2 - 7, 114);
    ctx.closePath();
    ctx.fill();
  } else {
    // Magazine Cover Masthead inside charcoal header
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FAF6EE';
    ctx.font = `900 32px ${FONT_SERIF}`;
    ctx.fillText('WORLDLOOM', PAD, 69);
    const wlWidth = ctx.measureText('WORLDLOOM').width;

    // Crisp vertical vermilion separator rule
    ctx.fillStyle = '#C83728';
    ctx.fillRect(PAD + wlWidth + 16, 54, 2.5, 30);

    ctx.fillStyle = '#F29A8E';
    ctx.font = `800 18px ${FONT_SERIF}`;
    ctx.fillText('织 世 周 刊', PAD + wlWidth + 30, 70);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#E5DEC9';
    ctx.font = `700 16px ${FONT_SANS}`;
    ctx.fillText(`《${model.scenarioShortTitle}》 · ${model.actStatusTag}`, POSTER_W - PAD, 62);

    ctx.fillStyle = '#9BA5B8';
    ctx.font = `600 12.5px ${FONT_MONO}`;
    ctx.fillText(`SPECIAL DOSSIER · ${model.branchLabel} · ${model.dateStamp}`, POSTER_W - PAD, 88);
  }
  ctx.restore();

  // ==========================================================================
  // 3. CINEMA HERO SECTION (Y = 136 .. 416)
  // ==========================================================================
  ctx.save();
  const heroLeftW = 738; // Reserves 230px clean right lane for Metallic Rank Seal

  // Kicker + Branch label
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = isDark ? '#D4A359' : '#C83728';
  ctx.font = `700 13.5px ${FONT_MONO}`;
  ctx.fillText(`${model.kickerLabel}   /   ${model.branchLabel}`, PAD, 140);

  // HUGE Bold Serif Climax Headline (58px -> 42px responsive sizing, 0 overflow!)
  const hlLen = model.headline.length;
  const hlSize = hlLen <= 11 ? 60 : hlLen <= 16 ? 54 : hlLen <= 22 ? 48 : 42;
  ctx.font = `900 ${hlSize}px ${FONT_SERIF}`;
  ctx.fillStyle = isDark ? '#FAF3E3' : '#14161B';
  const hlLines = wrapLines(ctx, model.headline, heroLeftW, 2);
  const hlLineHeight = Math.round(hlSize * 1.24);
  const hlStartY = hlLines.length === 1 ? 180 : 168;
  const afterHlY = drawLines(ctx, hlLines, PAD, hlStartY, hlLineHeight);

  // Player Role & Shareable Archetype Ribbon
  const pillY = Math.max(292, Math.min(308, afterHlY + 14));
  const roleW = drawPill(ctx, model.roleBadge, PAD, pillY, {
    font: `700 15.5px ${FONT_SANS}`,
    textColor: isDark ? '#F5EBD6' : '#FAF6EE',
    bgColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#181B22',
    borderColor: isDark ? 'rgba(232, 223, 200, 0.25)' : '#181B22',
    padX: 15,
    height: 36,
    radius: 8,
  });

  drawPill(ctx, `「${model.archetypeTitle}」`, PAD + roleW + 12, pillY, {
    font: `800 16px ${FONT_SERIF}`,
    textColor: isDark ? '#141008' : '#FFFFFF',
    bgColor: isDark ? '#E5BA6E' : '#C83728',
    borderColor: isDark ? '#F6D79A' : '#A92A1D',
    padX: 16,
    height: 36,
    radius: 8,
  });

  // Right Metallic Rank & Score Seal
  drawRankSeal(ctx, POSTER_W - PAD - 92, 232, 74, model, isDark);

  // Full-width Sharp 2~3-Line Verdict below hero badges (Y = 348 .. 422)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = isDark ? 'rgba(212, 163, 89, 0.7)' : '#C83728';
  ctx.fillRect(PAD, 350, 4, 68);

  ctx.fillStyle = isDark ? '#D7E0EE' : '#262A33';
  ctx.font = `500 19px ${FONT_SANS}`;
  const verdictPrefix = model.isAiVerdict ? 'AI 毒舌总评 · ' : '';
  const verdictLines = wrapLines(ctx, `${verdictPrefix}${model.verdict}`, CW - 20, 3);
  drawLines(ctx, verdictLines, PAD + 18, 348, 24);
  ctx.restore();

  // ==========================================================================
  // 4. SMOOTH CANVAS TELEMETRY CURVE CARD (Y = 432 .. 688, H = 256)
  // ==========================================================================
  drawVitalsChartCard(ctx, model, PAD, 432, CW, 256, isDark);

  // ==========================================================================
  // 5. 「本局三大高光转折」 ACTUAL PLAYTHROUGH TIMELINE (Y = 708 .. 1018)
  // ==========================================================================
  const statsStrip = `私聊 ${model.totalChats} 轮 · 对质 ${model.groupCount} 场 · 拍板 ${model.dilemmaCount} 次${model.clueCount > 0 ? ` · 铁证 ${model.clueCount}` : ''}`;
  drawSectionHeading(ctx, '本局三大高光转折', 'KEY TURNING POINTS', statsStrip, PAD, 722, CW, {
    barColor: isDark ? '#E8BE76' : '#C83728',
    titleColor: isDark ? '#FAF3E3' : '#14161B',
    subColor: isDark ? '#78849B' : '#7E766B',
    rightColor: isDark ? '#A7B3C8' : '#534C43',
  });

  const timelineTopY = 746;
  const rowH = 82;
  const rowGap = 12;

  // Vertical golden/crimson rail linking the 3 act nodes
  ctx.save();
  ctx.strokeStyle = isDark ? 'rgba(212, 163, 89, 0.34)' : 'rgba(200, 55, 40, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD + 20, timelineTopY + 34);
  ctx.lineTo(PAD + 20, timelineTopY + rowH * 2 + rowGap * 2 + 44);
  ctx.stroke();

  model.highlights.forEach((hl, idx) => {
    const ry = timelineTopY + idx * (rowH + rowGap);
    const nodeCx = PAD + 20;
    const nodeCy = ry + rowH / 2;

    // Timeline node circle
    ctx.beginPath();
    ctx.arc(nodeCx, nodeCy, 15, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#141B2B' : '#181B22';
    ctx.fill();
    ctx.strokeStyle = hl.toneColor;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = isDark ? '#FAF3E3' : '#FAF6EE';
    ctx.font = `800 14px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`0${idx + 1}`, nodeCx, nodeCy + 0.5);

    // Highlight card surface
    const cx = PAD + 48;
    const cw = CW - 48;
    roundRectPath(ctx, cx, ry, cw, rowH, 12);
    ctx.fillStyle = isDark ? 'rgba(20, 27, 41, 0.84)' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = isDark ? 'rgba(232, 223, 200, 0.11)' : 'rgba(20, 22, 27, 0.12)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Left micro accent
    const hlColor = isDark ? hl.toneColor : adaptColorForLight(hl.toneColor);
    roundRectPath(ctx, cx, ry + 14, 4, rowH - 28, 2);
    ctx.fillStyle = hlColor;
    ctx.fill();

    // Act badge pill + Tone pill on top row
    const badgeW = drawPill(ctx, hl.actBadge, cx + 18, ry + 13, {
      font: `700 13px ${FONT_MONO}`,
      textColor: isDark ? '#F3E5C8' : '#14161B',
      bgColor: hexWithAlpha(hlColor, isDark ? 0.18 : 0.12),
      borderColor: hexWithAlpha(hlColor, 0.45),
      padX: 10,
      height: 24,
      radius: 6,
    });

    // Right tone label
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = hlColor;
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillText(hl.toneTag, cx + cw - 18, ry + 25);

    // Bold single-line beat title
    ctx.textAlign = 'left';
    ctx.fillStyle = isDark ? '#FAF3E3' : '#14161B';
    ctx.font = `800 19.5px ${FONT_SANS}`;
    const titleMaxW = cw - badgeW - 128;
    const titleLine = wrapLines(ctx, hl.title, titleMaxW, 1)[0] || hl.title;
    ctx.fillText(titleLine, cx + 28 + badgeW, ry + 25.5);

    // Crisp single-line consequence summary
    ctx.fillStyle = isDark ? '#A8B5CB' : '#4C4842';
    ctx.font = `500 16.5px ${FONT_SANS}`;
    const sumLine = wrapLines(ctx, hl.summary, cw - 38, 1)[0] || hl.summary;
    ctx.fillText(sumLine, cx + 18, ry + 59);
  });
  ctx.restore();

  // ==========================================================================
  // 6. 「本局名场面实录」 REAL PLAYTHROUGH QUOTE SPOTLIGHT (Y = 1038 .. 1344)
  // ==========================================================================
  drawSectionHeading(
    ctx,
    '本局名场面实录',
    'SIGNATURE DIALOGUE',
    model.quote.contextLabel,
    PAD,
    1052,
    CW,
    {
      barColor: isDark ? '#4BA39B' : '#C83728',
      titleColor: isDark ? '#FAF3E3' : '#14161B',
      subColor: isDark ? '#78849B' : '#7E766B',
      rightColor: isDark ? '#9AD6CF' : '#8A2B20',
    }
  );

  const qx = PAD;
  const qy = 1072;
  const qw = CW;
  const qh = 276;

  ctx.save();
  roundRectPath(ctx, qx, qy, qw, qh, 16);
  const qBg = ctx.createLinearGradient(qx, qy, qx + qw, qy + qh);
  if (isDark) {
    qBg.addColorStop(0, 'rgba(23, 31, 48, 0.94)');
    qBg.addColorStop(1, 'rgba(15, 20, 32, 0.96)');
  } else {
    qBg.addColorStop(0, '#FFFFFF');
    qBg.addColorStop(1, '#FBF8F1');
  }
  ctx.fillStyle = qBg;
  ctx.fill();
  ctx.strokeStyle = isDark ? 'rgba(212, 163, 89, 0.36)' : 'rgba(20, 22, 27, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Bold gold/vermilion left editorial accent bar
  roundRectPath(ctx, qx, qy, 7, qh, 4);
  ctx.fillStyle = isDark ? '#E4B86B' : '#C83728';
  ctx.fill();

  // Giant subtle decorative editorial quotation watermark in top-right
  ctx.fillStyle = isDark ? 'rgba(232, 190, 118, 0.08)' : 'rgba(200, 55, 40, 0.08)';
  ctx.font = `900 130px Georgia, serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('“', qx + qw - 22, qy - 14);

  // Speaker A (YOUR Line / Provocation)
  const spAW = drawPill(
    ctx,
    model.quote.speakerAIsPlayer
      ? `我 · ${model.quote.speakerALabel}`
      : model.quote.speakerALabel,
    qx + 26,
    qy + 17,
    {
      font: `800 14.5px ${FONT_SANS}`,
      textColor: isDark ? '#151008' : '#FFFFFF',
      bgColor: model.quote.speakerAIsPlayer
        ? isDark
          ? '#E5BA6E'
          : '#C83728'
        : isDark
          ? '#5B9BD5'
          : '#252A34',
      padX: 12,
      height: 27,
      radius: 6,
    }
  );
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isDark ? '#8C9AB2' : '#726B61';
  ctx.font = `600 14px ${FONT_SANS}`;
  ctx.fillText(model.quote.speakerARole, qx + 36 + spAW, qy + 31);

  ctx.textBaseline = 'top';
  ctx.fillStyle = isDark ? '#FAF3E3' : '#14161B';
  ctx.font = `700 20px ${FONT_SANS}`;
  const lineALines = wrapLines(ctx, `“${model.quote.lineA}”`, qw - 64, 2);
  drawLines(ctx, lineALines, qx + 26, qy + 53, 26);

  // Subtle horizontal divider + transition tag
  const divY = qy + 117;
  ctx.strokeStyle = isDark ? 'rgba(232, 223, 200, 0.1)' : 'rgba(20, 22, 27, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(qx + 26, divY);
  ctx.lineTo(qx + qw - 26, divY);
  ctx.stroke();

  // Speaker B (NPC Reply)
  const spBW = drawPill(ctx, model.quote.speakerBLabel, qx + 26, divY + 13, {
    font: `800 14.5px ${FONT_SANS}`,
    textColor: isDark ? '#E9F7F5' : '#FAF6EE',
    bgColor: isDark ? 'rgba(75, 163, 155, 0.28)' : '#1C2230',
    borderColor: isDark ? 'rgba(75, 163, 155, 0.58)' : '#1C2230',
    padX: 12,
    height: 27,
    radius: 6,
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isDark ? '#9AA7BC' : '#655F56';
  ctx.font = `600 14px ${FONT_SANS}`;
  ctx.fillText(model.quote.speakerBRole, qx + 36 + spBW, divY + 27);

  if (model.quote.speakerBMood) {
    const moodText = model.quote.speakerBMood;
    const moodCol = isDark
      ? model.quote.speakerBMoodColor || '#D4A359'
      : adaptColorForLight(model.quote.speakerBMoodColor || '#D4A359');
    ctx.font = `700 13px ${FONT_SANS}`;
    const mw = ctx.measureText(moodText).width + 32;
    drawPill(ctx, moodText, qx + qw - 26 - mw, divY + 14, {
      font: `700 13px ${FONT_SANS}`,
      textColor: isDark ? '#F3ECE0' : '#1A1D24',
      bgColor: hexWithAlpha(moodCol, isDark ? 0.2 : 0.12),
      borderColor: hexWithAlpha(moodCol, 0.5),
      dotColor: moodCol,
      padX: 10,
      height: 25,
    });
  }

  ctx.textBaseline = 'top';
  ctx.fillStyle = isDark ? '#E5ECF7' : '#20242C';
  ctx.font = `600 19.5px ${FONT_SANS}`;
  const lineBLines = wrapLines(ctx, `“${model.quote.lineB}”`, qw - 58, 2);
  drawLines(ctx, lineBLines, qx + 26, divY + 48, 26);

  // Inner Truth / Clash Subtext Strip at bottom of Quote Card
  const subY = qy + qh - 46;
  roundRectPath(ctx, qx + 22, subY, qw - 44, 34, 8);
  ctx.fillStyle = isDark ? 'rgba(139, 127, 214, 0.14)' : 'rgba(200, 55, 40, 0.08)';
  ctx.fill();

  const tagW = drawPill(ctx, model.quote.subtextTag, qx + 28, subY + 5, {
    font: `700 12.5px ${FONT_SANS}`,
    textColor: isDark ? '#D5CBFF' : '#A92A1D',
    bgColor: isDark ? 'rgba(139, 127, 214, 0.24)' : 'rgba(200, 55, 40, 0.12)',
    padX: 9,
    height: 24,
    radius: 5,
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isDark ? '#C9C0EC' : '#4C3632';
  ctx.font = `500 15.5px ${FONT_SANS}`;
  const subTextLine = wrapLines(ctx, model.quote.subtext, qw - 80 - tagW, 1)[0] || model.quote.subtext;
  ctx.fillText(subTextLine, qx + 38 + tagW, subY + 17.5);
  ctx.restore();

  // ==========================================================================
  // 7. 「全员结局速览」 COMPACT CAST FATE STRIP (Y = 1368 .. 1496)
  // ==========================================================================
  const castRight =
    model.totalNpcCount > model.castFates.length
      ? `核心 ${model.castFates.length} / ${model.totalNpcCount} 位角色定格`
      : `全员 ${model.castFates.length} 位角色状态定格`;

  drawSectionHeading(ctx, '全员结局速览', 'CAST FATES', castRight, PAD, 1384, CW, {
    barColor: isDark ? '#D4A359' : '#181B22',
    titleColor: isDark ? '#FAF3E3' : '#14161B',
    subColor: isDark ? '#78849B' : '#7E766B',
    rightColor: isDark ? '#8E9BB2' : '#665E54',
  });

  const gridY = 1406;
  const cols = 3;
  const colGap = 12;
  const chipW = Math.floor((CW - colGap * (cols - 1)) / cols);
  const chipH = 38;
  const chipRowGap = 10;

  ctx.save();
  model.castFates.forEach((cf, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const fx = PAD + col * (chipW + colGap);
    const fy = gridY + row * (chipH + chipRowGap);
    const chipMoodCol = isDark ? cf.moodColor : adaptColorForLight(cf.moodColor);

    roundRectPath(ctx, fx, fy, chipW, chipH, 9);
    ctx.fillStyle = isDark
      ? cf.isPlayerRole
        ? 'rgba(212, 163, 89, 0.16)'
        : 'rgba(20, 27, 40, 0.85)'
      : cf.isPlayerRole
        ? 'rgba(200, 55, 40, 0.1)'
        : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = cf.isPlayerRole
      ? isDark
        ? 'rgba(232, 190, 118, 0.58)'
        : 'rgba(200, 55, 40, 0.55)'
      : isDark
        ? 'rgba(232, 223, 200, 0.1)'
        : 'rgba(20, 22, 27, 0.13)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Status color dot
    ctx.beginPath();
    ctx.arc(fx + 16, fy + chipH / 2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = chipMoodCol;
    ctx.fill();

    // Name
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isDark ? '#FAF3E3' : '#14161B';
    ctx.font = `800 15.5px ${FONT_SANS}`;
    ctx.fillText(cf.name, fx + 28, fy + chipH / 2 + 0.5);
    const nameW = ctx.measureText(cf.name).width;

    // Mood chip inline
    ctx.fillStyle = chipMoodCol;
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillText(cf.moodLabel, fx + 36 + nameW, fy + chipH / 2 + 0.5);

    // Right fate cue
    ctx.textAlign = 'right';
    ctx.fillStyle = cf.isPlayerRole
      ? isDark
        ? '#F0C674'
        : '#B52D20'
      : isDark
        ? '#9AA7BD'
        : '#5B554D';
    ctx.font = `600 13.5px ${FONT_SANS}`;
    ctx.fillText(cf.fateLabel, fx + chipW - 12, fy + chipH / 2 + 0.5);
  });
  ctx.restore();

  // ==========================================================================
  // 8. SLEEK SHARE COLOPHON FOOTER (Y = 1512 .. 1560)
  // ==========================================================================
  ctx.save();
  ctx.strokeStyle = isDark ? 'rgba(212, 163, 89, 0.28)' : 'rgba(20, 22, 27, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(PAD, 1514);
  ctx.lineTo(POSTER_W - PAD, 1514);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isDark ? '#E8BE76' : '#14161B';
  ctx.font = `800 15.5px ${FONT_MONO}`;
  ctx.fillText('WORLDLOOM · 织世沙盘', PAD, 1541);

  ctx.fillStyle = isDark ? '#7E8BA3' : '#676056';
  ctx.font = `600 14px ${FONT_MONO}`;
  ctx.fillText('behalcyon.github.io/worldloom', PAD + 226, 1541);

  ctx.textAlign = 'right';
  ctx.fillStyle = isDark ? '#8F9BB0' : '#554E45';
  ctx.font = `600 14px ${FONT_MONO}`;
  ctx.fillText(`${model.branchLabel}  ·  ${model.dateStamp}  ·  #${model.seedCode}`, POSTER_W - PAD, 1541);
  ctx.restore();
}

function buildShareCaption(model: PosterModel): string {
  return [
    `🎬 在《织世沙盘 Worldloom》打完《${model.scenarioShortTitle}》！`,
    `🎭 ${model.roleBadge}｜称号「${model.archetypeTitle}」｜评定 ${model.rank} 级 (${model.score}分)`,
    `📰 终局头条：${model.headline}`,
    `⚡ 局势收官：信任 ${model.endTrust} · 秩序 ${model.endOrder} · 危机 ${model.endPanic}`,
    `💬 名场面实录：`,
    `${model.quote.speakerAIsPlayer ? '我' : model.quote.speakerALabel}：“${model.quote.lineA}”`,
    `${model.quote.speakerBLabel}：“${model.quote.lineB}”`,
    `👉 换你上场能活几幕？behalcyon.github.io/worldloom`,
    `#Worldloom #织世沙盘 #AI多智能体推演 #剧情沙盘`,
  ].join('\n');
}

/**
 * ChroniclePosterModal — Instant (<200ms) Cinema / Magazine Shareable Worldline Poster Studio.
 * Renders directly from WorldState on a crisp 1080×1600 Canvas with 2 curated templates,
 * zero blocking API calls, one-click social caption copy, and optional non-blocking AI verdict polish.
 */
export const ChroniclePosterModal: React.FC<Props> = ({
  world,
  onClose,
  onReportGenerated,
  onOpenExport,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [template, setTemplate] = useState<PosterTemplateId>('obsidian_gold');
  const [aiVerdict, setAiVerdict] = useState<string | null>(null);
  const [useAiVerdict, setUseAiVerdict] = useState(true);
  const [polishingAi, setPolishingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [renderMs, setRenderMs] = useState<number>(0);

  const model = useMemo(
    () => buildPosterModel(world, useAiVerdict ? aiVerdict : null),
    [world, aiVerdict, useAiVerdict]
  );

  const paintNow = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const t0 = performance.now();
    renderPosterCanvas(canvas, model, template);
    setRenderMs(Math.max(1, Math.round(performance.now() - t0)));
  }, [model, template]);

  // Instant synchronous render on open / template switch / verdict update
  useEffect(() => {
    paintNow();
    let cancelled = false;
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) paintNow();
      });
    }
    return () => {
      cancelled = true;
    };
  }, [paintNow]);

  const handlePolishWithAi = async () => {
    if (polishingAi) return;
    setPolishingAi(true);
    setAiError(null);
    try {
      const generateReportFn = api.generateReport as (
        worldId: string,
        enhanceWithAi?: boolean
      ) => Promise<{ report: SimulationReport }>;
      const res = await generateReportFn(world.worldId, true);
      const sharpQuote = cleanLine(
        res.report?.aiVerdict || res.report?.executiveSummary || res.report?.futureForecast || ''
      );
      if (sharpQuote) {
        setAiVerdict(sharpQuote);
        setUseAiVerdict(true);
        soundscape.cardPlay();
        onReportGenerated();
      } else {
        setAiError('暂未生成新评语，当前海报仍可直接下载');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI 润色暂不可用，不影响海报下载');
    } finally {
      setPolishingAi(false);
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    soundscape.shutter();
    const link = document.createElement('a');
    link.download = `Worldloom_${world.scenarioId}_${template}_T${world.environment.tick}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyCaption = async () => {
    const text = buildShareCaption(model);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedCaption(true);
    soundscape.cardPlay();
    window.setTimeout(() => setCopiedCaption(false), 2600);
  };

  const handleExportReplay = () => {
    const blob = new Blob([JSON.stringify(world, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `Worldloom_Replay_${world.worldId}.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} data-testid="chronicle-poster-modal">
      <div
        className="modal-card"
        style={{
          width: 'min(1020px, 95vw)',
          maxHeight: '92vh',
          borderColor: 'rgba(212, 163, 89, 0.5)',
          boxShadow: '0 28px 96px rgba(0, 0, 0, 0.78)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Crisp Modal Top Bar with Instant Template Switcher */}
        <div
          className="modal-header"
          style={{
            padding: '13px 18px',
            gap: 12,
            flexWrap: 'wrap',
            background: 'linear-gradient(135deg, rgba(212, 163, 89, 0.1), rgba(14, 19, 29, 0.92))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: 'rgba(212, 163, 89, 0.14)',
                border: '1px solid rgba(212, 163, 89, 0.42)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Film size={17} color="#E8BE76" />
            </div>
            <div>
              <div className="serif" style={{ fontSize: 16.5, fontWeight: 900, color: '#FAF4E6' }}>
                可分享世界线海报 · 1080×1600 高清直出
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA6BA' }}>
                实时提取你的真实交锋、关键拍板与局势曲线 · 出图耗时{' '}
                <span className="mono" style={{ color: '#67C5A8' }}>
                  {renderMs}ms
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto' }}>
            {/* 2 High-Taste Editorial Template Pills */}
            <div
              style={{
                display: 'inline-flex',
                padding: 3,
                borderRadius: 99,
                background: 'rgba(8, 11, 17, 0.8)',
                border: '1px solid rgba(232, 223, 200, 0.14)',
                gap: 4,
              }}
            >
              <button
                type="button"
                data-testid="poster-template-obsidian"
                onClick={() => setTemplate('obsidian_gold')}
                style={{
                  border: 'none',
                  borderRadius: 99,
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  transition: 'all 0.16s ease',
                  background:
                    template === 'obsidian_gold'
                      ? 'linear-gradient(135deg, #E2B568, #BA873B)'
                      : 'transparent',
                  color: template === 'obsidian_gold' ? '#120D06' : '#A9B4C7',
                }}
              >
                <Film size={12} />
                黑金电影档案
              </button>
              <button
                type="button"
                data-testid="poster-template-magazine"
                onClick={() => setTemplate('crimson_magazine')}
                style={{
                  border: 'none',
                  borderRadius: 99,
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  transition: 'all 0.16s ease',
                  background:
                    template === 'crimson_magazine'
                      ? 'linear-gradient(135deg, #D84434, #A92A1E)'
                      : 'transparent',
                  color: template === 'crimson_magazine' ? '#FFF8F2' : '#A9B4C7',
                }}
              >
                <Newspaper size={12} />
                红黑杂志封面
              </button>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={onClose}
              aria-label="关闭海报弹窗"
              style={{ padding: 6 }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Main Studio Body — Zero Double Scrollbars, Crisp Scaled Live Preview */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 292px',
            gap: 18,
            padding: 16,
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          {/* Left: Clean Cinema Stage Preview */}
          <div
            style={{
              background:
                'radial-gradient(circle at 50% 30%, rgba(212, 163, 89, 0.08), rgba(7, 10, 16, 0.96) 70%)',
              borderRadius: 12,
              border: '1px solid var(--border-subtle)',
              padding: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 0,
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            <canvas
              ref={canvasRef}
              data-testid="chronicle-poster-canvas"
              style={{
                maxHeight: 'calc(92vh - 134px)',
                maxWidth: '100%',
                width: 'auto',
                height: 'auto',
                aspectRatio: `${POSTER_W} / ${POSTER_H}`,
                borderRadius: 8,
                boxShadow:
                  template === 'obsidian_gold'
                    ? '0 22px 54px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(212, 163, 89, 0.24)'
                    : '0 22px 54px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.14)',
              }}
            />
          </div>

          {/* Right: Focused Action & Metadata Rail */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              minHeight: 0,
              overflowY: 'auto',
              paddingRight: 2,
            }}
          >
            <button
              type="button"
              className="btn btn-primary"
              data-testid="poster-download-png"
              style={{
                padding: '12px 14px',
                fontSize: 13.5,
                boxShadow: '0 10px 26px rgba(212, 163, 89, 0.3)',
              }}
              onClick={handleDownloadPng}
            >
              <Download size={16} />
              下载高清海报 (PNG)
            </button>

            <button
              type="button"
              className="btn btn-teal"
              data-testid="poster-copy-caption"
              style={{ padding: '10px 14px', fontSize: 13 }}
              onClick={handleCopyCaption}
            >
              {copiedCaption ? <Check size={15} /> : <Copy size={15} />}
              {copiedCaption ? '已复制分享文案！' : '复制分享文案'}
            </button>

            <button
              type="button"
              className="btn"
              data-testid="poster-ai-verdict"
              disabled={polishingAi}
              style={{
                padding: '10px 14px',
                fontSize: 12.8,
                borderColor: 'rgba(139, 127, 214, 0.45)',
                background: 'rgba(139, 127, 214, 0.12)',
                color: '#DCD4FF',
              }}
              onClick={handlePolishWithAi}
            >
              {polishingAi ? <Loader2 size={14} className="spin" /> : null}
              {polishingAi ? '正在润色毒舌总评…' : '✨ AI 写一句毒舌总评'}
            </button>

            {aiVerdict && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: 'rgba(139, 127, 214, 0.1)',
                  border: '1px solid rgba(139, 127, 214, 0.28)',
                  fontSize: 11.5,
                  color: '#D5CBFF',
                }}
              >
                <span>已生成 AI 毒舌评语</span>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  style={{ padding: '2px 7px', fontSize: 11, color: '#E8BE76' }}
                  onClick={() => setUseAiVerdict((v) => !v)}
                >
                  {useAiVerdict ? '切回速评' : '用 AI 版'}
                </button>
              </div>
            )}

            {aiError && (
              <div
                style={{
                  fontSize: 11.5,
                  color: '#FF9E8F',
                  background: 'rgba(224, 90, 71, 0.1)',
                  border: '1px solid rgba(224, 90, 71, 0.3)',
                  borderRadius: 8,
                  padding: '7px 10px',
                  lineHeight: 1.45,
                }}
              >
                {aiError}
              </div>
            )}

            {onOpenExport && (
              <button
                type="button"
                className="btn"
                data-testid="poster-open-export-btn"
                style={{
                  padding: '9px 14px',
                  fontSize: 12.5,
                  borderColor: 'rgba(212, 163, 89, 0.42)',
                  color: '#F3D28B',
                }}
                onClick={() => {
                  onClose();
                  onOpenExport('novel');
                }}
              >
                <FileText size={14} />
                导出小说章节 / 局势简报 (.md)
              </button>
            )}

            <button
              type="button"
              className="btn"
              style={{ padding: '9px 14px', fontSize: 12.5 }}
              onClick={handleExportReplay}
            >
              <FileJson size={14} />
              导出复盘 JSON
            </button>

            {/* Compact Playthrough Digest */}
            <div
              style={{
                marginTop: 4,
                padding: '12px 13px',
                borderRadius: 11,
                background: 'rgba(13, 18, 28, 0.78)',
                border: '1px solid var(--border-subtle)',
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
                  fontSize: 11.5,
                  color: '#D4A359',
                  fontWeight: 700,
                }}
              >
                <span>本局海报亮点提取</span>
                <span
                  className="mono"
                  style={{
                    color: model.rankColor,
                    padding: '1px 7px',
                    borderRadius: 99,
                    background: 'rgba(255,255,255,0.06)',
                  }}
                >
                  {model.rank} · {model.score}
                </span>
              </div>

              <div style={{ fontSize: 12, color: '#E8DFCE', lineHeight: 1.55 }}>
                <div>
                  <strong style={{ color: '#9BA6BA', fontWeight: 600 }}>身份：</strong>
                  {model.roleBadge}
                </div>
                <div>
                  <strong style={{ color: '#9BA6BA', fontWeight: 600 }}>称号：</strong>「{model.archetypeTitle}」
                </div>
                <div>
                  <strong style={{ color: '#9BA6BA', fontWeight: 600 }}>实录：</strong>
                  {model.quote.contextLabel}
                </div>
              </div>

              <div
                style={{
                  fontSize: 11.5,
                  color: '#8F9BB0',
                  lineHeight: 1.55,
                  borderTop: '1px solid rgba(232, 223, 200, 0.08)',
                  paddingTop: 8,
                }}
              >
                顶部可一键切换 <strong style={{ color: '#E8DFCE' }}>黑金电影档案</strong> /{' '}
                <strong style={{ color: '#E8DFCE' }}>红黑杂志封面</strong>；发小红书、朋友圈或群聊时直接配「复制分享文案」效果最好。
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
