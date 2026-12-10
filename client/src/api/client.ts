import type {
  ClueItem,
  CognitionMode,
  DominantMood,
  EndingDefinition,
  EvidenceConfrontationResponse,
  InterventionPayload,
  PlayMode,
  ProviderConfig,
  ProviderStatusResponse,
  ServerWsMessage,
  SimulationReport,
  ThemeStyle,
  UnlockedEndingRecord,
  Vec2,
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
  tick: number;
  branchCount: number;
  headline: string;
  updatedAt: string;
}

export interface AuthStatusResponse {
  protected: boolean;
  authenticated: boolean;
  mode: 'protected' | 'open';
  keyHint?: string;
}

let onAuthRequiredHandler: (() => void) | null = null;

export function setAuthRequiredHandler(handler: (() => void) | null): void {
  onAuthRequiredHandler = handler;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    if (res.status === 401 && body?.code === 'AUTH_REQUIRED') {
      onAuthRequiredHandler?.();
    }
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getAuthStatus: () => request<AuthStatusResponse>('/api/auth/status'),
  loginWithKey: (key: string) =>
    request<{ ok: boolean; protected: boolean; authenticated: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ key }),
    }),
  logout: () =>
    request<{ ok: boolean; protected: boolean; authenticated: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),
  getScenarios: () => request<{ scenarios: ScenarioCardInfo[] }>('/api/scenarios'),
  listWorlds: () => request<{ worlds: SavedWorldItem[] }>('/api/worlds'),
  createWorld: (scenarioId: string) =>
    request<{ world: WorldState }>('/api/worlds', {
      method: 'POST',
      body: JSON.stringify({ scenarioId }),
    }),
  forgeWorld: (payload: { title?: string; seedText: string; theme: ThemeStyle; agentCount: number }) =>
    request<{ world: WorldState }>('/api/worlds/forge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getWorld: (worldId: string) => request<{ world: WorldState }>(`/api/worlds/${worldId}`),
  startWorld: (worldId: string) => request<{ world: WorldState }>(`/api/worlds/${worldId}/start`, { method: 'POST' }),
  pauseWorld: (worldId: string) => request<{ world: WorldState }>(`/api/worlds/${worldId}/pause`, { method: 'POST' }),
  stepWorld: (worldId: string) => request<{ world: WorldState }>(`/api/worlds/${worldId}/step`, { method: 'POST' }),
  updateWorldSettings: (
    worldId: string,
    payload: { playMode?: PlayMode; cognitionMode?: CognitionMode; speedMs?: number }
  ) =>
    request<{ world: WorldState }>(`/api/worlds/${worldId}/settings`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  intervene: (worldId: string, payload: InterventionPayload) =>
    request<{
      world: WorldState;
      feedback: string;
      npcReply?: { npcName: string; reply: string; innerMonologue: string; isDeceptive: boolean };
      discoveredClue?: ClueItem;
    }>(`/api/worlds/${worldId}/intervene`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  movePlayer: (worldId: string, payload: { position?: Vec2; zoneId?: string }) =>
    request<{ world: WorldState }>(`/api/worlds/${worldId}/player/move`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resolveDilemma: (worldId: string, dilemmaId: string, choiceId: string) =>
    request<{
      world: WorldState;
      outcomeHeadline: string;
      outcomeNarrative: string;
      grantedClue?: ClueItem;
    }>(`/api/worlds/${worldId}/dilemma/resolve`, {
      method: 'POST',
      body: JSON.stringify({ dilemmaId, choiceId }),
    }),
  selectMission: (worldId: string, missionId: string) =>
    request<{ world: WorldState }>(`/api/worlds/${worldId}/mission`, {
      method: 'POST',
      body: JSON.stringify({ missionId }),
    }),
  setFateMode: (worldId: string, unlimitedSandbox: boolean) =>
    request<{ world: WorldState }>(`/api/worlds/${worldId}/fate-mode`, {
      method: 'POST',
      body: JSON.stringify({ unlimitedSandbox }),
    }),
  getClues: (worldId: string) =>
    request<{ clues: ClueItem[]; totalAvailable: number }>(`/api/worlds/${worldId}/clues`),
  investigateClue: (worldId: string, zoneId?: string) =>
    request<{ world: WorldState; discoveredClue: ClueItem | null; message: string }>(
      `/api/worlds/${worldId}/clues/investigate`,
      {
        method: 'POST',
        body: JSON.stringify({ zoneId }),
      }
    ),
  confrontEvidence: (worldId: string, clueId: string, targetNpcId: string) =>
    request<EvidenceConfrontationResponse>(`/api/worlds/${worldId}/confront-evidence`, {
      method: 'POST',
      body: JSON.stringify({ clueId, targetNpcId }),
    }),
  getEndingCodex: (worldId: string) =>
    request<{
      ending: UnlockedEndingRecord | null;
      unlockedEndingIds: string[];
      catalog: EndingDefinition[];
    }>(`/api/worlds/${worldId}/ending`),
  evaluateEnding: (worldId: string) =>
    request<{
      ending: UnlockedEndingRecord | null;
      unlockedEndingIds: string[];
      catalog: EndingDefinition[];
    }>(`/api/worlds/${worldId}/ending`, { method: 'POST' }),
  forkBranch: (worldId: string, payload: { label?: string; reason?: string }) =>
    request<{ world: WorldState }>(`/api/worlds/${worldId}/branches/fork`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  switchBranch: (worldId: string, branchId: string) =>
    request<{ world: WorldState }>(`/api/worlds/${worldId}/branches/switch`, {
      method: 'POST',
      body: JSON.stringify({ branchId }),
    }),
  diffBranches: (worldId: string, branchA: string, branchB: string) =>
    request<{ diff: WorldlineDiffReport }>(
      `/api/worlds/${worldId}/branches/diff?branchA=${encodeURIComponent(branchA)}&branchB=${encodeURIComponent(branchB)}`
    ),
  queryGraph: (worldId: string, q: string, focus?: string) =>
    request<{ snippets: string[]; nodeCount: number; edgeCount: number }>(
      `/api/worlds/${worldId}/graph/query?q=${encodeURIComponent(q)}${focus ? `&focus=${encodeURIComponent(focus)}` : ''}`
    ),
  generateReport: (worldId: string) =>
    request<{ report: SimulationReport }>(`/api/worlds/${worldId}/oracle/report`, { method: 'POST' }),
  askOracle: (worldId: string, question: string) =>
    request<{ answer: string; engineUsed: string }>(`/api/worlds/${worldId}/oracle/ask`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  interviewNpc: (worldId: string, npcId: string, question: string) =>
    request<{ reply: string; innerThought: string; engineUsed: string }>(
      `/api/worlds/${worldId}/npcs/${npcId}/interview`,
      {
        method: 'POST',
        body: JSON.stringify({ question }),
      }
    ),
  getProviderStatus: () => request<ProviderStatusResponse>('/api/providers/status'),
  probeProviders: () => request<ProviderStatusResponse>('/api/providers/probe', { method: 'POST' }),
  updateProviderConfig: (patch: Partial<ProviderConfig>) =>
    request<ProviderStatusResponse>('/api/providers/config', {
      method: 'POST',
      body: JSON.stringify(patch),
    }),
  authenticateAcp: (methodId: string) =>
    request<{ started: boolean; authUrl?: string; message: string; status: ProviderStatusResponse }>(
      '/api/providers/acp/authenticate',
      {
        method: 'POST',
        body: JSON.stringify({ methodId }),
      }
    ),
  submitAcpLoginCode: (codeOrUrl: string) =>
    request<{ ok: boolean; message: string; status: ProviderStatusResponse }>('/api/providers/acp/login/submit', {
      method: 'POST',
      body: JSON.stringify({ codeOrUrl }),
    }),
  launchAcpTerminalLogin: () =>
    request<{ started: boolean; message: string; status: ProviderStatusResponse }>('/api/providers/acp/login/terminal', {
      method: 'POST',
    }),
  testProvider: () =>
    request<{ ok: boolean; latencyMs: number; model: string; sample: string; thoughts?: string }>(
      '/api/providers/test',
      { method: 'POST' }
    ),
};

export function connectWorldWs(worldId: string, onMessage: (msg: ServerWsMessage) => void): () => void {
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
