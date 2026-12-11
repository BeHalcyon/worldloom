import {
  getDomainLawPack,
  type ConfrontationScene,
  type DominantMood,
  type GroupDialogueEntry,
  type GroupDialogueReaction,
  type HypocrisyExposureEvent,
  type InteractionPulse,
  type NpcAgent,
  type RumorEntity,
  type SocialPost,
  type WorldEvent,
  type WorldState,
} from '@worldloom/shared';
import { LocalTemporalGraphRAG } from '../graph/graphRag.js';
import {
  AntiRepetitionGuard,
  getVoiceFingerprint,
  resolvePlayerAddressal,
  type LocalDeliberationExtras,
  type LocalDeliberationResult,
} from '../llm/localCognitive.js';
import type { ProviderManager } from '../llm/providerManager.js';
import type { NpcDeliberationContext } from '../llm/types.js';
import { CausalPlotEngine } from './causalPlotEngine.js';
import { MemoryEngine } from './memoryEngine.js';
import { buildPromisePromptBlock } from './promiseTracker.js';
import { SpatialEngine } from './spatialEngine.js';

function safeClamp(v: number, min: number, max: number, fallback = min): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function makeId(prefix: string, tick: number, salt: number): string {
  return `${prefix}_${tick}_${salt}_${Math.random().toString(36).slice(2, 6)}`;
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced =
    withoutThink.match(/```(?:json)?\s*([\s\S]*?)```/i) ||
    withoutThink.match(/```(?:json)?\s*([\s\S]*)$/i);
  const candidate = fenced ? fenced[1].trim() : withoutThink;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  const slice = start !== -1 && end > start ? candidate.slice(start, end + 1) : start !== -1 ? candidate.slice(start) : '';
  if (!slice) return null;

  try {
    return JSON.parse(slice) as Record<string, unknown>;
  } catch {
    // Attempt gentle repair: strip trailing commas & escape literal newlines inside JSON string values
    try {
      let inStr = false;
      let escaped = false;
      let repaired = '';
      for (let i = 0; i < slice.length; i++) {
        const ch = slice[i];
        if (escaped) {
          repaired += ch;
          escaped = false;
          continue;
        }
        if (ch === '\\') {
          repaired += ch;
          escaped = true;
          continue;
        }
        if (ch === '"') {
          inStr = !inStr;
          repaired += ch;
          continue;
        }
        if (inStr && ch === '\n') {
          repaired += '\\n';
          continue;
        }
        if (inStr && ch === '\r') continue;
        repaired += ch;
      }
      repaired = repaired.replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(repaired) as Record<string, unknown>;
    } catch {
      // Regex field rescue for partial JSON or unescaped inner straight quotes
      const extractStrField = (key: string): string | undefined => {
        const m = slice.match(
          new RegExp(`"${key}"\\s*:\\s*"([\\s\\S]*?)"(?=\\s*,\\s*"[a-zA-Z_]+"\\s*:|\\s*\\}|\\s*$)`)
        );
        if (!m?.[1]) return undefined;
        return m[1].replace(/\\"/g, '"').replace(/\\n/g, ' ').trim();
      };
      const publicSpeech = extractStrField('publicSpeech') || extractStrField('reply');
      const innerMonologue = extractStrField('innerMonologue') || extractStrField('innerThought');
      if (!publicSpeech && !innerMonologue) return null;

      const out: Record<string, unknown> = {};
      if (publicSpeech) out.publicSpeech = publicSpeech;
      if (innerMonologue) out.innerMonologue = innerMonologue;
      const obs = extractStrField('observation');
      if (obs) out.observation = obs;
      const act = extractStrField('chosenAction');
      if (act) out.chosenAction = act;
      const decMatch = slice.match(/"isDeceptive"\s*:\s*(true|false)/i);
      if (decMatch) out.isDeceptive = decMatch[1].toLowerCase() === 'true';

      const moodDelta: Record<string, number> = {};
      for (const mk of ['fear', 'anger', 'hope', 'trust', 'stress']) {
        const mm = slice.match(new RegExp(`"${mk}"\\s*:\\s*(-?\\d+(?:\\.\\d+)?)`));
        if (mm) moodDelta[mk] = Number(mm[1]);
      }
      if (Object.keys(moodDelta).length > 0) out.moodDelta = moodDelta;
      return out;
    }
  }
}

function cleanPlainTextLlmReply(raw: string, npcName: string): string {
  const noThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const noFence = noThink.replace(/```(?:json|text|markdown)?/gi, '').replace(/```/g, '').trim();
  // Do not treat raw JSON syntax blobs as plain speech
  if (/^\s*\{[\s\S]*"(?:observation|causalChain|chosenAction|moodDelta|publicSpeech|innerMonologue)"/.test(noFence)) {
    return '';
  }
  const escapedName = npcName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return noFence
    .replace(new RegExp(`^【?${escapedName}】?[：:\\s]+`), '')
    .replace(/^[“"「]+|[”"」]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatInstitutionalPromptBlock(world: WorldState): { rulesBlock: string; ledgerLine: string } {
  const rules = world.institutionalRules || [];
  const ledger = world.scenarioLedger || [];
  const domainPack = getDomainLawPack(world.domainPackId);
  const guidanceLine = domainPack?.promptGuidance
    ? `【领域硬规律与推演指引（${domainPack.name}）】：${domainPack.promptGuidance}`
    : '';
  const rulesSection =
    rules.length > 0
      ? `【本世界硬制度与史实铁律（绝对不可违背）】：\n${rules.map((r, i) => `${i + 1}. ${r}`).join('\n')}`
      : '';
  const rulesBlock = [guidanceLine, rulesSection].filter(Boolean).join('\n');
  const ledgerLine =
    ledger.length > 0
      ? `【当前硬账本实况（不得凭空变出银粮或忽视约束）】：${ledger
          .map((item) => `${item.label}=${item.value}${item.targetLabel || item.unit}（${item.hint}）`)
          .join('；')}`
      : '';
  return { rulesBlock, ledgerLine };
}

function formatDialogueMoodShiftNote(params: {
  npcName: string;
  dFear: number;
  dAnger: number;
  dHope: number;
  dTrust: number;
  dStress: number;
  isDeceptive: boolean;
  chosenAction: string;
  contradictionDetected: boolean;
}): string {
  const { npcName, dFear, dAnger, dHope, dTrust, dStress, isDeceptive, chosenAction, contradictionDetected } = params;
  const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);

  if (contradictionDetected) {
    return `${npcName}当面识破你的前后矛盾（愤怒${fmt(dAnger)}${dTrust !== 0 ? ` · 信任${fmt(dTrust)}` : ''}）· 对你彻底起疑`;
  }
  if (dStress >= 10 || dFear >= 10) {
    const parts = [dStress > 0 ? `压力${fmt(dStress)}` : '', dFear > 0 ? `恐惧${fmt(dFear)}` : ''].filter(Boolean).join(' · ');
    return `${npcName}明显慌了（${parts || '情绪震动'}）· 下一幕可能失控或露怯`;
  }
  if (dAnger >= 9) {
    const parts = [`愤怒${fmt(dAnger)}`, dTrust < 0 ? `信任${fmt(dTrust)}` : ''].filter(Boolean).join(' · ');
    return `${npcName}动了真怒（${parts}）· 局势火药味加重`;
  }
  if (dTrust >= 5) {
    const parts = [`信任${fmt(dTrust)}`, dHope > 0 ? `希望${fmt(dHope)}` : ''].filter(Boolean).join(' · ');
    return `${npcName}对你略有松口（${parts}）· ${chosenAction === 'mediate' ? '倾向出面稳局' : '有望争取站队'}`;
  }
  if (dTrust <= -6) {
    const parts = [`信任${fmt(dTrust)}`, dStress > 0 ? `压力${fmt(dStress)}` : ''].filter(Boolean).join(' · ');
    return `${npcName}戒心大增（${parts}）· 防线明显收紧`;
  }
  if (dHope >= 6) {
    return `${npcName}神色稍缓（希望${fmt(dHope)}${dStress < 0 ? ` · 压力${fmt(dStress)}` : ''}）· 正在重新权衡立场`;
  }
  if (chosenAction === 'spread_rumor') {
    return `${npcName}神色一变 · 正准备把风声向周围扩散`;
  }
  if (isDeceptive) {
    return `${npcName}面不改色暗藏后手 · 已把你的试探记入心底`;
  }
  if (dStress > 0) {
    return `${npcName}神色微紧（压力${fmt(dStress)}）· 下一幕行动将受此影响`;
  }
  return `${npcName}记下了你的表态 · 下一幕将据此调整行动`;
}

export function formatClockLabel(day: number, hourOfDay: number): string {
  const safeHour = Number.isFinite(hourOfDay) ? hourOfDay : 0;
  const h = Math.floor(safeHour) % 24;
  const m = Math.round((safeHour - Math.floor(safeHour)) * 60) % 60;
  return `第${Math.max(1, Math.floor(day || 1))}日 · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export type ThoughtStreamCallback = (payload: {
  worldId: string;
  npcId: string;
  npcName: string;
  delta: string;
  kind: 'thought' | 'message';
}) => void;

export interface DirectDialogueOptions {
  presentedClue?: {
    id: string;
    title: string;
    summary: string;
    targetNpcId?: string;
    isExposed?: boolean;
  };
  freshHypocrisyExposure?: HypocrisyExposureEvent | null;
}

export interface AiDirectorDraft {
  headline?: string;
  eventTitle: string;
  eventDescription: string;
  vitalDelta: {
    order: number;
    trust: number;
    resources: number;
    panic: number;
  };
  actorIds: string[];
}

/**
 * CognitiveCore (V2 Causal & Epistemic Architecture)
 *
 * Dual-Process Multi-Agent Cognitive Engine:
 *   - System 1: Fast Bounded-Confidence (Hegselmann-Krause + backfire polarization),
 *     strictly spatially local rumor contagion, calibrated trust/emotion drift, and
 *     cross-NPC player-claim contradiction propagation.
 *   - System 2: Deep Deliberative BDI-OCEAN + Chain-of-Thought Causal Deduction
 *     (Antigravity ACP / LLM / LocalCognitiveEngine V2) with strict Epistemic Isolation
 *     and World-Wide Anti-Repetition Guard.
 *   - Causal Plot Engine: Character Breaking Points & Live Multi-Turn NPC Confrontations.
 */
export class CognitiveCore {
  private localSystem2Calls = 0;
  private localTotalLatencyMs = 0;
  private aiDirectorRunning = new Set<string>();

  constructor(private readonly providerManager: ProviderManager) {}

  private getPlayedNpcId(world: WorldState): string | undefined {
    return world.playerPersona?.mode === 'role' ? world.playerPersona.npcId : undefined;
  }

  public async advanceTick(
    world: WorldState,
    onThoughtStream?: ThoughtStreamCallback,
    onAsyncDirectorUpdate?: (world: WorldState) => void,
    options?: { skipAsyncDirector?: boolean }
  ): Promise<{
    newEvents: WorldEvent[];
    newPosts: SocialPost[];
    newConfrontations: ConfrontationScene[];
  }> {
    const tick = world.environment.tick + 1;
    world.environment.tick = tick;

    // Advance in-world clock (supports custom scenario hoursPerTick & authored clockLabels e.g. 7-day Ming arc!)
    const stepHours = world.environment.hoursPerTick ?? 1.5;
    const rawHour = world.environment.hourOfDay + stepHours;
    const addedDays = Math.floor(rawHour / 24);
    world.environment.day += addedDays;
    world.environment.hourOfDay = rawHour - addedDays * 24;
    world.environment.clockLabel =
      world.environment.clockLabels?.[tick] ||
      formatClockLabel(world.environment.day, world.environment.hourOfDay);

    // Ensure causal & memory states exist and are branch-isolated
    CausalPlotEngine.ensureInitialized(world);
    MemoryEngine.ensureInitialized(world);
    CausalPlotEngine.ingestWorldEventsToEpistemicLedger(world);

    // Register any newly planted whispers as STRICTLY PRIVATE facts before anything runs!
    for (const npc of world.npcs) {
      for (const wText of npc.pendingWhispers) {
        CausalPlotEngine.recordPrivateWhisper(world, npc, wText, tick);
      }
    }
    CausalPlotEngine.syncRumorCarriersAndFacts(world, tick);

    world.aiStats.system1Ticks += 1;
    world.pulses = [];

    const newEvents: WorldEvent[] = [];
    const newPosts: SocialPost[] = [];
    const newConfrontations: ConfrontationScene[] = [];

    // ------------------------------------------------------------------------
    // PHASE 1: System 1 — Fast Collective Socio-Physical Dynamics & Lie Detection
    // ------------------------------------------------------------------------
    this.runSystem1Dynamics(world, tick, newEvents, newPosts);

    // ------------------------------------------------------------------------
    // PHASE 2: Select High-Salience Spotlight NPCs for System 2 Deliberation
    // Run any external-AI NPC deliberations concurrently via Promise.all() to cut step latency!
    // ------------------------------------------------------------------------
    const spotlightCount = world.cognitionMode === 'full_ai' ? 4 : world.cognitionMode === 'hybrid' ? 3 : 3;
    const spotlightNpcs = this.selectSpotlightNpcs(world, spotlightCount);

    const buildSpotlightInputs = (npc: NpcAgent) => {
      const zone = SpatialEngine.findZoneById(world, npc.zoneId) || world.zones[0];
      const nearbyNpcs = world.npcs.filter((other) => other.id !== npc.id && other.zoneId === npc.zoneId);

      // STRICT EPISTEMIC ISOLATION: Filter rumors, events, and GraphRAG snippets for this NPC!
      const knownRumors = CausalPlotEngine.getKnownRumorsForNpc(world, npc);
      const visibleEvents = CausalPlotEngine.getVisibleEventsForNpc(world, npc, 6);
      const rawGraphSnippets = LocalTemporalGraphRAG.retrieve(
        world.graph,
        `${npc.name} ${zone.name}`,
        `npc:${npc.id}`,
        7
      );
      const filteredGraphSnippets = CausalPlotEngine.filterGraphSnippetsForNpc(world, npc, rawGraphSnippets).slice(0, 5);
      const connectedZoneIds = this.getConnectedZoneIds(world, npc.zoneId);
      const knownFacts = CausalPlotEngine.getKnownFactsForNpc(world, npc).slice(0, 8);
      const relevantEpisodes = MemoryEngine.retrieveRelevantEpisodes(
        world,
        npc,
        `${zone.name} ${knownRumors[0]?.title || ''} ${npc.beliefs[0]?.statement || ''}`,
        4
      );

      const recentWorldUtterances = this.collectWorldUtterances(world);
      const recentWorldMonologues = this.collectWorldMonologues(world);

      const deliberationCtx: NpcDeliberationContext = {
        worldTitle: world.title,
        scenarioId: world.scenarioId,
        theme: world.theme,
        npc,
        zone,
        allZones: world.zones,
        nearbyNpcs,
        allNpcs: world.npcs,
        environment: world.environment,
        activeRumors: knownRumors,
        recentEvents: visibleEvents,
        graphContextSnippets: filteredGraphSnippets,
      };

      const extras: LocalDeliberationExtras = {
        recentWorldUtterances,
        recentWorldMonologues,
        connectedZoneIds,
        knownFacts,
        relevantEpisodes,
      };

      return { zone, nearbyNpcs, deliberationCtx, extras };
    };

    const precomputedExternal = new Map<number, LocalDeliberationResult>();
    if (this.providerManager.canUseExternalAi()) {
      const externalBatch: Array<{
        index: number;
        deliberationCtx: NpcDeliberationContext;
        extras: LocalDeliberationExtras;
      }> = [];
      for (let i = 0; i < spotlightNpcs.length; i++) {
        const npc = spotlightNpcs[i];
        const hadWhisper = npc.pendingWhispers.length > 0;
        const allowExternalAi =
          world.cognitionMode === 'full_ai'
            ? i < 2
            : world.cognitionMode === 'hybrid'
              ? i === 0 || hadWhisper
              : false;
        if (allowExternalAi) {
          const { deliberationCtx, extras } = buildSpotlightInputs(npc);
          externalBatch.push({ index: i, deliberationCtx, extras });
        }
      }
      if (externalBatch.length > 0) {
        const externalResults = await Promise.all(
          externalBatch.map((item) =>
            this.deliberateWithCausalReasoning(world, item.deliberationCtx, item.extras, onThoughtStream, {
              allowExternalAi: true,
              priority: 'simulation',
            })
          )
        );
        for (let k = 0; k < externalBatch.length; k++) {
          precomputedExternal.set(externalBatch[k].index, externalResults[k]);
        }
      }
    }

    for (let i = 0; i < spotlightNpcs.length; i++) {
      const npc = spotlightNpcs[i];
      const hadWhisper = npc.pendingWhispers.length > 0;
      const { nearbyNpcs, deliberationCtx, extras } = buildSpotlightInputs(npc);

      const result =
        precomputedExternal.get(i) ||
        (await this.deliberateWithCausalReasoning(world, deliberationCtx, extras, onThoughtStream, {
          allowExternalAi: false,
          priority: 'simulation',
        }));

      // Consume pending whisper (strictly private provenance!)
      if (hadWhisper) {
        const consumed = npc.pendingWhispers.shift()!;
        CausalPlotEngine.recordPrivateWhisper(world, npc, consumed, tick);
        MemoryEngine.recordEpisode(world, npc, {
          tick,
          zoneId: npc.zoneId,
          category: 'whisper',
          actorIds: [],
          summary: `脑海浮现强烈直觉：“${consumed}”`,
          verbatimQuote: consumed,
          salience: 0.96,
          emotionalImpact: -0.35,
          verified: false,
          mirrorToNpcMemories: true,
        });
      }

      // Apply emotional & cognitive updates with NaN-safe clamping
      npc.emotions.fear = safeClamp(npc.emotions.fear + (result.moodDelta.fear ?? 0), 0, 100, npc.emotions.fear);
      npc.emotions.anger = safeClamp(npc.emotions.anger + (result.moodDelta.anger ?? 0), 0, 100, npc.emotions.anger);
      npc.emotions.hope = safeClamp(npc.emotions.hope + (result.moodDelta.hope ?? 0), 0, 100, npc.emotions.hope);
      npc.emotions.trust = safeClamp(npc.emotions.trust + (result.moodDelta.trust ?? 0), 0, 100, npc.emotions.trust);
      npc.emotions.stress = safeClamp(npc.emotions.stress + (result.moodDelta.stress ?? 0), 0, 100, npc.emotions.stress);
      npc.dominantMood = result.dominantMoodHint || this.computeMood(npc, result.isDeceptive);
      npc.lastSystem2Tick = tick;

      if (result.beliefShift) {
        const targetBelief = npc.beliefs.find((b) => b.topic === result.beliefShift?.topic) || npc.beliefs[0];
        if (targetBelief) {
          targetBelief.confidence = safeClamp(
            targetBelief.confidence + result.beliefShift.confidenceDelta,
            5,
            100,
            targetBelief.confidence
          );
          targetBelief.stance = safeClamp(
            targetBelief.stance + result.beliefShift.stanceDelta,
            -100,
            100,
            targetBelief.stance
          );
          targetBelief.updatedAtTick = tick;
        }
      }

      // Record transparent ThoughtRecord with structured causalChain
      npc.thoughtHistory.push({
        id: makeId('th', tick, i),
        tick,
        observation: result.observation,
        innerMonologue: result.innerMonologue,
        chosenAction: result.chosenAction,
        publicSpeech: result.publicSpeech,
        isDeceptive: result.isDeceptive,
        engineUsed: result.engineUsed,
        latencyMs: result.latencyMs,
        causalChain: result.causalChain,
      });
      if (npc.thoughtHistory.length > 24) npc.thoughtHistory.shift();

      // Update speech bubble on 2.5D map
      npc.currentBubble = {
        text: result.publicSpeech.slice(0, 42) + (result.publicSpeech.length > 42 ? '…' : ''),
        kind:
          hadWhisper
            ? 'whisper'
            : result.chosenAction === 'spread_rumor'
              ? 'rumor'
              : result.chosenAction === 'rally' || result.chosenAction === 'sabotage'
                ? 'alert'
                : 'speech',
        tick,
      };

      // Execute spatial / social action consequences (with strict epistemic locality!)
      this.applyNpcActionConsequences(world, npc, result, nearbyNpcs, tick, newPosts, newEvents, i, hadWhisper);
    }

    // Ensure played-role character is NEVER autonomously puppeted by AI during tick evolution
    const playedNpcId = this.getPlayedNpcId(world);
    const playedNpc = playedNpcId ? world.npcs.find((n) => n.id === playedNpcId) : undefined;
    if (playedNpc) {
      playedNpc.currentActivity = '由你亲自掌控行动';
    }

    // ------------------------------------------------------------------------
    // PHASE 2.5: Character Breaking Points & Live Multi-Turn Confrontations
    // ------------------------------------------------------------------------
    const inTickGenerated: string[] = [];
    const uniquifySpeech = (candidates: string[], speakerId: string): string => {
      const worldUtterances = [...this.collectWorldUtterances(world), ...inTickGenerated];
      const speaker = world.npcs.find((n) => n.id === speakerId);
      const selfUtterances = (speaker?.thoughtHistory || [])
        .map((t) => t.publicSpeech || '')
        .filter(Boolean);
      const zoneName =
        (speaker && SpatialEngine.findZoneById(world, speaker.zoneId)?.name) ||
        world.zones[0]?.name ||
        '现场';
      const chosen = this.providerManager.localEngine.ensureUniqueNaturalSpeech(
        candidates,
        speaker,
        zoneName,
        world.theme,
        world.environment.hourOfDay,
        worldUtterances,
        selfUtterances,
        world.scenarioId
      );
      inTickGenerated.push(chosen);
      return chosen;
    };

    if (playedNpc) {
      const savedBp = playedNpc.breakingPointTriggered;
      playedNpc.breakingPointTriggered = true;
      try {
        CausalPlotEngine.evaluateBreakingPoints(world, tick, newEvents, newPosts, uniquifySpeech);
      } finally {
        playedNpc.breakingPointTriggered = savedBp;
      }
    } else {
      CausalPlotEngine.evaluateBreakingPoints(world, tick, newEvents, newPosts, uniquifySpeech);
    }

    let confrontation: ConfrontationScene | null = null;
    if (playedNpc) {
      const savedZoneId = playedNpc.zoneId;
      playedNpc.zoneId = '__player_controlled__';
      try {
        confrontation = CausalPlotEngine.evaluateAndRunConfrontation(
          world,
          tick,
          newEvents,
          newPosts,
          uniquifySpeech
        );
      } finally {
        playedNpc.zoneId = savedZoneId;
        playedNpc.currentActivity = '由你亲自掌控行动';
      }
    } else {
      confrontation = CausalPlotEngine.evaluateAndRunConfrontation(
        world,
        tick,
        newEvents,
        newPosts,
        uniquifySpeech
      );
    }
    if (confrontation) {
      newConfrontations.push(confrontation);
    }

    // Final bidirectional rumor <-> carrier sync invariant
    CausalPlotEngine.syncRumorCarriersAndFacts(world, tick);

    // ------------------------------------------------------------------------
    // PHASE 3: Spatial Movement, Zone Metrics, Macro Vitals & Turning Points
    // ------------------------------------------------------------------------
    SpatialEngine.updateNpcSpatialPositions(world, false);
    this.updateMacroVitalsAndFactions(world);
    this.enforceNumericInvariants(world);
    this.detectEmergentTurningPoints(world, tick, newEvents);
    // Run LLM World Director asynchronously only if caller isn't already running it concurrently via Promise.all
    if (!options?.skipAsyncDirector) {
      this.scheduleAiDirectorEvolution(world, tick, newPosts, onAsyncDirectorUpdate);
    }
    this.enforceNumericInvariants(world);

    // Sync Temporal GraphRAG
    for (const r of world.rumors) {
      LocalTemporalGraphRAG.upsertRumorIntoGraph(world.graph, r, tick);
    }
    for (const ev of newEvents) {
      LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
    }
    LocalTemporalGraphRAG.syncNpcRelations(world.graph, world.npcs, tick);

    // Record telemetry history point for charts & multiverse diffing
    world.vitalsHistory.push({
      tick,
      clockLabel: world.environment.clockLabel,
      order: Math.round(world.environment.vitals.order),
      trust: Math.round(world.environment.vitals.trust),
      resources: Math.round(world.environment.vitals.resources),
      panic: Math.round(world.environment.vitals.panic),
      morale: Math.round(world.environment.vitals.morale),
      activeRumors: world.rumors.length,
    });

    // Update AI stats telemetry
    const pStats = this.providerManager.getStats();
    const totalCalls = pStats.system2Calls + this.localSystem2Calls;
    world.aiStats.system2Calls = totalCalls;
    world.aiStats.acpCalls = pStats.acpCalls;
    world.aiStats.avgLatencyMs =
      totalCalls > 0
        ? Math.round((pStats.avgLatencyMs * pStats.system2Calls + this.localTotalLatencyMs) / totalCalls)
        : 0;
    world.aiStats.activeProviderLabel = pStats.activeProviderLabel;

    return { newEvents, newPosts, newConfrontations };
  }

  /**
   * Direct player-to-NPC real-time interaction (Protagonist Mode, Multi-turn Memory,
   * Contradiction/Lie Detection & Clue/Evidence Presentation).
   */
  public async processDirectDialogue(
    world: WorldState,
    npc: NpcAgent,
    message: string,
    onThoughtStream?: ThoughtStreamCallback,
    options?: DirectDialogueOptions
  ): Promise<{
    reply: string;
    innerMonologue: string;
    isDeceptive: boolean;
    engineUsed: string;
    fallbackReason?: string;
    latencyMs?: number;
    moodShiftNote?: string;
    contradictionDetected?: boolean;
    credibilityDelta?: number;
  }> {
    CausalPlotEngine.ensureInitialized(world);
    MemoryEngine.ensureInitialized(world);

    const tick = world.environment.tick;
    const zone = SpatialEngine.findZoneById(world, npc.zoneId) || world.zones[0];
    const nearbyNpcs = world.npcs.filter((o) => o.id !== npc.id && o.zoneId === npc.zoneId);

    const freshExposure = options?.freshHypocrisyExposure || undefined;
    const credBefore = world.player.credibility;
    const contradictionsBefore = world.contradictionsDetected ?? 0;
    const { claims, contradiction } = MemoryEngine.evaluateIncomingPlayerMessage(world, npc, message, tick);
    // Avoid double-penalizing credibility on the exact same turn if promiseTracker already applied -12
    if (freshExposure && contradiction) {
      world.player.credibility = credBefore;
      world.contradictionsDetected = contradictionsBefore;
    }
    const hasContradiction = Boolean(contradiction || freshExposure);

    const knownRumors = CausalPlotEngine.getKnownRumorsForNpc(world, npc);
    const visibleEvents = CausalPlotEngine.getVisibleEventsForNpc(world, npc, 6);
    const rawGraphSnippets = LocalTemporalGraphRAG.retrieve(world.graph, `${npc.name} ${message}`, `npc:${npc.id}`, 6);
    const filteredGraphSnippets = CausalPlotEngine.filterGraphSnippetsForNpc(world, npc, rawGraphSnippets).slice(0, 5);
    const relevantEpisodes = MemoryEngine.retrieveRelevantEpisodes(world, npc, message, 5);
    const knownFacts = CausalPlotEngine.getKnownFactsForNpc(world, npc).slice(0, 8);
    const playerAddr = resolvePlayerAddressal(world, npc);

    const deliberationCtx: NpcDeliberationContext = {
      worldTitle: world.title,
      scenarioId: world.scenarioId,
      theme: world.theme,
      npc,
      zone,
      allZones: world.zones,
      nearbyNpcs,
      allNpcs: world.npcs,
      environment: world.environment,
      activeRumors: knownRumors,
      recentEvents: visibleEvents,
      graphContextSnippets: filteredGraphSnippets,
      playerMessage: {
        senderName: playerAddr.isRoleMode ? playerAddr.displayIdentity : world.player.name,
        text: message,
        credibility: world.player.credibility,
      },
    };

    const extras: LocalDeliberationExtras = {
      recentWorldUtterances: this.collectWorldUtterances(world),
      recentWorldMonologues: this.collectWorldMonologues(world),
      connectedZoneIds: this.getConnectedZoneIds(world, npc.zoneId),
      knownFacts,
      relevantEpisodes,
      contradictionAlert: contradiction,
      hypocrisyExposure: freshExposure,
      activePlayerPromises: (world.playerPromises || [])
        .filter((p) => p.status === 'active' || p.status === 'exposed')
        .slice(-6),
      presentedClue: options?.presentedClue,
      playerAddressal: playerAddr.isRoleMode ? playerAddr.addressal : undefined,
      playerIdentityLabel: playerAddr.isRoleMode ? playerAddr.displayIdentity : undefined,
    };

    const res = await this.deliberateWithCausalReasoning(world, deliberationCtx, extras, onThoughtStream, {
      allowExternalAi: true,
      priority: 'interactive',
    });

    const fearBefore = npc.emotions.fear;
    const angerBefore = npc.emotions.anger;
    const hopeBefore = npc.emotions.hope;
    const trustBefore = npc.emotions.trust;
    const stressBefore = npc.emotions.stress;

    npc.emotions.fear = safeClamp(npc.emotions.fear + (res.moodDelta.fear ?? 0), 0, 100, npc.emotions.fear);
    npc.emotions.anger = safeClamp(npc.emotions.anger + (res.moodDelta.anger ?? 0), 0, 100, npc.emotions.anger);
    npc.emotions.hope = safeClamp(npc.emotions.hope + (res.moodDelta.hope ?? 0), 0, 100, npc.emotions.hope);
    npc.emotions.trust = safeClamp(npc.emotions.trust + (res.moodDelta.trust ?? 0), 0, 100, npc.emotions.trust);
    npc.emotions.stress = safeClamp(npc.emotions.stress + (res.moodDelta.stress ?? 0), 0, 100, npc.emotions.stress);
    npc.dominantMood = res.dominantMoodHint || this.computeMood(npc, res.isDeceptive);

    const moodShiftNote = formatDialogueMoodShiftNote({
      npcName: npc.name,
      dFear: Math.round(npc.emotions.fear - fearBefore),
      dAnger: Math.round(npc.emotions.anger - angerBefore),
      dHope: Math.round(npc.emotions.hope - hopeBefore),
      dTrust: Math.round(npc.emotions.trust - trustBefore),
      dStress: Math.round(npc.emotions.stress - stressBefore),
      isDeceptive: res.isDeceptive,
      chosenAction: res.chosenAction,
      contradictionDetected: hasContradiction,
    });

    // Reward consistent helpful dialogue gently; contradictions already penalized credibility
    if (!hasContradiction && (res.moodDelta.trust ?? 0) > 0) {
      world.player.credibility = safeClamp(world.player.credibility + 2, 0, 100, world.player.credibility);
    }

    // Record multi-turn history with FULL rich metadata & structured episodic memory!
    MemoryEngine.recordPlayerDialogueTurn(
      world,
      npc,
      tick,
      message,
      res.publicSpeech,
      res.innerMonologue,
      claims,
      options?.presentedClue?.title,
      {
        innerMonologue: res.innerMonologue,
        engineUsed: res.engineUsed,
        fallbackReason: res.fallbackReason,
        latencyMs: res.latencyMs,
        moodShiftNote,
        discoveredClueTitle: options?.presentedClue?.title,
        isDeceptive: res.isDeceptive,
      }
    );

    // Record epistemic provenance strictly for this zone
    CausalPlotEngine.recordZoneLocalTransmission(world, {
      factKey: `pl_talk:${npc.id}:${tick}:${(npc.playerConversationHistory || []).length}`,
      title: `${world.player.name}与${npc.name}交谈`,
      content: message.trim(),
      speakerNpc: npc,
      recipients: nearbyNpcs,
      tick,
      visibility: 'zone_local',
      confidence: safeClamp(world.player.credibility, 15, 95, 60),
    });

    npc.thoughtHistory.push({
      id: makeId('th_p', tick, 1),
      tick,
      observation: res.observation,
      innerMonologue: res.innerMonologue,
      chosenAction: res.chosenAction,
      publicSpeech: res.publicSpeech,
      isDeceptive: res.isDeceptive,
      engineUsed: res.engineUsed,
      latencyMs: res.latencyMs,
      causalChain: res.causalChain,
    });
    if (npc.thoughtHistory.length > 24) npc.thoughtHistory.shift();

    npc.currentBubble = {
      text: res.publicSpeech.slice(0, 44) + (res.publicSpeech.length > 44 ? '…' : ''),
      kind: hasContradiction ? 'alert' : 'speech',
      tick,
    };

    const newPosts: SocialPost[] = [];
    const newEvents: WorldEvent[] = [];

    const playerSpeakerName = playerAddr.isRoleMode
      ? world.playerPersona?.roleName || world.player.name
      : world.player.name;

    // Keep private 1-on-1 chat cleanly inside npc.playerConversationHistory —
    // ONLY push to public world.posts if the NPC explicitly chose spread_rumor or broadcast_post!
    this.applyNpcActionConsequences(world, npc, res, nearbyNpcs, tick, newPosts, newEvents, 99, false, true);

    if (freshExposure) {
      world.events.push({
        id: makeId('ev_hyp', tick, npc.avatarSeed),
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'conflict',
        title: `言行反噬：${freshExposure.exposerNpcName}当面拆穿两面承诺`,
        description: `先前对${freshExposure.earlierAudience}承诺「${freshExposure.earlierPromiseQuote.slice(0, 32)}」，此刻却改口「${freshExposure.laterContradictionQuote.slice(0, 32)}」（公信力 -${freshExposure.credibilityPenalty}）`,
        zoneId: zone.id,
        actorIds: [npc.id],
        impact: { trust: -5, panic: 4 },
        severity: 'high',
      });
    } else if (contradiction) {
      world.events.push({
        id: makeId('ev_ctr', tick, npc.avatarSeed),
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'conflict',
        title: `谎言穿帮：${npc.name}当面拆穿前后矛盾`,
        description: `${contradiction.summary}（公信力降至 ${Math.round(world.player.credibility)}）`,
        zoneId: zone.id,
        actorIds: contradiction.otherNpcId ? [npc.id, contradiction.otherNpcId] : [npc.id],
        impact: { trust: -4, panic: 3 },
        severity: 'high',
      });
    } else {
      world.events.push({
        id: makeId('ev_pl', tick, 1),
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'player_action',
        title: options?.presentedClue
          ? `出示证据质询 ${npc.name}（${options.presentedClue.title}）`
          : `${playerSpeakerName}与 ${npc.name} 密谈`,
        description: `${playerSpeakerName}在【${zone.name}】与${npc.name}私下交谈：${moodShiftNote}`,
        zoneId: zone.id,
        actorIds: [npc.id],
        impact: {},
        severity: 'medium',
      });
    }

    CausalPlotEngine.syncRumorCarriersAndFacts(world, tick);
    this.enforceNumericInvariants(world);

    return {
      reply: res.publicSpeech,
      innerMonologue: res.innerMonologue,
      isDeceptive: res.isDeceptive,
      engineUsed: res.engineUsed,
      fallbackReason: res.fallbackReason,
      latencyMs: res.latencyMs,
      moodShiftNote,
      contradictionDetected: hasContradiction,
      credibilityDelta: Math.round(world.player.credibility - credBefore),
    };
  }

  /**
   * Multi-Person Group Dialogue / Roundtable Confrontation:
   * Summons 2..6 NPCs into one cohesive scene where each character reacts to BOTH the player
   * AND what the other characters in the room just said!
   */
  public async processGroupDialogue(
    world: WorldState,
    targets: NpcAgent[],
    message: string,
    onThoughtStream?: ThoughtStreamCallback,
    options?: { freshHypocrisyExposure?: HypocrisyExposureEvent | null }
  ): Promise<GroupDialogueEntry> {
    CausalPlotEngine.ensureInitialized(world);
    MemoryEngine.ensureInitialized(world);

    const started = Date.now();
    const tick = world.environment.tick;
    const cleanMsg = message.trim();
    const senderName =
      world.playerPersona?.mode === 'role'
        ? world.playerPersona.roleName
        : world.player.name;

    const isMediation = /和解|道歉|认错|谈妥|休战|停手|双赢|联手|合作|各退一步|坐下来|一起|齐心/.test(cleanMsg);

    interface RawGroupReaction {
      npcId: string;
      speech: string;
      innerThought?: string;
      moodDelta?: { fear?: number; anger?: number; hope?: number; trust?: number; stress?: number };
      attitudeDelta?: number;
    }

    let rawReactions: RawGroupReaction[] | null = null;
    let clashSummary: string | undefined;
    let engineUsed = 'system2_local';
    let fallbackReason: string | undefined;
    let latencyMs: number | undefined;

    if (this.providerManager.canUseExternalAi()) {
      const castBlock = targets
        .map((npc, idx) => {
          const addr = resolvePlayerAddressal(world, npc);
          const peerRels = targets
            .filter((o) => o.id !== npc.id)
            .map((o) => {
              const bond = (npc.bonds || []).find((b) => b.targetId === o.id);
              const score = Math.round(npc.relationships[o.id] ?? 0);
              const stanceLabel = score >= 18 ? '盟友' : score <= -15 ? '宿敌' : '观望';
              return `${o.name}(${bond ? bond.relationTag : stanceLabel})`;
            })
            .join('、');
          const recentMem = npc.memories.slice(-2).map((m) => m.summary).join('；');
          return [
            `${idx + 1}. npcId="${npc.id}" | ${npc.name}（${npc.role}）`,
            `   - 对玩家称呼：${addr.isRoleMode ? `称呼「${addr.addressal}」` : `称呼「${senderName}」`}`,
            `   - 说话风格：${npc.speakingStyle}`,
            `   - 隐藏私心：${npc.secretAgenda}`,
            `   - 同场人物关系：${peerRels || '暂无'}`,
            recentMem ? `   - 近期记忆：${recentMem}` : '',
          ]
            .filter(Boolean)
            .join('\n');
        })
        .join('\n');

      const { rulesBlock, ledgerLine } = formatInstitutionalPromptBlock(world);
      const systemPrompt = [
        `你是电影级社会推演剧《${world.title}》的群戏导演，请一次性演绎一场紧张逼真的【多人当面对质 / 圆桌摊牌】场景！`,
        rulesBlock,
        `【绝对规则】：`,
        `1. 必须严格按出场顺序为在场的全部 ${targets.length} 位角色各写一条回应，后开口的角色不仅要回应玩家，还必须明确接茬/反呛/帮腔前面刚开口的同场角色！`,
        `2. 台词必须极富人味、口语化、针锋相对或暗藏机锋；严禁出现游戏系统词、数值指标或 AI 书面腔（如“观察者/公信力/互信/紧张度/最优解/底层逻辑/第X刻”）。历史场景严禁使用现代网词或现代称谓（如“甩锅/破防/带节奏/老板”），明代严禁用清代“密折”（改用题本/奏本/揭帖/密疏）。`,
        `3. 严格输出单个合法 JSON 对象：`,
        `{ "reactions": [ { "npcId": "角色npcId", "speech": "35-95字鲜活口语台词（需回应玩家及同场其他人）", "innerThought": "25-60字此刻藏在心底没说出口的真想法", "moodDelta": { "fear": -10..15, "anger": -10..15, "hope": -10..15, "trust": -10..15, "stress": -10..15 }, "attitudeDelta": -15..15 } ], "clashSummary": "25-55字现场化学反应总结（谁站了哪边、谁被当场戳中或孤立）" }`,
      ]
        .filter(Boolean)
        .join('\n');

      const promisePromptBlock = buildPromisePromptBlock(
        world,
        targets.map((t) => t.id),
        options?.freshHypocrisyExposure
      );
      const userPrompt = [
        `当前时辰：${world.environment.clockLabel} | 眼下风声：${world.environment.headline}`,
        ledgerLine,
        world.narrativeFlags && world.narrativeFlags.length > 0
          ? `已落定剧情脉络：${world.narrativeFlags.join('、')}`
          : '',
        promisePromptBlock,
        `【在场人物档案】\n${castBlock}`,
        `【${senderName}当着以上 ${targets.length} 人的面开口说道】：“${cleanMsg}”`,
        `请立刻输出这场多人圆桌交锋的完整 JSON。`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const { response: external, fallbackReason: extReason } =
        await this.providerManager.tryExternalGenerateWithMeta({
          systemPrompt,
          userPrompt,
          jsonMode: true,
          maxTokens: 900,
          timeoutMs: 60000,
          priority: 'interactive',
          sessionKey: `group:${world.worldId}`,
          onDelta: onThoughtStream
            ? (delta, kind) => {
                // Only forward clean thought tokens or extracted speech text (NEVER raw JSON keys like attitudeDelta/clashSummary!)
                if (kind === 'thought') {
                  onThoughtStream({
                    worldId: world.worldId,
                    npcId: targets[0].id,
                    npcName: targets.map((t) => t.name).slice(0, 3).join(' · '),
                    delta,
                    kind,
                  });
                }
              }
            : undefined,
        });

      if (external) {
        const parsed = extractJsonObject(external.text);
        if (parsed && Array.isArray(parsed.reactions) && parsed.reactions.length > 0) {
          const matched: RawGroupReaction[] = [];
          for (const raw of parsed.reactions) {
            if (!raw || typeof raw !== 'object') continue;
            const rec = raw as Record<string, unknown>;
            const rawId = String(rec.npcId || rec.id || '').trim();
            const rawName = String(rec.npcName || rec.name || '').trim();
            const speech = String(rec.speech || rec.reply || rec.publicSpeech || '').trim();
            if (speech.length < 6) continue;
            const targetNpc =
              targets.find((t) => t.id === rawId) ||
              targets.find((t) => rawName && (t.name === rawName || t.name.includes(rawName)));
            if (!targetNpc) continue;
            if (matched.some((m) => m.npcId === targetNpc.id)) continue;
            const md = (rec.moodDelta as Record<string, unknown>) || {};
            matched.push({
              npcId: targetNpc.id,
              speech,
              innerThought:
                typeof rec.innerThought === 'string' && rec.innerThought.trim()
                  ? rec.innerThought.trim()
                  : typeof rec.innerMonologue === 'string' && rec.innerMonologue.trim()
                    ? rec.innerMonologue.trim()
                    : undefined,
              moodDelta: {
                fear: safeClamp(Number(md.fear) || 0, -15, 18, 0),
                anger: safeClamp(Number(md.anger) || 0, -15, 18, 0),
                hope: safeClamp(Number(md.hope) || 0, -15, 18, 0),
                trust: safeClamp(Number(md.trust) || 0, -15, 18, 0),
                stress: safeClamp(Number(md.stress) || 0, -15, 18, 0),
              },
              attitudeDelta:
                typeof rec.attitudeDelta === 'number' && Number.isFinite(rec.attitudeDelta)
                  ? safeClamp(Math.round(rec.attitudeDelta), -20, 20, 0)
                  : undefined,
            });
          }

          if (matched.length > 0) {
            rawReactions = matched;
            clashSummary =
              typeof parsed.clashSummary === 'string' && parsed.clashSummary.trim().length >= 6
                ? parsed.clashSummary.trim()
                : undefined;
            engineUsed = external.engineUsed;
            latencyMs = external.latencyMs;
          } else {
            fallbackReason = '外部大模型多人对质格式解析失败，已由本地引擎兜底';
          }
        } else {
          fallbackReason = '外部大模型多人对质格式解析失败，已由本地引擎兜底';
        }
      } else {
        fallbackReason =
          extReason ||
          this.providerManager.getLastFallbackReason() ||
          '外部大模型暂未响应，已切换本地推演';
      }
    } else {
      fallbackReason = this.providerManager.getLastFallbackReason() || '未配置外部大模型，当前为本地离线推演';
    }

    // Always compute local group synthesis as fallback (or to fill any target omitted by external LLM)
    const localGroup = this.providerManager.localEngine.deliberateGroupDialogue(
      world,
      targets,
      cleanMsg,
      options?.freshHypocrisyExposure
    );
    if (!rawReactions) {
      rawReactions = localGroup.reactions.map((r) => ({
        npcId: r.npcId,
        speech: r.speech,
        innerThought: r.innerThought,
        moodDelta: r.moodDelta,
        attitudeDelta: r.attitudeDelta,
      }));
      clashSummary = localGroup.clashSummary;
      engineUsed = 'system2_local';
      latencyMs = Math.max(1, Date.now() - started);
      this.localSystem2Calls += 1;
      this.localTotalLatencyMs += latencyMs;
    } else {
      // Fill any missing target NPC cleanly so EVERY summoned participant speaks
      for (const lr of localGroup.reactions) {
        if (!rawReactions.some((r) => r.npcId === lr.npcId)) {
          rawReactions.push({
            npcId: lr.npcId,
            speech: lr.speech,
            innerThought: lr.innerThought,
            moodDelta: lr.moodDelta,
            attitudeDelta: lr.attitudeDelta,
          });
        }
      }
      if (!clashSummary) clashSummary = localGroup.clashSummary;
    }

    // Preserve requested target order & apply emotions, bubbles, thoughts, memories
    const orderedReactions: GroupDialogueReaction[] = [];
    const targetNames = targets.map((t) => t.name);

    for (const npc of targets) {
      const picked = rawReactions.find((r) => r.npcId === npc.id)!;
      const md = picked.moodDelta || {};
      const fearBefore = npc.emotions.fear;
      const angerBefore = npc.emotions.anger;
      const hopeBefore = npc.emotions.hope;
      const trustBefore = npc.emotions.trust;
      const stressBefore = npc.emotions.stress;

      npc.emotions.fear = safeClamp(npc.emotions.fear + (md.fear ?? 0), 0, 100, npc.emotions.fear);
      npc.emotions.anger = safeClamp(npc.emotions.anger + (md.anger ?? 0), 0, 100, npc.emotions.anger);
      npc.emotions.hope = safeClamp(npc.emotions.hope + (md.hope ?? 0), 0, 100, npc.emotions.hope);
      npc.emotions.trust = safeClamp(npc.emotions.trust + (md.trust ?? 0), 0, 100, npc.emotions.trust);
      npc.emotions.stress = safeClamp(npc.emotions.stress + (md.stress ?? 0), 0, 100, npc.emotions.stress);

      const dFear = Math.round(npc.emotions.fear - fearBefore);
      const dAnger = Math.round(npc.emotions.anger - angerBefore);
      const dHope = Math.round(npc.emotions.hope - hopeBefore);
      const dTrust = Math.round(npc.emotions.trust - trustBefore);
      const dStress = Math.round(npc.emotions.stress - stressBefore);

      npc.dominantMood = this.computeMood(npc, npc.traits.agreeableness < 0.42 && dTrust < 0);
      npc.currentBubble = {
        text: picked.speech.slice(0, 42) + (picked.speech.length > 42 ? '…' : ''),
        kind: dAnger >= 8 || dStress >= 10 ? 'alert' : 'speech',
        tick,
      };
      npc.currentActivity = `参与${senderName}召集的多人对质`;

      const moodShiftNote = formatDialogueMoodShiftNote({
        npcName: npc.name,
        dFear,
        dAnger,
        dHope,
        dTrust,
        dStress,
        isDeceptive: npc.dominantMood === 'scheming',
        chosenAction: isMediation ? 'mediate' : 'converse',
        contradictionDetected: Boolean(options?.freshHypocrisyExposure),
      });

      const attitudeDelta =
        picked.attitudeDelta !== undefined
          ? picked.attitudeDelta
          : safeClamp(Math.round(dTrust + dHope * 0.5 - dAnger * 0.6 - dFear * 0.3), -20, 20, 0);

      const innerThought =
        picked.innerThought || `当着众人被逼表态，心里盘算着：${npc.secretAgenda.slice(0, 48)}`;

      npc.thoughtHistory.push({
        id: makeId('th_grp', tick, npc.avatarSeed),
        tick,
        observation: `${senderName}召集${targetNames.join('、')}当面对质：“${cleanMsg.slice(0, 40)}”`,
        innerMonologue: innerThought,
        chosenAction: isMediation ? 'mediate' : 'converse',
        publicSpeech: picked.speech,
        isDeceptive: npc.dominantMood === 'scheming',
        engineUsed: engineUsed === 'system2_acp' ? 'system2_acp' : engineUsed === 'system2_llm' ? 'system2_llm' : 'system2_local',
        latencyMs,
      });
      if (npc.thoughtHistory.length > 24) npc.thoughtHistory.shift();

      const otherIds = targets.filter((o) => o.id !== npc.id).map((o) => o.id);
      const otherNamesStr = targets
        .filter((o) => o.id !== npc.id)
        .map((o) => o.name)
        .join('、');

      MemoryEngine.recordEpisode(world, npc, {
        tick,
        zoneId: npc.zoneId,
        category: 'confrontation',
        actorIds: otherIds,
        summary: `${senderName}召集我与${otherNamesStr}当面对质：“${cleanMsg.slice(0, 34)}”`,
        verbatimQuote: picked.speech,
        salience: 0.96,
        emotionalImpact: attitudeDelta >= 0 ? 0.3 : -0.45,
        verified: true,
        mirrorToNpcMemories: true,
      });

      orderedReactions.push({
        npcId: npc.id,
        npcName: npc.name,
        npcRole: npc.role,
        speech: picked.speech,
        innerThought,
        moodShiftNote,
        attitudeDelta,
      });
    }

    // Apply between-NPC relationship shifts & emit visual map pulses between participants!
    for (let i = 0; i < targets.length; i++) {
      for (let j = i + 1; j < targets.length; j++) {
        const a = targets[i];
        const b = targets[j];
        const curRel = a.relationships[b.id] ?? 0;
        let relShift = 0;
        if (isMediation) {
          relShift = curRel < 0 ? 8 : 5;
        } else if (curRel <= -15) {
          relShift = -7;
        } else if (curRel >= 18) {
          relShift = 5;
        } else {
          relShift = -2;
        }
        a.relationships[b.id] = safeClamp((a.relationships[b.id] ?? 0) + relShift, -100, 100, 0);
        b.relationships[a.id] = safeClamp((b.relationships[a.id] ?? 0) + relShift, -100, 100, 0);

        world.pulses.push({
          id: makeId('pls_grp', tick, a.avatarSeed + b.avatarSeed),
          tick,
          fromNpcId: a.id,
          toNpcId: b.id,
          kind: relShift >= 0 ? 'ally' : 'confrontation',
          label: isMediation ? '圆桌斡旋' : '多人对质',
        });
      }
    }

    // Record epistemic transmission so all summoned participants share memory of this roundtable
    CausalPlotEngine.recordZoneLocalTransmission(world, {
      factKey: `group:${tick}:${Date.now().toString(36)}`,
      title: `${senderName}召集${targetNames.slice(0, 3).join('、')}多人对质`,
      content: `${cleanMsg} → ${clashSummary || ''}`,
      speakerNpc: targets[0],
      recipients: targets.slice(1),
      tick,
      visibility: 'zone_local',
      confidence: 92,
    });

    // Gentle macro vital ripple reflecting the roundtable outcome
    const v = world.environment.vitals;
    if (options?.freshHypocrisyExposure) {
      v.trust = safeClamp(v.trust - 4.0, 0, 100, v.trust);
      v.panic = safeClamp(v.panic + 4.0, 0, 100, v.panic);
    } else if (isMediation) {
      v.trust = safeClamp(v.trust + 3.5, 0, 100, v.trust);
      v.panic = safeClamp(v.panic - 3.0, 0, 100, v.panic);
      v.morale = safeClamp(v.morale + 2.5, 0, 100, v.morale);
    } else {
      v.panic = safeClamp(v.panic + 2.0, 0, 100, v.panic);
      world.player.credibility = safeClamp(world.player.credibility + 1, 0, 100, world.player.credibility);
    }

    this.enforceNumericInvariants(world);

    return {
      id: `grp_${tick}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      tick,
      clockLabel: world.environment.clockLabel,
      senderName,
      targetNpcIds: targets.map((t) => t.id),
      targetNpcNames: targetNames,
      playerText: cleanMsg,
      reactions: orderedReactions,
      clashSummary,
      engineUsed,
      fallbackReason: engineUsed === 'system2_local' ? fallbackReason : undefined,
      latencyMs,
    };
  }

  /**
   * Executes System 2 Deliberation:
   * - When External AI (Antigravity ACP / CLI / OpenAI) is active, uses an upgraded explicit
   *   Chain-of-Thought Causal Deduction prompt with strict Epistemic Boundaries & Anti-Repetition Ban List.
   * - Validates external outputs against Epistemic Leak & Anti-Repetition Guards before accepting.
   * - Falls back cleanly and instantly to LocalCognitiveEngine V2 with zero stutter!
   */
  private async deliberateWithCausalReasoning(
    world: WorldState,
    ctx: NpcDeliberationContext,
    extras: LocalDeliberationExtras,
    onThoughtStream?: ThoughtStreamCallback,
    routing?: { allowExternalAi?: boolean; priority?: 'interactive' | 'simulation' }
  ): Promise<LocalDeliberationResult> {
    const allowExternal = routing?.allowExternalAi !== false;
    const isInteractivePlayerChat = Boolean(ctx.playerMessage);
    let fallbackReason: string | undefined;

    if (allowExternal && this.providerManager.canUseExternalAi()) {
      const voice = getVoiceFingerprint(ctx.npc, ctx.theme);
      const bannedOpenings = (extras.recentWorldUtterances || [])
        .slice(0, 8)
        .map((s) => s.replace(/\s+/g, '').slice(0, 10))
        .filter((s) => s.length >= 5);

      const priorDialogue = (ctx.npc.playerConversationHistory || [])
        .slice(-6)
        .map(
          (t, idx) =>
            `第${idx + 1}回对方说：“${t.playerText.slice(0, 140)}” -> 你当时答：“${t.npcReply.slice(0, 140)}”`
        )
        .join('\n');

      const nearbyBondNotes = (ctx.npc.bonds || [])
        .filter((b) => ctx.nearbyNpcs.some((n) => n.id === b.targetId))
        .map((b) => `与${b.targetName || b.targetId}（${b.relationTag}）：${b.story}`)
        .join('；');

      const { rulesBlock, ledgerLine } = formatInstitutionalPromptBlock(world);
      const systemPrompt = [
        `你是故事世界《${ctx.worldTitle}》里一个活生生的人：【${ctx.npc.name}】（${ctx.npc.role}）。`,
        ctx.npc.personalStory ? `你的过往经历：${ctx.npc.personalStory}` : `你的背景：${ctx.npc.bio}`,
        ctx.npc.vulnerability ? `你的心底软肋：${ctx.npc.vulnerability}` : '',
        `说话腔调与习惯：${ctx.npc.speakingStyle}；贴合时代与身份的常用词：${voice.lexicon.join('、')}。`,
        `你此刻藏在心底、绝不轻易对敌手摊牌的私心：${ctx.npc.secretAgenda}`,
        rulesBlock,
        `【拟人铁律 — 严禁 AI 味】：像电影或小说里站在现场的真人一样开口说话——允许停顿、冷笑、反问、叹气、话留半句、顾左右而言他。绝对禁止出现任何游戏系统词、数字指标或 AI 书面腔（如“观察者”“公信力”“互信”“紧张度”“最优解”“权衡利弊”“底层逻辑”“暗线”“局势演化”“情绪海啸”“第X刻”“确信XX%”），也不要把你的人设原文生硬复述出来！古风/历史世界严禁使用现代金融或互联网词汇，明代严禁误用清代“密折”（改用题本/奏本/揭帖/密疏）。`,
        `【信息边界】：你只能知道下方“同区在场的人 / 你亲耳听到的传闻 / 你的记忆 / 眼前对话者刚问你的话”中的事，不能未卜先知。`,
        `【禁止复读】：严禁套用陈词滥调，禁止把对方的原话放进引号里机械复述，禁止使用这些近期出现过的开头：${bannedOpenings.join(' / ') || '无'}。`,
        `请严格输出单个合法 JSON 对象：`,
        `{ "observation": "一句你眼前看到的画面", "causalChain": { "observedFact": "亲眼所见", "motiveEval": "心里盘算", "strategicChoice": "打算怎么做" }, "innerMonologue": "50-100字极具人味的内心真念头（像真人私下自言自语）", "chosenAction": "move|converse|broadcast_post|spread_rumor|investigate|rally|hoard|mediate|sabotage|reflect|work", "publicSpeech": "30-90字自然口语台词（表里不一或直抒胸臆）", "isDeceptive": true/false, "moodDelta": {"fear": -10..15, "anger": -10..15, "hope": -10..15, "trust": -10..15, "stress": -10..15} }`,
      ]
        .filter(Boolean)
        .join('\n');

      const moodFeel =
        ctx.environment.vitals.panic > 68
          ? '满城人心惶惶，气氛一触即发'
          : ctx.environment.vitals.trust < 36
            ? '彼此猜忌极深，谁都不肯轻易信人'
            : '表面尚算稳住，暗地里各自较劲';

      const promisePromptBlock = buildPromisePromptBlock(world, [ctx.npc.id], extras.hypocrisyExposure);
      const userPrompt = [
        `时辰与氛围：${ctx.environment.clockLabel}，${moodFeel}`,
        ledgerLine,
        `所在地点：【${ctx.zone.name}】，相邻可去之地：${(extras.connectedZoneIds || []).join('、') || '无'}`,
        `同处一室的人：${ctx.nearbyNpcs.map((n) => `${n.name}（${n.role}）`).join('、') || '眼下独处'}`,
        nearbyBondNotes ? `你与在场之人的恩怨羁绊：${nearbyBondNotes}` : '',
        `你心里认准的念头：${ctx.npc.beliefs.map((b) => b.statement).join('；')}`,
        `你耳中听到的传闻：${ctx.activeRumors.map((r) => `「${r.title}」${r.content}`).join('；') || '暂无'}`,
        `你亲历的近事：${ctx.recentEvents.map((e) => e.title).join('；') || '暂无'}`,
        `最近记挂的事：${(extras.relevantEpisodes || []).map((ep) => ep.summary).join('；') || ctx.npc.memories.slice(-3).map((m) => m.summary).join('；') || '无'}`,
        priorDialogue ? `【此前与眼前这位${ctx.playerMessage?.senderName || '来客'}说过的话】\n${priorDialogue}` : '',
        promisePromptBlock,
        extras.contradictionAlert ? `【你当场察觉对方前后话茬对不上！】${extras.contradictionAlert.summary}` : '',
        extras.presentedClue ? `【对方当面亮出实据】${extras.presentedClue.title}：${extras.presentedClue.summary}` : '',
        ctx.npc.pendingWhispers.length > 0 ? `【脑海里突然冒出一个挥之不去的念头】：${ctx.npc.pendingWhispers[0]}` : '',
        ctx.playerMessage
          ? `【眼前的${ctx.playerMessage.senderName}当面对你说${extras.playerAddressal ? `（请自然称呼对方为「${extras.playerAddressal}」）` : ''}】：“${ctx.playerMessage.text}”`
          : '',
        `请完全代入【${ctx.npc.name}】本人，用活人的语气输出 JSON。`,
      ]
        .filter(Boolean)
        .join('\n');

      const { response: external, fallbackReason: extFallbackReason } =
        await this.providerManager.tryExternalGenerateWithMeta({
          systemPrompt,
          userPrompt,
          jsonMode: true,
          maxTokens: routing?.priority === 'interactive' ? 600 : 380,
          timeoutMs: routing?.priority === 'interactive' ? 50000 : 18000,
          priority: routing?.priority || 'simulation',
          sessionKey: ctx.playerMessage ? `chat:${ctx.npc.id}` : `sim:${ctx.npc.id}`,
          onDelta: onThoughtStream
            ? (delta, kind) =>
                onThoughtStream({
                  worldId: world.worldId,
                  npcId: ctx.npc.id,
                  npcName: ctx.npc.name,
                  delta,
                  kind,
                })
            : undefined,
        });

      if (external) {
        const parsed = extractJsonObject(external.text);
        const validActions = new Set([
          'move',
          'converse',
          'broadcast_post',
          'spread_rumor',
          'investigate',
          'rally',
          'hoard',
          'mediate',
          'sabotage',
          'reflect',
          'work',
        ]);

        const playerMsgText = ctx.playerMessage?.text || '';
        const leaksOtherVerbatimSecret = (text: string): boolean =>
          world.npcs.some((other) => {
            if (other.id === ctx.npc.id) return false;
            const agenda = (other.secretAgenda || '').trim();
            if (agenda.length < 16) return false;
            const probe = agenda.slice(0, Math.min(20, agenda.length));
            return text.includes(probe) && !playerMsgText.includes(probe);
          });

        if (parsed && typeof parsed.publicSpeech === 'string' && parsed.publicSpeech.trim().length >= 8) {
          const speech = String(parsed.publicSpeech).trim();
          const mono =
            typeof parsed.innerMonologue === 'string' && parsed.innerMonologue.trim().length >= 6
              ? String(parsed.innerMonologue).trim()
              : external.thoughts?.trim().slice(0, 140) || `心里紧绷着：${ctx.npc.secretAgenda.slice(0, 48)}`;

          const rejected = isInteractivePlayerChat
            ? leaksOtherVerbatimSecret(speech)
            : CausalPlotEngine.textLeaksForeignSecret(world, ctx.npc, speech) ||
              CausalPlotEngine.textLeaksForeignSecret(world, ctx.npc, mono) ||
              AntiRepetitionGuard.isDuplicateOrTooSimilar(
                speech,
                extras.recentWorldUtterances || [],
                ctx.npc.thoughtHistory.map((t) => t.publicSpeech || '').filter(Boolean)
              );

          if (!rejected && speech.length >= 8) {
            const rawAction = String(parsed.chosenAction || 'converse');
            const chosenAction = (validActions.has(rawAction) ? rawAction : 'converse') as LocalDeliberationResult['chosenAction'];
            const rawMood = (parsed.moodDelta as Record<string, unknown>) || {};
            const rawChain = parsed.causalChain as Record<string, unknown> | undefined;

            return {
              observation: String(parsed.observation || `在${ctx.zone.name}观察局势`),
              innerMonologue: mono,
              chosenAction,
              publicSpeech: speech,
              isDeceptive: Boolean(parsed.isDeceptive),
              moodDelta: {
                fear: safeClamp(Number(rawMood.fear) || 0, -15, 18, 0),
                anger: safeClamp(Number(rawMood.anger) || 0, -15, 18, 0),
                hope: safeClamp(Number(rawMood.hope) || 0, -15, 18, 0),
                trust: safeClamp(Number(rawMood.trust) || 0, -15, 18, 0),
                stress: safeClamp(Number(rawMood.stress) || 0, -15, 18, 0),
              },
              causalChain:
                rawChain && typeof rawChain.observedFact === 'string'
                  ? {
                      observedFact: String(rawChain.observedFact),
                      motiveEval: String(rawChain.motiveEval || ''),
                      strategicChoice: String(rawChain.strategicChoice || ''),
                    }
                  : undefined,
              engineUsed: external.engineUsed,
              latencyMs: external.latencyMs,
            };
          }
        } else if (isInteractivePlayerChat) {
          // Plain-text rescue: NEVER discard a real LLM character reply just because it omitted JSON braces!
          const plainSpeech = cleanPlainTextLlmReply(external.text, ctx.npc.name);
          if (plainSpeech.length >= 12 && !leaksOtherVerbatimSecret(plainSpeech)) {
            return {
              observation: `在【${ctx.zone.name}】与${ctx.playerMessage?.senderName || '来客'}当面交谈`,
              innerMonologue:
                external.thoughts?.trim().slice(0, 140) ||
                `心里快速盘算着：${ctx.npc.secretAgenda.slice(0, 56)}`,
              chosenAction: 'converse',
              publicSpeech: plainSpeech.slice(0, 260),
              isDeceptive: ctx.npc.traits.agreeableness < 0.42,
              moodDelta: { stress: 2 },
              engineUsed: external.engineUsed,
              latencyMs: external.latencyMs,
            };
          }
        }
        fallbackReason = '外部大模型输出格式解析失败，已由本地引擎兜底';
      } else {
        fallbackReason =
          extFallbackReason ||
          this.providerManager.getLastFallbackReason() ||
          '外部大模型暂未响应，调用失败并已切换本地兜底';
      }
    } else if (isInteractivePlayerChat) {
      fallbackReason = this.providerManager.getLastFallbackReason() || '未配置外部大模型，当前为本地离线推演';
    }

    // Fast, zero-stutter, epistemically isolated Local BDI-OCEAN V2 synthesis
    const localRes = this.providerManager.localEngine.deliberate(ctx, extras);
    if (fallbackReason) {
      localRes.fallbackReason = fallbackReason;
    }
    this.localSystem2Calls += 1;
    this.localTotalLatencyMs += localRes.latencyMs;
    return localRes;
  }

  private runSystem1Dynamics(
    world: WorldState,
    tick: number,
    newEvents: WorldEvent[],
    newPosts: SocialPost[]
  ): void {
    const { rules, vitals } = world.environment;
    const transparency = safeClamp(rules.informationTransparency, 0, 100, 50);
    const scarcity = safeClamp(rules.resourceScarcity, 0, 100, 50);
    const virality = safeClamp(rules.rumorVirality, 0, 100, 50);
    const enforcement = safeClamp(rules.orderEnforcement, 0, 100, 50);

    const transparencyFactor = (transparency - 50) / 100; // -0.5..+0.5
    const scarcityFactor = (scarcity - 50) / 100; // -0.5..+0.5
    const viralityFactor = virality / 100; // 0..1
    const enforcementFactor = (enforcement - 50) / 100; // -0.5..+0.5

    // Snapshot zone occupancy BEFORE roaming so contagion & bounded-confidence interactions are strictly same-zone
    const zoneGroups = new Map<string, NpcAgent[]>();
    for (const npc of world.npcs) {
      const arr = zoneGroups.get(npc.zoneId) || [];
      arr.push(npc);
      zoneGroups.set(npc.zoneId, arr);
    }

    const playedNpcId = this.getPlayedNpcId(world);

    for (const npc of world.npcs) {
      // Clear stale bubbles (>2 ticks old)
      if (npc.currentBubble && tick - npc.currentBubble.tick >= 2) {
        npc.currentBubble = undefined;
      }

      if (playedNpcId && npc.id === playedNpcId) {
        npc.currentActivity = '由你亲自掌控行动';
        continue;
      }

      const peers = (zoneGroups.get(npc.zoneId) || []).filter((p) => p.id !== npc.id);

      // 1. Calibrated Monotonic Environmental Emotional Drift (NOW INCLUDING TRUST!)
      const fearDrift =
        scarcityFactor * 3.1 +
        (vitals.panic - 50) * 0.036 * (0.6 + npc.traits.neuroticism) -
        transparencyFactor * 2.6;

      const angerDrift =
        scarcityFactor * 2.4 +
        (enforcementFactor > 0.2 ? enforcementFactor * 3.4 * (0.45 + npc.traits.openness) : 0) -
        transparencyFactor * 1.9 -
        (vitals.trust - 50) * 0.03;

      const hopeDrift =
        transparencyFactor * 2.6 -
        scarcityFactor * 2.2 -
        (enforcementFactor > 0.25 ? enforcementFactor * 1.8 : 0) +
        (vitals.morale - 50) * 0.03;

      const trustDrift =
        transparencyFactor * 3.1 -
        scarcityFactor * 1.9 -
        (enforcementFactor > 0.2 ? enforcementFactor * 2.4 : 0) +
        (vitals.trust - 50) * 0.028 -
        (vitals.panic > 62 ? (vitals.panic - 62) * 0.07 : 0);

      npc.emotions.fear = safeClamp(npc.emotions.fear + fearDrift, 4, 98, 40);
      npc.emotions.anger = safeClamp(npc.emotions.anger + angerDrift, 4, 98, 35);
      npc.emotions.hope = safeClamp(npc.emotions.hope + hopeDrift, 4, 98, 50);
      npc.emotions.trust = safeClamp(npc.emotions.trust + trustDrift, 4, 98, 45);

      const stressTarget =
        npc.emotions.fear * 0.46 + npc.emotions.anger * 0.34 + Math.max(0, 50 - npc.emotions.trust) * 0.22;
      npc.emotions.stress = safeClamp(npc.emotions.stress * 0.85 + stressTarget * 0.15, 5, 98, 45);

      // 2. Bounded-Confidence Opinion Updating & Emotional Contagion with SAME-ZONE peers
      for (const peer of peers.slice(0, 3)) {
        const trust = npc.relationships[peer.id] ?? 0;
        const myBelief = npc.beliefs[0];
        const peerBelief = peer.beliefs[0];
        if (myBelief && peerBelief && myBelief.topic === peerBelief.topic) {
          const gap = Math.abs(myBelief.stance - peerBelief.stance);
          const tolerance = 35 + npc.traits.openness * 45 + (trust > 0 ? 15 : -10);
          if (gap <= tolerance) {
            const weight = 0.06 + (peer.influence / 10) * 0.05;
            myBelief.stance = safeClamp(
              myBelief.stance + (peerBelief.stance - myBelief.stance) * weight,
              -100,
              100,
              myBelief.stance
            );
            npc.relationships[peer.id] = safeClamp(trust + 1.2, -100, 100, trust);
          } else if (npc.traits.agreeableness < 0.55) {
            // Backfire polarization!
            const push = myBelief.stance >= peerBelief.stance ? 2.4 : -2.4;
            myBelief.stance = safeClamp(myBelief.stance + push, -100, 100, myBelief.stance);
            npc.relationships[peer.id] = safeClamp(trust - 2.4, -100, 100, trust);
          }
        }

        // 3. STRICTLY SPATIAL Rumor Spread (ONLY from co-located peer in same zoneId!)
        for (const rId of peer.knownRumorIds) {
          if (npc.knownRumorIds.includes(rId)) continue;
          const rumor = world.rumors.find((r) => r.id === rId);
          if (!rumor) continue;

          const transmitProb =
            0.14 +
            viralityFactor * 0.32 +
            peer.traits.extraversion * 0.18 +
            (trust > 15 ? 0.12 : 0) -
            (transparency / 100) * 0.16;

          const detHash = Math.abs(Math.sin(tick * 12.9898 + npc.avatarSeed * 78.233 + peer.avatarSeed)) % 1;
          if (detHash < transmitProb) {
            npc.knownRumorIds.push(rumor.id);
            if (!rumor.carrierIds.includes(npc.id)) rumor.carrierIds.push(npc.id);

            CausalPlotEngine.recordZoneLocalTransmission(world, {
              factKey: `rumor:${rumor.id}`,
              title: rumor.title,
              content: rumor.content,
              speakerNpc: peer,
              recipients: [npc],
              tick,
              visibility: 'network_rumor',
              confidence: rumor.truthfulness,
            });

            MemoryEngine.recordEpisode(world, npc, {
              tick,
              zoneId: npc.zoneId,
              category: 'rumor',
              actorIds: [peer.id],
              summary: `在【${SpatialEngine.findZoneById(world, npc.zoneId)?.name || npc.zoneId}】听${peer.name}提起传闻“${rumor.title}”`,
              salience: 0.78,
              emotionalImpact: rumor.emotionalCharge === 'hope' ? 0.3 : -0.35,
              verified: false,
              mirrorToNpcMemories: true,
            });

            const believeThreshold =
              0.42 +
              npc.traits.conscientiousness * 0.3 -
              npc.traits.neuroticism * 0.25 -
              (rumor.virality / 100) * 0.18;
            if (detHash < 1 - believeThreshold) {
              if (!rumor.believerIds.includes(npc.id)) rumor.believerIds.push(npc.id);
              if (rumor.emotionalCharge === 'fear') npc.emotions.fear = safeClamp(npc.emotions.fear + 7, 0, 100);
              if (rumor.emotionalCharge === 'anger' || rumor.emotionalCharge === 'scandal')
                npc.emotions.anger = safeClamp(npc.emotions.anger + 7, 0, 100);
              if (rumor.emotionalCharge === 'hope') npc.emotions.hope = safeClamp(npc.emotions.hope + 8, 0, 100);
            }

            world.pulses.push({
              id: makeId('pls', tick, npc.avatarSeed),
              tick,
              fromNpcId: peer.id,
              toNpcId: npc.id,
              kind: 'rumor',
              label: rumor.title.slice(0, 12),
            });
          }
        }
      }

      // 4. Purposeful Topology-Respecting Roaming along `world.roads`
      // Never roam an NPC who has an unprocessed pending whisper!
      const roamCheck = (tick + npc.avatarSeed) % 4 === 0 && npc.pendingWhispers.length === 0;
      if (roamCheck && world.zones.length > 1) {
        const connectedIds = this.getConnectedZoneIds(world, npc.zoneId);
        if (connectedIds.length > 0) {
          if (npc.emotions.stress > 78 && npc.traits.extraversion < 0.4 && connectedIds.includes(npc.homeZoneId)) {
            npc.zoneId = npc.homeZoneId;
            npc.currentActivity = '退回据点观察局势';
          } else if (npc.traits.extraversion > 0.62 || npc.emotions.anger > 48) {
            // Extraverted / agitated characters naturally converge on the hottest adjacent debate hub!
            const sortedHot = [...connectedIds].sort((aId, bId) => {
              const za = SpatialEngine.findZoneById(world, aId);
              const zb = SpatialEngine.findZoneById(world, bId);
              return (zb?.tension ?? 0) - (za?.tension ?? 0);
            });
            const pickIdx = (tick + npc.avatarSeed) % Math.min(2, sortedHot.length);
            npc.zoneId = sortedHot[pickIdx];
            const dest = SpatialEngine.findZoneById(world, npc.zoneId);
            npc.currentActivity = dest ? `赶往${dest.name}直面争端` : '沿廊道巡视';
          } else {
            const pickIdx = (tick * 7 + npc.avatarSeed) % connectedIds.length;
            npc.zoneId = connectedIds[pickIdx];
            const dest = SpatialEngine.findZoneById(world, npc.zoneId);
            npc.currentActivity = dest ? `前往${dest.name}探听风向` : '沿廊道巡视';
          }
        }
      }

      npc.dominantMood = this.computeMood(npc, npc.dominantMood === 'scheming');
    }

    // 5. Cross-NPC Player-Claim Contradiction Detection (when allies/peers compare notes!)
    const newlyCaughtLies = MemoryEngine.propagatePlayerClaimsAndDetectLies(world, tick);
    for (const det of newlyCaughtLies) {
      const accuser = world.npcs.find((n) => n.id === det.accuserNpcId);
      if (!accuser || (playedNpcId && accuser.id === playedNpcId)) continue;
      const calloutText = this.providerManager.localEngine.composeContradictionCallout(
        world,
        accuser,
        det,
        this.collectWorldUtterances(world)
      );

      accuser.currentBubble = {
        text: calloutText.slice(0, 42) + (calloutText.length > 42 ? '…' : ''),
        kind: 'alert',
        tick,
      };
      accuser.currentActivity = `怒斥${world.player.name}两面撒谎`;

      if (det.otherNpcId) {
        world.pulses.push({
          id: makeId('pls_lie', tick, accuser.avatarSeed),
          tick,
          fromNpcId: accuser.id,
          toNpcId: det.otherNpcId,
          kind: 'conflict',
          label: '拆穿两面派',
        });
      }

      const lieEv: WorldEvent = {
        id: makeId('ev_lie', tick, accuser.avatarSeed),
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'conflict',
        title: `谎言曝光：${accuser.name}联合${det.otherNpcName || '同僚'}拆穿两面说辞`,
        description: `${det.summary}（潜行者公信力跌至 ${Math.round(world.player.credibility)}）`,
        zoneId: accuser.zoneId,
        actorIds: det.otherNpcId ? [accuser.id, det.otherNpcId] : [accuser.id],
        impact: { trust: -4, panic: 3 },
        severity: 'high',
      };
      world.events.push(lieEv);
      newEvents.push(lieEv);

      const liePost: SocialPost = {
        id: makeId('post_lie', tick, accuser.avatarSeed),
        tick,
        clockLabel: world.environment.clockLabel,
        authorId: accuser.id,
        authorName: accuser.name,
        authorRole: accuser.role,
        authorFactionId: accuser.factionId,
        channel: 'public_square',
        content: calloutText,
        sentiment: -0.88,
        likes: Math.round(accuser.influence * 3.1 + 10),
        reposts: Math.round(accuser.influence * 2.4 + 6),
        replies: [],
        zoneId: accuser.zoneId,
        tags: [SpatialEngine.findZoneById(world, accuser.zoneId)?.name || '现场', '谎言拆穿', '信誉崩塌'],
        engineUsed: 'system2_local',
      };
      world.posts.unshift(liePost);
      if (world.posts.length > 80) world.posts.pop();
      newPosts.push(liePost);
    }
  }

  private getConnectedZoneIds(world: WorldState, zoneId: string): string[] {
    return Array.from(
      new Set(
        world.roads
          .filter((r) => r.fromZoneId === zoneId || r.toZoneId === zoneId)
          .map((r) => (r.fromZoneId === zoneId ? r.toZoneId : r.fromZoneId))
      )
    );
  }

  private collectWorldUtterances(world: WorldState): string[] {
    const out: string[] = [];
    for (const p of world.posts) {
      if (p.content) out.push(p.content);
      for (const r of p.replies) {
        if (r.content) out.push(r.content);
      }
    }
    for (const n of world.npcs) {
      for (const th of n.thoughtHistory) {
        if (th.publicSpeech) out.push(th.publicSpeech);
      }
    }
    return out;
  }

  private collectWorldMonologues(world: WorldState): string[] {
    const out: string[] = [];
    for (const n of world.npcs) {
      for (const th of n.thoughtHistory) {
        if (th.innerMonologue) out.push(th.innerMonologue);
      }
    }
    return out;
  }

  private selectSpotlightNpcs(world: WorldState, count: number): NpcAgent[] {
    const playedNpcId = this.getPlayedNpcId(world);
    const tick = world.environment.tick;
    const scored = world.npcs
      .filter((npc) => !playedNpcId || npc.id !== playedNpcId)
      .map((npc) => {
        const whisperBonus = npc.pendingWhispers.length > 0 ? 1000 : 0;
        // Track recency of REAL external LLM turns so one high-stress NPC NEVER monopolizes 7/10 acts!
        const lastExtRecord = [...npc.thoughtHistory]
          .reverse()
          .find((th) => th.engineUsed === 'system2_acp' || th.engineUsed === 'system2_llm');
        const ticksSinceExt = lastExtRecord ? Math.max(0, tick - lastExtRecord.tick) : tick + 4;
        const extCooldownPenalty =
          lastExtRecord && ticksSinceExt <= 1 ? -140 : lastExtRecord && ticksSinceExt === 2 ? -70 : 0;
        const extFreshnessBonus = Math.min(120, ticksSinceExt * 24);
        const freshness = (tick - npc.lastSystem2Tick) * 12;
        const emotionalUrgency =
          npc.emotions.fear * 0.25 + npc.emotions.anger * 0.28 + npc.emotions.stress * 0.18;
        const influenceBonus = npc.influence * 3;
        return {
          npc,
          score:
            whisperBonus +
            extCooldownPenalty +
            extFreshnessBonus +
            freshness +
            emotionalUrgency +
            influenceBonus,
        };
      });
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.min(count, scored.length)).map((s) => s.npc);
  }

  private applyNpcActionConsequences(
    world: WorldState,
    npc: NpcAgent,
    result: LocalDeliberationResult,
    nearbyNpcs: NpcAgent[],
    tick: number,
    newPosts: SocialPost[],
    newEvents: WorldEvent[],
    salt: number,
    fromWhisper: boolean,
    isPrivateDialogue = false
  ): void {
    const v = world.environment.vitals;

    // Topology-safe spatial move if chosen (STRICT: zero-road isolated zone NEVER teleports!)
    if (result.chosenAction === 'move' && result.targetZoneId) {
      const connected = this.getConnectedZoneIds(world, npc.zoneId);
      const dest = connected.includes(result.targetZoneId)
        ? SpatialEngine.findZoneById(world, result.targetZoneId)
        : undefined;
      if (dest) {
        npc.zoneId = dest.id;
        npc.currentActivity = `赶往${dest.name}`;
      } else {
        npc.currentActivity = '原地审视局势';
      }
    } else {
      const actLabel: Record<typeof result.chosenAction, string> = {
        move: '转移阵地',
        converse: '低声试探交流',
        broadcast_post: '公开发声表态',
        spread_rumor: '扩散关键流言',
        investigate: '暗中核查线索',
        rally: '串联动员众人',
        hoard: '抢先囤积筹码',
        mediate: '出面斡旋稳局',
        sabotage: '暗中拆台施压',
        reflect: '独处深度复盘',
        work: '稳住核心岗位',
      };
      npc.currentActivity = actLabel[result.chosenAction];
    }

    // Impact on global vitals
    switch (result.chosenAction) {
      case 'hoard':
        v.resources = safeClamp(v.resources - 2.4, 0, 100, v.resources);
        v.panic = safeClamp(v.panic + 2.1, 0, 100, v.panic);
        v.trust = safeClamp(v.trust - 1.4, 0, 100, v.trust);
        break;
      case 'rally':
        v.order = safeClamp(v.order - 2.6, 0, 100, v.order);
        v.panic = safeClamp(v.panic + 2.2, 0, 100, v.panic);
        v.morale = safeClamp(v.morale + 1.1, 0, 100, v.morale);
        break;
      case 'spread_rumor':
        v.trust = safeClamp(v.trust - 2.6, 0, 100, v.trust);
        v.panic = safeClamp(v.panic + 2.8, 0, 100, v.panic);
        break;
      case 'mediate':
        v.order = safeClamp(v.order + 2.4, 0, 100, v.order);
        v.trust = safeClamp(v.trust + 2.8, 0, 100, v.trust);
        v.panic = safeClamp(v.panic - 2.6, 0, 100, v.panic);
        break;
      case 'investigate':
        v.trust = safeClamp(v.trust + 1.4, 0, 100, v.trust);
        v.panic = safeClamp(v.panic - 1.1, 0, 100, v.panic);
        break;
      case 'sabotage':
        v.order = safeClamp(v.order - 3.4, 0, 100, v.order);
        v.resources = safeClamp(v.resources - 2.6, 0, 100, v.resources);
        v.trust = safeClamp(v.trust - 2.8, 0, 100, v.trust);
        break;
      default:
        break;
    }

    // Spawn or mutate rumor (STRICT SAME-ZONE PROPAGATION + 100% carrier/knownRumorIds sync!)
    let spawnedRumorId: string | undefined;
    if (result.newRumor) {
      const existing = world.rumors.find((r) => r.title === result.newRumor?.title);
      if (existing) {
        existing.virality = safeClamp(existing.virality + 8, 10, 100, existing.virality);
        if (!existing.carrierIds.includes(npc.id)) existing.carrierIds.push(npc.id);
        if (!npc.knownRumorIds.includes(existing.id)) npc.knownRumorIds.push(existing.id);
        for (const near of nearbyNpcs.slice(0, 2)) {
          if (!existing.carrierIds.includes(near.id)) existing.carrierIds.push(near.id);
          if (!near.knownRumorIds.includes(existing.id)) near.knownRumorIds.push(existing.id);
        }
        existing.mutationHistory.push({
          tick,
          byNpcName: npc.name,
          mutatedText: result.newRumor.content,
        });
        spawnedRumorId = existing.id;
      } else {
        const localRecipients = nearbyNpcs.slice(0, 2);
        const carrierIds = [npc.id, ...localRecipients.map((n) => n.id)];
        const newRumor: RumorEntity = {
          id: makeId('rum', tick, salt),
          title: result.newRumor.title,
          content: result.newRumor.content,
          originActorId: npc.id,
          originActorName: npc.name,
          createdAtTick: tick,
          truthfulness: result.newRumor.truthfulness,
          virality: safeClamp(54 + world.environment.rules.rumorVirality * 0.32, 30, 96, 62),
          emotionalCharge: result.newRumor.emotionalCharge,
          carrierIds,
          believerIds: [npc.id],
          mutationHistory: [],
        };
        world.rumors.unshift(newRumor);
        if (world.rumors.length > 14) world.rumors.pop();

        // Sync knownRumorIds for EVERY carrier immediately (zero desync!)
        if (!npc.knownRumorIds.includes(newRumor.id)) npc.knownRumorIds.push(newRumor.id);
        for (const near of localRecipients) {
          if (!near.knownRumorIds.includes(newRumor.id)) near.knownRumorIds.push(newRumor.id);
        }
        CausalPlotEngine.recordZoneLocalTransmission(world, {
          factKey: `rumor:${newRumor.id}`,
          title: newRumor.title,
          content: newRumor.content,
          speakerNpc: npc,
          recipients: localRecipients,
          tick,
          visibility: 'network_rumor',
          confidence: newRumor.truthfulness,
        });

        spawnedRumorId = newRumor.id;

        const rEvent: WorldEvent = {
          id: makeId('ev_rum', tick, salt),
          tick,
          clockLabel: world.environment.clockLabel,
          kind: 'rumor_outbreak',
          title: `新流言发酵：${newRumor.title}`,
          description: `${npc.name}（${npc.role}）散播了“${newRumor.content}”`,
          zoneId: npc.zoneId,
          actorIds: [npc.id],
          impact: { panic: 4, trust: -3 },
          severity: 'medium',
        };
        world.events.push(rEvent);
        newEvents.push(rEvent);
      }
    }

    // Create visual interaction pulses & update SAME-ZONE peer memories/trust/epistemic provenance
    const targetPeer = nearbyNpcs.find((n) => n.id === result.targetNpcId) || nearbyNpcs[0];
    if (targetPeer) {
      const pulseKind: InteractionPulse['kind'] =
        result.chosenAction === 'spread_rumor'
          ? 'rumor'
          : result.chosenAction === 'sabotage' || result.chosenAction === 'rally'
            ? 'conflict'
            : result.chosenAction === 'mediate'
              ? 'ally'
              : 'talk';
      world.pulses.push({
        id: makeId('pls_s2', tick, salt),
        tick,
        fromNpcId: npc.id,
        toNpcId: targetPeer.id,
        kind: pulseKind,
        label: result.chosenAction === 'spread_rumor' ? '扩散传闻' : result.chosenAction === 'mediate' ? '斡旋结盟' : '深度交锋',
      });

      const trustShift =
        result.chosenAction === 'mediate' ? 6 : result.chosenAction === 'sabotage' ? -9 : result.isDeceptive ? -3 : 2;
      targetPeer.relationships[npc.id] = safeClamp(
        (targetPeer.relationships[npc.id] ?? 0) + trustShift,
        -100,
        100,
        0
      );

      MemoryEngine.recordEpisode(world, targetPeer, {
        tick,
        zoneId: npc.zoneId,
        category: result.chosenAction === 'spread_rumor' ? 'rumor' : 'dialogue',
        actorIds: [npc.id],
        summary: `在同区听见${npc.name}表态：“${result.publicSpeech.slice(0, 38)}”`,
        verbatimQuote: result.publicSpeech,
        salience: 0.74,
        emotionalImpact: trustShift >= 0 ? 0.2 : -0.35,
        verified: true,
        mirrorToNpcMemories: true,
      });

      CausalPlotEngine.recordZoneLocalTransmission(world, {
        factKey: `speech:${npc.id}:${tick}`,
        title: `${npc.name}的表态`,
        content: result.publicSpeech,
        speakerNpc: npc,
        recipients: nearbyNpcs,
        tick,
        visibility: 'zone_local',
        confidence: 70,
      });
    }

    // Emit social feed post (with character-voiced, Anti-Repetition-Guarded peer replies!)
    // During private 1-on-1 chat, ONLY emit a public SocialPost if the NPC chose spread_rumor or broadcast_post!
    const shouldEmitPublicPost =
      !isPrivateDialogue || result.chosenAction === 'spread_rumor' || result.chosenAction === 'broadcast_post';

    const channel: SocialPost['channel'] =
      fromWhisper || result.chosenAction === 'spread_rumor'
        ? 'street_gossip'
        : result.chosenAction === 'broadcast_post' || result.chosenAction === 'rally'
          ? 'public_square'
          : result.chosenAction === 'mediate'
            ? 'official_bulletin'
            : 'insider_channel';

    const sentiment =
      result.chosenAction === 'mediate'
        ? 0.45
        : result.chosenAction === 'rally' || result.chosenAction === 'sabotage' || result.chosenAction === 'spread_rumor'
          ? -0.65
          : (npc.emotions.hope - npc.emotions.fear) / 100;

    const zoneName = SpatialEngine.findZoneById(world, npc.zoneId)?.name || '现场';
    const playedNpcId = this.getPlayedNpcId(world);
    const replyPeer =
      targetPeer && (!playedNpcId || targetPeer.id !== playedNpcId)
        ? targetPeer
        : nearbyNpcs.find((n) => !playedNpcId || n.id !== playedNpcId);

    if (shouldEmitPublicPost) {
      const replies: SocialPost['replies'] = [];
      if (replyPeer && (channel === 'public_square' || channel === 'street_gossip')) {
        const peerReply = this.providerManager.localEngine.composePeerReply({
          world,
          author: npc,
          replier: replyPeer,
          postContent: result.publicSpeech,
          zoneName,
          tick,
          recentWorldUtterances: this.collectWorldUtterances(world),
        });
        replies.push({
          id: makeId('rep', tick, salt),
          authorId: replyPeer.id,
          authorName: replyPeer.name,
          content: peerReply.content,
          sentiment: peerReply.sentiment,
        });
      }

      const post: SocialPost = {
        id: makeId('post', tick, salt),
        tick,
        clockLabel: world.environment.clockLabel,
        authorId: npc.id,
        authorName: npc.name,
        authorRole: npc.role,
        authorFactionId: npc.factionId,
        channel,
        content: result.publicSpeech,
        innerSubtext: result.isDeceptive ? `【表里不一 · 真实想法】${result.innerMonologue.slice(0, 68)}` : undefined,
        sentiment: Number(safeClamp(sentiment, -1, 1, 0).toFixed(2)),
        likes: Math.max(1, Math.round(npc.influence * 2.4 + Math.abs(sentiment) * 14)),
        reposts:
          result.chosenAction === 'spread_rumor' || result.chosenAction === 'rally'
            ? Math.round(npc.influence * 1.9 + 4)
            : Math.round(npc.influence * 0.7),
        replies,
        zoneId: npc.zoneId,
        rumorId: spawnedRumorId,
        tags: [
          zoneName,
          result.isDeceptive ? '表里不一' : result.chosenAction === 'spread_rumor' ? '暗流谣言' : '群体表态',
        ],
        engineUsed: result.engineUsed,
      };

      world.posts.unshift(post);
      if (world.posts.length > 80) world.posts.pop();
      newPosts.push(post);
    }

    MemoryEngine.recordEpisode(world, npc, {
      tick,
      zoneId: npc.zoneId,
      category: 'reflection',
      actorIds: targetPeer ? [targetPeer.id] : [],
      summary: `在【${zoneName}】执行了「${npc.currentActivity}」`,
      salience: 0.65,
      emotionalImpact: sentiment * 0.5,
      verified: true,
      mirrorToNpcMemories: true,
    });
  }

  private updateMacroVitalsAndFactions(world: WorldState): void {
    const v = world.environment.vitals;
    const { rules } = world.environment;
    const transparency = safeClamp(rules.informationTransparency, 0, 100, 50);
    const scarcity = safeClamp(rules.resourceScarcity, 0, 100, 50);
    const enforcement = safeClamp(rules.orderEnforcement, 0, 100, 50);
    const n = Math.max(1, world.npcs.length);

    const avgFear = world.npcs.reduce((s, a) => s + a.emotions.fear, 0) / n;
    const avgAnger = world.npcs.reduce((s, a) => s + a.emotions.anger, 0) / n;
    const avgHope = world.npcs.reduce((s, a) => s + a.emotions.hope, 0) / n;
    const avgTrust = world.npcs.reduce((s, a) => s + a.emotions.trust, 0) / n;

    // Calibrated monotonic closed-loop coupling between micro agents, rules, and macro environment
    const targetPanic = safeClamp(
      avgFear * 0.56 + avgAnger * 0.34 + scarcity * 0.14 - transparency * 0.12,
      4,
      96,
      50
    );
    v.panic = safeClamp(v.panic * 0.68 + targetPanic * 0.32, 2, 98, 50);

    const lockdownTrustPenalty = enforcement > 72 ? (enforcement - 72) * 0.34 : 0;
    const targetTrust = safeClamp(
      avgTrust * 0.62 + transparency * 0.38 - v.panic * 0.15 - lockdownTrustPenalty,
      4,
      96,
      50
    );
    v.trust = safeClamp(v.trust * 0.7 + targetTrust * 0.3, 2, 98, 50);

    const orderTarget = safeClamp(
      48 + (enforcement - 50) * 0.5 + v.trust * 0.36 - v.panic * 0.38,
      4,
      96,
      50
    );
    v.order = safeClamp(v.order * 0.72 + orderTarget * 0.28, 2, 98, 50);

    const resourceDrift = (50 - scarcity) * 0.08 - (v.panic > 68 ? 1.0 : 0);
    v.resources = safeClamp(v.resources + resourceDrift, 4, 98, 50);

    v.morale = safeClamp(avgHope * 0.52 + v.trust * 0.26 + v.resources * 0.22 - v.panic * 0.2, 2, 98, 50);

    // Update faction cohesion & influence
    for (const faction of world.factions) {
      const members = world.npcs.filter((a) => a.factionId === faction.id);
      if (members.length === 0) continue;
      const totalInf = members.reduce((s, a) => s + a.influence, 0);
      const avgHopeF = members.reduce((s, a) => s + a.emotions.hope, 0) / members.length;
      const avgStressF = members.reduce((s, a) => s + a.emotions.stress, 0) / members.length;
      faction.influence = safeClamp(Math.round(totalInf * 2.4 + (100 - avgStressF) * 0.25), 10, 99, 50);
      faction.cohesion = safeClamp(Math.round(52 + (avgHopeF - avgStressF) * 0.38), 15, 99, 50);
    }

    // Dynamic Crisis Tags
    const tags: string[] = [];
    if (v.panic >= 72) tags.push('恐慌临界');
    if (v.trust <= 34) tags.push('信任崩塌');
    if (v.resources <= 32) tags.push('资源告急');
    if (v.order <= 36) tags.push('秩序失控');
    if (v.trust >= 66 && v.order >= 64) tags.push('稳态修复');
    world.environment.activeCrisisTags = tags;
  }

  /**
   * Strict State Invariant Guard: Guarantees ZERO NaN or out-of-range values across the entire WorldState.
   */
  /**
   * LLM World Director Evolution Pass:
   * When an external AI brain (Antigravity ACP / Local LLM / CLI) is live,
   * synthesizes a grounded emergent plot twist & headline every 3 ticks (or right
   * after player dialogue/intervention) directly from recent NPC decisions!
   */
  public shouldRunAiDirector(world: WorldState, nextTick: number): boolean {
    if (!this.providerManager.canUseExternalAi()) return false;
    if (this.aiDirectorRunning.has(world.worldId)) return false;
    return nextTick % 3 === 0 && nextTick < world.environment.maxTicks;
  }

  /**
   * Generates a World Director macro evolution draft without mutating `world`,
   * allowing `SimulationEngine.stepOnce` to run it concurrently with NPC System-2
   * deliberation via `Promise.all(...)`!
   */
  public async generateAiDirectorDraft(
    world: WorldState,
    tick: number,
    snapshotPosts?: SocialPost[]
  ): Promise<AiDirectorDraft | null> {
    if (!this.providerManager.canUseExternalAi()) return null;
    if (this.aiDirectorRunning.has(world.worldId)) return null;

    this.aiDirectorRunning.add(world.worldId);
    try {
      const posts = (snapshotPosts && snapshotPosts.length > 0 ? snapshotPosts : world.posts).slice(0, 4);
      const latestActions = posts
        .map((p) => `${p.authorName}(${p.authorRole}): “${p.content.slice(0, 56)}”`)
        .join('\n');
      const latestEvents = world.events
        .slice(-4)
        .map((e) => `[${e.clockLabel}] ${e.title}`)
        .join('；');
      const clockLabel = world.environment.clockLabels?.[tick] || world.environment.clockLabel;
      const { rulesBlock, ledgerLine } = formatInstitutionalPromptBlock(world);
      const vitalsSnapshot = {
        order: Math.round(world.environment.vitals.order),
        trust: Math.round(world.environment.vitals.trust),
        resources: Math.round(world.environment.vitals.resources),
        panic: Math.round(world.environment.vitals.panic),
      };
      const actorIds = posts.slice(0, 3).map((p) => p.authorId);

      const aiRes = await this.providerManager.tryExternalGenerate({
        systemPrompt: [
          `你是社会沙盘《${world.title}》的世界演化导演（World Director）。根据本幕角色刚做出的真实言行与玩家干预，推演一个紧扣因果的【后续连锁局势演变】。`,
          rulesBlock,
          `严禁出现任何模型名称、AI术语或串朝代词（明代严禁用清代「密折」，改用题本/奏本/揭帖/密疏）。严格输出单个 JSON：{ "headline": "28字以内鲜活头条", "eventTitle": "14字以内事件名", "eventDescription": "45-85字具体连锁后果（必须提及刚才行动的角色或地点）", "vitalDelta": { "order": -5..5, "trust": -5..5, "resources": -5..5, "panic": -5..5 } }`,
        ]
          .filter(Boolean)
          .join('\n'),
        userPrompt: [
          `当前时刻：${clockLabel}（第 ${tick} 幕）`,
          ledgerLine,
          `指标：秩序${vitalsSnapshot.order} / 信任${vitalsSnapshot.trust} / 资源${vitalsSnapshot.resources} / 恐慌${vitalsSnapshot.panic}`,
          `近期角色言行：\n${latestActions || '各方暗流涌动'}`,
          `近期关键脉络：${latestEvents || '无'}`,
          '请给出紧接其后的真实连锁演化 JSON。',
        ]
          .filter(Boolean)
          .join('\n'),
        jsonMode: true,
        maxTokens: 280,
        timeoutMs: 16000,
        priority: 'simulation',
        sessionKey: `director:${world.worldId}`,
      });

      if (!aiRes) return null;
      const parsed = extractJsonObject(aiRes.text);
      if (!parsed || typeof parsed.eventTitle !== 'string' || typeof parsed.eventDescription !== 'string') {
        return null;
      }

      const vd = (parsed.vitalDelta as Record<string, unknown>) || {};
      return {
        headline:
          typeof parsed.headline === 'string' && parsed.headline.trim().length >= 6
            ? parsed.headline.trim().slice(0, 42)
            : undefined,
        eventTitle: parsed.eventTitle.trim().slice(0, 24),
        eventDescription: parsed.eventDescription.trim(),
        vitalDelta: {
          order: safeClamp(Number(vd.order) || 0, -6, 6, 0),
          trust: safeClamp(Number(vd.trust) || 0, -6, 6, 0),
          resources: safeClamp(Number(vd.resources) || 0, -6, 6, 0),
          panic: safeClamp(Number(vd.panic) || 0, -6, 6, 0),
        },
        actorIds,
      };
    } finally {
      this.aiDirectorRunning.delete(world.worldId);
    }
  }

  /**
   * Applies a previously generated World Director macro event draft cleanly onto `world`.
   */
  public applyAiDirectorDraft(
    world: WorldState,
    tick: number,
    draft: AiDirectorDraft,
    newEvents?: WorldEvent[]
  ): boolean {
    const v = world.environment.vitals;
    const { order: dOrder, trust: dTrust, resources: dRes, panic: dPanic } = draft.vitalDelta;
    v.order = safeClamp(v.order + dOrder, 0, 100, v.order);
    v.trust = safeClamp(v.trust + dTrust, 0, 100, v.trust);
    v.resources = safeClamp(v.resources + dRes, 0, 100, v.resources);
    v.panic = safeClamp(v.panic + dPanic, 0, 100, v.panic);

    if (draft.headline) {
      const headlineTag = world.theme === 'changan' ? '【风波骤起】' : '【局势突变】';
      world.environment.headline = `${headlineTag}${draft.headline}`;
    }

    const ev: WorldEvent = {
      id: makeId('ev_aidir', tick, world.events.length),
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'milestone',
      title: `局势演化：${draft.eventTitle}`,
      description: draft.eventDescription,
      actorIds: draft.actorIds,
      impact: { order: dOrder, trust: dTrust, resources: dRes, panic: dPanic },
      severity: Math.abs(dPanic) >= 4 || Math.abs(dTrust) >= 4 ? 'high' : 'medium',
    };
    world.events.push(ev);
    if (newEvents) newEvents.push(ev);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
    this.enforceNumericInvariants(world);

    const lastHist = world.vitalsHistory[world.vitalsHistory.length - 1];
    if (lastHist && lastHist.tick === tick) {
      lastHist.order = Math.round(v.order);
      lastHist.trust = Math.round(v.trust);
      lastHist.resources = Math.round(v.resources);
      lastHist.panic = Math.round(v.panic);
      lastHist.morale = Math.round(v.morale);
    }
    return true;
  }

  private scheduleAiDirectorEvolution(
    world: WorldState,
    tick: number,
    newPosts: SocialPost[],
    onAsyncDirectorUpdate?: (world: WorldState) => void
  ): void {
    if (!this.shouldRunAiDirector(world, tick)) return;
    const snapshotPosts = newPosts.slice(0, 4);
    void this.generateAiDirectorDraft(world, tick, snapshotPosts)
      .then((draft) => {
        if (draft && this.applyAiDirectorDraft(world, tick, draft)) {
          onAsyncDirectorUpdate?.(world);
        }
      })
      .catch(() => {
        // Non-fatal background director pass
      });
  }

  private enforceNumericInvariants(world: WorldState): void {
    const v = world.environment.vitals;
    v.order = safeClamp(v.order, 0, 100, 50);
    v.trust = safeClamp(v.trust, 0, 100, 50);
    v.resources = safeClamp(v.resources, 0, 100, 50);
    v.panic = safeClamp(v.panic, 0, 100, 50);
    v.morale = safeClamp(v.morale, 0, 100, 50);

    const r = world.environment.rules;
    r.informationTransparency = safeClamp(r.informationTransparency, 0, 100, 50);
    r.resourceScarcity = safeClamp(r.resourceScarcity, 0, 100, 50);
    r.rumorVirality = safeClamp(r.rumorVirality, 0, 100, 50);
    r.orderEnforcement = safeClamp(r.orderEnforcement, 0, 100, 50);

    world.player.credibility = safeClamp(world.player.credibility, 0, 100, 50);

    for (const z of world.zones) {
      z.tension = safeClamp(z.tension, 0, 100, 40);
      z.rumorHeat = safeClamp(z.rumorHeat, 0, 100, 30);
    }

    for (const npc of world.npcs) {
      npc.emotions.fear = safeClamp(npc.emotions.fear, 0, 100, 40);
      npc.emotions.anger = safeClamp(npc.emotions.anger, 0, 100, 35);
      npc.emotions.hope = safeClamp(npc.emotions.hope, 0, 100, 50);
      npc.emotions.trust = safeClamp(npc.emotions.trust, 0, 100, 45);
      npc.emotions.stress = safeClamp(npc.emotions.stress, 0, 100, 45);
      for (const b of npc.beliefs) {
        b.confidence = safeClamp(b.confidence, 0, 100, 60);
        b.stance = safeClamp(b.stance, -100, 100, 0);
      }
      for (const [k, val] of Object.entries(npc.relationships)) {
        npc.relationships[k] = safeClamp(val, -100, 100, 0);
      }
    }
  }

  private detectEmergentTurningPoints(world: WorldState, tick: number, newEvents: WorldEvent[]): void {
    const v = world.environment.vitals;
    const recentTitles = new Set(world.events.slice(-8).map((e) => e.title));

    const pushTurningPoint = (title: string, description: string, severity: WorldEvent['severity'], headline: string) => {
      if (recentTitles.has(title)) return;
      const ev: WorldEvent = {
        id: makeId('ev_tp', tick, world.events.length),
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'turning_point',
        title,
        description,
        actorIds: world.npcs.slice(0, 3).map((n) => n.id),
        impact: {},
        severity,
      };
      world.events.push(ev);
      newEvents.push(ev);
      world.environment.headline = headline;
    };

    if (v.panic >= 76) {
      pushTurningPoint(
        '临界点：群体恐慌突破红线',
        `全城恐慌值飙升至 ${Math.round(v.panic)}，理性沟通空间急速萎缩，抢兑与极端表态开始主导舆论场。`,
        'critical',
        `【紧急号外】恐慌突破 ${Math.round(v.panic)}！群体进入级联失控边缘`
      );
    } else if (v.trust <= 28) {
      pushTurningPoint(
        '临界点：社会信任彻底碎裂',
        `群体信任跌至 ${Math.round(v.trust)}，任何官方安抚都遭到深度怀疑，各派系转入自保与地下串联。`,
        'critical',
        `【信任寒冬】官方公信力见底，派系各自为战`
      );
    } else if (v.resources <= 26) {
      pushTurningPoint(
        '临界点：核心资源告急',
        `可用资源降至 ${Math.round(v.resources)}，囤积与争夺行为显著抬升，生存焦虑压倒一切议题。`,
        'high',
        `【资源警报】库存跌破警戒线，黑市与囤积暗流涌动`
      );
    } else if (v.trust >= 68 && v.panic <= 36 && tick >= 5) {
      pushTurningPoint(
        '转折点：理性共识压过风暴',
        `经过多轮博弈与斡旋，群体信任回升至 ${Math.round(v.trust)}、恐慌回落至 ${Math.round(v.panic)}，局面初现和解曙光。`,
        'high',
        `【局势回暖】跨阵营对话见效，危机出现软着陆契机`
      );
    }

    // Check dominant rumor saturation (>60% penetration)
    const viralRumor = world.rumors.find((r) => r.carrierIds.length >= Math.ceil(world.npcs.length * 0.6));
    if (viralRumor) {
      pushTurningPoint(
        `舆论风暴：“${viralRumor.title}”席卷全城`,
        `该传闻已渗透 ${viralRumor.carrierIds.length}/${world.npcs.length} 位核心角色，深刻重塑了各方阵营的行动策略。`,
        'high',
        `【舆论海啸】“${viralRumor.title}”席卷 ${Math.round((viralRumor.carrierIds.length / world.npcs.length) * 100)}% 群体`
      );
    }

    if (world.events.length > 90) {
      world.events.splice(0, world.events.length - 90);
    }
  }

  private computeMood(npc: NpcAgent, keepScheming: boolean): DominantMood {
    if (keepScheming && npc.traits.agreeableness < 0.45 && npc.emotions.stress > 42) return 'scheming';
    if (npc.emotions.fear > 74 && npc.emotions.stress > 66) return 'panicked';
    if (npc.emotions.anger > 64) return 'angry';
    if (npc.emotions.fear > 52 || npc.emotions.stress > 58) return 'anxious';
    if (npc.emotions.hope > 64 && npc.emotions.fear < 45) return 'hopeful';
    if (npc.traits.conscientiousness > 0.65 && npc.emotions.stress > 38) return 'determined';
    return 'calm';
  }
}
