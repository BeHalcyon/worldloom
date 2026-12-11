import type {
  CheckpointForkPayload,
  ClueItem,
  CognitionMode,
  DomainLawPack,
  DomainLawPackId,
  DominantMood,
  EndingDefinition,
  EvidenceConfrontationResponse,
  GroupDialogueEntry,
  HotSeatPlayer,
  IngestionSourceKind,
  InterventionPayload,
  ManuscriptAuditReport,
  MarkdownExportFormat,
  MarkdownExportResult,
  MonteCarloPolicyPreset,
  MonteCarloReport,
  PlayMode,
  PlayableRoleOption,
  PlayerPersona,
  ProviderConfig,
  ProviderStatusResponse,
  RashomonRevealItem,
  ServerWsMessage,
  SimulationReport,
  SimulationStatus,
  ThemeStyle,
  UnlockedEndingRecord,
  Vec2,
  WorldEnvironment,
  WorldState,
  WorldlineDiffReport,
} from '@worldloom/shared';

export interface ScenarioCardInfo {
  id: string;
  title: string;
  subtitle: string;
  tagline: string;
  theme: ThemeStyle;
  difficulty: string;
  durationLabel: string;
  coverAccent: string;
  premise: string;
  isQuickStarter?: boolean;
  maxTicks?: number;
  playableRoles?: PlayableRoleOption[];
  npcCount: number;
  zoneCount: number;
  factionCount: number;
  factions: Array<{ name: string; color: string }>;
  castPreview?: Array<{
    id: string;
    name: string;
    role: string;
    avatarColor: string;
    avatarSeed: number;
    dominantMood: DominantMood;
    factionId: string;
  }>;
}

export interface SavedWorldItem {
  worldId: string;
  scenarioId: string;
  title: string;
  scenarioTitle?: string;
  tick: number;
  maxTicks?: number;
  status?: SimulationStatus;
  roleName?: string;
  endingTitle?: string;
  endingRank?: string;
  chatCount?: number;
  branchCount: number;
  headline: string;
  updatedAt: string;
}

type BrowserBackendModule = typeof import('../runtime/browserBackend.js');

let browserBackendPromise: Promise<BrowserBackendModule> | null = null;

async function callApi<T>(
  browserCall: (backend: ReturnType<BrowserBackendModule['getBrowserBackendInstance']>) => Promise<T>,
  httpCall: () => Promise<T>
): Promise<T> {
  if (import.meta.env.VITE_STATIC_DEMO === 'true') {
    if (!browserBackendPromise) {
      browserBackendPromise = import('../runtime/browserBackend.js');
    }
    const mod = await browserBackendPromise;
    return browserCall(mod.getBrowserBackendInstance());
  }
  return httpCall();
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getScenarios: () =>
    callApi(
      (b) => b.getScenarios(),
      () => request<{ scenarios: ScenarioCardInfo[] }>('/api/scenarios')
    ),
  listWorlds: () =>
    callApi(
      (b) => b.listWorlds(),
      () => request<{ worlds: SavedWorldItem[] }>('/api/worlds')
    ),
  createWorld: (scenarioId: string) =>
    callApi(
      (b) => b.createWorld(scenarioId),
      () =>
        request<{ world: WorldState }>('/api/worlds', {
          method: 'POST',
          body: JSON.stringify({ scenarioId }),
        })
    ),
  createWorldFromCheckpoint: (payload: CheckpointForkPayload) =>
    callApi(
      (b) => b.createWorldFromCheckpoint(payload),
      () =>
        request<{ world: WorldState }>('/api/worlds/from-checkpoint', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    ),
  getDomainPacks: () =>
    callApi(
      (b) => b.getDomainPacks(),
      () => request<{ packs: DomainLawPack[] }>('/api/domain-packs')
    ),
  forgeWorld: (payload: {
    title?: string;
    seedText: string;
    theme: ThemeStyle;
    agentCount: number;
    domainPackId?: DomainLawPackId;
  }) =>
    callApi(
      (b) => b.forgeWorld(payload),
      () =>
        request<{ world: WorldState }>('/api/worlds/forge', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    ),
  ingestDocument: (payload: {
    title?: string;
    documentText: string;
    sourceKind: IngestionSourceKind;
    theme?: ThemeStyle;
    domainPackId?: DomainLawPackId;
    agentCount?: number;
    auditOnly?: boolean;
  }) =>
    callApi(
      (b) => b.ingestDocument(payload),
      () =>
        request<{ audit: ManuscriptAuditReport; world?: WorldState }>('/api/worlds/ingest', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    ),
  getWorld: (worldId: string) =>
    callApi(
      (b) => b.getWorld(worldId),
      () => request<{ world: WorldState }>(`/api/worlds/${worldId}`)
    ),
  deleteWorld: (worldId: string) =>
    callApi(
      (b) => b.deleteWorld(worldId),
      () => request<{ ok: boolean }>(`/api/worlds/${worldId}`, { method: 'DELETE' })
    ),
  startWorld: (worldId: string) =>
    callApi(
      (b) => b.startWorld(worldId),
      () => request<{ world: WorldState }>(`/api/worlds/${worldId}/start`, { method: 'POST' })
    ),
  pauseWorld: (worldId: string) =>
    callApi(
      (b) => b.pauseWorld(worldId),
      () => request<{ world: WorldState }>(`/api/worlds/${worldId}/pause`, { method: 'POST' })
    ),
  stepWorld: (worldId: string) =>
    callApi(
      (b) => b.stepWorld(worldId),
      () => request<{ world: WorldState }>(`/api/worlds/${worldId}/step`, { method: 'POST' })
    ),
  updateWorldSettings: (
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
  ) =>
    callApi(
      (b) => b.updateWorldSettings(worldId, payload),
      () =>
        request<{ world: WorldState }>(`/api/worlds/${worldId}/settings`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
    ),
  runStressTest: (
    worldId: string,
    payload?: {
      runCount?: number;
      policyPreset?: MonteCarloPolicyPreset;
      maxHorizonTicks?: number;
    }
  ) =>
    callApi(
      (b) => b.runStressTest(worldId, payload),
      () =>
        request<{ report: MonteCarloReport }>(`/api/worlds/${worldId}/stress-test`, {
          method: 'POST',
          body: JSON.stringify(payload || {}),
        })
    ),
  jumpToStressTestRun: (
    worldId: string,
    payload: {
      seed: number;
      policyPreset: MonteCarloPolicyPreset;
      label?: string;
      maxHorizonTicks?: number;
    }
  ) =>
    callApi(
      (b) => b.jumpToStressTestRun(worldId, payload),
      () =>
        request<{ world: WorldState }>(`/api/worlds/${worldId}/stress-test/jump`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    ),
  revealFog: (worldId: string) =>
    callApi(
      (b) => b.revealFog(worldId),
      () =>
        request<{ world: WorldState; timeline: RashomonRevealItem[] }>(
          `/api/worlds/${worldId}/fog/reveal`,
          { method: 'POST' }
        )
    ),
  updateHotSeat: (
    worldId: string,
    payload: {
      action: 'configure' | 'next_seat' | 'dismiss_curtain' | 'disable';
      seats?: HotSeatPlayer[];
      enableCurtain?: boolean;
    }
  ) =>
    callApi(
      (b) => b.updateHotSeat(worldId, payload),
      () =>
        request<{ world: WorldState }>(`/api/worlds/${worldId}/hot-seat`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    ),
  intervene: (worldId: string, payload: InterventionPayload) =>
    callApi(
      (b) => b.intervene(worldId, payload),
      () =>
        request<{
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
        }>(`/api/worlds/${worldId}/intervene`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    ),
  groupSpeak: (worldId: string, payload: { targetNpcIds: string[]; message: string }) =>
    callApi(
      (b) => b.groupSpeak(worldId, payload),
      () =>
        request<{ world: WorldState; entry: GroupDialogueEntry }>(`/api/worlds/${worldId}/group-speak`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    ),
  movePlayer: (worldId: string, payload: { position?: Vec2; zoneId?: string }) =>
    callApi(
      (b) => b.movePlayer(worldId, payload),
      () =>
        request<{ world: WorldState }>(`/api/worlds/${worldId}/player/move`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    ),
  resolveDilemma: (worldId: string, dilemmaId: string, choiceId: string) =>
    callApi(
      (b) => b.resolveDilemma(worldId, dilemmaId, choiceId),
      () =>
        request<{
          world: WorldState;
          outcomeHeadline: string;
          outcomeNarrative: string;
          grantedClue?: ClueItem;
        }>(`/api/worlds/${worldId}/dilemma/resolve`, {
          method: 'POST',
          body: JSON.stringify({ dilemmaId, choiceId }),
        })
    ),
  selectMission: (worldId: string, missionId: string) =>
    callApi(
      (b) => b.selectMission(worldId, missionId),
      () =>
        request<{ world: WorldState }>(`/api/worlds/${worldId}/mission`, {
          method: 'POST',
          body: JSON.stringify({ missionId }),
        })
    ),
  setFateMode: (worldId: string, unlimitedSandbox: boolean) =>
    callApi(
      (b) => b.setFateMode(worldId, unlimitedSandbox),
      () =>
        request<{ world: WorldState }>(`/api/worlds/${worldId}/fate-mode`, {
          method: 'POST',
          body: JSON.stringify({ unlimitedSandbox }),
        })
    ),
  getClues: (worldId: string) =>
    callApi(
      (b) => b.getClues(worldId),
      () => request<{ clues: ClueItem[]; totalAvailable: number }>(`/api/worlds/${worldId}/clues`)
    ),
  investigateClue: (worldId: string, zoneId?: string) =>
    callApi(
      (b) => b.investigateClue(worldId, zoneId),
      () =>
        request<{ world: WorldState; discoveredClue: ClueItem | null; message: string }>(
          `/api/worlds/${worldId}/clues/investigate`,
          {
            method: 'POST',
            body: JSON.stringify({ zoneId }),
          }
        )
    ),
  confrontEvidence: (worldId: string, clueId: string, targetNpcId: string) =>
    callApi(
      (b) => b.confrontEvidence(worldId, clueId, targetNpcId),
      () =>
        request<EvidenceConfrontationResponse>(`/api/worlds/${worldId}/confront-evidence`, {
          method: 'POST',
          body: JSON.stringify({ clueId, targetNpcId }),
        })
    ),
  getEndingCodex: (worldId: string) =>
    callApi(
      (b) => b.getEndingCodex(worldId),
      () =>
        request<{
          ending: UnlockedEndingRecord | null;
          unlockedEndingIds: string[];
          catalog: EndingDefinition[];
        }>(`/api/worlds/${worldId}/ending`)
    ),
  evaluateEnding: (worldId: string) =>
    callApi(
      (b) => b.evaluateEnding(worldId),
      () =>
        request<{
          ending: UnlockedEndingRecord | null;
          unlockedEndingIds: string[];
          catalog: EndingDefinition[];
        }>(`/api/worlds/${worldId}/ending`, { method: 'POST' })
    ),
  forkBranch: (worldId: string, payload: { label?: string; reason?: string }) =>
    callApi(
      (b) => b.forkBranch(worldId, payload),
      () =>
        request<{ world: WorldState }>(`/api/worlds/${worldId}/branches/fork`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
    ),
  switchBranch: (worldId: string, branchId: string) =>
    callApi(
      (b) => b.switchBranch(worldId, branchId),
      () =>
        request<{ world: WorldState }>(`/api/worlds/${worldId}/branches/switch`, {
          method: 'POST',
          body: JSON.stringify({ branchId }),
        })
    ),
  diffBranches: (worldId: string, branchA: string, branchB: string) =>
    callApi(
      (b) => b.diffBranches(worldId, branchA, branchB),
      () =>
        request<{ diff: WorldlineDiffReport }>(
          `/api/worlds/${worldId}/branches/diff?branchA=${encodeURIComponent(branchA)}&branchB=${encodeURIComponent(branchB)}`
        )
    ),
  queryGraph: (worldId: string, q: string, focus?: string) =>
    callApi(
      (b) => b.queryGraph(worldId, q, focus),
      () =>
        request<{ snippets: string[]; nodeCount: number; edgeCount: number }>(
          `/api/worlds/${worldId}/graph/query?q=${encodeURIComponent(q)}${focus ? `&focus=${encodeURIComponent(focus)}` : ''}`
        )
    ),
  generateReport: (worldId: string, enhanceWithAi?: boolean) =>
    callApi(
      (b) => b.generateReport(worldId, enhanceWithAi),
      () =>
        request<{ report: SimulationReport }>(
          `/api/worlds/${worldId}/oracle/report${enhanceWithAi ? '?ai=1' : ''}`,
          {
            method: 'POST',
            body: JSON.stringify({ enhanceWithAi: Boolean(enhanceWithAi) }),
          }
        )
    ),
  askOracle: (worldId: string, question: string) =>
    callApi(
      (b) => b.askOracle(worldId, question),
      () =>
        request<{ answer: string; engineUsed: string }>(`/api/worlds/${worldId}/oracle/ask`, {
          method: 'POST',
          body: JSON.stringify({ question }),
        })
    ),
  interviewNpc: (worldId: string, npcId: string, question: string) =>
    callApi(
      (b) => b.interviewNpc(worldId, npcId, question),
      () =>
        request<{
          reply: string;
          innerThought: string;
          engineUsed: string;
          fallbackReason?: string;
          latencyMs?: number;
          moodShiftNote?: string;
        }>(
          `/api/worlds/${worldId}/npcs/${npcId}/interview`,
          {
            method: 'POST',
            body: JSON.stringify({ question }),
          }
        )
    ),
  exportMarkdown: (
    worldId: string,
    payload: {
      format: MarkdownExportFormat;
      includeInnerThoughts?: boolean;
      includeLedger?: boolean;
      chapterIndex?: number;
      enhanceWithAi?: boolean;
    }
  ) =>
    callApi(
      (b) => b.exportMarkdown(worldId, payload),
      () =>
        request<{ result: MarkdownExportResult }>(
          `/api/worlds/${worldId}/export/markdown${payload.enhanceWithAi ? '?ai=1' : ''}`,
          {
            method: 'POST',
            body: JSON.stringify(payload),
          }
        )
    ),
  getProviderStatus: () =>
    callApi(
      (b) => b.getProviderStatus(),
      () => request<ProviderStatusResponse>('/api/providers/status')
    ),
  discoverProviders: () =>
    callApi(
      (b) => b.discoverProviders(),
      () => request<ProviderStatusResponse>('/api/providers/discover', { method: 'POST' })
    ),
  probeProviders: () =>
    callApi(
      (b) => b.probeProviders(),
      () => request<ProviderStatusResponse>('/api/providers/probe', { method: 'POST' })
    ),
  updateProviderConfig: (patch: Partial<ProviderConfig>) =>
    callApi(
      (b) => b.updateProviderConfig(patch),
      () =>
        request<ProviderStatusResponse>('/api/providers/config', {
          method: 'POST',
          body: JSON.stringify(patch),
        })
    ),
  authenticateAcp: (methodId: string) =>
    callApi(
      (b) => b.authenticateAcp(methodId),
      () =>
        request<{ started: boolean; authUrl?: string; message: string; status: ProviderStatusResponse }>(
          '/api/providers/acp/authenticate',
          {
            method: 'POST',
            body: JSON.stringify({ methodId }),
          }
        )
    ),
  submitAcpLoginCode: (codeOrUrl: string) =>
    callApi(
      (b) => b.submitAcpLoginCode(codeOrUrl),
      () =>
        request<{ ok: boolean; message: string; status: ProviderStatusResponse }>('/api/providers/acp/login/submit', {
          method: 'POST',
          body: JSON.stringify({ codeOrUrl }),
        })
    ),
  launchAcpTerminalLogin: () =>
    callApi(
      (b) => b.launchAcpTerminalLogin(),
      () =>
        request<{ started: boolean; message: string; status: ProviderStatusResponse }>('/api/providers/acp/login/terminal', {
          method: 'POST',
        })
    ),
  testProvider: () =>
    callApi(
      (b) => b.testProvider(),
      () =>
        request<{ ok: boolean; latencyMs: number; model: string; sample: string; thoughts?: string }>(
          '/api/providers/test',
          { method: 'POST' }
        )
    ),
};

export function connectWorldWs(worldId: string, onMessage: (msg: ServerWsMessage) => void): () => void {
  if (import.meta.env.VITE_STATIC_DEMO === 'true') {
    let unsubscribe: (() => void) | null = null;
    let cancelled = false;
    if (!browserBackendPromise) {
      browserBackendPromise = import('../runtime/browserBackend.js');
    }
    void browserBackendPromise.then((mod) => {
      if (cancelled) return;
      unsubscribe = mod.subscribeWorld(worldId, onMessage);
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }

  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const wsUrl = `${proto}://${window.location.host}/ws`;
  let ws: WebSocket | null = null;
  let closed = false;
  let retryTimer: number | null = null;

  const open = () => {
    if (closed) return;
    ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      ws?.send(JSON.stringify({ type: 'subscribe', worldId }));
    };
    ws.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as ServerWsMessage;
        onMessage(parsed);
      } catch {
        // ignore
      }
    };
    ws.onclose = () => {
      if (!closed) {
        retryTimer = window.setTimeout(open, 2000);
      }
    };
  };

  open();
  return () => {
    closed = true;
    if (retryTimer) window.clearTimeout(retryTimer);
    ws?.close();
  };
}
