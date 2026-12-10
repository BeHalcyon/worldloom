import type {
  ClueItem,
  CognitionMode,
  ConfrontationScene,
  CrisisDilemma,
  EvidenceConfrontationResponse,
  FateBudgetState,
  InterventionPayload,
  PlayMode,
  ScenarioTemplate,
  SimulationReport,
  UnlockedEndingRecord,
  Vec2,
  WorldEvent,
  WorldState,
  WorldlineBranchMeta,
  WorldlineDiffReport,
} from '@worldloom/shared';
import { LocalTemporalGraphRAG } from '../graph/graphRag.js';
import type { ProviderManager } from '../llm/providerManager.js';
import { getCluesForScenario, pickNextDilemma } from '../scenarios/dilemmas.js';
import { hydrateCharacterDepth } from '../scenarios/characterDepth.js';
import {
  ENDING_CATALOG,
  buildMissionsForScenario,
  evaluateMissionProgress,
  evaluateWorldEnding,
} from '../scenarios/endings.js';
import { WorldStore } from '../storage/store.js';
import { CognitiveCore, formatClockLabel, type ThoughtStreamCallback } from './cognitiveCore.js';
import { SpatialEngine } from './spatialEngine.js';

function safeClamp(v: number, min: number, max: number, fallback = min): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function deepClone<T>(obj: T): T {
  return structuredClone(obj);
}

const BRANCH_GREEK = ['α', 'β', 'γ', 'δ', 'ε', 'ζ', 'η', 'θ'];

interface ManagedWorld {
  active: WorldState;
  /** Full frozen/live snapshots for every branch in this world */
  branchSnapshots: Map<string, WorldState>;
  timer: ReturnType<typeof setTimeout> | null;
  tickInProgress: boolean;
}

export interface SimulationCallbacks {
  onWorldUpdate: (world: WorldState, kind: 'world_state' | 'tick_delta') => void;
  onThoughtStream: ThoughtStreamCallback;
  onNotification: (
    worldId: string,
    payload: { level: 'info' | 'warn' | 'crisis' | 'success'; title: string; message: string }
  ) => void;
  onDilemmaTriggered?: (worldId: string, dilemma: CrisisDilemma) => void;
  onConfrontationEvent?: (worldId: string, scene: ConfrontationScene) => void;
  onEndingUnlocked?: (worldId: string, record: UnlockedEndingRecord) => void;
}

/**
 * SimulationEngine
 *
 * Runs an in-process deterministic state machine with real-time WebSocket frame streaming,
 * live player/god interventions, branching Crisis Dilemmas, Mission Objectives,
 * Fate Points tactical budgeting, Clue & Evidence Confrontations, Multi-Ending Codex,
 * and Multiverse Worldline branching.
 */
export class SimulationEngine {
  private worlds = new Map<string, ManagedWorld>();
  private readonly core: CognitiveCore;
  private readonly store: WorldStore;

  constructor(
    private readonly providerManager: ProviderManager,
    private readonly callbacks: SimulationCallbacks
  ) {
    this.core = new CognitiveCore(providerManager);
    this.store = new WorldStore();
  }

  public createWorldFromScenario(scenario: ScenarioTemplate): WorldState {
    const worldId = `w_${scenario.id}_${Date.now().toString(36)}`;
    const branchId = 'branch_alpha';
    const clockLabel = formatClockLabel(1, scenario.startHour);

    const clonedZones = deepClone(scenario.zones);
    const clonedNpcs = deepClone(scenario.npcs);
    const clonedRumors = deepClone(scenario.initialRumors);
    const clonedFactions = deepClone(scenario.factions);
    const clonedFateCards = deepClone(scenario.fateCards).map((c) => ({
      ...c,
      fateCost: c.fateCost ?? 2,
    }));

    const startZone = clonedZones[0];
    const initialEvents: WorldEvent[] = [
      {
        id: `ev_init_${worldId}`,
        tick: 0,
        clockLabel,
        kind: 'milestone',
        title: `推演启幕：${scenario.title}`,
        description: scenario.premise,
        zoneId: startZone?.id,
        actorIds: clonedNpcs.slice(0, 3).map((n) => n.id),
        impact: {},
        severity: 'high',
      },
    ];

    const graph = LocalTemporalGraphRAG.buildInitialGraph(
      {
        factions: clonedFactions,
        zones: clonedZones,
        npcs: clonedNpcs,
        rumors: clonedRumors,
        events: initialEvents,
      },
      scenario.ontologySummary
    );

    const branchMeta: WorldlineBranchMeta = {
      id: branchId,
      label: '世界线 α · 原点',
      parentBranchId: null,
      forkTick: 0,
      forkReason: '初始世界线',
      createdAt: new Date().toISOString(),
      currentTick: 0,
      headline: scenario.initialHeadline,
      vitals: deepClone(scenario.initialVitals),
    };

    const defaultFateBudget: FateBudgetState = {
      points: 8,
      maxPoints: 12,
      regenPerTick: 1,
      unlimitedSandbox: false,
      cardCostDefault: 2,
      whisperCost: 1,
      customEventCost: 2,
    };

    const rawMissions = buildMissionsForScenario(scenario.id);

    const world: WorldState = {
      worldId,
      scenarioId: scenario.id,
      title: scenario.title,
      subtitle: scenario.subtitle,
      theme: scenario.theme,
      status: 'paused',
      playMode: 'god',
      cognitionMode: this.providerManager.getCognitionMode(),
      speedMs: 2200,
      activeBranchId: branchId,
      branches: [branchMeta],
      environment: {
        tick: 0,
        maxTicks: scenario.maxTicks,
        clockLabel,
        hourOfDay: scenario.startHour,
        day: 1,
        weather: scenario.weather,
        rules: deepClone(scenario.initialRules),
        vitals: deepClone(scenario.initialVitals),
        headline: scenario.initialHeadline,
        activeCrisisTags: [],
      },
      zones: clonedZones,
      roads: deepClone(scenario.roads),
      factions: clonedFactions,
      npcs: clonedNpcs,
      player: {
        name: scenario.playerRoleName || '亲历者',
        role: scenario.playerRoleName || '局中人',
        zoneId: startZone?.id || 'plaza',
        position: {
          x: (startZone?.x ?? 420) + (startZone?.width ?? 160) * 0.5,
          y: (startZone?.y ?? 260) + (startZone?.height ?? 110) * 0.65,
        },
        targetPosition: {
          x: (startZone?.x ?? 420) + (startZone?.width ?? 160) * 0.5,
          y: (startZone?.y ?? 260) + (startZone?.height ?? 110) * 0.65,
        },
        credibility: 66,
      },
      rumors: clonedRumors,
      posts: [],
      events: initialEvents,
      pulses: [],
      graph,
      fateCards: clonedFateCards,
      vitalsHistory: [
        {
          tick: 0,
          clockLabel,
          order: scenario.initialVitals.order,
          trust: scenario.initialVitals.trust,
          resources: scenario.initialVitals.resources,
          panic: scenario.initialVitals.panic,
          morale: scenario.initialVitals.morale,
          activeRumors: clonedRumors.length,
        },
      ],
      aiStats: {
        system1Ticks: 0,
        system2Calls: 0,
        acpCalls: 0,
        avgLatencyMs: 0,
        activeProviderLabel: this.providerManager.getEffectiveEngineLabel(),
      },
      availableMissions: rawMissions,
      activeMission: rawMissions[0],
      fateBudget: defaultFateBudget,
      activeDilemma: null,
      resolvedDilemmas: [],
      pendingRipples: [],
      clues: [],
      confrontations: [],
      ending: null,
      unlockedEndingIds: [],
      contradictionsDetected: 0,
    };

    // Hydrate rich 60-character depth (personalStory, vulnerability, named bonds) & mission progress
    hydrateCharacterDepth(world);
    this.refreshMissionProgress(world);
    SpatialEngine.updateNpcSpatialPositions(world, true);

    const branchSnapshots = new Map<string, WorldState>();
    branchSnapshots.set(branchId, deepClone(world));

    this.worlds.set(worldId, {
      active: world,
      branchSnapshots,
      timer: null,
      tickInProgress: false,
    });

    this.store.saveWorld(world);
    return world;
  }

  private ensureManaged(worldId: string): ManagedWorld | undefined {
    const existing = this.worlds.get(worldId);
    if (existing) {
      this.ensureV2State(existing.active);
      return existing;
    }
    const loaded = this.store.loadWorld(worldId);
    if (!loaded) return undefined;
    this.ensureV2State(loaded);
    const snaps = new Map<string, WorldState>();
    snaps.set(loaded.activeBranchId, deepClone(loaded));
    const managed: ManagedWorld = {
      active: loaded,
      branchSnapshots: snaps,
      timer: null,
      tickInProgress: false,
    };
    this.worlds.set(worldId, managed);
    return managed;
  }

  public getWorld(worldId: string): WorldState | undefined {
    return this.ensureManaged(worldId)?.active;
  }

  public listSavedWorlds() {
    return this.store.listWorlds();
  }

  public setPlayMode(worldId: string, mode: PlayMode): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    this.ensureV2State(managed.active);
    managed.active.playMode = mode;
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  public setCognitionMode(worldId: string, mode: CognitionMode): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    managed.active.cognitionMode = mode;
    this.providerManager.updateConfig({ cognitionMode: mode });
    managed.active.aiStats.activeProviderLabel = this.providerManager.getEffectiveEngineLabel();
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  public setSpeed(worldId: string, speedMs: number): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    managed.active.speedMs = safeClamp(speedMs, 450, 8000, 2200);
    if (managed.active.status === 'running') {
      this.stopTimer(managed);
      this.startTimer(managed);
    }
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  public start(worldId: string): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    this.ensureV2State(managed.active);
    if (managed.active.environment.tick >= managed.active.environment.maxTicks) {
      managed.active.environment.maxTicks += 16; // Allow extending sandbox seamlessly!
    }
    if (managed.active.activeDilemma) {
      managed.active.status = 'paused';
      this.callbacks.onNotification(worldId, {
        level: 'warn',
        title: '存在待决危机抉择',
        message: `请先完成【${managed.active.activeDilemma.title}】的抉择再继续自动推演。`,
      });
      this.callbacks.onWorldUpdate(managed.active, 'world_state');
      return managed.active;
    }
    managed.active.status = 'running';
    this.startTimer(managed);
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  public pause(worldId: string): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    this.stopTimer(managed);
    if (managed.active.status === 'running') {
      managed.active.status = 'paused';
    }
    this.syncBranchMeta(managed);
    this.store.saveWorld(managed.active);
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  public async stepOnce(worldId: string): Promise<WorldState | undefined> {
    const managed = this.ensureManaged(worldId);
    if (!managed || managed.tickInProgress) return managed?.active;

    managed.tickInProgress = true;
    try {
      const world = managed.active;
      this.ensureV2State(world);

      const prevConfrontationCount = (world.confrontations || []).length;
      const prevMissionStatus = world.activeMission?.status;

      // Regenerate tactical Fate Points each tick
      if (world.fateBudget) {
        world.fateBudget.points = safeClamp(
          world.fateBudget.points + world.fateBudget.regenPerTick,
          0,
          world.fateBudget.maxPoints,
          world.fateBudget.points
        );
      }

      const { newEvents } = await this.core.advanceTick(
        world,
        this.callbacks.onThoughtStream,
        (updatedWorld) => {
          this.syncBranchMeta(managed);
          this.store.saveWorld(updatedWorld);
          this.callbacks.onWorldUpdate(updatedWorld, 'world_state');
        }
      );

      // Process any delayed Dilemma Ripple consequences due this tick
      this.processDueRipples(world, newEvents);

      // Passive eavesdropping / clue discovery in Player Mode when standing with clue source
      if (world.playMode === 'player') {
        this.tryPassiveClueDiscovery(world, newEvents);
      }

      // Enforce strict numeric invariants across all vitals, rules, emotions & relationships
      this.enforceWorldInvariants(world);

      // Emit live confrontation callback if CognitiveCore spawned a new NPC-to-NPC confrontation
      const currConfrontations = world.confrontations || [];
      if (currConfrontations.length > prevConfrontationCount) {
        const latestScene = currConfrontations[currConfrontations.length - 1];
        this.callbacks.onConfrontationEvent?.(world.worldId, latestScene);
      }

      // Refresh Mission progress & celebrate completion
      this.refreshMissionProgress(world);
      if (
        prevMissionStatus === 'active' &&
        world.activeMission?.status === 'completed' &&
        !world.activeMission.isSandbox
      ) {
        this.callbacks.onNotification(world.worldId, {
          level: 'success',
          title: `使命达成：${world.activeMission.title}`,
          message: `你已完成【${world.activeMission.roleName}】全部目标！继续推演至终局或立即开启结局图鉴结算。`,
        });
      }

      // Check deterministic Crisis Dilemma trigger (only before maxTicks)
      if (!world.activeDilemma && world.environment.tick < world.environment.maxTicks) {
        const triggered = pickNextDilemma(world);
        if (triggered) {
          world.activeDilemma = triggered;
          this.stopTimer(managed);
          if (world.status === 'running') {
            world.status = 'paused';
          }
          const dEvent: WorldEvent = {
            id: `ev_dil_trig_${world.environment.tick}_${Date.now().toString(36)}`,
            tick: world.environment.tick,
            clockLabel: world.environment.clockLabel,
            kind: 'dilemma',
            title: `危机抉择降临：${triggered.title}`,
            description: `${triggered.speakerName}（${triggered.speakerRole}）请求你立刻拍板！`,
            zoneId: triggered.zoneId,
            actorIds: [triggered.speakerNpcId],
            impact: {},
            severity: triggered.urgency,
          };
          world.events.push(dEvent);
          newEvents.push(dEvent);
          LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, dEvent);
          this.callbacks.onDilemmaTriggered?.(world.worldId, triggered);
          this.callbacks.onNotification(world.worldId, {
            level: 'crisis',
            title: `危机抉择：${triggered.title}`,
            message: `${triggered.speakerName}正在等待你的决定，推演已自动暂停！`,
          });
        }
      }

      // Check catastrophic collapse early ending unlock (non-blocking for stepOnce audits)
      const v = world.environment.vitals;
      const catastrophicCollapse =
        world.environment.tick >= 16 &&
        world.environment.tick < world.environment.maxTicks &&
        !world.ending &&
        ((v.order <= 10 && v.panic >= 95) || v.resources <= 4);

      if (catastrophicCollapse) {
        const earlyEnding = this.unlockAndAttachEnding(managed, world);
        this.callbacks.onNotification(world.worldId, {
          level: 'crisis',
          title: `提前触发崩盘结局：【${earlyEnding.ending.rank}】${earlyEnding.ending.title}`,
          message: earlyEnding.ending.verdict,
        });
      }

      // Clean deterministic completion transition at maxTicks
      if (world.environment.tick >= world.environment.maxTicks) {
        this.stopTimer(managed);
        world.status = 'completed';
        world.activeDilemma = null;
        this.refreshMissionProgress(world);
        const endingRecord = this.unlockAndAttachEnding(managed, world);
        this.callbacks.onNotification(world.worldId, {
          level: 'success',
          title: `结局达成【${endingRecord.ending.rank}级】：${endingRecord.ending.title}`,
          message: `${endingRecord.ending.verdict}（综合评分 ${endingRecord.score}/1000）`,
        });
      }

      // Alert critical turning points
      for (const ev of newEvents) {
        if (ev.severity === 'critical' && ev.kind !== 'dilemma') {
          this.callbacks.onNotification(world.worldId, {
            level: 'crisis',
            title: ev.title,
            message: ev.description,
          });
        }
      }

      this.syncBranchMeta(managed);
      this.callbacks.onWorldUpdate(world, 'tick_delta');

      if (world.environment.tick % 3 === 0 || world.status === 'completed' || world.activeDilemma) {
        this.store.saveWorld(world);
      }

      return world;
    } finally {
      managed.tickInProgress = false;
    }
  }

  public movePlayer(worldId: string, pos?: Vec2, zoneId?: string): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    SpatialEngine.movePlayer(managed.active, pos, zoneId);
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  // ---- V2 Gameplay Actions: Dilemmas, Missions, Fate Budget, Clues, Endings -

  public resolveDilemma(
    worldId: string,
    dilemmaId: string,
    choiceId: string
  ): {
    world: WorldState;
    outcomeHeadline: string;
    outcomeNarrative: string;
    grantedClue?: ClueItem;
  } {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    const dilemma = world.activeDilemma;
    if (!dilemma || dilemma.id !== dilemmaId) {
      throw new Error('当前没有匹配的待决危机事件。');
    }

    const choice = dilemma.choices.find((c) => c.id === choiceId);
    if (!choice) {
      throw new Error(`Invalid choice '${choiceId}' for dilemma '${dilemmaId}'`);
    }

    const budget = world.fateBudget!;
    const hasRequiredClue = choice.requiredClueId
      ? (world.clues || []).some((c) => c.id === choice.requiredClueId)
      : false;

    // If choice requires a clue AND player has it -> FREE tactical masterstroke!
    // Otherwise check fateCost if not in unlimited sandbox mode.
    const requiredFate = hasRequiredClue ? 0 : choice.fateCost ?? 0;
    if (choice.requiredClueId && !hasRequiredClue && !choice.fateCost) {
      throw new Error('该破局选项需要先收集对应的关键铁证线索。');
    }
    if (!budget.unlimitedSandbox && requiredFate > 0) {
      if (budget.points < requiredFate) {
        throw new Error(`命运点不足（该选项需要 ${requiredFate} 点，当前仅剩 ${budget.points} 点）。`);
      }
      budget.points = safeClamp(budget.points - requiredFate, 0, budget.maxPoints, 0);
    }

    const tick = world.environment.tick;
    const fx = choice.immediateEffects;

    // 1. Apply macro vital impacts
    if (fx.vitals) {
      this.applyVitalDelta(world, fx.vitals);
    }

    // 2. Apply world rule deltas
    if (fx.ruleDelta) {
      this.applyRuleDelta(world, fx.ruleDelta);
    }

    // 3. Apply targeted NPC mood & emotion shifts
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

    // 4. Apply relationship deltas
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

    // 5. Spawn rumor (maintaining strict carrierIds <-> knownRumorIds parity!)
    if (fx.spawnRumor) {
      const zoneNpcs = world.npcs.filter(
        (n) => n.id === dilemma.speakerNpcId || (dilemma.zoneId && n.zoneId === dilemma.zoneId)
      );
      const seedActors = zoneNpcs.length > 0 ? zoneNpcs.slice(0, 3) : world.npcs.slice(0, 2);
      const newRumor = {
        id: `rum_dil_${tick}_${Date.now().toString(36)}`,
        title: fx.spawnRumor.title,
        content: fx.spawnRumor.content,
        originActorId: dilemma.speakerNpcId,
        originActorName: dilemma.speakerName,
        createdAtTick: tick,
        truthfulness: safeClamp(fx.spawnRumor.truthfulness, 0, 100, 50),
        virality: safeClamp(fx.spawnRumor.virality, 0, 100, 70),
        emotionalCharge: fx.spawnRumor.emotionalCharge,
        carrierIds: seedActors.map((a) => a.id),
        believerIds: seedActors.slice(0, 2).map((a) => a.id),
        mutationHistory: [],
      };
      world.rumors.unshift(newRumor);
      for (const a of seedActors) {
        if (!a.knownRumorIds.includes(newRumor.id)) a.knownRumorIds.push(newRumor.id);
      }
      LocalTemporalGraphRAG.upsertRumorIntoGraph(world.graph, newRumor, tick);
    }

    // 6. Grant clue if any
    let grantedClue: ClueItem | undefined;
    if (fx.grantClue) {
      grantedClue = this.addClueToDossier(world, fx.grantClue, tick);
    }

    // 7. Player credibility delta
    if (fx.credibilityDelta) {
      world.player.credibility = safeClamp(
        world.player.credibility + fx.credibilityDelta,
        0,
        100,
        world.player.credibility
      );
    }

    // 8. Record memories in involved NPCs so cognitive core reacts organically!
    const speaker = world.npcs.find((n) => n.id === dilemma.speakerNpcId);
    const affectedNpcs = world.npcs.filter(
      (n) => n.id === dilemma.speakerNpcId || (dilemma.zoneId && n.zoneId === dilemma.zoneId)
    );
    for (const npc of affectedNpcs) {
      npc.memories.push({
        id: `mem_dil_${tick}_${npc.avatarSeed}_${Date.now().toString(36)}`,
        tick,
        summary: `危机抉择【${dilemma.title.slice(0, 18)}】落地：采取了「${choice.label.slice(0, 26)}」`,
        category: 'event',
        salience: 0.95,
        emotionalImpact: (fx.vitals?.trust ?? 0) >= 0 ? 0.5 : -0.55,
        relatedNpcIds: speaker && speaker.id !== npc.id ? [speaker.id] : [],
        zoneId: dilemma.zoneId || npc.zoneId,
      });
      if (npc.memories.length > 24) npc.memories.shift();
    }
    if (speaker) {
      speaker.currentBubble = {
        text: fx.outcomeNarrative.slice(0, 40) + (fx.outcomeNarrative.length > 40 ? '…' : ''),
        kind: (fx.vitals?.panic ?? 0) > 0 ? 'alert' : 'speech',
        tick,
      };
    }

    // 9. Schedule delayed ripple consequence
    if (choice.delayedRipple) {
      world.pendingRipples!.push({
        id: `rip_${tick}_${Date.now().toString(36)}`,
        sourceDilemmaTitle: dilemma.title,
        triggerTick: tick + Math.max(1, choice.delayedRipple.delayTicks),
        title: choice.delayedRipple.title,
        description: choice.delayedRipple.description,
        vitals: choice.delayedRipple.vitals,
        ruleDelta: choice.delayedRipple.ruleDelta,
        headline: choice.delayedRipple.headline,
      });
    }

    // 10. Record resolved dilemma, WorldEvent & headline
    world.resolvedDilemmas!.push({
      dilemmaId: dilemma.id,
      title: dilemma.title,
      choiceId: choice.id,
      choiceLabel: choice.label,
      tick,
      outcomeSummary: fx.outcomeNarrative,
    });
    world.activeDilemma = null;
    world.environment.headline = fx.outcomeHeadline;

    const resolveEvent: WorldEvent = {
      id: `ev_dil_res_${tick}_${Date.now().toString(36)}`,
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'dilemma',
      title: `抉择拍板：${choice.stanceTag} · ${choice.label.slice(0, 24)}`,
      description: fx.outcomeNarrative,
      zoneId: dilemma.zoneId,
      actorIds: [dilemma.speakerNpcId],
      impact: fx.vitals || {},
      severity: 'high',
    };
    world.events.push(resolveEvent);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, resolveEvent);
    LocalTemporalGraphRAG.syncNpcRelations(world.graph, world.npcs, tick);

    this.enforceWorldInvariants(world);
    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    this.callbacks.onNotification(world.worldId, {
      level: 'success',
      title: `抉择已生效 · ${choice.stanceTag}`,
      message: fx.outcomeNarrative,
    });

    return {
      world,
      outcomeHeadline: fx.outcomeHeadline,
      outcomeNarrative: fx.outcomeNarrative,
      grantedClue,
    };
  }

  public selectMission(worldId: string, missionId: string): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    const target = (world.availableMissions || []).find((m) => m.id === missionId);
    if (!target) throw new Error(`Mission '${missionId}' not found`);

    world.activeMission = evaluateMissionProgress(world, deepClone(target));
    if (target.isSandbox && world.fateBudget) {
      world.fateBudget.unlimitedSandbox = true;
    }

    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  public setFateMode(worldId: string, unlimitedSandbox: boolean): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    world.fateBudget!.unlimitedSandbox = Boolean(unlimitedSandbox);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  public getClueStatus(worldId: string): { clues: ClueItem[]; totalAvailable: number } {
    const world = this.getWorld(worldId);
    if (!world) throw new Error(`World ${worldId} not found`);
    const catalog = getCluesForScenario(world);
    return {
      clues: world.clues || [],
      totalAvailable: catalog.length,
    };
  }

  /**
   * Player Mode active investigation: searches the player's current zone (or specified zone)
   * for hidden secrets, documents, or eavesdropped evidence!
   */
  public investigateZone(
    worldId: string,
    zoneId?: string
  ): { world: WorldState; discoveredClue: ClueItem | null; message: string } {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    if (zoneId) {
      SpatialEngine.movePlayer(world, undefined, zoneId);
    }

    const activeZoneId = world.player.zoneId;
    const zone = world.zones.find((z) => z.id === activeZoneId) || world.zones[0];
    const catalog = getCluesForScenario(world);
    const ownedIds = new Set((world.clues || []).map((c) => c.id));
    const remaining = catalog.filter((c) => !ownedIds.has(c.id));

    // Priority 1: clue tied directly to this zone; Priority 2: clue held by NPC standing in this zone; Priority 3: any remaining scenario lead
    const npcsInZoneIds = new Set(world.npcs.filter((n) => n.zoneId === activeZoneId).map((n) => n.id));
    const candidate =
      remaining.find((c) => c.zoneId === activeZoneId) ||
      remaining.find((c) => c.sourceNpcId && npcsInZoneIds.has(c.sourceNpcId)) ||
      remaining[0];

    if (!candidate) {
      return {
        world,
        discoveredClue: null,
        message: `你已在【${zone.name}】及全城搜集齐了全部核心线索，快去向嫌疑目标出示铁证质询吧！`,
      };
    }

    const added = this.addClueToDossier(world, candidate, world.environment.tick);
    world.player.credibility = safeClamp(world.player.credibility + 3, 0, 100, world.player.credibility);
    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');

    const msg = `在【${zone.name}】暗访获得关键线索《${candidate.title}》！可在档案中向目标角色当面出示质询。`;
    this.callbacks.onNotification(world.worldId, {
      level: 'success',
      title: `新线索入档：${candidate.title}`,
      message: candidate.summary.slice(0, 72),
    });

    return { world, discoveredClue: added || null, message: msg };
  }

  /**
   * Evidence-Based Confrontation ("出示证据当面质询")!
   * Slams a collected Clue on the table in front of a target NPC, triggering an immediate
   * cognitive reaction, exposure shockwave, credibility update, and ConfrontationScene!
   */
  public async confrontWithEvidence(
    worldId: string,
    clueId: string,
    targetNpcId: string
  ): Promise<EvidenceConfrontationResponse> {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    const clue = (world.clues || []).find((c) => c.id === clueId);
    if (!clue) throw new Error('未找到该线索，请先搜集后再发起质询。');

    const targetNpc = world.npcs.find((n) => n.id === targetNpcId);
    if (!targetNpc) throw new Error('目标角色不存在。');

    const tick = world.environment.tick;
    SpatialEngine.movePlayer(world, undefined, targetNpc.zoneId);
    const zone = world.zones.find((z) => z.id === targetNpc.zoneId) || world.zones[0];

    const isExposed =
      clue.targetNpcId === targetNpc.id ||
      (clue.reliability === 'smoking_gun' && clue.sourceNpcId !== targetNpc.id);

    const playerPrompt = isExposed
      ? `我手里有《${clue.title}》的实证：${clue.summary} ${targetNpc.name}，面对这份铁证你还有什么可辩解的？`
      : `我查到了关于《${clue.title}》的线索：${clue.summary} ${targetNpc.name}，你怎么看待这份情报？`;

    const presentedClue = {
      id: clue.id,
      title: clue.title,
      summary: clue.summary,
      targetNpcId: clue.targetNpcId,
      isExposed,
    };

    const res = await this.core.processDirectDialogue(
      world,
      targetNpc,
      playerPrompt,
      this.callbacks.onThoughtStream,
      { presentedClue }
    );

    const wasAlreadyUsed = Boolean(clue.usedInConfrontation);
    clue.usedInConfrontation = true;

    let impactSummary: string;
    let trustDelta = 0;

    if (isExposed) {
      const mult = wasAlreadyUsed ? 0.35 : 1;
      targetNpc.emotions.stress = safeClamp(targetNpc.emotions.stress + 18 * mult, 0, 100, targetNpc.emotions.stress);
      targetNpc.emotions.fear = safeClamp(targetNpc.emotions.fear + 16 * mult, 0, 100, targetNpc.emotions.fear);
      targetNpc.emotions.anger = safeClamp(targetNpc.emotions.anger + 12 * mult, 0, 100, targetNpc.emotions.anger);
      targetNpc.dominantMood = targetNpc.emotions.fear >= targetNpc.emotions.anger ? 'panicked' : 'angry';

      this.applyVitalDelta(world, {
        trust: Math.round(9 * mult),
        panic: Math.round(-5 * mult),
        order: Math.round(4 * mult),
        morale: Math.round(5 * mult),
      });
      this.applyRuleDelta(world, { informationTransparency: Math.round(8 * mult) });
      world.player.credibility = safeClamp(world.player.credibility + Math.round(8 * mult), 0, 100, 66);
      trustDelta = -Math.round(14 * mult);

      // Nearby same-zone witnesses adjust their trust toward the exposed NPC
      const witnesses = world.npcs.filter((n) => n.id !== targetNpc.id && n.zoneId === targetNpc.zoneId);
      for (const w of witnesses) {
        w.relationships[targetNpc.id] = safeClamp((w.relationships[targetNpc.id] ?? 0) + trustDelta, -100, 100, 0);
        w.memories.push({
          id: `mem_exp_${tick}_${w.avatarSeed}_${Date.now().toString(36)}`,
          tick,
          summary: `亲眼目睹${world.player.name}拿出《${clue.title}》当众质询${targetNpc.name}，对方明显阵脚大乱`,
          category: 'observation',
          salience: 0.94,
          emotionalImpact: -0.45,
          relatedNpcIds: [targetNpc.id],
          zoneId: zone.id,
        });
        if (w.memories.length > 24) w.memories.shift();
      }

      if (witnesses[0]) {
        world.pulses.push({
          id: `pls_conf_${tick}_${Date.now().toString(36)}`,
          tick,
          fromNpcId: witnesses[0].id,
          toNpcId: targetNpc.id,
          kind: 'confrontation',
          label: `铁证质询：${clue.title.slice(0, 10)}`,
        });
      }

      world.environment.headline = `【铁证质询】《${clue.title}》当场亮出，${targetNpc.name}在【${zone.name}】陷入被动！`;
      impactSummary = `铁证直击要害！${targetNpc.name}心神震动，全城信任 +${Math.round(9 * mult)}、公信力 +${Math.round(8 * mult)}、信息透明度提升！`;
    } else {
      const mult = wasAlreadyUsed ? 0.35 : 1;
      targetNpc.emotions.trust = safeClamp(targetNpc.emotions.trust + 10 * mult, 0, 100, targetNpc.emotions.trust);
      targetNpc.emotions.hope = safeClamp(targetNpc.emotions.hope + 8 * mult, 0, 100, targetNpc.emotions.hope);
      this.applyVitalDelta(world, {
        trust: Math.round(5 * mult),
        panic: Math.round(-3 * mult),
      });
      world.player.credibility = safeClamp(world.player.credibility + Math.round(4 * mult), 0, 100, 66);
      trustDelta = Math.round(8 * mult);
      impactSummary = `已与 ${targetNpc.name} 共享情报《${clue.title}》，对方信任提升且全城公信力微涨！`;
    }

    const scene: ConfrontationScene = {
      id: `conf_ev_${tick}_${Date.now().toString(36)}`,
      tick,
      clockLabel: world.environment.clockLabel,
      zoneId: zone.id,
      zoneName: zone.name,
      initiatorId: 'player',
      initiatorName: world.player.name,
      targetId: targetNpc.id,
      targetName: targetNpc.name,
      triggerReason: `出示证据《${clue.title}》当面质询`,
      exchanges: [
        {
          speakerId: 'player',
          speakerName: world.player.name,
          speakerRole: world.player.role,
          speech: `我手里有实证——《${clue.title}》：${clue.summary}`,
          emotionTone: isExposed ? 'accusing' : 'cold',
        },
        {
          speakerId: targetNpc.id,
          speakerName: targetNpc.name,
          speakerRole: targetNpc.role,
          speech: res.reply,
          innerThought: res.innerMonologue,
          emotionTone: isExposed ? (targetNpc.emotions.anger > targetNpc.emotions.fear ? 'furious' : 'defensive') : 'cold',
        },
      ],
      outcomeSummary: impactSummary,
      trustDelta,
    };
    world.confrontations!.push(scene);
    if (world.confrontations!.length > 24) world.confrontations!.shift();

    const ev: WorldEvent = {
      id: `ev_conf_${tick}_${Date.now().toString(36)}`,
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'confrontation',
      title: `证据质询：${targetNpc.name} 面对《${clue.title}》`,
      description: impactSummary,
      zoneId: zone.id,
      actorIds: [targetNpc.id],
      impact: isExposed ? { trust: 9, panic: -5 } : { trust: 5 },
      severity: isExposed ? 'high' : 'medium',
    };
    world.events.push(ev);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);

    this.enforceWorldInvariants(world);
    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onConfrontationEvent?.(world.worldId, scene);
    this.callbacks.onWorldUpdate(world, 'world_state');

    return {
      world,
      clue,
      targetNpcId: targetNpc.id,
      targetNpcName: targetNpc.name,
      reactionSpeech: res.reply,
      innerMonologue: res.innerMonologue,
      isExposed,
      impactSummary,
    };
  }

  public getEndingCodex(worldId: string, forceEvaluate = false): {
    ending: UnlockedEndingRecord | null;
    unlockedEndingIds: string[];
    catalog: typeof ENDING_CATALOG;
  } {
    const managed = this.ensureManaged(worldId);
    if (!managed) {
      const loaded = this.getWorld(worldId);
      if (!loaded) throw new Error(`World ${worldId} not found`);
    }
    const m = this.ensureManaged(worldId)!;
    const world = m.active;
    this.ensureV2State(world);

    if (forceEvaluate) {
      this.refreshMissionProgress(world);
      this.unlockAndAttachEnding(m, world);
      this.syncBranchMeta(m);
      this.store.saveWorld(world);
      this.callbacks.onWorldUpdate(world, 'world_state');
    }

    return {
      ending: world.ending || null,
      unlockedEndingIds: world.unlockedEndingIds || [],
      catalog: ENDING_CATALOG,
    };
  }

  /**
   * Real-time God-Mode & Protagonist Intervention processor.
   */
  public async applyIntervention(
    worldId: string,
    payload: InterventionPayload
  ): Promise<{
    world: WorldState;
    feedback: string;
    npcReply?: { npcName: string; reply: string; innerMonologue: string; isDeceptive: boolean };
    discoveredClue?: ClueItem;
  }> {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    const tick = world.environment.tick;
    const budget = world.fateBudget!;
    let feedback = '已应用世界干预';
    let npcReply: { npcName: string; reply: string; innerMonologue: string; isDeceptive: boolean } | undefined;
    let discoveredClue: ClueItem | undefined;

    if (payload.kind === 'rule_update' && payload.rules) {
      const r = world.environment.rules;
      if (payload.rules.informationTransparency !== undefined) {
        r.informationTransparency = safeClamp(
          payload.rules.informationTransparency,
          0,
          100,
          r.informationTransparency
        );
      }
      if (payload.rules.resourceScarcity !== undefined) {
        r.resourceScarcity = safeClamp(payload.rules.resourceScarcity, 0, 100, r.resourceScarcity);
      }
      if (payload.rules.rumorVirality !== undefined) {
        r.rumorVirality = safeClamp(payload.rules.rumorVirality, 0, 100, r.rumorVirality);
      }
      if (payload.rules.orderEnforcement !== undefined) {
        r.orderEnforcement = safeClamp(payload.rules.orderEnforcement, 0, 100, r.orderEnforcement);
      }
      feedback = '实时世界规则参数已生效，群体行为与舆论演化正在重算。';
    } else if (payload.kind === 'weather_change' && payload.weather) {
      world.environment.weather = payload.weather;
      feedback = `天气已切换为 ${payload.weather}`;
    } else if (payload.kind === 'whisper' && payload.targetNpcId && payload.message) {
      const npc = world.npcs.find((n) => n.id === payload.targetNpcId);
      if (!npc) throw new Error('Target NPC not found');

      if (!budget.unlimitedSandbox) {
        if (budget.points < budget.whisperCost) {
          throw new Error(
            `命运点不足（悄悄托梦需要 ${budget.whisperCost} 点，当前仅剩 ${budget.points} 点）。请推进推演回复命运点或切换「无限沙盒」。`
          );
        }
        budget.points = safeClamp(budget.points - budget.whisperCost, 0, budget.maxPoints, 0);
      }

      npc.pendingWhispers.push(payload.message.trim());
      npc.currentBubble = {
        text: `（心头一震…）`,
        kind: 'whisper',
        tick,
      };
      world.events.push({
        id: `ev_wh_${tick}_${Date.now().toString(36)}`,
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'intervention',
        title: `造物主托梦 → ${npc.name}`,
        description: `一道隐秘念头被悄然植入 ${npc.name} 的潜意识：“${payload.message.trim()}”`,
        zoneId: npc.zoneId,
        actorIds: [npc.id],
        impact: {},
        severity: 'medium',
      });
      feedback = `已向 ${npc.name} 植入潜意识低语，下一刻起 TA 将据此自主思考与行动！`;
    } else if (payload.kind === 'player_speak' && payload.message) {
      const msg = payload.message.trim();
      world.player.lastStatement = msg;
      const targetNpc =
        (payload.targetNpcId && world.npcs.find((n) => n.id === payload.targetNpcId)) ||
        world.npcs.find((n) => n.zoneId === world.player.zoneId) ||
        world.npcs[0];

      if (targetNpc) {
        // Move player close to target NPC's zone
        SpatialEngine.movePlayer(world, undefined, targetNpc.zoneId);
        const res = await this.core.processDirectDialogue(world, targetNpc, msg, this.callbacks.onThoughtStream);
        npcReply = {
          npcName: targetNpc.name,
          reply: res.reply,
          innerMonologue: res.innerMonologue,
          isDeceptive: res.isDeceptive,
        };

        // Reward investigative dialogue by unlocking NPC's secret clue if matched!
        const clueCatalog = getCluesForScenario(world);
        const ownedIds = new Set((world.clues || []).map((c) => c.id));
        const matchedClue = clueCatalog.find(
          (c) =>
            !ownedIds.has(c.id) &&
            (c.sourceNpcId === targetNpc.id ||
              (c.zoneId === targetNpc.zoneId && c.keywords.some((kw) => msg.includes(kw)))) &&
            (c.keywords.some((kw) => msg.includes(kw)) || world.player.credibility >= 60)
        );
        if (matchedClue) {
          discoveredClue = this.addClueToDossier(world, matchedClue, tick);
          feedback = `${targetNpc.name} 回应了你，并在交谈中吐露了关键线索《${matchedClue.title}》！`;
        } else {
          feedback = `${targetNpc.name} 回应了你的话，并已写入其记忆与图谱。`;
        }
      }
    } else if (payload.kind === 'fate_card' && payload.cardId) {
      const card = world.fateCards.find((c) => c.id === payload.cardId);
      if (!card) throw new Error('Fate card not found');

      // Enforce card cooldown deterministically
      if (card.lastUsedTick !== undefined && tick - card.lastUsedTick < card.cooldownTicks) {
        const remaining = card.cooldownTicks - (tick - card.lastUsedTick);
        throw new Error(`命运卡牌【${card.title}】冷却中，还需推进 ${remaining} 刻才可再次使用。`);
      }

      // Enforce tactical Fate Points budget unless Unlimited Sandbox is active
      const cost = card.fateCost ?? budget.cardCostDefault;
      if (!budget.unlimitedSandbox) {
        if (budget.points < cost) {
          throw new Error(
            `命运点不足（卡牌【${card.title}】需 ${cost} 点，当前仅剩 ${budget.points} 点）。请推进推演回复命运点，或开启「无限沙盒」模式。`
          );
        }
        budget.points = safeClamp(budget.points - cost, 0, budget.maxPoints, 0);
      }

      card.lastUsedTick = tick;

      if (card.effects.vitals) {
        this.applyVitalDelta(world, card.effects.vitals);
      }
      if (card.effects.weather) {
        world.environment.weather = card.effects.weather;
      }
      if (card.effects.ruleDelta) {
        this.applyRuleDelta(world, card.effects.ruleDelta);
      }

      if (card.effects.rumor) {
        const seedActors = world.npcs.slice(0, 3);
        const newRumor = {
          id: `rum_card_${tick}_${Date.now().toString(36)}`,
          title: card.effects.rumor.title,
          content: card.effects.rumor.content,
          originActorId: seedActors[0]?.id || 'god',
          originActorName: '匿名引爆点',
          createdAtTick: tick,
          truthfulness: safeClamp(card.effects.rumor.truthfulness, 0, 100, 40),
          virality: safeClamp(card.effects.rumor.virality, 0, 100, 80),
          emotionalCharge: card.effects.rumor.emotionalCharge,
          carrierIds: seedActors.map((n) => n.id),
          believerIds: seedActors.slice(0, 2).map((n) => n.id),
          mutationHistory: [],
        };
        world.rumors.unshift(newRumor);
        for (const a of seedActors) {
          if (!a.knownRumorIds.includes(newRumor.id)) a.knownRumorIds.push(newRumor.id);
        }
        LocalTemporalGraphRAG.upsertRumorIntoGraph(world.graph, newRumor, tick);
      }

      // Jolt NPCs emotionally (including trust!)
      for (const npc of world.npcs) {
        if ((card.effects.vitals?.panic ?? 0) > 0) {
          npc.emotions.fear = safeClamp(
            npc.emotions.fear + (card.effects.vitals?.panic ?? 0) * 0.7,
            0,
            100,
            npc.emotions.fear
          );
          npc.emotions.stress = safeClamp(npc.emotions.stress + 8, 0, 100, npc.emotions.stress);
        }
        if ((card.effects.vitals?.panic ?? 0) < 0) {
          npc.emotions.fear = safeClamp(
            npc.emotions.fear + (card.effects.vitals?.panic ?? 0) * 0.55,
            0,
            100,
            npc.emotions.fear
          );
          npc.emotions.stress = safeClamp(npc.emotions.stress - 6, 0, 100, npc.emotions.stress);
        }
        if ((card.effects.vitals?.trust ?? 0) !== 0) {
          const td = card.effects.vitals?.trust ?? 0;
          npc.emotions.trust = safeClamp(npc.emotions.trust + td * 0.65, 0, 100, npc.emotions.trust);
          if (td > 0) {
            npc.emotions.hope = safeClamp(npc.emotions.hope + td * 0.5, 0, 100, npc.emotions.hope);
          } else {
            npc.emotions.anger = safeClamp(npc.emotions.anger + Math.abs(td) * 0.4, 0, 100, npc.emotions.anger);
          }
        }
        npc.memories.push({
          id: `mem_card_${tick}_${npc.avatarSeed}_${Date.now().toString(36)}`,
          tick,
          summary: `突发变故【${card.title}】：${card.description.slice(0, 42)}`,
          category: 'event',
          salience: 0.92,
          emotionalImpact: (card.effects.vitals?.panic ?? 0) > 0 ? -0.6 : 0.45,
          relatedNpcIds: [],
        });
        if (npc.memories.length > 24) npc.memories.shift();
      }

      const ev: WorldEvent = {
        id: `ev_card_${tick}_${Date.now().toString(36)}`,
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'intervention',
        title: `命运卡牌触发：${card.title}`,
        description: card.description,
        zoneId: payload.targetZoneId || world.zones[0]?.id,
        actorIds: world.npcs.slice(0, 4).map((n) => n.id),
        impact: card.effects.vitals || {},
        severity: 'high',
      };
      world.events.push(ev);
      world.environment.headline = `【突发干预】${card.title} — ${card.subtitle}`;
      LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
      feedback = `命运卡牌【${card.title}】已降临世界！`;
    } else if (payload.kind === 'custom_event' && payload.message) {
      if (!budget.unlimitedSandbox) {
        if (budget.points < budget.customEventCost) {
          throw new Error(
            `命运点不足（自定义突发设定需 ${budget.customEventCost} 点，当前仅剩 ${budget.points} 点）。`
          );
        }
        budget.points = safeClamp(budget.points - budget.customEventCost, 0, budget.maxPoints, 0);
      }

      const title = payload.title?.trim() || `突发异变：${payload.message.trim().slice(0, 16)}`;
      const msg = payload.message.trim();
      const isPositive = /涨薪|补贴|救援|透明|公开|和解|物资到达|丰收|放粮|和平|好消息/.test(msg);
      const isCrisis = /停电|泄露|爆炸|封锁|裁员|暴涨|失踪|疫情|罢工|内鬼|崩盘|洪灾|恐慌|断网/.test(msg);

      if (isPositive && !isCrisis) {
        this.applyVitalDelta(world, { trust: 10, morale: 12, panic: -11, resources: 8 });
      } else {
        this.applyVitalDelta(world, { panic: 14, order: -9, trust: -8 });
      }

      for (const npc of world.npcs) {
        npc.memories.push({
          id: `mem_ce_${tick}_${npc.avatarSeed}_${Date.now().toString(36)}`,
          tick,
          summary: `突发事件【${title}】：${msg.slice(0, 44)}`,
          category: 'event',
          salience: 0.96,
          emotionalImpact: isPositive && !isCrisis ? 0.6 : -0.7,
          relatedNpcIds: [],
        });
        if (npc.memories.length > 24) npc.memories.shift();
        if (isPositive && !isCrisis) {
          npc.emotions.hope = safeClamp(npc.emotions.hope + 12, 0, 100, npc.emotions.hope);
          npc.emotions.trust = safeClamp(npc.emotions.trust + 9, 0, 100, npc.emotions.trust);
          npc.emotions.fear = safeClamp(npc.emotions.fear - 9, 0, 100, npc.emotions.fear);
        } else {
          npc.emotions.fear = safeClamp(npc.emotions.fear + 13, 0, 100, npc.emotions.fear);
          npc.emotions.trust = safeClamp(npc.emotions.trust - 7, 0, 100, npc.emotions.trust);
          npc.emotions.stress = safeClamp(npc.emotions.stress + 11, 0, 100, npc.emotions.stress);
        }
      }

      const ev: WorldEvent = {
        id: `ev_cust_${tick}_${Date.now().toString(36)}`,
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'intervention',
        title,
        description: msg,
        zoneId: payload.targetZoneId,
        actorIds: world.npcs.slice(0, 4).map((n) => n.id),
        impact: isPositive && !isCrisis ? { trust: 10, panic: -11 } : { panic: 14, order: -9 },
        severity: 'critical',
      };
      world.events.push(ev);
      world.environment.headline = `【实时设定】${title}`;
      LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
      feedback = `自定义世界事件【${title}】已广播至全城，所有角色正在重构判断！`;
    }

    this.enforceWorldInvariants(world);
    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return { world, feedback, npcReply, discoveredClue };
  }

  /**
   * Multiverse Branching: Snapshots the active branch and forks a brand-new
   * divergent Worldline from the current tick!
   */
  public forkBranch(worldId: string, label?: string, reason?: string): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    this.pause(worldId);

    const current = managed.active;
    this.ensureV2State(current);
    this.syncBranchMeta(managed);
    managed.branchSnapshots.set(current.activeBranchId, deepClone(current));

    const branchIndex = current.branches.length;
    const greek = BRANCH_GREEK[branchIndex] || `W${branchIndex + 1}`;
    const newBranchId = `branch_${Date.now().toString(36)}_${branchIndex}`;
    const newLabel = label?.trim() || `世界线 ${greek} · 分叉@${current.environment.tick}刻`;
    const newReason =
      reason?.trim() ||
      `从 ${current.branches.find((b) => b.id === current.activeBranchId)?.label || '原点'} 注入新变量`;

    const newMeta: WorldlineBranchMeta = {
      id: newBranchId,
      label: newLabel,
      parentBranchId: current.activeBranchId,
      forkTick: current.environment.tick,
      forkReason: newReason,
      createdAt: new Date().toISOString(),
      currentTick: current.environment.tick,
      headline: current.environment.headline,
      vitals: deepClone(current.environment.vitals),
    };

    const updatedBranches = [...current.branches, newMeta];
    const sharedUnlocked = [...(current.unlockedEndingIds || [])];
    // Sync branch list & codex trophies across all stored branch snapshots
    for (const snap of managed.branchSnapshots.values()) {
      snap.branches = deepClone(updatedBranches);
      snap.unlockedEndingIds = [...sharedUnlocked];
    }

    const forkedWorld = deepClone(current);
    forkedWorld.activeBranchId = newBranchId;
    forkedWorld.branches = deepClone(updatedBranches);
    forkedWorld.unlockedEndingIds = [...sharedUnlocked];
    forkedWorld.latestReport = undefined;
    forkedWorld.ending = null;
    if (forkedWorld.status === 'completed') {
      forkedWorld.status = 'paused';
      forkedWorld.environment.maxTicks = Math.max(
        forkedWorld.environment.maxTicks,
        forkedWorld.environment.tick + 12
      );
    }
    forkedWorld.events.push({
      id: `ev_fork_${Date.now().toString(36)}`,
      tick: forkedWorld.environment.tick,
      clockLabel: forkedWorld.environment.clockLabel,
      kind: 'milestone',
      title: `世界线分裂：${newLabel}`,
      description: `蝴蝶效应分叉已建立（${newReason}）。现在注入不同变量，即可对比两条平行未来的结局差异！`,
      actorIds: [],
      impact: {},
      severity: 'medium',
    });

    managed.active = forkedWorld;
    managed.branchSnapshots.set(newBranchId, deepClone(forkedWorld));
    this.store.saveWorld(forkedWorld);
    this.callbacks.onWorldUpdate(forkedWorld, 'world_state');
    return forkedWorld;
  }

  public switchBranch(worldId: string, branchId: string): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    this.pause(worldId);

    // Save current before switching
    this.syncBranchMeta(managed);
    managed.branchSnapshots.set(managed.active.activeBranchId, deepClone(managed.active));

    const target = managed.branchSnapshots.get(branchId);
    if (!target) throw new Error(`Branch ${branchId} not found`);

    const latestBranches = deepClone(managed.active.branches);
    const sharedUnlocked = [...(managed.active.unlockedEndingIds || [])];
    const restored = deepClone(target);
    restored.branches = latestBranches;
    restored.unlockedEndingIds = sharedUnlocked;
    restored.activeBranchId = branchId;
    if (restored.status === 'running') {
      restored.status = 'paused';
    }
    this.ensureV2State(restored);

    managed.active = restored;
    this.callbacks.onWorldUpdate(restored, 'world_state');
    return restored;
  }

  public compareBranches(worldId: string, branchAId: string, branchBId: string): WorldlineDiffReport {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    this.syncBranchMeta(managed);
    managed.branchSnapshots.set(managed.active.activeBranchId, deepClone(managed.active));

    const worldA = managed.branchSnapshots.get(branchAId);
    const worldB = managed.branchSnapshots.get(branchBId);
    if (!worldA || !worldB) throw new Error('One or both branches not found');

    const metaA = managed.active.branches.find((b) => b.id === branchAId)!;
    const metaB = managed.active.branches.find((b) => b.id === branchBId)!;

    const vA = worldA.environment.vitals;
    const vB = worldB.environment.vitals;
    const vitalsDelta = {
      order: Math.round(vB.order - vA.order),
      trust: Math.round(vB.trust - vA.trust),
      resources: Math.round(vB.resources - vA.resources),
      panic: Math.round(vB.panic - vA.panic),
      morale: Math.round(vB.morale - vA.morale),
    };

    const avgVitalGap =
      (Math.abs(vitalsDelta.order) +
        Math.abs(vitalsDelta.trust) +
        Math.abs(vitalsDelta.resources) +
        Math.abs(vitalsDelta.panic) +
        Math.abs(vitalsDelta.morale)) /
      5;

    const npcFateDiffs = worldA.npcs.map((nA) => {
      const nB = worldB.npcs.find((x) => x.id === nA.id) || nA;
      const zoneAName = worldA.zones.find((z) => z.id === nA.zoneId)?.name || nA.zoneId;
      const zoneBName = worldB.zones.find((z) => z.id === nB.zoneId)?.name || nB.zoneId;
      const stanceDiff = Math.round((nB.beliefs[0]?.stance ?? 0) - (nA.beliefs[0]?.stance ?? 0));
      const moodChanged = nA.dominantMood !== nB.dominantMood;
      return {
        npcId: nA.id,
        npcName: nA.name,
        role: nA.role,
        moodA: nA.dominantMood,
        moodB: nB.dominantMood,
        zoneA: zoneAName,
        zoneB: zoneBName,
        beliefShiftSummary: moodChanged
          ? `情绪从【${nA.dominantMood}】转向【${nB.dominantMood}】，立场偏移 ${stanceDiff >= 0 ? `+${stanceDiff}` : stanceDiff}`
          : `核心立场偏移 ${stanceDiff >= 0 ? `+${stanceDiff}` : stanceDiff}，活动于${zoneBName}`,
      };
    });

    const changedMoodCount = npcFateDiffs.filter((d) => d.moodA !== d.moodB).length;
    const divergenceIndex = safeClamp(
      Math.round(avgVitalGap * 1.35 + (changedMoodCount / Math.max(1, npcFateDiffs.length)) * 45),
      0,
      100,
      0
    );

    const titlesA = new Set(worldA.events.map((e) => e.title));
    const uniqueB = worldB.events.filter((e) => !titlesA.has(e.title)).slice(-4);
    const keyDivergenceMoments = uniqueB.map((e) => `[${e.clockLabel}] ${e.title}`);

    const summary =
      divergenceIndex >= 55
        ? `强蝴蝶效应分叉（偏移指数 ${divergenceIndex}%）：【${metaB.label}】与【${metaA.label}】走向了截然不同的社会演化轨迹，${changedMoodCount} 位核心角色的命运与心态发生逆转。`
        : divergenceIndex >= 22
          ? `中度演化分叉（偏移指数 ${divergenceIndex}%）：关键干预正在逐步放大差异，恐慌差值 ${vitalsDelta.panic >= 0 ? '+' : ''}${vitalsDelta.panic}、信任差值 ${vitalsDelta.trust >= 0 ? '+' : ''}${vitalsDelta.trust}。`
          : `轻度分叉（偏移指数 ${divergenceIndex}%）：两条世界线尚处于分叉初期，建议在【${metaB.label}】注入更强变量并推进 6–10 刻观察级联效应。`;

    return {
      branchA: metaA,
      branchB: metaB,
      divergenceIndex,
      vitalsDelta,
      seriesA: worldA.vitalsHistory,
      seriesB: worldB.vitalsHistory,
      npcFateDiffs,
      keyDivergenceMoments,
      summary,
    };
  }

  public attachReport(worldId: string, report: SimulationReport): SimulationReport {
    const managed = this.ensureManaged(worldId);
    if (!managed) return report;
    const synced = this.syncReportWithEnding(managed.active, report);
    managed.active.latestReport = synced;
    const activeMeta = managed.active.branches.find((b) => b.id === managed.active.activeBranchId);
    if (activeMeta) activeMeta.archetypeTag = synced.archetypeTitle;
    this.syncBranchMeta(managed);
    this.store.saveWorld(managed.active);
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return synced;
  }

  private syncReportWithEnding(world: WorldState, report: SimulationReport): SimulationReport {
    if (!world.ending) return report;
    const rec = world.ending;
    const end = rec.ending;
    const shortName = (end.title.split(/[·\s]/)[0] || end.title).trim();
    const badge =
      end.rank === 'CHAOS'
        ? `混沌·${shortName.slice(0, 2)}`
        : `${end.rank}·${shortName.slice(0, 4)}`;

    return {
      ...report,
      archetypeBadge: badge,
      archetypeTitle: `${end.rank}级结局 · ${end.title}`,
      dramaticHeadline: `${end.title}：《${world.title}》${
        rec.missionCompleted ? '使命达成收官' : `第${rec.unlockedAtTick}刻终局定音`
      }`,
      subHeadline: `${rec.worldlineLabel} · 评分 ${rec.score}/1000 · 关键线索 ${rec.keyStats.cluesFound} 条 · 危机抉择 ${rec.keyStats.dilemmasResolved} 次`,
      executiveSummary: `${end.verdict}${end.epilogue ? ` ${end.epilogue}` : ''}`,
    };
  }

  public disposeAll(): void {
    for (const m of this.worlds.values()) {
      this.stopTimer(m);
    }
  }

  // ---- Internal Helpers ----------------------------------------------------

  private ensureV2State(world: WorldState): void {
    hydrateCharacterDepth(world);
    if (!world.availableMissions || world.availableMissions.length === 0) {
      world.availableMissions = buildMissionsForScenario(world.scenarioId);
    }
    if (!world.activeMission) {
      world.activeMission = deepClone(world.availableMissions[0]);
    }
    if (!world.fateBudget) {
      world.fateBudget = {
        points: 8,
        maxPoints: 12,
        regenPerTick: 1,
        unlimitedSandbox: false,
        cardCostDefault: 2,
        whisperCost: 1,
        customEventCost: 2,
      };
    }
    if (world.activeDilemma === undefined) world.activeDilemma = null;
    if (!world.resolvedDilemmas) world.resolvedDilemmas = [];
    if (!world.pendingRipples) world.pendingRipples = [];
    if (!world.clues) world.clues = [];
    if (!world.confrontations) world.confrontations = [];
    if (world.ending === undefined) world.ending = null;
    if (!world.unlockedEndingIds) world.unlockedEndingIds = [];
    if (world.contradictionsDetected === undefined) world.contradictionsDetected = 0;
  }

  private applyVitalDelta(world: WorldState, delta: Partial<WorldState['environment']['vitals']>): void {
    const v = world.environment.vitals;
    if (delta.order) v.order = safeClamp(v.order + delta.order, 0, 100, v.order);
    if (delta.trust) v.trust = safeClamp(v.trust + delta.trust, 0, 100, v.trust);
    if (delta.resources) v.resources = safeClamp(v.resources + delta.resources, 0, 100, v.resources);
    if (delta.panic) v.panic = safeClamp(v.panic + delta.panic, 0, 100, v.panic);
    if (delta.morale) v.morale = safeClamp(v.morale + delta.morale, 0, 100, v.morale);
  }

  private applyRuleDelta(world: WorldState, delta: Partial<WorldState['environment']['rules']>): void {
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

  private addClueToDossier(
    world: WorldState,
    clueSpec: Omit<ClueItem, 'discoveredAtTick' | 'usedInConfrontation'>,
    tick: number
  ): ClueItem | undefined {
    const clues = world.clues || (world.clues = []);
    if (clues.some((c) => c.id === clueSpec.id)) return undefined;

    const item: ClueItem = {
      id: clueSpec.id,
      title: clueSpec.title,
      summary: clueSpec.summary,
      sourceNpcId: clueSpec.sourceNpcId,
      sourceNpcName: clueSpec.sourceNpcName,
      targetNpcId: clueSpec.targetNpcId,
      zoneId: clueSpec.zoneId,
      reliability: clueSpec.reliability,
      discoveredAtTick: tick,
      usedInConfrontation: false,
    };
    clues.unshift(item);

    const ev: WorldEvent = {
      id: `ev_clue_${tick}_${Date.now().toString(36)}`,
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'clue_found',
      title: `线索入档：${item.title}`,
      description: item.summary,
      zoneId: item.zoneId,
      actorIds: item.sourceNpcId ? [item.sourceNpcId] : [],
      impact: {},
      severity: item.reliability === 'smoking_gun' ? 'high' : 'medium',
    };
    world.events.push(ev);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
    return item;
  }

  private processDueRipples(world: WorldState, newEvents: WorldEvent[]): void {
    const pending = world.pendingRipples || [];
    if (pending.length === 0) return;

    const tick = world.environment.tick;
    const stillPending = [];
    for (const ripple of pending) {
      if (ripple.triggerTick <= tick) {
        if (ripple.vitals) this.applyVitalDelta(world, ripple.vitals);
        if (ripple.ruleDelta) this.applyRuleDelta(world, ripple.ruleDelta);
        if (ripple.headline) world.environment.headline = ripple.headline;

        const ev: WorldEvent = {
          id: `ev_rip_${tick}_${Date.now().toString(36)}`,
          tick,
          clockLabel: world.environment.clockLabel,
          kind: 'dilemma',
          title: ripple.title,
          description: `【因果余波 · 源于「${ripple.sourceDilemmaTitle.slice(0, 16)}」】${ripple.description}`,
          actorIds: world.npcs.slice(0, 3).map((n) => n.id),
          impact: ripple.vitals || {},
          severity: 'high',
        };
        world.events.push(ev);
        newEvents.push(ev);
        LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
        this.callbacks.onNotification(world.worldId, {
          level: (ripple.vitals?.panic ?? 0) > 0 ? 'warn' : 'info',
          title: ripple.title,
          message: ripple.description,
        });
      } else {
        stillPending.push(ripple);
      }
    }
    world.pendingRipples = stillPending;
  }

  private tryPassiveClueDiscovery(world: WorldState, newEvents: WorldEvent[]): void {
    const catalog = getCluesForScenario(world);
    const owned = new Set((world.clues || []).map((c) => c.id));
    const npcsHere = new Set(world.npcs.filter((n) => n.zoneId === world.player.zoneId).map((n) => n.id));
    const hit = catalog.find(
      (c) => !owned.has(c.id) && c.zoneId === world.player.zoneId && (!c.sourceNpcId || npcsHere.has(c.sourceNpcId))
    );
    if (!hit) return;

    const added = this.addClueToDossier(world, hit, world.environment.tick);
    if (added) {
      const latestEv = world.events[world.events.length - 1];
      if (latestEv) newEvents.push(latestEv);
      this.callbacks.onNotification(world.worldId, {
        level: 'success',
        title: `暗访截获线索：${added.title}`,
        message: added.summary.slice(0, 66),
      });
    }
  }

  private enforceWorldInvariants(world: WorldState): void {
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

  private refreshMissionProgress(world: WorldState): void {
    if (world.availableMissions) {
      world.availableMissions = world.availableMissions.map((m) => evaluateMissionProgress(world, m));
    }
    if (world.activeMission) {
      world.activeMission = evaluateMissionProgress(world, world.activeMission);
    }
  }

  private unlockAndAttachEnding(managed: ManagedWorld, world: WorldState): UnlockedEndingRecord {
    const record = evaluateWorldEnding(world);
    world.ending = record;
    world.latestReport = undefined; // Force fresh Chronicle Poster synced to this unlocked Ending!
    const unlocked = world.unlockedEndingIds || (world.unlockedEndingIds = []);
    if (!unlocked.includes(record.ending.id)) {
      unlocked.push(record.ending.id);
    }
    // Sync trophy unlocks across all parallel branches in this world
    for (const snap of managed.branchSnapshots.values()) {
      snap.unlockedEndingIds = [...unlocked];
    }

    const activeMeta = world.branches.find((b) => b.id === world.activeBranchId);
    if (activeMeta) {
      activeMeta.archetypeTag = `【${record.ending.rank}】${record.ending.title}`;
    }

    const ev: WorldEvent = {
      id: `ev_end_${world.environment.tick}_${Date.now().toString(36)}`,
      tick: world.environment.tick,
      clockLabel: world.environment.clockLabel,
      kind: 'ending',
      title: `世界线结局【${record.ending.rank}】：${record.ending.title}`,
      description: record.ending.verdict,
      actorIds: world.npcs.slice(0, 3).map((n) => n.id),
      impact: {},
      severity: 'high',
    };
    world.events.push(ev);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
    this.callbacks.onEndingUnlocked?.(world.worldId, record);
    return record;
  }

  private startTimer(managed: ManagedWorld): void {
    this.stopTimer(managed);
    const scheduleNext = () => {
      if (managed.active.status !== 'running') return;
      if (managed.active.activeDilemma) {
        managed.active.status = 'paused';
        return;
      }
      managed.timer = setTimeout(async () => {
        if (managed.active.status !== 'running') return;
        await this.stepOnce(managed.active.worldId);
        scheduleNext();
      }, managed.active.speedMs);
    };
    scheduleNext();
  }

  private stopTimer(managed: ManagedWorld): void {
    if (managed.timer) {
      clearTimeout(managed.timer);
      managed.timer = null;
    }
  }

  private syncBranchMeta(managed: ManagedWorld): void {
    const world = managed.active;
    const meta = world.branches.find((b) => b.id === world.activeBranchId);
    if (meta) {
      meta.currentTick = world.environment.tick;
      meta.headline = world.environment.headline;
      meta.vitals = deepClone(world.environment.vitals);
    }
    managed.branchSnapshots.set(world.activeBranchId, deepClone(world));
  }
}
