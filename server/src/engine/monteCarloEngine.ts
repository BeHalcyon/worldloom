import type {
  CrisisDilemma,
  DilemmaChoice,
  EndingRank,
  MonteCarloPolicyPreset,
  MonteCarloReport,
  MonteCarloRunSample,
  NpcAgent,
  ScenarioLedgerItem,
  WorldEvent,
  WorldState,
  WorldVitals,
} from '@worldloom/shared';
import { LocalTemporalGraphRAG } from '../graph/graphRag.js';
import { LocalCognitiveEngine } from '../llm/localCognitive.js';
import type { ProviderManager } from '../llm/providerManager.js';
import { pickNextDilemma } from '../scenarios/dilemmas.js';
import { evaluateMissionProgress, evaluateWorldEnding } from '../scenarios/endings.js';
import { CognitiveCore } from './cognitiveCore.js';
import type { SimulationEngine } from './simulationEngine.js';

export const MONTE_CARLO_POLICY_META: Record<
  MonteCarloPolicyPreset,
  { label: string; shortTag: string; description: string }
> = {
  baseline: {
    label: '当前基线（自然演化）',
    shortTag: '基线推演',
    description: '维持当前制度参数，叠加群体情绪与谣言随机扰动，探测自然演化下的隐藏引爆点。',
  },
  transparent_relief: {
    label: '全面透明安抚',
    shortTag: '透明安抚',
    description: '大幅提升信息透明与资源缓冲、公开对话降噪，测试“阳光止损”能否稳住大盘。',
  },
  iron_crackdown: {
    label: '高压铁腕封控',
    shortTag: '铁腕封控',
    description: '收紧信息口、强推秩序弹压，测试高压稳态是否会被地下反弹或破防潮击穿。',
  },
  backchannel_deal: {
    label: '暗线私下交易',
    shortTag: '暗线斡旋',
    description: '动用资源筹码与幕后妥协稳住关键派系、压制传闻烈度，探测公信力透支边界。',
  },
};

export interface MonteCarloOptions {
  runCount?: number;
  policyPreset?: MonteCarloPolicyPreset;
  maxHorizonTicks?: number;
}

interface RolloutTrace {
  sample: MonteCarloRunSample;
  finalWorld: WorldState;
  rescueSnapshot: WorldState;
  breakingPointNpcIds: Set<string>;
  collapseBucket: 'survival' | 'collapse' | 'chaos';
}

function safeClamp(v: number, min: number, max: number, fallback = min): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function deepClone<T>(value: T): T {
  return structuredClone(value);
}

/**
 * Deterministic Mulberry32 PRNG — guarantees any Monte Carlo sample seed can be
 * replayed identically when the user clicks "Jump into worst run".
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + (max - min) * rng();
}

function randSigned(rng: () => number, amplitude: number): number {
  return (rng() * 2 - 1) * amplitude;
}

/**
 * Temporarily scopes Math.random to our seeded PRNG for the duration of a single
 * synchronous/in-memory local rollout step, restoring the original function in finally.
 */
async function withSeededRandom<T>(rng: () => number, fn: () => Promise<T>): Promise<T> {
  const originalRandom = Math.random;
  Math.random = rng;
  try {
    return await fn();
  } finally {
    Math.random = originalRandom;
  }
}

/**
 * Lightweight zero-persistence, zero-network, browser-safe ProviderManager shim
 * forcing pure LocalCognitiveEngine execution so 16-24 rollouts finish in <1.5s.
 */
function createLocalOnlyProviderShim(): ProviderManager {
  const localEngine = new LocalCognitiveEngine();
  const shim = {
    localEngine,
    getCognitionMode: () => 'local' as const,
    canUseExternalAi: () => false,
    getEffectiveEngineLabel: () => 'Monte Carlo Local BDI',
    getLastFallbackReason: () => undefined,
    getLastFallbackAt: () => undefined,
    getStats: () => ({
      system2Calls: 0,
      acpCalls: 0,
      avgLatencyMs: 0,
      activeProviderLabel: 'Monte Carlo Local BDI',
    }),
    tryExternalGenerate: async () => null,
    tryExternalGenerateWithMeta: async () => ({ response: null }),
    deliberateNpc: async (ctx: Parameters<LocalCognitiveEngine['deliberate']>[0]) =>
      localEngine.deliberate(ctx),
    dispose: () => {},
  };
  return shim as unknown as ProviderManager;
}

function refreshLedgerTone(item: ScenarioLedgerItem): void {
  const val = item.value;
  if (item.invertTone) {
    if (item.dangerAt !== undefined && val >= item.dangerAt) item.tone = 'danger';
    else if (item.warnAt !== undefined && val >= item.warnAt) item.tone = 'gold';
    else item.tone = 'teal';
  } else {
    if (item.dangerAt !== undefined && val <= item.dangerAt) item.tone = 'danger';
    else if (item.warnAt !== undefined && val <= item.warnAt) item.tone = 'gold';
    else item.tone = 'teal';
  }
}

function applyVitalDelta(world: WorldState, delta: Partial<WorldVitals>): void {
  const v = world.environment.vitals;
  if (delta.order) v.order = safeClamp(v.order + delta.order, 0, 100, v.order);
  if (delta.trust) v.trust = safeClamp(v.trust + delta.trust, 0, 100, v.trust);
  if (delta.resources) v.resources = safeClamp(v.resources + delta.resources, 0, 100, v.resources);
  if (delta.panic) v.panic = safeClamp(v.panic + delta.panic, 0, 100, v.panic);
  if (delta.morale) v.morale = safeClamp(v.morale + delta.morale, 0, 100, v.morale);
}

function applyRuleDelta(world: WorldState, delta: Partial<WorldState['environment']['rules']>): void {
  const r = world.environment.rules;
  if (delta.informationTransparency) {
    r.informationTransparency = safeClamp(
      r.informationTransparency + delta.informationTransparency,
      0,
      100,
      r.informationTransparency
    );
  }
  if (delta.resourceScarcity) {
    r.resourceScarcity = safeClamp(r.resourceScarcity + delta.resourceScarcity, 0, 100, r.resourceScarcity);
  }
  if (delta.rumorVirality) {
    r.rumorVirality = safeClamp(r.rumorVirality + delta.rumorVirality, 0, 100, r.rumorVirality);
  }
  if (delta.orderEnforcement) {
    r.orderEnforcement = safeClamp(r.orderEnforcement + delta.orderEnforcement, 0, 100, r.orderEnforcement);
  }
}

function applyLedgerDelta(world: WorldState, delta: Record<string, number>): void {
  if (!world.scenarioLedger || world.scenarioLedger.length === 0) return;
  for (const item of world.scenarioLedger) {
    const d = delta[item.id];
    if (typeof d !== 'number' || !Number.isFinite(d) || d === 0) continue;
    const min = item.min ?? 0;
    const max = item.max ?? 100;
    item.value = Math.round(safeClamp(item.value + d, min, max, item.value));
    refreshLedgerTone(item);
  }
}

function applyTickLedgerDrift(world: WorldState): void {
  if (!world.scenarioLedger || world.scenarioLedger.length === 0) return;
  const v = world.environment.vitals;
  const r = world.environment.rules;
  const flags = new Set(world.narrativeFlags || []);
  const delta: Record<string, number> = {};

  if (world.scenarioId === 'ming_silk_reform' || world.domainPackId === 'ming_fiscal_court') {
    if (flags.has('dike_breached')) {
      delta.grain_days = -2;
      delta.grain_reserve = -3;
      delta.court_alert = 3;
      delta.imperial_suspicion = 4;
      delta.war_fund = -2;
      delta.military_stipend = -3;
    } else if (flags.has('grain_loan_started') || flags.has('shen_saved_grain_deal')) {
      delta.grain_days = 1;
      delta.grain_reserve = 2;
      delta.silk_quota = 2;
    } else {
      delta.grain_days = -1;
      delta.grain_reserve = -1;
      delta.silk_quota = 1;
    }

    if (v.panic >= 68) {
      delta.war_fund = (delta.war_fund ?? 0) - 2;
      delta.military_stipend = (delta.military_stipend ?? 0) - 3;
      delta.court_alert = (delta.court_alert ?? 0) + 3;
      delta.imperial_suspicion = (delta.imperial_suspicion ?? 0) + 4;
      delta.silver_treasury = (delta.silver_treasury ?? 0) - 2;
    } else if (v.trust >= 54 && v.order >= 52) {
      delta.court_alert = (delta.court_alert ?? 0) - 1;
      delta.imperial_suspicion = (delta.imperial_suspicion ?? 0) - 2;
      delta.war_fund = (delta.war_fund ?? 0) + 1;
    }
  } else if (world.domainPackId === 'corporate_runway_labor') {
    delta.cash_runway = v.resources < 45 ? -1 : 0;
    delta.prod_stability = v.morale < 42 || v.panic > 65 ? -4 : v.trust >= 55 ? 2 : -1;
    delta.board_confidence = v.order >= 55 && v.panic <= 55 ? 2 : -3;
    delta.labor_compliance_risk =
      r.informationTransparency < 40 || v.trust < 42 ? 5 : v.trust >= 60 ? -3 : 1;
  } else if (world.domainPackId === 'pr_virality_optics') {
    const highBacklash = v.panic >= 60 || r.rumorVirality >= 72;
    delta.backlash_heat = highBacklash ? 5 : v.trust >= 55 ? -4 : 1;
    delta.public_credibility = v.trust >= 55 && r.informationTransparency >= 55 ? 3 : -4;
    delta.brand_retention = v.panic >= 68 || v.trust <= 36 ? -6 : v.trust >= 58 ? 1 : -2;
    delta.pr_warchest = r.orderEnforcement >= 68 ? -5 : -2;
  } else if (world.domainPackId === 'geopolitics_supply_chain') {
    delta.strategic_stockpile = v.resources < 50 ? -2 : -1;
    delta.corridor_capacity = v.order < 45 || v.panic > 64 ? -4 : 1;
    delta.alliance_cohesion = v.trust >= 54 ? 2 : -3;
    delta.escalation_index = v.panic >= 62 || r.orderEnforcement >= 72 ? 4 : -2;
  }

  applyLedgerDelta(world, delta);
}

function enforceWorldInvariants(world: WorldState): void {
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

  world.player.credibility = safeClamp(world.player.credibility, 0, 100, 66);

  for (const npc of world.npcs) {
    npc.emotions.fear = safeClamp(npc.emotions.fear, 0, 100, 35);
    npc.emotions.anger = safeClamp(npc.emotions.anger, 0, 100, 35);
    npc.emotions.hope = safeClamp(npc.emotions.hope, 0, 100, 50);
    npc.emotions.trust = safeClamp(npc.emotions.trust, 0, 100, 45);
    npc.emotions.stress = safeClamp(npc.emotions.stress, 0, 100, 45);
    for (const peerId of Object.keys(npc.relationships)) {
      npc.relationships[peerId] = safeClamp(npc.relationships[peerId], -100, 100, 0);
    }
  }
}

function processDueRipplesInMemory(world: WorldState): void {
  const pending = world.pendingRipples || [];
  if (pending.length === 0) return;

  const tick = world.environment.tick;
  const remaining = [];
  for (const ripple of pending) {
    if (ripple.triggerTick <= tick) {
      if (ripple.vitals) applyVitalDelta(world, ripple.vitals);
      if (ripple.ruleDelta) applyRuleDelta(world, ripple.ruleDelta);
      if (ripple.ledgerDelta) applyLedgerDelta(world, ripple.ledgerDelta);
      if (ripple.headline) world.environment.headline = ripple.headline;

      const ev: WorldEvent = {
        id: `ev_mc_rip_${tick}_${Math.floor(Math.random() * 1e6).toString(36)}`,
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'dilemma',
        title: ripple.title,
        description: ripple.description,
        actorIds: world.npcs.slice(0, 3).map((n) => n.id),
        impact: ripple.vitals || {},
        severity: 'high',
      };
      world.events.push(ev);
    } else {
      remaining.push(ripple);
    }
  }
  world.pendingRipples = remaining;
}

function selectDilemmaChoiceForPolicy(
  world: WorldState,
  dilemma: CrisisDilemma,
  preset: MonteCarloPolicyPreset,
  rng: () => number
): DilemmaChoice {
  const ownedClues = new Set((world.clues || []).map((c) => c.id));
  const eligible = dilemma.choices.filter(
    (c) => !c.requiredClueId || ownedClues.has(c.requiredClueId) || Boolean(c.fateCost)
  );
  const candidates = eligible.length > 0 ? eligible : dilemma.choices;

  const scored = candidates.map((choice) => {
    const v = choice.immediateEffects.vitals || {};
    const rd = choice.immediateEffects.ruleDelta || {};
    let affinity = 0;

    if (preset === 'transparent_relief') {
      affinity += (v.trust ?? 0) * 1.4 + (v.morale ?? 0) * 0.9 - (v.panic ?? 0) * 1.1;
      affinity += (rd.informationTransparency ?? 0) * 1.1 - (rd.rumorVirality ?? 0) * 0.5;
    } else if (preset === 'iron_crackdown') {
      affinity += (v.order ?? 0) * 1.5 + (rd.orderEnforcement ?? 0) * 1.2 - (rd.informationTransparency ?? 0) * 0.6;
      affinity -= (v.trust ?? 0) * 0.25;
    } else if (preset === 'backchannel_deal') {
      affinity += (v.resources ?? 0) * 1.4 + (v.order ?? 0) * 0.6 - (rd.rumorVirality ?? 0) * 0.7;
      if (choice.immediateEffects.ledgerDelta) {
        affinity += Object.values(choice.immediateEffects.ledgerDelta).reduce((a, b) => a + b, 0) * 0.5;
      }
    } else {
      // Baseline: genuinely stochastic exploration across viable choices
      affinity += ((v.order ?? 0) + (v.trust ?? 0) - (v.panic ?? 0)) * 0.2;
    }

    const noise = preset === 'baseline' ? randSigned(rng, 24) : randSigned(rng, 10);
    return { choice, score: affinity + noise };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].choice;
}

function applyDilemmaChoiceInMemory(world: WorldState, dilemma: CrisisDilemma, choice: DilemmaChoice): void {
  const tick = world.environment.tick;
  const fx = choice.immediateEffects;

  if (fx.vitals) applyVitalDelta(world, fx.vitals);
  if (fx.ruleDelta) applyRuleDelta(world, fx.ruleDelta);
  if (fx.ledgerDelta) applyLedgerDelta(world, fx.ledgerDelta);

  if (fx.npcMoodShift) {
    for (const shift of fx.npcMoodShift) {
      const npc = world.npcs.find((n) => n.id === shift.npcId);
      if (!npc) continue;
      if (shift.fear) npc.emotions.fear = safeClamp(npc.emotions.fear + shift.fear, 0, 100, npc.emotions.fear);
      if (shift.anger) npc.emotions.anger = safeClamp(npc.emotions.anger + shift.anger, 0, 100, npc.emotions.anger);
      if (shift.hope) npc.emotions.hope = safeClamp(npc.emotions.hope + shift.hope, 0, 100, npc.emotions.hope);
      if (shift.trust) npc.emotions.trust = safeClamp(npc.emotions.trust + shift.trust, 0, 100, npc.emotions.trust);
      if (shift.stress) npc.emotions.stress = safeClamp(npc.emotions.stress + shift.stress, 0, 100, npc.emotions.stress);
      if (shift.mood) npc.dominantMood = shift.mood;
    }
  }

  if (fx.relationshipDelta) {
    for (const rel of fx.relationshipDelta) {
      const fromNpc = world.npcs.find((n) => n.id === rel.fromNpcId);
      const toNpc = world.npcs.find((n) => n.id === rel.toNpcId);
      if (fromNpc) {
        fromNpc.relationships[rel.toNpcId] = safeClamp(
          (fromNpc.relationships[rel.toNpcId] ?? 0) + rel.delta,
          -100,
          100,
          0
        );
      }
      if (toNpc) {
        toNpc.relationships[rel.fromNpcId] = safeClamp(
          (toNpc.relationships[rel.fromNpcId] ?? 0) + Math.round(rel.delta * 0.65),
          -100,
          100,
          0
        );
      }
    }
  }

  if (fx.spawnRumor) {
    const seedActors = world.npcs
      .filter((n) => n.id === dilemma.speakerNpcId || (dilemma.zoneId && n.zoneId === dilemma.zoneId))
      .slice(0, 3);
    const carriers = seedActors.length > 0 ? seedActors : world.npcs.slice(0, 2);
    const rum = {
      id: `rum_mc_${tick}_${Math.floor(Math.random() * 1e6).toString(36)}`,
      title: fx.spawnRumor.title,
      content: fx.spawnRumor.content,
      originActorId: dilemma.speakerNpcId,
      originActorName: dilemma.speakerName,
      createdAtTick: tick,
      truthfulness: safeClamp(fx.spawnRumor.truthfulness, 0, 100, 50),
      virality: safeClamp(fx.spawnRumor.virality, 0, 100, 70),
      emotionalCharge: fx.spawnRumor.emotionalCharge,
      carrierIds: carriers.map((a) => a.id),
      believerIds: carriers.slice(0, 2).map((a) => a.id),
      mutationHistory: [],
    };
    world.rumors.unshift(rum);
    for (const a of carriers) {
      if (!a.knownRumorIds.includes(rum.id)) a.knownRumorIds.push(rum.id);
    }
  }

  if (fx.credibilityDelta) {
    world.player.credibility = safeClamp(
      world.player.credibility + fx.credibilityDelta,
      0,
      100,
      world.player.credibility
    );
  }

  if (fx.narrativeFlags && fx.narrativeFlags.length > 0) {
    if (!world.narrativeFlags) world.narrativeFlags = [];
    for (const flag of fx.narrativeFlags) {
      if (flag && !world.narrativeFlags.includes(flag)) {
        world.narrativeFlags.push(flag);
      }
    }
  }

  if (choice.delayedRipple) {
    if (!world.pendingRipples) world.pendingRipples = [];
    world.pendingRipples.push({
      id: `rip_mc_${tick}_${Math.floor(Math.random() * 1e6).toString(36)}`,
      sourceDilemmaTitle: dilemma.title,
      triggerTick: tick + Math.max(1, choice.delayedRipple.delayTicks),
      title: choice.delayedRipple.title,
      description: choice.delayedRipple.description,
      vitals: choice.delayedRipple.vitals,
      ruleDelta: choice.delayedRipple.ruleDelta,
      ledgerDelta: choice.delayedRipple.ledgerDelta,
      headline: choice.delayedRipple.headline,
    });
  }

  if (!world.resolvedDilemmas) world.resolvedDilemmas = [];
  world.resolvedDilemmas.push({
    dilemmaId: dilemma.id,
    title: dilemma.title,
    choiceId: choice.id,
    choiceLabel: choice.label,
    tick,
    outcomeSummary: fx.outcomeNarrative,
  });

  world.activeDilemma = null;
  world.environment.headline = fx.outcomeHeadline;

  const ev: WorldEvent = {
    id: `ev_mc_dil_${tick}_${Math.floor(Math.random() * 1e6).toString(36)}`,
    tick,
    clockLabel: world.environment.clockLabel,
    kind: 'dilemma',
    title: `预演拍板：${choice.stanceTag} · ${choice.label.slice(0, 22)}`,
    description: fx.outcomeNarrative,
    zoneId: dilemma.zoneId,
    actorIds: [dilemma.speakerNpcId],
    impact: fx.vitals || {},
    severity: 'high',
  };
  world.events.push(ev);
  LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
}

/**
 * Applies policy preset adjustments + seeded initial stochastic perturbations so
 * each Monte Carlo sample explores a distinct, physically plausible micro-trajectory.
 */
function applyPolicyAndSeedPerturbation(
  world: WorldState,
  preset: MonteCarloPolicyPreset,
  rng: () => number,
  actionsApplied: string[]
): void {
  // 1. Policy preset deterministic baseline shift
  if (preset === 'transparent_relief') {
    applyRuleDelta(world, {
      informationTransparency: 22,
      rumorVirality: -10,
      resourceScarcity: -6,
    });
    applyVitalDelta(world, {
      trust: 8,
      panic: -6,
      morale: 5,
    });
    applyLedgerDelta(world, {
      grain_days: 3,
      grain_reserve: 4,
      public_credibility: 8,
      brand_retention: 4,
      strategic_stockpile: 3,
      court_alert: -4,
      imperial_suspicion: -4,
      backlash_heat: -6,
      labor_compliance_risk: -6,
    });
    actionsApplied.push('策略注入：信息透明度+22、信任+8、恐慌-6');
  } else if (preset === 'iron_crackdown') {
    applyRuleDelta(world, {
      orderEnforcement: 24,
      informationTransparency: -18,
      rumorVirality: 6,
    });
    applyVitalDelta(world, {
      order: 10,
      panic: 8,
      trust: -10,
      morale: -8,
    });
    applyLedgerDelta(world, {
      silk_quota: 4,
      cash_runway: 2,
      backlash_heat: 10,
      labor_compliance_risk: 12,
      escalation_index: 8,
      public_credibility: -8,
      court_alert: -3,
    });
    actionsApplied.push('策略注入：秩序强控+24、透明度-18、秩序+10、恐慌+8');
  } else if (preset === 'backchannel_deal') {
    const mixedTrustShift = Math.round(randRange(rng, -6, 4));
    const mixedOrderShift = Math.round(randRange(rng, 2, 8));
    applyRuleDelta(world, {
      rumorVirality: -10,
      informationTransparency: -8,
      resourceScarcity: -8,
    });
    applyVitalDelta(world, {
      resources: 10,
      order: mixedOrderShift,
      trust: mixedTrustShift,
      panic: -3,
    });
    applyLedgerDelta(world, {
      silver_treasury: 6,
      cash_runway: 3,
      board_confidence: 6,
      pr_warchest: 8,
      corridor_capacity: 6,
      war_fund: 5,
      grain_days: 2,
    });
    actionsApplied.push(
      `策略注入：资源+10、谣言烈度-10、暗线筹码重排（秩序${mixedOrderShift >= 0 ? '+' : ''}${mixedOrderShift}/信任${mixedTrustShift >= 0 ? '+' : ''}${mixedTrustShift}）`
    );
  } else {
    actionsApplied.push('策略注入：保持当前规则基线 + 自然随机扰动');
  }

  // 2. Seeded macro volatility sample (captures real-world tail shocks across runs)
  const macroShockBias = randSigned(rng, 1); // -1 (calm tail) .. +1 (storm tail)
  applyVitalDelta(world, {
    panic: Math.round(macroShockBias * 8 + randSigned(rng, 4)),
    trust: Math.round(-macroShockBias * 6 + randSigned(rng, 4)),
    order: Math.round(-macroShockBias * 5 + randSigned(rng, 4)),
    resources: Math.round(-macroShockBias * 4 + randSigned(rng, 4)),
    morale: Math.round(-macroShockBias * 5 + randSigned(rng, 4)),
  });

  // 3. Seeded jitter on zone tension & rumor heat
  for (const zone of world.zones) {
    zone.tension = safeClamp(
      Math.round(zone.tension + macroShockBias * 8 + randSigned(rng, 10)),
      0,
      100,
      zone.tension
    );
    zone.rumorHeat = safeClamp(
      Math.round(zone.rumorHeat + macroShockBias * 8 + randSigned(rng, 10)),
      0,
      100,
      zone.rumorHeat
    );
  }

  // 4. Seeded jitter on rumor virality
  for (const rumor of world.rumors) {
    rumor.virality = safeClamp(
      Math.round(rumor.virality + macroShockBias * 6 + randSigned(rng, 9)),
      5,
      100,
      rumor.virality
    );
  }

  // 5. Seeded jitter on NPC stress, anger, fear & trust
  for (const npc of world.npcs) {
    const presetStressBias =
      preset === 'iron_crackdown' ? 7 : preset === 'transparent_relief' ? -6 : preset === 'backchannel_deal' ? -1 : 0;
    const presetTrustBias =
      preset === 'transparent_relief' ? 6 : preset === 'iron_crackdown' ? -7 : preset === 'backchannel_deal' ? -2 : 0;

    npc.emotions.stress = safeClamp(
      Math.round(npc.emotions.stress + presetStressBias + macroShockBias * 7 + randSigned(rng, 11)),
      0,
      100,
      npc.emotions.stress
    );
    npc.emotions.anger = safeClamp(
      Math.round(npc.emotions.anger + (preset === 'iron_crackdown' ? 6 : 0) + macroShockBias * 5 + randSigned(rng, 10)),
      0,
      100,
      npc.emotions.anger
    );
    npc.emotions.fear = safeClamp(
      Math.round(npc.emotions.fear + macroShockBias * 6 + randSigned(rng, 10)),
      0,
      100,
      npc.emotions.fear
    );
    npc.emotions.trust = safeClamp(
      Math.round(npc.emotions.trust + presetTrustBias - macroShockBias * 5 + randSigned(rng, 9)),
      0,
      100,
      npc.emotions.trust
    );
  }

  enforceWorldInvariants(world);
}

/**
 * Per-tick stochastic exogenous micro-shock so trajectories genuinely branch into
 * distinct survival, collapse, and chaos regimes rather than converging monotonically.
 */
function applyPerTickSeededMicroShock(
  world: WorldState,
  preset: MonteCarloPolicyPreset,
  rng: () => number,
  actionsApplied: string[]
): string | undefined {
  const roll = rng();
  const v = world.environment.vitals;
  const r = world.environment.rules;

  // Iron crackdown raises underground backlash odds; transparent relief softens rumor spikes
  const flareThreshold =
    preset === 'iron_crackdown' ? 0.34 : preset === 'transparent_relief' ? 0.16 : preset === 'backchannel_deal' ? 0.24 : 0.26;
  const reliefThreshold =
    preset === 'transparent_relief' ? 0.72 : preset === 'backchannel_deal' ? 0.78 : preset === 'iron_crackdown' ? 0.88 : 0.82;

  if (roll < flareThreshold) {
    const severity = Math.round(randRange(rng, 4, 11));
    const shockType = rng();
    if (shockType < 0.45) {
      applyVitalDelta(world, { panic: severity, trust: -Math.round(severity * 0.75) });
      const targetNpc = world.npcs[Math.floor(rng() * world.npcs.length)];
      if (targetNpc) {
        targetNpc.emotions.stress = safeClamp(targetNpc.emotions.stress + severity + 4, 0, 100, 60);
        targetNpc.emotions.anger = safeClamp(targetNpc.emotions.anger + severity, 0, 100, 50);
      }
      const note = `第${world.environment.tick}幕突现地下流言反噬（恐慌+${severity}）`;
      if (actionsApplied.length < 6) actionsApplied.push(note);
      return note;
    } else if (shockType < 0.8) {
      applyVitalDelta(world, { resources: -severity, morale: -Math.round(severity * 0.7), panic: Math.round(severity * 0.6) });
      if (world.scenarioLedger && world.scenarioLedger.length > 0) {
        const firstNonInverted = world.scenarioLedger.find((l) => !l.invertTone) || world.scenarioLedger[0];
        applyLedgerDelta(world, { [firstNonInverted.id]: firstNonInverted.invertTone ? 4 : -3 });
      }
      const note = `第${world.environment.tick}幕遭遇突发资源挤兑（资源-${severity}）`;
      if (actionsApplied.length < 6) actionsApplied.push(note);
      return note;
    } else {
      applyVitalDelta(world, { order: -severity, trust: -Math.round(severity * 0.6), panic: Math.round(severity * 0.8) });
      const note = `第${world.environment.tick}幕派系失控摩擦升级（秩序-${severity}）`;
      if (actionsApplied.length < 6) actionsApplied.push(note);
      return note;
    }
  } else if (roll > reliefThreshold && r.informationTransparency >= 42 && v.panic < 82) {
    const gain = Math.round(randRange(rng, 3, 7));
    applyVitalDelta(world, { trust: gain, panic: -gain, morale: Math.round(gain * 0.6) });
    const note = `第${world.environment.tick}幕中间派斡旋见效（信任+${gain}）`;
    if (actionsApplied.length < 6) actionsApplied.push(note);
    return undefined;
  }

  return undefined;
}

function computeHorizonTicks(baseWorld: WorldState, maxHorizonTicks?: number): number {
  const cap = Math.max(3, Math.min(14, Math.floor(maxHorizonTicks ?? 10)));
  const remaining = baseWorld.environment.maxTicks - baseWorld.environment.tick;
  if (remaining > 0) {
    return Math.min(remaining, cap);
  }
  // If user launches stress test after reaching maxTicks (e.g. from EndingCodexModal),
  // simulate a fresh counterfactual extension horizon so results remain rich & playable.
  return Math.min(6, cap);
}

async function executeSeededRollout(params: {
  baseWorld: WorldState;
  runIndex: number;
  seed: number;
  policyPreset: MonteCarloPolicyPreset;
  horizonTicks: number;
  stopAtRescueTick?: boolean;
}): Promise<RolloutTrace> {
  const { baseWorld, runIndex, seed, policyPreset, horizonTicks, stopAtRescueTick } = params;
  const rng = createSeededRng(seed);
  const actionsApplied: string[] = [];

  const simWorld = deepClone(baseWorld);
  simWorld.cognitionMode = 'local';
  simWorld.status = 'paused';
  simWorld.ending = null;
  simWorld.latestReport = undefined;

  if (simWorld.environment.tick >= simWorld.environment.maxTicks) {
    simWorld.environment.maxTicks = simWorld.environment.tick + horizonTicks;
  }

  const targetFinalTick = Math.min(
    simWorld.environment.maxTicks,
    simWorld.environment.tick + horizonTicks
  );
  const targetRescueTick = Math.max(
    simWorld.environment.tick + 1,
    targetFinalTick - 2
  );

  // Isolated CognitiveCore with local-only provider shim
  const localProvider = createLocalOnlyProviderShim();
  const core = new CognitiveCore(localProvider);

  const initialBreakingPointIds = new Set(
    simWorld.npcs.filter((n) => n.breakingPointTriggered).map((n) => n.id)
  );
  const runBreakingPointIds = new Set<string>();
  let collapseTrigger: string | undefined;

  // Apply policy preset + seeded perturbations
  applyPolicyAndSeedPerturbation(simWorld, policyPreset, rng, actionsApplied);

  // Resolve any already-open dilemma before stepping
  if (simWorld.activeDilemma) {
    const chosen = selectDilemmaChoiceForPolicy(simWorld, simWorld.activeDilemma, policyPreset, rng);
    const dilTitle = simWorld.activeDilemma.title;
    applyDilemmaChoiceInMemory(simWorld, simWorld.activeDilemma, chosen);
    actionsApplied.push(`拍板「${dilTitle.slice(0, 12)}」→ ${chosen.stanceTag}`);
  }

  let rescueSnapshot: WorldState = deepClone(simWorld);
  let capturedRescue = false;
  let peakCrisisScore = -1;

  const stepsToRun = stopAtRescueTick
    ? Math.max(1, targetRescueTick - simWorld.environment.tick)
    : Math.max(1, targetFinalTick - simWorld.environment.tick);

  await withSeededRandom(rng, async () => {
    for (let step = 0; step < stepsToRun; step += 1) {
      if (simWorld.environment.tick >= simWorld.environment.maxTicks) break;

      const prevEventCount = simWorld.events.length;
      await core.advanceTick(simWorld);
      processDueRipplesInMemory(simWorld);
      applyTickLedgerDrift(simWorld);

      const shockNote = applyPerTickSeededMicroShock(simWorld, policyPreset, rng, actionsApplied);
      enforceWorldInvariants(simWorld);

      // Track newly triggered breaking points in this sample
      const newEvents = simWorld.events.slice(prevEventCount);
      for (const npc of simWorld.npcs) {
        if (npc.breakingPointTriggered && !initialBreakingPointIds.has(npc.id) && !runBreakingPointIds.has(npc.id)) {
          runBreakingPointIds.add(npc.id);
          if (!collapseTrigger) {
            collapseTrigger = `${npc.name}破防触发「${npc.breakingPointLabel || '临界反水'}」`;
          }
        }
      }
      if (!collapseTrigger) {
        const bpEv = newEvents.find((e) => e.kind === 'breaking_point' || e.severity === 'critical');
        if (bpEv) {
          collapseTrigger = bpEv.title.slice(0, 38);
        } else if (shockNote && simWorld.environment.vitals.panic >= 68) {
          collapseTrigger = shockNote;
        }
      }

      // Deterministic auto-resolution of triggered Crisis Dilemma
      if (!simWorld.activeDilemma && simWorld.environment.tick < simWorld.environment.maxTicks) {
        const triggered = pickNextDilemma(simWorld);
        if (triggered) {
          simWorld.activeDilemma = triggered;
          const chosen = selectDilemmaChoiceForPolicy(simWorld, triggered, policyPreset, rng);
          applyDilemmaChoiceInMemory(simWorld, triggered, chosen);
          actionsApplied.push(`第${simWorld.environment.tick}幕拍板「${triggered.title.slice(0, 10)}」→ ${chosen.stanceTag}`);
          enforceWorldInvariants(simWorld);
        }
      }

      // Track rescue snapshot (prefer 2 ticks before end, or peak crisis moment right before total meltdown)
      const v = simWorld.environment.vitals;
      const crisisSeverity = v.panic * 1.2 + (100 - v.trust) * 0.8 + (100 - v.order) * 0.7 + runBreakingPointIds.size * 15;
      if (simWorld.environment.tick === targetRescueTick) {
        rescueSnapshot = deepClone(simWorld);
        capturedRescue = true;
      } else if (!capturedRescue && crisisSeverity > peakCrisisScore) {
        peakCrisisScore = crisisSeverity;
        rescueSnapshot = deepClone(simWorld);
      }

      // Early catastrophic collapse check
      const catastrophic =
        simWorld.environment.tick >= Math.min(16, baseWorld.environment.tick + 4) &&
        ((v.order <= 10 && v.panic >= 92) || v.resources <= 5);
      if (catastrophic) {
        if (!collapseTrigger) {
          collapseTrigger =
            v.resources <= 5
              ? `第${simWorld.environment.tick}幕资源彻底见底引发系统崩盘`
              : `第${simWorld.environment.tick}幕恐慌飙升至 ${Math.round(v.panic)}、秩序失守`;
        }
        break;
      }
    }
  });

  if (simWorld.activeMission) {
    simWorld.activeMission = evaluateMissionProgress(simWorld, simWorld.activeMission);
  }
  const endingRecord = evaluateWorldEnding(simWorld);
  const finalVitals: WorldVitals = {
    order: Math.round(simWorld.environment.vitals.order),
    trust: Math.round(simWorld.environment.vitals.trust),
    resources: Math.round(simWorld.environment.vitals.resources),
    panic: Math.round(simWorld.environment.vitals.panic),
    morale: Math.round(simWorld.environment.vitals.morale),
  };

  // Identify defectors / breaking-point NPCs (those who hit breaking point or whose stress>=82 & trust<=28)
  const playedNpcId = simWorld.playerPersona?.mode === 'role' ? simWorld.playerPersona.npcId : undefined;
  const defectorNpcIds = simWorld.npcs
    .filter(
      (n) =>
        n.id !== playedNpcId &&
        (runBreakingPointIds.has(n.id) ||
          n.breakingPointTriggered ||
          (n.emotions.stress >= 82 && n.emotions.trust <= 30))
    )
    .map((n) => n.id);

  // Classify run into mutually exclusive outcome buckets (sums cleanly to 100% on stacked bar)
  const rank = endingRecord.ending.rank;
  const category = endingRecord.ending.category;
  const totalBreakingPoints = runBreakingPointIds.size;

  let collapseBucket: 'survival' | 'collapse' | 'chaos';
  if (rank === 'CHAOS' || (totalBreakingPoints >= 3 && rank !== 'S' && rank !== 'A' && finalVitals.panic >= 60)) {
    collapseBucket = 'chaos';
  } else if (
    rank === 'C' ||
    category === 'tragedy' ||
    (finalVitals.panic >= 72 && rank !== 'S') ||
    (finalVitals.trust < 30 && rank !== 'S') ||
    finalVitals.resources <= 20
  ) {
    collapseBucket = 'collapse';
  } else {
    collapseBucket = 'survival';
  }

  if (!collapseTrigger && collapseBucket !== 'survival') {
    if (finalVitals.panic >= 72) {
      collapseTrigger = `终局恐慌冲破红线（${finalVitals.panic}）引爆群体踩踏`;
    } else if (finalVitals.trust < 30) {
      collapseTrigger = `公信力跌穿冰点（信任 ${finalVitals.trust}）导致全线反水`;
    } else if (finalVitals.resources <= 26) {
      collapseTrigger = `硬资源库存见底（资源 ${finalVitals.resources}）触发硬着陆`;
    } else {
      collapseTrigger = `触发「${endingRecord.ending.title}」失控分支`;
    }
  }

  const finalLedger =
    simWorld.scenarioLedger && simWorld.scenarioLedger.length > 0
      ? simWorld.scenarioLedger.map((item) => ({
          id: item.id,
          label: item.label,
          value: Math.round(item.value),
          unit: item.unit,
        }))
      : undefined;

  const sample: MonteCarloRunSample = {
    runIndex,
    seed,
    finalTick: simWorld.environment.tick,
    endingId: endingRecord.ending.id,
    endingTitle: endingRecord.ending.title,
    endingRank: rank,
    score: Math.round(endingRecord.score),
    finalVitals,
    finalLedger,
    defectorNpcIds,
    headline: simWorld.environment.headline,
    collapseTrigger,
    actionsApplied: actionsApplied.slice(0, 6),
  };

  return {
    sample,
    finalWorld: simWorld,
    rescueSnapshot,
    breakingPointNpcIds: runBreakingPointIds,
    collapseBucket,
  };
}

function rankWeight(rank: EndingRank): number {
  switch (rank) {
    case 'S':
      return 5;
    case 'A':
      return 4;
    case 'B':
      return 3;
    case 'C':
      return 2;
    case 'CHAOS':
    default:
      return 1;
  }
}

function buildExecutiveVerdict(params: {
  policyLabel: string;
  runCount: number;
  survivalRate: number;
  collapseRate: number;
  chaosRate: number;
  avgFinalVitals: WorldVitals;
  topRiskNpc?: MonteCarloReport['topRiskNpcs'][number];
  worstRun: MonteCarloRunSample;
  avgFinalLedger?: MonteCarloReport['avgFinalLedger'];
  policyPreset: MonteCarloPolicyPreset;
}): string {
  const {
    policyLabel,
    runCount,
    survivalRate,
    collapseRate,
    chaosRate,
    avgFinalVitals,
    topRiskNpc,
    worstRun,
    avgFinalLedger,
    policyPreset,
  } = params;

  const dangerTotal = collapseRate + chaosRate;
  const riskNpcClause = topRiskNpc
    ? `最高危引爆点是【${topRiskNpc.npcName}（${topRiskNpc.role}）】（破防/倒戈概率 ${topRiskNpc.breakingPointRate}%，终局均压 ${topRiskNpc.avgEndStress}）。`
    : '';
  const ledgerClause =
    avgFinalLedger && avgFinalLedger.length > 0
      ? `硬账本均值：${avgFinalLedger
          .slice(0, 3)
          .map((l) => `${l.label} ${l.avgValue}${l.unit}`)
          .join(' / ')}。`
      : '';

  if (dangerTotal >= 60) {
    const advice =
      policyPreset === 'iron_crackdown'
        ? '高压封控正在制造剧烈地下反弹，建议立刻切回「全面透明安抚」或提前稳住高危人物，避免全线踩踏。'
        : '当前局势已处高危雪崩边缘，建议立刻点下方按钮钻入最惨崩盘世界线，优先拆弹高危人物并压低恐慌。';
    return `【高危红灯】在「${policyLabel}」${runCount} 路平行推演中，崩盘与失控混沌合计高达 ${dangerTotal}%（稳态存活仅 ${survivalRate}%，均值恐慌 ${avgFinalVitals.panic}/信任 ${avgFinalVitals.trust}）。${riskNpcClause}${ledgerClause}最惨分支（#${worstRun.runIndex + 1}）因「${worstRun.collapseTrigger || worstRun.endingTitle}」收场；${advice}`;
  }

  if (dangerTotal >= 30) {
    return `【脆弱平衡】「${policyLabel}」${runCount} 路推演呈现明显分化：稳态存活 ${survivalRate}%，但仍有 ${collapseRate}% 陷入危局崩盘、${chaosRate}% 滑向失控混沌。${riskNpcClause}${ledgerClause}一旦关键抉择或流言发酵失守，局势极易复现 #${worstRun.runIndex + 1} 号线的「${worstRun.endingTitle}」，建议提前针对高危人物布防。`;
  }

  return `【韧性可控】「${policyLabel}」在 ${runCount} 路平行推演中表现稳健：稳态存活率达 ${survivalRate}%（平均信任 ${avgFinalVitals.trust}、秩序 ${avgFinalVitals.order}、恐慌 ${avgFinalVitals.panic}），仅 ${dangerTotal}% 尾部样本出现险情。${riskNpcClause}${ledgerClause}如需测试极限反脆弱，可对比切换「高压铁腕封控」或直接潜入最差尾部分支 #${worstRun.runIndex + 1} 复盘救场。`;
}

/**
 * #3 Monte Carlo Pre-Mortem Stress-Test Engine
 *
 * Clones the live WorldState and executes 6..24 deterministic local parallel rollouts
 * in <1.5s to quantify survival/collapse/chaos odds, top risk NPCs, ending distribution,
 * and best/worst trajectories.
 */
export async function runMonteCarloStressTest(
  world: WorldState,
  opts?: MonteCarloOptions
): Promise<MonteCarloReport> {
  const startedAt = Date.now();
  const runCount = Math.max(6, Math.min(24, Math.floor(opts?.runCount ?? 16)));
  const policyPreset: MonteCarloPolicyPreset =
    opts?.policyPreset && opts.policyPreset in MONTE_CARLO_POLICY_META
      ? opts.policyPreset
      : 'baseline';
  const policyLabel = MONTE_CARLO_POLICY_META[policyPreset].label;
  const horizonTicks = computeHorizonTicks(world, opts?.maxHorizonTicks);

  const traces: RolloutTrace[] = [];

  for (let i = 0; i < runCount; i += 1) {
    const seed = 1000 + i * 97 + world.environment.tick * 13;
    const trace = await executeSeededRollout({
      baseWorld: world,
      runIndex: i,
      seed,
      policyPreset,
      horizonTicks,
    });
    traces.push(trace);
  }

  const samples = traces.map((t) => t.sample);

  // Mutually exclusive survival / collapse / chaos rates summing cleanly to 100%
  const chaosCount = traces.filter((t) => t.collapseBucket === 'chaos').length;
  const collapseCount = traces.filter((t) => t.collapseBucket === 'collapse').length;
  const chaosRate = Math.round((chaosCount / runCount) * 100);
  const collapseRate = Math.round((collapseCount / runCount) * 100);
  const survivalRate = Math.max(0, 100 - chaosRate - collapseRate);

  const avgScore = Math.round(samples.reduce((sum, s) => sum + s.score, 0) / runCount);
  const avgFinalVitals: WorldVitals = {
    order: Math.round(samples.reduce((sum, s) => sum + s.finalVitals.order, 0) / runCount),
    trust: Math.round(samples.reduce((sum, s) => sum + s.finalVitals.trust, 0) / runCount),
    resources: Math.round(samples.reduce((sum, s) => sum + s.finalVitals.resources, 0) / runCount),
    panic: Math.round(samples.reduce((sum, s) => sum + s.finalVitals.panic, 0) / runCount),
    morale: Math.round(samples.reduce((sum, s) => sum + s.finalVitals.morale, 0) / runCount),
  };

  // Average final hard ledger (if scenario has a ledger)
  let avgFinalLedger: MonteCarloReport['avgFinalLedger'];
  if (world.scenarioLedger && world.scenarioLedger.length > 0) {
    avgFinalLedger = world.scenarioLedger.map((baseItem) => {
      let total = 0;
      let count = 0;
      for (const s of samples) {
        const hit = s.finalLedger?.find((l) => l.id === baseItem.id);
        if (hit) {
          total += hit.value;
          count += 1;
        }
      }
      return {
        id: baseItem.id,
        label: baseItem.label,
        avgValue: count > 0 ? Math.round((total / count) * 10) / 10 : baseItem.value,
        unit: baseItem.unit,
      };
    });
  }

  // Ending distribution
  const endingMap = new Map<
    string,
    { endingId: string; title: string; rank: EndingRank; count: number }
  >();
  for (const s of samples) {
    const existing = endingMap.get(s.endingId);
    if (existing) {
      existing.count += 1;
    } else {
      endingMap.set(s.endingId, {
        endingId: s.endingId,
        title: s.endingTitle,
        rank: s.endingRank,
        count: 1,
      });
    }
  }
  const endingDistribution = Array.from(endingMap.values())
    .sort((a, b) => b.count - a.count || rankWeight(b.rank) - rankWeight(a.rank))
    .map((e) => ({
      ...e,
      percent: Math.round((e.count / runCount) * 100),
    }));

  // Top Risk NPCs (breaking-point / defection rate + avg end stress + avg end trust)
  const playedNpcId = world.playerPersona?.mode === 'role' ? world.playerPersona.npcId : undefined;
  const npcAgg = new Map<
    string,
    { npc: NpcAgent; riskHits: number; totalStress: number; totalTrust: number; count: number }
  >();

  for (const baseNpc of world.npcs) {
    if (playedNpcId && baseNpc.id === playedNpcId) continue;
    npcAgg.set(baseNpc.id, { npc: baseNpc, riskHits: 0, totalStress: 0, totalTrust: 0, count: 0 });
  }

  for (const trace of traces) {
    const defectorSet = new Set(trace.sample.defectorNpcIds);
    for (const npc of trace.finalWorld.npcs) {
      const bucket = npcAgg.get(npc.id);
      if (!bucket) continue;
      bucket.count += 1;
      bucket.totalStress += npc.emotions.stress;
      bucket.totalTrust += npc.emotions.trust;
      if (defectorSet.has(npc.id) || trace.breakingPointNpcIds.has(npc.id)) {
        bucket.riskHits += 1;
      }
    }
  }

  const topRiskNpcs = Array.from(npcAgg.values())
    .map(({ npc, riskHits, totalStress, totalTrust, count }) => {
      const denom = Math.max(1, count);
      return {
        npcId: npc.id,
        npcName: npc.name,
        role: npc.role,
        breakingPointRate: Math.round((riskHits / denom) * 100),
        avgEndStress: Math.round(totalStress / denom),
        avgEndTrust: Math.round(totalTrust / denom),
      };
    })
    .sort(
      (a, b) =>
        b.breakingPointRate * 1.3 + b.avgEndStress - (a.breakingPointRate * 1.3 + a.avgEndStress)
    )
    .slice(0, 6);

  // Best & Worst run selection
  const rankedByPerformance = [...samples].sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    if (rankWeight(a.endingRank) !== rankWeight(b.endingRank)) {
      return rankWeight(a.endingRank) - rankWeight(b.endingRank);
    }
    return b.finalVitals.panic - a.finalVitals.panic;
  });

  const worstRun = rankedByPerformance[0];
  const bestRun = rankedByPerformance[rankedByPerformance.length - 1];

  const executiveVerdict = buildExecutiveVerdict({
    policyLabel,
    runCount,
    survivalRate,
    collapseRate,
    chaosRate,
    avgFinalVitals,
    topRiskNpc: topRiskNpcs[0],
    worstRun,
    avgFinalLedger,
    policyPreset,
  });

  return {
    worldId: world.worldId,
    baseTick: world.environment.tick,
    runCount,
    policyPreset,
    policyLabel,
    elapsedMs: Math.max(1, Date.now() - startedAt),
    survivalRate,
    collapseRate,
    chaosRate,
    avgScore,
    avgFinalVitals,
    avgFinalLedger,
    endingDistribution,
    topRiskNpcs,
    worstRun,
    bestRun,
    samples,
    executiveVerdict,
  };
}

/**
 * Replays an exact Monte Carlo sample `(seed, policyPreset)` up to 2 ticks BEFORE the end
 * (or peak crisis point right before terminal meltdown), then registers it into the live
 * SimulationEngine as a playable rescue branch via `engine.registerForkedWorldState(...)`!
 */
export async function reproduceAndForkStressRun(
  engine: SimulationEngine,
  worldId: string,
  seed: number,
  policyPreset: MonteCarloPolicyPreset,
  label?: string,
  maxHorizonTicks?: number
): Promise<WorldState> {
  const baseWorld = engine.getWorld(worldId);
  if (!baseWorld) {
    throw new Error(`World ${worldId} not found`);
  }

  const validPreset: MonteCarloPolicyPreset =
    policyPreset && policyPreset in MONTE_CARLO_POLICY_META ? policyPreset : 'baseline';
  const presetMeta = MONTE_CARLO_POLICY_META[validPreset];
  const horizonTicks = computeHorizonTicks(baseWorld, maxHorizonTicks);

  const trace = await executeSeededRollout({
    baseWorld,
    runIndex: 0,
    seed: Math.floor(Number(seed) || 1000),
    policyPreset: validPreset,
    horizonTicks,
    stopAtRescueTick: true,
  });

  const rescueState = deepClone(trace.rescueSnapshot);
  // Restore user's original cognitionMode so live rescue uses their configured LLM/hybrid engine!
  rescueState.cognitionMode = baseWorld.cognitionMode;
  rescueState.status = 'paused';
  rescueState.ending = null;
  rescueState.latestReport = undefined;
  rescueState.activeDilemma = null;
  // Guarantee at least 4 ticks of rescue runway from the jump-in crisis tick!
  rescueState.environment.maxTicks = Math.max(
    rescueState.environment.maxTicks,
    rescueState.environment.tick + 4
  );

  const branchLabel =
    label?.trim() || `救火分支 · 压测#${Math.floor(Number(seed) || 1000)} (${presetMeta.shortTag})`;
  const reason = `从蒙特卡洛压力测试（策略：${presetMeta.label}，种子 #${Math.floor(Number(seed) || 1000)}）切入第 ${rescueState.environment.tick} 幕危局前夕（恐慌 ${Math.round(rescueState.environment.vitals.panic)} · 信任 ${Math.round(rescueState.environment.vitals.trust)}）`;

  rescueState.environment.headline = `【压测救火切入】已潜入第 ${rescueState.environment.tick} 幕危机临界点（${presetMeta.shortTag}）——距终局尚余 ${Math.max(1, rescueState.environment.maxTicks - rescueState.environment.tick)} 幕！`;

  return engine.registerForkedWorldState(worldId, rescueState, branchLabel, reason);
}
