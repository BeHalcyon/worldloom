import {
  DOMAIN_LAW_PACKS,
  type CheckpointForkPayload,
  type ClueItem,
  type CognitionMode,
  type DomainLawPack,
  type DomainLawPackId,
  type EndingDefinition,
  type EvidenceConfrontationResponse,
  type GroupDialogueEntry,
  type HotSeatPlayer,
  type IngestionSourceKind,
  type InterventionPayload,
  type ManuscriptAuditReport,
  type MarkdownExportFormat,
  type MarkdownExportResult,
  type MonteCarloPolicyPreset,
  type MonteCarloReport,
  type PlayMode,
  type PlayerPersona,
  type ProviderConfig,
  type ProviderStatusResponse,
  type RashomonRevealItem,
  type ServerWsMessage,
  type SimulationReport,
  type ThemeStyle,
  type UnlockedEndingRecord,
  type Vec2,
  type WorldEnvironment,
  type WorldState,
  type WorldlineDiffReport,
} from '@worldloom/shared';
import {
  reproduceAndForkStressRun,
  runMonteCarloStressTest,
} from '../../../server/src/engine/monteCarloEngine.js';
import { OracleAgent } from '../../../server/src/engine/oracleAgent.js';
import { SimulationEngine, buildDefaultRolesForScenario } from '../../../server/src/engine/simulationEngine.js';
import { LocalTemporalGraphRAG } from '../../../server/src/graph/graphRag.js';
import type { ProviderManager as ServerProviderManager } from '../../../server/src/llm/providerManager.js';
import { BUILTIN_SCENARIOS, getScenarioById } from '../../../server/src/scenarios/index.js';
import { WorldForge } from '../../../server/src/scenarios/worldForge.js';
import type { SavedWorldItem, ScenarioCardInfo } from '../api/client.js';
import { ProviderManager } from './browserProvider.js';

type WorldMessageListener = (msg: ServerWsMessage) => void;

function clone<T>(value: T): T {
  return structuredClone(value);
}

class BrowserBackend {
  private readonly providerManager: ProviderManager;
  private readonly engine: SimulationEngine;
  private readonly oracle: OracleAgent;
  private readonly worldForge: WorldForge;
  private readonly subscribers = new Map<string, Set<WorldMessageListener>>();

  constructor() {
    this.providerManager = new ProviderManager();
    const compatProvider = this.providerManager as unknown as ServerProviderManager;

    this.engine = new SimulationEngine(compatProvider, {
      onWorldUpdate: (world, kind) => {
        this.emitToWorld(world.worldId, { type: kind, payload: world });
      },
      onThoughtStream: (payload) => {
        this.emitToWorld(payload.worldId, { type: 'thought_stream', payload });
      },
      onNotification: (worldId, payload) => {
        this.emitToWorld(worldId, { type: 'notification', payload });
      },
      onDilemmaTriggered: (worldId, dilemma) => {
        this.emitToWorld(worldId, { type: 'dilemma_triggered', payload: { worldId, dilemma } });
      },
      onConfrontationEvent: (worldId, scene) => {
        this.emitToWorld(worldId, { type: 'confrontation_event', payload: { worldId, scene } });
      },
      onEndingUnlocked: (worldId, record) => {
        this.emitToWorld(worldId, { type: 'ending_unlocked', payload: { worldId, record } });
      },
    });

    this.oracle = new OracleAgent(compatProvider);
    this.worldForge = new WorldForge(compatProvider);

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.engine.disposeAll();
        this.providerManager.dispose();
      });
    }
  }

  private emitToWorld(worldId: string, msg: ServerWsMessage): void {
    const listeners = this.subscribers.get(worldId);
    if (!listeners || listeners.size === 0) return;

    for (const listener of Array.from(listeners)) {
      try {
        listener(clone(msg));
      } catch {
        // Isolate subscriber callback errors from the engine loop
      }
    }
  }

  public subscribeWorld(worldId: string, onMessage: WorldMessageListener): () => void {
    let listeners = this.subscribers.get(worldId);
    if (!listeners) {
      listeners = new Set();
      this.subscribers.set(worldId, listeners);
    }
    listeners.add(onMessage);

    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const world = this.engine.getWorld(worldId);
      if (world) {
        onMessage({ type: 'world_state', payload: clone(world) });
      }
    });

    return () => {
      active = false;
      const set = this.subscribers.get(worldId);
      if (!set) return;
      set.delete(onMessage);
      if (set.size === 0) {
        this.subscribers.delete(worldId);
      }
    };
  }

  // ---- Scenarios & Worlds --------------------------------------------------

  public async getScenarios(): Promise<{ scenarios: ScenarioCardInfo[] }> {
    return {
      scenarios: BUILTIN_SCENARIOS.map((s) => ({
        id: s.id,
        title: s.title,
        subtitle: s.subtitle,
        tagline: s.tagline,
        theme: s.theme,
        difficulty: s.difficulty,
        durationLabel: s.durationLabel,
        coverAccent: s.coverAccent,
        premise: s.premise,
        isQuickStarter: Boolean(s.isQuickStarter),
        maxTicks: s.maxTicks,
        playableRoles: buildDefaultRolesForScenario(s),
        npcCount: s.npcs.length,
        zoneCount: s.zones.length,
        factionCount: s.factions.length,
        factions: s.factions.map((f) => ({ name: f.name, color: f.color })),
        castPreview: s.npcs.slice(0, s.isQuickStarter ? 8 : 6).map((n) => ({
          id: n.id,
          name: n.name,
          role: n.role,
          avatarColor: n.avatarColor,
          avatarSeed: n.avatarSeed,
          dominantMood: n.dominantMood,
          factionId: n.factionId,
        })),
      })),
    };
  }

  public async listWorlds(): Promise<{ worlds: SavedWorldItem[] }> {
    return { worlds: clone(this.engine.listSavedWorlds()) };
  }

  public async createWorld(scenarioId: string): Promise<{ world: WorldState }> {
    const scenario = getScenarioById(scenarioId || 'layoff_eve');
    if (!scenario) {
      throw new Error(`Scenario '${scenarioId}' not found`);
    }
    const world = this.engine.createWorldFromScenario(scenario);
    return { world: clone(world) };
  }

  public async createWorldFromCheckpoint(
    payload: CheckpointForkPayload
  ): Promise<{ world: WorldState }> {
    if (!payload || !payload.scenarioId) {
      throw new Error('scenarioId is required');
    }
    const world = this.engine.createWorldFromCheckpoint(payload);
    return { world: clone(world) };
  }

  public async getDomainPacks(): Promise<{ packs: DomainLawPack[] }> {
    return { packs: clone(DOMAIN_LAW_PACKS) };
  }

  public async forgeWorld(payload: {
    title?: string;
    seedText: string;
    theme: ThemeStyle;
    agentCount: number;
    domainPackId?: DomainLawPackId;
  }): Promise<{ world: WorldState }> {
    const seedText = String(payload.seedText || '').trim();
    if (seedText.length < 10) {
      throw new Error('请输入至少 10 个字的场景描述、新闻或故事种子文本。');
    }
    const scenario = await this.worldForge.forge({
      title: payload.title ? String(payload.title) : undefined,
      seedText,
      theme: payload.theme || 'corporate',
      agentCount: Number(payload.agentCount) || 12,
      domainPackId: payload.domainPackId,
    });
    const world = this.engine.createWorldFromScenario(scenario);
    return { world: clone(world) };
  }

  public async ingestDocument(payload: {
    title?: string;
    documentText: string;
    sourceKind: IngestionSourceKind;
    theme?: ThemeStyle;
    domainPackId?: DomainLawPackId;
    agentCount?: number;
    auditOnly?: boolean;
  }): Promise<{ audit: ManuscriptAuditReport; world?: WorldState }> {
    const documentText = String(payload.documentText || '').trim();
    if (documentText.length < 20) {
      throw new Error('请输入至少 20 字的小说草稿、会议纪要或危机预案文本。');
    }
    const sourceKind: IngestionSourceKind =
      payload.sourceKind === 'meeting_brief' || payload.sourceKind === 'crisis_plan'
        ? payload.sourceKind
        : 'novel_manuscript';

    if (payload.auditOnly) {
      const audit = this.worldForge.auditDocument({
        title: payload.title ? String(payload.title) : undefined,
        documentText,
        sourceKind,
        theme: payload.theme,
        domainPackId: payload.domainPackId,
        agentCount: payload.agentCount,
      });
      return { audit: clone(audit) };
    }

    const { audit, scenario } = await this.worldForge.auditAndIngestDocument({
      title: payload.title ? String(payload.title) : undefined,
      documentText,
      sourceKind,
      theme: payload.theme,
      domainPackId: payload.domainPackId,
      agentCount: payload.agentCount,
    });
    const world = this.engine.createWorldFromScenario(scenario);
    return { audit: clone(audit), world: clone(world) };
  }

  public async getWorld(worldId: string): Promise<{ world: WorldState }> {
    const world = this.engine.getWorld(worldId);
    if (!world) throw new Error('World not found');
    return { world: clone(world) };
  }

  public async deleteWorld(worldId: string): Promise<{ ok: boolean }> {
    return { ok: this.engine.deleteWorld(worldId) };
  }

  public async startWorld(worldId: string): Promise<{ world: WorldState }> {
    const world = this.engine.start(worldId);
    if (!world) throw new Error('World not found');
    return { world: clone(world) };
  }

  public async pauseWorld(worldId: string): Promise<{ world: WorldState }> {
    const world = this.engine.pause(worldId);
    if (!world) throw new Error('World not found');
    return { world: clone(world) };
  }

  public async stepWorld(worldId: string): Promise<{ world: WorldState }> {
    const world = await this.engine.stepOnce(worldId);
    if (!world) throw new Error('World not found');
    return { world: clone(world) };
  }

  public async updateWorldSettings(
    worldId: string,
    payload: {
      playMode?: PlayMode;
      cognitionMode?: CognitionMode;
      speedMs?: number;
      rules?: Partial<WorldEnvironment['rules']>;
      playerPersona?: PlayerPersona | null;
      fogOfWarEnabled?: boolean;
      domainPackId?: DomainLawPackId;
    }
  ): Promise<{ world: WorldState }> {
    const world = this.engine.updateSettings(worldId, payload);
    if (!world) throw new Error('World not found');
    return { world: clone(world) };
  }

  // ---- V4 Breakthroughs: Monte Carlo Stress Test, Fog Reveal & Hot-Seat ----

  public async runStressTest(
    worldId: string,
    payload?: {
      runCount?: number;
      policyPreset?: MonteCarloPolicyPreset;
      maxHorizonTicks?: number;
    }
  ): Promise<{ report: MonteCarloReport }> {
    const world = this.engine.getWorld(worldId);
    if (!world) throw new Error('World not found');
    const report = await runMonteCarloStressTest(world, payload);
    return { report: clone(report) };
  }

  public async jumpToStressTestRun(
    worldId: string,
    payload: {
      seed: number;
      policyPreset: MonteCarloPolicyPreset;
      label?: string;
      maxHorizonTicks?: number;
    }
  ): Promise<{ world: WorldState }> {
    const world = await reproduceAndForkStressRun(
      this.engine,
      worldId,
      Number(payload.seed),
      payload.policyPreset || 'baseline',
      payload.label,
      payload.maxHorizonTicks
    );
    return { world: clone(world) };
  }

  public async revealFog(
    worldId: string
  ): Promise<{ world: WorldState; timeline: RashomonRevealItem[] }> {
    const result = this.engine.revealFog(worldId);
    return clone(result);
  }

  public async updateHotSeat(
    worldId: string,
    payload: {
      action: 'configure' | 'next_seat' | 'dismiss_curtain' | 'disable';
      seats?: HotSeatPlayer[];
      enableCurtain?: boolean;
    }
  ): Promise<{ world: WorldState }> {
    let world: WorldState;
    if (payload.action === 'configure') {
      const seats = Array.isArray(payload.seats) ? payload.seats : [];
      if (seats.length < 2) {
        throw new Error('多人同屏热座模式至少需要配置 2 位席位角色。');
      }
      world = this.engine.configureHotSeat(worldId, seats, payload.enableCurtain ?? true);
    } else if (payload.action === 'next_seat') {
      world = this.engine.advanceHotSeatTurn(worldId);
    } else if (payload.action === 'dismiss_curtain') {
      world = this.engine.dismissHotSeatCurtain(worldId);
    } else if (payload.action === 'disable') {
      world = this.engine.disableHotSeat(worldId);
    } else {
      throw new Error(`Unsupported hot-seat action '${String(payload.action)}'`);
    }
    return { world: clone(world) };
  }

  // ---- Real-Time Interventions & V2 Gameplay Loop --------------------------

  public async intervene(
    worldId: string,
    payload: InterventionPayload
  ): Promise<{
    world: WorldState;
    feedback: string;
    npcReply?: {
      npcName: string;
      reply: string;
      innerMonologue: string;
      isDeceptive: boolean;
      engineUsed?: string;
      fallbackReason?: string;
      latencyMs?: number;
      moodShiftNote?: string;
    };
    discoveredClue?: ClueItem;
    engineUsed?: string;
    fallbackReason?: string;
    latencyMs?: number;
    moodShiftNote?: string;
  }> {
    const result = await this.engine.applyIntervention(worldId, payload);
    return clone(result);
  }

  public async groupSpeak(
    worldId: string,
    payload: { targetNpcIds: string[]; message: string }
  ): Promise<{ world: WorldState; entry: GroupDialogueEntry }> {
    const result = await this.engine.processGroupSpeak(worldId, payload.targetNpcIds, payload.message);
    return clone(result);
  }

  public async movePlayer(
    worldId: string,
    payload: { position?: Vec2; zoneId?: string }
  ): Promise<{ world: WorldState }> {
    const world = this.engine.movePlayer(worldId, payload.position, payload.zoneId);
    if (!world) throw new Error('World not found');
    return { world: clone(world) };
  }

  public async resolveDilemma(
    worldId: string,
    dilemmaId: string,
    choiceId: string
  ): Promise<{
    world: WorldState;
    outcomeHeadline: string;
    outcomeNarrative: string;
    grantedClue?: ClueItem;
  }> {
    if (!dilemmaId || !choiceId) {
      throw new Error('dilemmaId and choiceId are required');
    }
    const result = this.engine.resolveDilemma(worldId, dilemmaId, choiceId);
    return clone(result);
  }

  public async selectMission(worldId: string, missionId: string): Promise<{ world: WorldState }> {
    if (!missionId) throw new Error('missionId is required');
    const world = this.engine.selectMission(worldId, missionId);
    return { world: clone(world) };
  }

  public async setFateMode(worldId: string, unlimitedSandbox: boolean): Promise<{ world: WorldState }> {
    const world = this.engine.setFateMode(worldId, unlimitedSandbox);
    return { world: clone(world) };
  }

  public async getClues(worldId: string): Promise<{ clues: ClueItem[]; totalAvailable: number }> {
    return clone(this.engine.getClueStatus(worldId));
  }

  public async investigateClue(
    worldId: string,
    zoneId?: string
  ): Promise<{ world: WorldState; discoveredClue: ClueItem | null; message: string }> {
    return clone(this.engine.investigateZone(worldId, zoneId));
  }

  public async confrontEvidence(
    worldId: string,
    clueId: string,
    targetNpcId: string
  ): Promise<EvidenceConfrontationResponse> {
    if (!clueId || !targetNpcId) {
      throw new Error('clueId and targetNpcId are required');
    }
    const result = await this.engine.confrontWithEvidence(worldId, clueId, targetNpcId);
    return clone(result);
  }

  public async getEndingCodex(worldId: string): Promise<{
    ending: UnlockedEndingRecord | null;
    unlockedEndingIds: string[];
    catalog: EndingDefinition[];
  }> {
    return clone(this.engine.getEndingCodex(worldId, false));
  }

  public async evaluateEnding(worldId: string): Promise<{
    ending: UnlockedEndingRecord | null;
    unlockedEndingIds: string[];
    catalog: EndingDefinition[];
  }> {
    return clone(this.engine.getEndingCodex(worldId, true));
  }

  // ---- Multiverse Worldline Branching & Diff -------------------------------

  public async forkBranch(
    worldId: string,
    payload: { label?: string; reason?: string }
  ): Promise<{ world: WorldState }> {
    const world = this.engine.forkBranch(worldId, payload.label, payload.reason);
    return { world: clone(world) };
  }

  public async switchBranch(worldId: string, branchId: string): Promise<{ world: WorldState }> {
    const world = this.engine.switchBranch(worldId, branchId);
    return { world: clone(world) };
  }

  public async diffBranches(
    worldId: string,
    branchA: string,
    branchB: string
  ): Promise<{ diff: WorldlineDiffReport }> {
    const diff = this.engine.compareBranches(worldId, branchA, branchB);
    return { diff: clone(diff) };
  }

  // ---- GraphRAG, Oracle ReportAgent & NPC Interview ------------------------

  public async queryGraph(
    worldId: string,
    q: string,
    focus?: string
  ): Promise<{ snippets: string[]; nodeCount: number; edgeCount: number }> {
    const world = this.engine.getWorld(worldId);
    if (!world) throw new Error('World not found');
    const snippets = LocalTemporalGraphRAG.retrieve(world.graph, q || '', focus, 8);
    return {
      snippets,
      nodeCount: world.graph.nodes.length,
      edgeCount: world.graph.edges.length,
    };
  }

  public async generateReport(
    worldId: string,
    enhanceWithAi?: boolean
  ): Promise<{ report: SimulationReport }> {
    const world = this.engine.getWorld(worldId);
    if (!world) throw new Error('World not found');
    const report = await this.oracle.generateReport(world, { enhanceWithAi: Boolean(enhanceWithAi) });
    const syncedReport = this.engine.attachReport(world.worldId, report);
    return { report: clone(syncedReport) };
  }

  public async askOracle(worldId: string, question: string): Promise<{ answer: string; engineUsed: string }> {
    const world = this.engine.getWorld(worldId);
    if (!world) throw new Error('World not found');
    const trimmed = String(question || '').trim();
    if (!trimmed) throw new Error('Question is required');
    return this.oracle.queryOracle(world, trimmed);
  }

  public async interviewNpc(
    worldId: string,
    npcId: string,
    question: string
  ): Promise<{
    reply: string;
    innerThought: string;
    engineUsed: string;
    fallbackReason?: string;
    latencyMs?: number;
    moodShiftNote?: string;
  }> {
    const world = this.engine.getWorld(worldId);
    if (!world) throw new Error('World not found');
    const npc = world.npcs.find((n) => n.id === npcId);
    if (!npc) throw new Error('NPC not found');
    const trimmed = String(question || '').trim();
    if (!trimmed) throw new Error('Question is required');
    const res = await this.oracle.interviewNpc(world, npc, trimmed);
    this.engine.recordInterviewDialogue(
      world.worldId,
      npc.id,
      trimmed,
      res.reply,
      res.innerThought,
      res.engineUsed,
      {
        fallbackReason: res.fallbackReason,
        latencyMs: res.latencyMs,
        moodShiftNote: res.moodShiftNote,
      }
    );
    return res;
  }

  public async exportMarkdown(
    worldId: string,
    payload: {
      format: MarkdownExportFormat;
      includeInnerThoughts?: boolean;
      includeLedger?: boolean;
      chapterIndex?: number;
      enhanceWithAi?: boolean;
    }
  ): Promise<{ result: MarkdownExportResult }> {
    const world = this.engine.getWorld(worldId);
    if (!world) throw new Error('World not found');
    const result = await this.oracle.exportMarkdown(world, payload.format, {
      includeInnerThoughts: payload.includeInnerThoughts,
      includeLedger: payload.includeLedger,
      chapterIndex: payload.chapterIndex,
      enhanceWithAi: payload.enhanceWithAi,
    });
    return { result: clone(result) };
  }

  // ---- Provider Status & Browser BYOK Configuration ------------------------

  public async getProviderStatus(): Promise<ProviderStatusResponse> {
    return clone(this.providerManager.getStatus());
  }

  public async probeProviders(): Promise<ProviderStatusResponse> {
    await this.providerManager.probeAcp();
    return clone(this.providerManager.getStatus());
  }

  public async discoverProviders(): Promise<ProviderStatusResponse> {
    await this.providerManager.probeAcp();
    return clone(this.providerManager.getStatus());
  }

  public async updateProviderConfig(patch: Partial<ProviderConfig>): Promise<ProviderStatusResponse> {
    this.providerManager.updateConfig(patch);
    return clone(this.providerManager.getStatus());
  }

  public async authenticateAcp(
    methodId: string
  ): Promise<{ started: boolean; authUrl?: string; message: string; status: ProviderStatusResponse }> {
    const result = await this.providerManager.authenticateAcp(methodId);
    return { ...result, status: clone(this.providerManager.getStatus()) };
  }

  public async submitAcpLoginCode(
    codeOrUrl: string
  ): Promise<{ ok: boolean; message: string; status: ProviderStatusResponse }> {
    const result = await this.providerManager.submitAcpLoginCode(codeOrUrl);
    return { ...result, status: clone(this.providerManager.getStatus()) };
  }

  public async launchAcpTerminalLogin(): Promise<{
    started: boolean;
    message: string;
    status: ProviderStatusResponse;
  }> {
    const result = this.providerManager.launchAcpTerminalLogin();
    return { ...result, status: clone(this.providerManager.getStatus()) };
  }

  public async testProvider(): Promise<{
    ok: boolean;
    latencyMs: number;
    model: string;
    sample: string;
    thoughts?: string;
  }> {
    return this.providerManager.testConnection();
  }
}

let singleton: BrowserBackend | null = null;

export function getBrowserBackendInstance(): BrowserBackend {
  if (!singleton) {
    singleton = new BrowserBackend();
  }
  return singleton;
}

export function subscribeWorld(worldId: string, onMessage: WorldMessageListener): () => void {
  return getBrowserBackendInstance().subscribeWorld(worldId, onMessage);
}
