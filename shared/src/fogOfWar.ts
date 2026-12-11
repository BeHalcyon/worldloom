// ============================================================================
// Worldloom V4 - Epistemic Fog of War & Rashomon Reveal Pure Helpers
// Zero-dependency shared logic used by server simulation, browser offline mode,
// 2.5D spatial canvas fog rendering, and post-game Rashomon truth timeline.
// ============================================================================

import type {
  NpcAgent,
  RashomonRevealItem,
  RashomonShockLevel,
  WorldState,
} from './types.js';

const SHOCK_WEIGHT: Record<RashomonShockLevel, number> = {
  bombshell: 3,
  high: 2,
  medium: 1,
};

function cleanText(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw.replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim();
}

function truncateText(raw: string, maxLen: number): string {
  const text = cleanText(raw);
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(1, maxLen - 1))}…`;
}

function resolveZoneName(world: WorldState, zoneId?: string): string {
  if (!zoneId) return '暗处风声';
  const found = world.zones.find((z) => z.id === zoneId);
  return found?.name || zoneId;
}

function resolveClockLabel(world: WorldState, tick: number): string {
  const fromHistory = world.vitalsHistory?.find((p) => p.tick === tick)?.clockLabel;
  if (fromHistory) return fromHistory;

  const fromBeat = world.turnBeats?.find((b) => b.tick === tick)?.clockLabel;
  if (fromBeat) return fromBeat;

  const fromEvent = world.events?.find((e) => e.tick === tick)?.clockLabel;
  if (fromEvent) return fromEvent;

  const authored = world.environment.clockLabels?.[tick];
  if (authored) return authored;

  if (tick === world.environment.tick && world.environment.clockLabel) {
    return world.environment.clockLabel;
  }
  return `第${tick}幕`;
}

/**
 * Resolves the player's active zone ID (honoring active Hot-Seat player or role persona
 * as fallbacks when `world.player.zoneId` is absent).
 */
export function getPlayerCurrentZoneId(world: WorldState): string {
  if (world.player?.zoneId) return world.player.zoneId;

  if (
    world.hotSeatPlayers &&
    world.hotSeatPlayers.length > 0 &&
    typeof world.activeSeatIndex === 'number'
  ) {
    const activeSeat = world.hotSeatPlayers[world.activeSeatIndex];
    const seatNpc = activeSeat ? world.npcs.find((n) => n.id === activeSeat.npcId) : undefined;
    if (seatNpc?.zoneId) return seatNpc.zoneId;
  }

  if (world.playerPersona?.mode === 'role' && world.playerPersona.npcId) {
    const roleNpc = world.npcs.find((n) => n.id === world.playerPersona?.npcId);
    if (roleNpc?.zoneId) return roleNpc.zoneId;
  }

  return world.zones[0]?.id ?? '';
}

/**
 * Returns true when Fog of War is actively shrouding distant zones:
 * enabled, not yet revealed, and the player is in role/player perspective (not God/Observer).
 */
export function isFogOfWarActive(world: WorldState): boolean {
  if (!world.fogOfWarEnabled || world.fogRevealed) return false;
  if (world.playMode === 'god' || world.playMode === 'observer') return false;
  return world.playMode === 'player' || world.playerPersona?.mode === 'role';
}

/**
 * Returns the set of zone IDs directly visible to the player right now.
 * - When Fog of War is active in role/player mode: strictly the player's current zone
 *   (distant zones remain shrouded for maximum epistemic suspense).
 * - Otherwise (God/Observer mode, Fog disabled, or Fog revealed): all world zones.
 */
export function getPlayerVisibleZoneIds(world: WorldState): Set<string> {
  if (!isFogOfWarActive(world)) {
    const visible = new Set<string>(world.zones.map((z) => z.id));
    if (world.player?.zoneId) visible.add(world.player.zoneId);
    return visible;
  }

  const playerZoneId = getPlayerCurrentZoneId(world);
  return playerZoneId ? new Set<string>([playerZoneId]) : new Set<string>();
}

/**
 * Returns true only when Fog of War is active (`fogOfWarEnabled && !fogRevealed`
 * and player is in role/player mode) and `zoneId` is outside the player's current zone.
 */
export function isZoneShrouded(world: WorldState, zoneId: string): boolean {
  if (!isFogOfWarActive(world)) return false;
  const playerZoneId = getPlayerCurrentZoneId(world);
  if (!playerZoneId || !zoneId) return false;
  return zoneId !== playerZoneId;
}

/**
 * Helper returning directly connected road neighbor zone IDs for a given zone.
 */
export function getAdjacentZoneIds(world: WorldState, zoneId: string): Set<string> {
  const neighbors = new Set<string>();
  if (!zoneId) return neighbors;
  for (const road of world.roads || []) {
    if (road.fromZoneId === zoneId && road.toZoneId) {
      neighbors.add(road.toZoneId);
    } else if (road.toZoneId === zoneId && road.fromZoneId) {
      neighbors.add(road.fromZoneId);
    }
  }
  return neighbors;
}

/**
 * Returns true if an NPC is currently inside a zone visible to the player.
 */
export function isNpcVisibleToPlayer(
  world: WorldState,
  npc: Pick<NpcAgent, 'id' | 'zoneId'>
): boolean {
  return !isZoneShrouded(world, npc.zoneId);
}

/**
 * Builds the chronological Rashomon Reveal timeline ("罗生门真相复盘"):
 * extracts hidden epistemic intelligence entries, deceptive NPC dialogues & inner monologues,
 * behind-the-scenes NPC confrontations, subtext-laden public posts, roundtable private thoughts,
 * and hypocrisy exposures that unfolded outside the player's direct line of sight.
 */
export function buildRashomonRevealTimeline(world: WorldState): RashomonRevealItem[] {
  const items: RashomonRevealItem[] = [];
  const seenKeys = new Set<string>();
  const playerZoneId = getPlayerCurrentZoneId(world);
  const hasPovRelay = (world.povTimeline?.length ?? 0) > 1;
  const singlePlayedNpcId =
    !hasPovRelay && world.playerPersona?.mode === 'role' ? world.playerPersona.npcId : undefined;

  const pushUnique = (item: RashomonRevealItem): void => {
    const whatActually = cleanText(item.whatActuallyHappened);
    const whatSaw = cleanText(item.whatYouSaw);
    if (!whatActually) return;

    const actorSig = [...item.involvedNpcs].sort().join('|');
    const dedupeKey = `${item.tick}::${actorSig}::${whatActually.slice(0, 48)}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);

    items.push({
      ...item,
      whatYouSaw: whatSaw || '你当时未能亲见现场实情。',
      whatActuallyHappened: whatActually,
      involvedNpcs: Array.from(new Set(item.involvedNpcs.filter(Boolean))),
    });
  };

  // 1. Explicit Epistemic Intel Log entries (distorted rumors, intercepted moves, distant events)
  for (const entry of world.epistemicIntelLog || []) {
    const rumored = cleanText(entry.publicRumoredVersion);
    const reality = cleanText(entry.hiddenReality);
    if (!reality) continue;

    // Skip plain witnessed entries unless the hidden reality diverged from the public version
    if (entry.reliability === 'witnessed' && rumored === reality) {
      continue;
    }

    const shockLevel: RashomonShockLevel =
      entry.reliability === 'distorted' || entry.reliability === 'intercepted'
        ? 'bombshell'
        : entry.reliability === 'rumor'
          ? 'high'
          : 'medium';

    pushUnique({
      id: `rashomon_intel_${entry.id}`,
      tick: entry.tick,
      clockLabel: entry.clockLabel || resolveClockLabel(world, entry.tick),
      zoneId: entry.zoneId,
      zoneName: entry.zoneName || resolveZoneName(world, entry.zoneId),
      whatYouSaw: rumored || entry.headline || `外间只传「${entry.zoneName}」风声异动。`,
      whatActuallyHappened: reality,
      involvedNpcs: entry.actorNames.length > 0 ? entry.actorNames : ['暗线人物'],
      shockLevel,
      sourceKind: 'epistemic_intel',
    });
  }

  // 2. Behind-the-scenes NPC confrontations (distant zones or containing hidden innerThoughts)
  for (const scene of world.confrontations || []) {
    const isOutOfSight = Boolean(playerZoneId && scene.zoneId && scene.zoneId !== playerZoneId);
    const hiddenThoughts = (scene.exchanges || [])
      .filter((ex) => cleanText(ex.innerThought).length > 0)
      .map((ex) => `${ex.speakerName}暗想：「${truncateText(ex.innerThought!, 90)}」`);

    if (!isOutOfSight && hiddenThoughts.length === 0) continue;

    const exchangePreview = (scene.exchanges || [])
      .slice(0, 2)
      .map((ex) => `${ex.speakerName}：「${truncateText(ex.speech, 70)}」`)
      .join(' / ');

    const whatYouSaw = isOutOfSight
      ? `当时你身处别处，只听风声称「${scene.zoneName}」气氛骤紧（${cleanText(scene.outcomeSummary) || '暗流涌动'}）。`
      : `${scene.initiatorName}与${scene.targetName}在${scene.zoneName}当面交锋：${cleanText(scene.outcomeSummary) || scene.triggerReason}`;

    const actualParts: string[] = [];
    if (cleanText(scene.triggerReason)) {
      actualParts.push(`导火索：${cleanText(scene.triggerReason)}`);
    }
    if (isOutOfSight && exchangePreview) {
      actualParts.push(`现场实录：${exchangePreview}`);
    }
    if (hiddenThoughts.length > 0) {
      actualParts.push(hiddenThoughts.join('；'));
    }

    pushUnique({
      id: `rashomon_clash_${scene.id}`,
      tick: scene.tick,
      clockLabel: scene.clockLabel || resolveClockLabel(world, scene.tick),
      zoneId: scene.zoneId,
      zoneName: scene.zoneName || resolveZoneName(world, scene.zoneId),
      whatYouSaw,
      whatActuallyHappened: actualParts.join('；') || scene.outcomeSummary,
      involvedNpcs: [scene.initiatorName, scene.targetName],
      shockLevel: isOutOfSight ? 'bombshell' : 'high',
      sourceKind: 'hidden_confrontation',
    });
  }

  // 3. NPC hidden inner monologues & deceptive public/private statements
  for (const npc of world.npcs || []) {
    if (singlePlayedNpcId && npc.id === singlePlayedNpcId) continue;

    const npcZoneName = resolveZoneName(world, npc.zoneId);
    const npcIsDistant = Boolean(playerZoneId && npc.zoneId && npc.zoneId !== playerZoneId);

    // 3a. Multi-turn direct dialogues where the NPC masked their true thoughts or lied
    for (let i = 0; i < (npc.playerConversationHistory || []).length; i += 1) {
      const turn = npc.playerConversationHistory![i];
      const inner = cleanText(turn.innerMonologue);
      if (!turn.isDeceptive && !inner) continue;

      const reply = truncateText(turn.npcReply, 110);
      const whatActually = inner
        ? `${npc.name}话音背后的真实盘算：「${truncateText(inner, 140)}」`
        : `${npc.name}当时有意隐瞒了核心实情（伪装回应）。`;

      pushUnique({
        id: `rashomon_dlg_${npc.id}_${turn.tick}_${i}`,
        tick: turn.tick,
        clockLabel: resolveClockLabel(world, turn.tick),
        zoneId: npc.zoneId,
        zoneName: npcZoneName,
        whatYouSaw: `${npc.name}当面回复你：「${reply}」`,
        whatActuallyHappened: whatActually,
        involvedNpcs: [npc.name],
        shockLevel: turn.isDeceptive ? 'bombshell' : 'high',
        sourceKind: 'deceptive_thought',
      });
    }

    // 3b. Autonomous NPC thoughtHistory (deception, covert actions, and distant inner monologues)
    for (const thought of npc.thoughtHistory || []) {
      const inner = cleanText(thought.innerMonologue);
      if (!inner) continue;

      const isCovertAction =
        thought.chosenAction === 'sabotage' ||
        thought.chosenAction === 'spread_rumor' ||
        thought.chosenAction === 'hoard';
      const isHighSignal =
        Boolean(thought.isDeceptive) ||
        isCovertAction ||
        thought.engineUsed !== 'system1_local' ||
        (npcIsDistant && inner.length >= 12);

      if (!isHighSignal) continue;

      const publicSpeech = cleanText(thought.publicSpeech);
      const whatYouSaw = publicSpeech
        ? `${npc.name}对外表态：「${truncateText(publicSpeech, 100)}」`
        : npcIsDistant
          ? `你未在「${npcZoneName}」现场，仅见外间局势微澜，不知${npc.name}暗中出手。`
          : `${npc.name}表面神色如常（${thought.chosenAction}），未露真实意图。`;

      const shockLevel: RashomonShockLevel =
        thought.isDeceptive && isCovertAction
          ? 'bombshell'
          : thought.isDeceptive || isCovertAction
            ? 'high'
            : 'medium';

      pushUnique({
        id: `rashomon_thought_${npc.id}_${thought.id}`,
        tick: thought.tick,
        clockLabel: resolveClockLabel(world, thought.tick),
        zoneId: npc.zoneId,
        zoneName: npcZoneName,
        whatYouSaw,
        whatActuallyHappened: `${npc.name}真实内心独白：「${truncateText(inner, 150)}」`,
        involvedNpcs: [npc.name],
        shockLevel,
        sourceKind: thought.isDeceptive ? 'deceptive_thought' : 'inner_monologue',
      });
    }
  }

  // 4. Roundtable / Group Dialogue hidden table-underneath thoughts
  for (const group of world.groupDialogues || []) {
    for (const reaction of group.reactions || []) {
      const inner = cleanText(reaction.innerThought);
      if (!inner) continue;

      const npc = world.npcs.find((n) => n.id === reaction.npcId);
      const zoneId = npc?.zoneId;
      const shockLevel: RashomonShockLevel =
        (reaction.attitudeDelta ?? 0) <= -8 ? 'high' : 'medium';

      pushUnique({
        id: `rashomon_group_${group.id}_${reaction.npcId}`,
        tick: group.tick,
        clockLabel: group.clockLabel || resolveClockLabel(world, group.tick),
        zoneId,
        zoneName: resolveZoneName(world, zoneId),
        whatYouSaw: `多方会谈中，${reaction.npcName}公开回应：「${truncateText(reaction.speech, 100)}」`,
        whatActuallyHappened: `${reaction.npcName}桌下真实盘算：「${truncateText(inner, 140)}」`,
        involvedNpcs: [reaction.npcName],
        shockLevel,
        sourceKind: 'inner_monologue',
      });
    }
  }

  // 5. Public social posts with hidden innerSubtext
  for (const post of world.posts || []) {
    const subtext = cleanText(post.innerSubtext);
    if (!subtext) continue;

    const isDistant = Boolean(playerZoneId && post.zoneId && post.zoneId !== playerZoneId);
    pushUnique({
      id: `rashomon_post_${post.id}`,
      tick: post.tick,
      clockLabel: post.clockLabel || resolveClockLabel(world, post.tick),
      zoneId: post.zoneId,
      zoneName: resolveZoneName(world, post.zoneId),
      whatYouSaw: `${post.authorName}公开发声：「${truncateText(post.content, 100)}」`,
      whatActuallyHappened: `言外潜台词：「${truncateText(subtext, 140)}」`,
      involvedNpcs: [post.authorName],
      shockLevel: isDistant ? 'high' : 'medium',
      sourceKind: 'inner_monologue',
    });
  }

  // 6. Hypocrisy Exposure Events (when NPCs compared notes behind the player's back)
  for (const exposure of world.hypocrisyExposures || []) {
    const exposerNpc = world.npcs.find((n) => n.id === exposure.exposerNpcId);
    const zoneId = exposerNpc?.zoneId;

    pushUnique({
      id: `rashomon_hypocrisy_${exposure.id}`,
      tick: exposure.tick,
      clockLabel: exposure.clockLabel || resolveClockLabel(world, exposure.tick),
      zoneId,
      zoneName: resolveZoneName(world, zoneId),
      whatYouSaw: `你曾对${exposure.earlierAudience}承诺「${truncateText(exposure.earlierPromiseQuote, 70)}」，随后又表态「${truncateText(exposure.laterContradictionQuote, 70)}」。`,
      whatActuallyHappened: `${exposure.exposerNpcName}（${exposure.exposerRole}）暗中核对口供后当众拆穿：「${truncateText(exposure.confrontationLine, 120)}」（公信力 -${exposure.credibilityPenalty}）`,
      involvedNpcs: [exposure.exposerNpcName],
      shockLevel: 'bombshell',
      sourceKind: 'hypocrisy',
    });
  }

  // Sort chronologically, breaking ties by highest shock level first
  items.sort((a, b) => {
    if (a.tick !== b.tick) return a.tick - b.tick;
    return SHOCK_WEIGHT[b.shockLevel] - SHOCK_WEIGHT[a.shockLevel];
  });

  // Cap output gracefully while preserving all bombshell/high moments if huge
  const MAX_ITEMS = 48;
  if (items.length <= MAX_ITEMS) return items;

  const prioritized = [...items]
    .sort((a, b) => SHOCK_WEIGHT[b.shockLevel] - SHOCK_WEIGHT[a.shockLevel] || a.tick - b.tick)
    .slice(0, MAX_ITEMS);
  prioritized.sort((a, b) => {
    if (a.tick !== b.tick) return a.tick - b.tick;
    return SHOCK_WEIGHT[b.shockLevel] - SHOCK_WEIGHT[a.shockLevel];
  });
  return prioritized;
}
