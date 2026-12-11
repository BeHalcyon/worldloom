// ============================================================================
// Worldloom (织世沙盘) - Unified Shared Domain Model
// Connects the Dual-Process Cognitive Engine, Local Temporal GraphRAG,
// Antigravity ACP Bridge, 2.5D Spatial Sandbox, and Multiverse Worldlines.
// ============================================================================

export type ThemeStyle = 'corporate' | 'frostpunk' | 'coastal' | 'changan';
export type PlayMode = 'god' | 'player' | 'observer';
export type SimulationStatus = 'idle' | 'running' | 'paused' | 'completed';
export type MapOverlayMode = 'diorama' | 'emotion' | 'rumor' | 'faction';
export type CognitionMode = 'local' | 'hybrid' | 'full_ai';
export type WeatherType = 'clear' | 'overcast' | 'rain' | 'snow' | 'storm' | 'neon_drizzle' | 'lantern_dusk';

export type ProviderKind =
  | 'antigravity_acp'
  | 'antigravity_cli'
  | 'claude_cli'
  | 'codex_cli'
  | 'openai_compat'
  | 'local_cognitive';

// ---- Spatial 2D World & Environment ----------------------------------------

export interface Vec2 {
  x: number;
  y: number;
}

export type ZoneKind =
  | 'plaza'
  | 'office'
  | 'cafe'
  | 'server'
  | 'executive'
  | 'press'
  | 'reactor'
  | 'market'
  | 'council'
  | 'harbor'
  | 'residential'
  | 'clinic'
  | 'gate'
  | 'teahouse'
  | 'granary'
  | 'alley';

export interface WorldZone {
  id: string;
  name: string;
  enName: string;
  kind: ZoneKind;
  description: string;
  /** Normalized map coordinates (0..1000 x 0..640 logical world space) */
  x: number;
  y: number;
  width: number;
  height: number;
  accentColor: string;
  capacity: number;
  /** Zone-local environmental tension (0..100) */
  tension: number;
  /** Zone-local rumor density (0..100) */
  rumorHeat: number;
  /** Dominant faction ID controlling or congregating here */
  dominantFactionId?: string;
  /** Interactive props or landmarks inside this zone */
  landmarkIcon: string;
}

export interface RoadSegment {
  fromZoneId: string;
  toZoneId: string;
  style: 'avenue' | 'alley' | 'bridge' | 'corridor';
}

export interface WorldVitals {
  /** Social stability & institutional control (0..100) */
  order: number;
  /** Collective interpersonal & institutional trust (0..100) */
  trust: number;
  /** Material / economic / survival resources (0..100) */
  resources: number;
  /** Collective anxiety, fear & volatility (0..100) */
  panic: number;
  /** Public morale & optimism (0..100) */
  morale: number;
}

export interface WorldEnvironment {
  /** Current simulation tick (0..maxTicks) */
  tick: number;
  maxTicks: number;
  /** Formatted in-world time label e.g. "第1天 · 14:00" */
  clockLabel: string;
  /** Optional scenario-authored per-tick clock labels (e.g. 7-day Ming shichen arc across 10 acts) */
  clockLabels?: string[];
  /** Optional custom in-world hours elapsed per tick (default 1.5) */
  hoursPerTick?: number;
  /** 0..24 hour of day for dynamic lighting */
  hourOfDay: number;
  day: number;
  weather: WeatherType;
  /** Real-time player-tunable environment rules (0..100) */
  rules: {
    informationTransparency: number;
    resourceScarcity: number;
    rumorVirality: number;
    orderEnforcement: number;
  };
  vitals: WorldVitals;
  /** Global narrative headline of the current moment */
  headline: string;
  activeCrisisTags: string[];
}

export interface Faction {
  id: string;
  name: string;
  color: string;
  ideology: string;
  agenda: string;
  cohesion: number; // 0..100
  influence: number; // 0..100
}

// ---- Cognitive NPC Architecture (BDI + OCEAN + Dual-Process) ---------------

export interface OceanTraits {
  openness: number; // 0..1
  conscientiousness: number; // 0..1
  extraversion: number; // 0..1
  agreeableness: number; // 0..1
  neuroticism: number; // 0..1
}

export interface EmotionVector {
  fear: number; // 0..100
  anger: number; // 0..100
  hope: number; // 0..100
  trust: number; // 0..100
  stress: number; // 0..100
}

export type DominantMood =
  | 'calm'
  | 'anxious'
  | 'angry'
  | 'hopeful'
  | 'scheming'
  | 'panicked'
  | 'determined';

export interface BeliefItem {
  id: string;
  topic: string;
  statement: string;
  /** Subjective confidence 0..100 */
  confidence: number;
  /** Stance -100 (strongly oppose/skeptical) to +100 (strongly support/convinced) */
  stance: number;
  source: string;
  updatedAtTick: number;
}

export interface MemoryItem {
  id: string;
  tick: number;
  summary: string;
  category: 'observation' | 'dialogue' | 'rumor' | 'whisper' | 'event' | 'reflection';
  salience: number; // 0..1
  emotionalImpact: number; // -1..1
  relatedNpcIds: string[];
  zoneId?: string;
}

export interface ThoughtRecord {
  id: string;
  tick: number;
  observation: string;
  innerMonologue: string;
  chosenAction: NpcActionType;
  publicSpeech?: string;
  isDeceptive?: boolean;
  engineUsed: 'system1_local' | 'system2_acp' | 'system2_llm' | 'system2_local';
  latencyMs?: number;
  /** Structured causal reasoning trace (Observed Fact -> Motive Eval -> Strategic Choice) */
  causalChain?: {
    observedFact: string;
    motiveEval: string;
    strategicChoice: string;
  };
}

export type NpcActionType =
  | 'move'
  | 'converse'
  | 'broadcast_post'
  | 'spread_rumor'
  | 'investigate'
  | 'rally'
  | 'hoard'
  | 'mediate'
  | 'sabotage'
  | 'reflect'
  | 'work';

export interface NpcBond {
  targetId: string;
  targetName?: string;
  relationTag: string;
  sentiment: 'ally' | 'rival' | 'complex';
  story: string;
}

export interface PlayerDialogueTurn {
  tick: number;
  playerText: string;
  npcReply: string;
  claimSummary?: string;
  innerMonologue?: string;
  engineUsed?: string;
  fallbackReason?: string;
  latencyMs?: number;
  moodShiftNote?: string;
  discoveredClueTitle?: string;
  isDeceptive?: boolean;
}

export interface NpcAgent {
  id: string;
  name: string;
  role: string;
  factionId: string;
  archetype: string;
  bio: string;
  /** Rich personal backstory explaining why this person thinks and acts the way they do */
  personalStory?: string;
  /** Emotional soft spot or trigger that shakes this character */
  vulnerability?: string;
  /** Named dramatic bonds with specific other characters */
  bonds?: NpcBond[];
  /** Private hidden secret or agenda only visible in God/Mind Inspector */
  secretAgenda: string;
  avatarColor: string;
  avatarSeed: number;
  /** Influence weight in social network (1..10) */
  influence: number;
  /** Speech cadence / personality voice cues */
  speakingStyle: string;
  traits: OceanTraits;
  emotions: EmotionVector;
  dominantMood: DominantMood;

  /** Spatial state on 2D map */
  zoneId: string;
  position: Vec2;
  targetPosition: Vec2;
  homeZoneId: string;
  currentActivity: string;
  currentBubble?: {
    text: string;
    kind: 'speech' | 'thought' | 'rumor' | 'whisper' | 'alert';
    tick: number;
  };

  /** Cognitive state */
  beliefs: BeliefItem[];
  memories: MemoryItem[];
  thoughtHistory: ThoughtRecord[];
  /** Trust/affinity towards other NPCs (-100..100) */
  relationships: Record<string, number>;
  /** Rumor IDs this NPC currently knows */
  knownRumorIds: string[];
  /** Pending whisper planted by the user */
  pendingWhispers: string[];
  lastSystem2Tick: number;
  /** Epistemic provenance: fact/secret IDs this NPC legitimately witnessed or heard */
  knownFactIds?: string[];
  /** Whether this NPC's signature psychological breaking point has triggered */
  breakingPointTriggered?: boolean;
  breakingPointLabel?: string;
  /** Multi-turn player dialogue history for memory retention & contradiction detection */
  playerConversationHistory?: PlayerDialogueTurn[];
  /** Optional explicit portrait asset identifier */
  portraitId?: string;
}

// ---- Player Avatar (Protagonist Mode) --------------------------------------

export interface PlayerAvatar {
  name: string;
  role: string;
  zoneId: string;
  position: Vec2;
  targetPosition: Vec2;
  credibility: number; // 0..100
  lastStatement?: string;
}

// ---- Rumors, Social Posts, Events & Knowledge Graph ------------------------

export interface RumorEntity {
  id: string;
  title: string;
  content: string;
  originActorId: string;
  originActorName: string;
  createdAtTick: number;
  truthfulness: number; // 0..100 (0 = pure lie, 100 = verified truth)
  virality: number; // 0..100
  emotionalCharge: 'fear' | 'anger' | 'hope' | 'scandal';
  carrierIds: string[];
  believerIds: string[];
  mutationHistory: Array<{
    tick: number;
    byNpcName: string;
    mutatedText: string;
  }>;
}

export interface SocialPost {
  id: string;
  tick: number;
  clockLabel: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorFactionId: string;
  channel: 'public_square' | 'insider_channel' | 'street_gossip' | 'official_bulletin' | 'player_voice';
  content: string;
  innerSubtext?: string;
  sentiment: number; // -1..1
  likes: number;
  reposts: number;
  replies: Array<{
    id: string;
    authorId: string;
    authorName: string;
    content: string;
    sentiment: number;
  }>;
  zoneId: string;
  rumorId?: string;
  tags: string[];
  engineUsed: 'system1_local' | 'system2_acp' | 'system2_llm' | 'system2_local';
}

export interface WorldEvent {
  id: string;
  tick: number;
  clockLabel: string;
  kind:
    | 'milestone'
    | 'crisis'
    | 'intervention'
    | 'rumor_outbreak'
    | 'coalition'
    | 'conflict'
    | 'dialogue'
    | 'player_action'
    | 'turning_point'
    | 'dilemma'
    | 'confrontation'
    | 'breaking_point'
    | 'clue_found'
    | 'ending';
  title: string;
  description: string;
  zoneId?: string;
  actorIds: string[];
  impact: Partial<WorldVitals>;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface InteractionPulse {
  id: string;
  tick: number;
  fromNpcId: string;
  toNpcId: string;
  kind: 'talk' | 'rumor' | 'ally' | 'conflict' | 'whisper' | 'confrontation';
  label: string;
}

// ---- Local Temporal GraphRAG -----------------------------------------------

export type GraphNodeType = 'npc' | 'faction' | 'zone' | 'rumor' | 'event' | 'concept';

export interface GraphNode {
  id: string;
  label: string;
  type: GraphNodeType;
  weight: number;
  color: string;
  metadata: Record<string, string | number | boolean>;
  createdAtTick: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
  weight: number; // -1..1 or 0..1 strength
  polarity: 'positive' | 'negative' | 'neutral';
  updatedAtTick: number;
}

export interface KnowledgeGraphState {
  nodes: GraphNode[];
  edges: GraphEdge[];
  ontologySummary: string;
}

// ---- Fate Intervention Cards & Player Actions ------------------------------

export interface FateCard {
  id: string;
  title: string;
  subtitle: string;
  category: 'rumor' | 'shock' | 'policy' | 'relief' | 'media' | 'secret';
  icon: string;
  description: string;
  flavorQuote: string;
  targetType: 'global' | 'zone' | 'npc';
  effects: {
    vitals?: Partial<WorldVitals>;
    rumor?: {
      title: string;
      content: string;
      truthfulness: number;
      virality: number;
      emotionalCharge: 'fear' | 'anger' | 'hope' | 'scandal';
    };
    weather?: WeatherType;
    ruleDelta?: Partial<WorldEnvironment['rules']>;
    ledgerDelta?: Record<string, number>;
  };
  cooldownTicks: number;
  lastUsedTick?: number;
  /** Tactical Fate Points cost when Fate Budget mode is active (default 2) */
  fateCost?: number;
}

export interface InterventionPayload {
  kind: 'fate_card' | 'custom_event' | 'whisper' | 'player_speak' | 'rule_update' | 'weather_change';
  cardId?: string;
  targetNpcId?: string;
  targetZoneId?: string;
  title?: string;
  message?: string;
  rules?: Partial<WorldEnvironment['rules']>;
  weather?: WeatherType;
}

// ---- Multiverse Worldline Branching & Diffing ------------------------------

export interface VitalsHistoryPoint {
  tick: number;
  clockLabel: string;
  order: number;
  trust: number;
  resources: number;
  panic: number;
  morale: number;
  activeRumors: number;
}

export interface WorldlineBranchMeta {
  id: string;
  label: string;
  parentBranchId: string | null;
  forkTick: number;
  forkReason: string;
  createdAt: string;
  currentTick: number;
  headline: string;
  vitals: WorldVitals;
  archetypeTag?: string;
}

export interface WorldlineDiffReport {
  branchA: WorldlineBranchMeta;
  branchB: WorldlineBranchMeta;
  divergenceIndex: number; // 0..100
  vitalsDelta: WorldVitals;
  seriesA: VitalsHistoryPoint[];
  seriesB: VitalsHistoryPoint[];
  npcFateDiffs: Array<{
    npcId: string;
    npcName: string;
    role: string;
    moodA: DominantMood;
    moodB: DominantMood;
    zoneA: string;
    zoneB: string;
    beliefShiftSummary: string;
  }>;
  keyDivergenceMoments: string[];
  summary: string;
}

// ---- Oracle Prediction Report & Interviews (MiroFish ReportAgent 2.0) ------

export interface SimulationReport {
  id: string;
  generatedAt: string;
  tick: number;
  worldlineLabel: string;
  archetypeTitle: string; // e.g. "暗流和解" / "谣言崩盘" / "铁腕稳态"
  archetypeBadge: string;
  dramaticHeadline: string;
  subHeadline: string;
  executiveSummary: string;
  /** Dedicated standalone AI zinger verdict (never prefixed with static ending text) */
  aiVerdict?: string;
  keyTurningPoints: Array<{
    tick: number;
    clockLabel: string;
    title: string;
    analysis: string;
  }>;
  factionVerdicts: Array<{
    factionName: string;
    color: string;
    outcome: string;
    influenceEnd: number;
  }>;
  rumorAutopsy: Array<{
    rumorTitle: string;
    reachPercent: number;
    truthfulness: number;
    verdict: string;
  }>;
  iconicQuotes: Array<{
    npcName: string;
    role: string;
    quote: string;
    innerTruth: string;
  }>;
  futureForecast: string;
  counterfactualSuggestion: string;
  engineUsed: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  speakerName: string;
  content: string;
  innerThought?: string;
  timestamp: string;
  engineUsed?: string;
}

// ---- Complete Scenario & World State ---------------------------------------

export interface TurnBeatChange {
  tag: '密谈' | '冲突' | '谣言' | '出招' | '心态波动' | '抉择' | '变故';
  actorName: string;
  targetName?: string;
  zoneName?: string;
  summary: string;
  tone: 'drama' | 'crisis' | 'twist' | 'positive';
}

export interface GroupDialogueReaction {
  npcId: string;
  npcName: string;
  npcRole: string;
  speech: string;
  innerThought?: string;
  moodShiftNote?: string;
  attitudeDelta?: number;
}

export interface GroupDialogueEntry {
  id: string;
  tick: number;
  clockLabel: string;
  senderName: string;
  targetNpcIds: string[];
  targetNpcNames: string[];
  playerText: string;
  reactions: GroupDialogueReaction[];
  clashSummary?: string;
  engineUsed: string;
  fallbackReason?: string;
  latencyMs?: number;
}

export interface TurnBeat {
  tick: number;
  clockLabel: string;
  actTitle: string;
  headline: string;
  bridgeFromPrevAct?: string;
  changes: TurnBeatChange[];
  vitalDeltas: {
    order: number;
    trust: number;
    resources: number;
    panic: number;
  };
  spotlightNpcIds: string[];
}

export interface PlayableRoleOption {
  id: string;
  mode: 'role' | 'god';
  npcId?: string;
  roleName: string;
  title: string;
  oneLiner: string;
  goalSummary: string;
  accentColor: string;
}

export interface PlayerPersona {
  mode: 'role' | 'god';
  roleId: string;
  npcId?: string;
  roleName: string;
  title: string;
  goalSummary: string;
}

export interface ScenarioLedgerItem {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  unit: string;
  targetLabel?: string;
  tone: 'gold' | 'teal' | 'danger' | 'neutral';
  hint: string;
  /** When true, higher values indicate higher risk/danger (e.g. imperial suspicion) */
  invertTone?: boolean;
  warnAt?: number;
  dangerAt?: number;
}

export interface ScenarioTemplate {
  id: string;
  title: string;
  subtitle: string;
  tagline: string;
  theme: ThemeStyle;
  difficulty: '故事向' | '高张力' | '极限危机';
  durationLabel: string;
  coverAccent: string;
  premise: string;
  initialHeadline: string;
  weather: WeatherType;
  startHour: number;
  maxTicks: number;
  /** Optional scenario-authored per-tick clock labels (index 0..maxTicks) */
  clockLabels?: string[];
  /** Optional custom hours advanced per tick (default 1.5) */
  hoursPerTick?: number;
  initialVitals: WorldVitals;
  initialRules: WorldEnvironment['rules'];
  zones: WorldZone[];
  roads: RoadSegment[];
  factions: Faction[];
  npcs: NpcAgent[];
  initialRumors: RumorEntity[];
  fateCards: FateCard[];
  ontologySummary: string;
  /** Grounded in-world persona name for the player instead of generic "潜行观察者" */
  playerRoleName?: string;
  /** Marks true historical counterfactual simulation scenarios */
  isHistorical?: boolean;
  /** Marks quick-start 6-character, 8-tick high-drama starter scenarios */
  isQuickStarter?: boolean;
  /** Curated playable protagonist & director roles for instant 3-second entry */
  playableRoles?: PlayableRoleOption[];
  /** Hard scenario-specific institutional / fiscal ledger counters enforced in prompts & UI */
  initialLedger?: ScenarioLedgerItem[];
  /** Hard institutional & historical rules injected into every AI & local reasoning step */
  institutionalRules?: string[];
  /** Optional pluggable Domain Law Pack applied to this scenario */
  domainPackId?: DomainLawPackId;
}

export interface WorldState {
  worldId: string;
  scenarioId: string;
  title: string;
  subtitle: string;
  theme: ThemeStyle;
  status: SimulationStatus;
  playMode: PlayMode;
  cognitionMode: CognitionMode;
  speedMs: number;
  activeBranchId: string;
  branches: WorldlineBranchMeta[];
  environment: WorldEnvironment;
  zones: WorldZone[];
  roads: RoadSegment[];
  factions: Faction[];
  npcs: NpcAgent[];
  player: PlayerAvatar;
  rumors: RumorEntity[];
  posts: SocialPost[];
  events: WorldEvent[];
  pulses: InteractionPulse[];
  graph: KnowledgeGraphState;
  fateCards: FateCard[];
  vitalsHistory: VitalsHistoryPoint[];
  latestReport?: SimulationReport;
  aiStats: {
    system1Ticks: number;
    system2Calls: number;
    acpCalls: number;
    avgLatencyMs: number;
    lastStepLatencyMs?: number;
    activeProviderLabel: string;
  };
  // ---- V2 Interactive Gameplay, Causal Confrontations & Multi-Endings ------
  activeMission?: MissionObjective;
  availableMissions?: MissionObjective[];
  fateBudget?: FateBudgetState;
  activeDilemma?: CrisisDilemma | null;
  resolvedDilemmas?: ResolvedDilemmaRecord[];
  pendingRipples?: PendingRipple[];
  clues?: ClueItem[];
  confrontations?: ConfrontationScene[];
  ending?: UnlockedEndingRecord | null;
  unlockedEndingIds?: string[];
  contradictionsDetected?: number;
  // ---- V3 Story Mode Turn Beats & Playable Role Personas -------------------
  latestTurnBeat?: TurnBeat | null;
  turnBeats?: TurnBeat[];
  playerPersona?: PlayerPersona | null;
  playableRoles?: PlayableRoleOption[];
  groupDialogues?: GroupDialogueEntry[];
  narrativeFlags?: string[];
  /** Hard scenario-specific institutional / fiscal ledger tracked across acts */
  scenarioLedger?: ScenarioLedgerItem[];
  /** Hard historical & institutional rules governing agent behavior */
  institutionalRules?: string[];
  // ---- V4 Breakthroughs: Fog of War, Hypocrisy, Multi-POV, Hot-Seat & Domain Packs ----
  /** Enables epistemic Fog of War in role/player mode (shrouds distant zones until revealed) */
  fogOfWarEnabled?: boolean;
  /** True once Rashomon Reveal has lifted the Fog of War */
  fogRevealed?: boolean;
  /** Recorded discrepancies between rumored public version and hidden reality */
  epistemicIntelLog?: EpistemicIntelEntry[];
  /** Tracked commitments & statements made by the player across audiences */
  playerPromises?: PlayerPromiseRecord[];
  /** Logged hypocrisy confrontations when NPCs catch player contradictions */
  hypocrisyExposures?: HypocrisyExposureEvent[];
  /** Chronological ledger of Multi-POV role relays across simulation ticks */
  povTimeline?: PovTimelineEntry[];
  /** Configured local Hot-Seat multi-human roster */
  hotSeatPlayers?: HotSeatPlayer[];
  /** Index of the currently acting seat inside hotSeatPlayers */
  activeSeatIndex?: number;
  /** When true, hides private handoff info until the next hot-seat player confirms */
  hotSeatPrivacyCurtain?: boolean;
  /** Active pluggable Domain Law Pack governing hard ledgers and institutional rules */
  domainPackId?: DomainLawPackId;
}

// ---- V2 Gameplay Loop: Dilemmas, Missions, Clues, Confrontations & Endings -

export interface ClueItem {
  id: string;
  title: string;
  summary: string;
  sourceNpcId?: string;
  sourceNpcName: string;
  /** Target NPC whom this evidence most strongly implicates or confronts */
  targetNpcId?: string;
  zoneId?: string;
  reliability: 'verified' | 'rumor' | 'smoking_gun';
  discoveredAtTick: number;
  usedInConfrontation?: boolean;
}

export interface DilemmaChoice {
  id: string;
  label: string;
  stanceTag: string;
  description: string;
  /** Human-readable tradeoff preview shown on tactical decision card */
  riskHint: string;
  fateCost?: number;
  /** Optional clue ID required to unlock this hidden masterstroke option */
  requiredClueId?: string;
  immediateEffects: {
    vitals?: Partial<WorldVitals>;
    ruleDelta?: Partial<WorldEnvironment['rules']>;
    npcMoodShift?: Array<{
      npcId: string;
      mood?: DominantMood;
      fear?: number;
      anger?: number;
      hope?: number;
      trust?: number;
      stress?: number;
    }>;
    relationshipDelta?: Array<{
      fromNpcId: string;
      toNpcId: string;
      delta: number;
    }>;
    spawnRumor?: {
      title: string;
      content: string;
      truthfulness: number;
      virality: number;
      emotionalCharge: 'fear' | 'anger' | 'hope' | 'scandal';
    };
    grantClue?: Omit<ClueItem, 'discoveredAtTick' | 'usedInConfrontation'>;
    credibilityDelta?: number;
    narrativeFlags?: string[];
    ledgerDelta?: Record<string, number>;
    outcomeHeadline: string;
    outcomeNarrative: string;
  };
  delayedRipple?: {
    delayTicks: number;
    title: string;
    description: string;
    vitals?: Partial<WorldVitals>;
    ruleDelta?: Partial<WorldEnvironment['rules']>;
    ledgerDelta?: Record<string, number>;
    headline?: string;
  };
}

export interface CrisisDilemma {
  id: string;
  scenarioId: string;
  title: string;
  subtitle: string;
  urgency: 'high' | 'critical';
  speakerNpcId: string;
  speakerName: string;
  speakerRole: string;
  zoneId?: string;
  story: string;
  quote: string;
  triggeredAtTick?: number;
  choices: DilemmaChoice[];
}

export interface ResolvedDilemmaRecord {
  dilemmaId: string;
  title: string;
  choiceId: string;
  choiceLabel: string;
  tick: number;
  outcomeSummary: string;
}

export interface PendingRipple {
  id: string;
  sourceDilemmaTitle: string;
  triggerTick: number;
  title: string;
  description: string;
  vitals?: Partial<WorldVitals>;
  ruleDelta?: Partial<WorldEnvironment['rules']>;
  ledgerDelta?: Record<string, number>;
  headline?: string;
}

export interface MissionCondition {
  id: string;
  label: string;
  currentValue: number;
  targetValue: number;
  comparator: '>=' | '<=';
  metric:
    | 'order'
    | 'trust'
    | 'resources'
    | 'panic'
    | 'morale'
    | 'clues'
    | 'dilemmas'
    | 'confrontations'
    | 'credibility';
  satisfied: boolean;
}

export interface MissionObjective {
  id: string;
  scenarioId: string;
  title: string;
  roleName: string;
  description: string;
  accentColor: string;
  isSandbox?: boolean;
  conditions: MissionCondition[];
  progressPercent: number;
  status: 'active' | 'completed' | 'failed';
}

export interface FateBudgetState {
  points: number;
  maxPoints: number;
  regenPerTick: number;
  unlimitedSandbox: boolean;
  cardCostDefault: number;
  whisperCost: number;
  customEventCost: number;
}

export interface ConfrontationExchange {
  speakerId: string;
  speakerName: string;
  speakerRole: string;
  speech: string;
  innerThought?: string;
  emotionTone: 'accusing' | 'defensive' | 'furious' | 'cold' | 'pleading';
}

export interface ConfrontationScene {
  id: string;
  tick: number;
  clockLabel: string;
  zoneId: string;
  zoneName: string;
  initiatorId: string;
  initiatorName: string;
  targetId: string;
  targetName: string;
  triggerReason: string;
  exchanges: ConfrontationExchange[];
  outcomeSummary: string;
  trustDelta: number;
}

export type EndingRank = 'S' | 'A' | 'B' | 'C' | 'CHAOS';

export interface EndingDefinition {
  id: string;
  title: string;
  subtitle: string;
  rank: EndingRank;
  badgeColor: string;
  category: 'triumph' | 'order' | 'tragedy' | 'chaos' | 'truth' | 'secret';
  verdict: string;
  epilogue: string;
  unlockHint: string;
  scenarioId?: string;
}

export interface UnlockedEndingRecord {
  ending: EndingDefinition;
  unlockedAtTick: number;
  worldlineLabel: string;
  missionCompleted: boolean;
  score: number;
  keyStats: {
    order: number;
    trust: number;
    resources: number;
    panic: number;
    morale: number;
    cluesFound: number;
    dilemmasResolved: number;
  };
  timestamp: string;
}

export interface EvidenceConfrontationResponse {
  world: WorldState;
  clue: ClueItem;
  targetNpcId: string;
  targetNpcName: string;
  reactionSpeech: string;
  innerMonologue: string;
  isExposed: boolean;
  impactSummary: string;
}

// ---- Antigravity ACP & Multi-Provider Settings -----------------------------

export interface AntigravityAcpInfo {
  binaryFound: boolean;
  binaryPath: string;
  connected: boolean;
  authenticated: boolean;
  agentName?: string;
  agentVersion?: string;
  protocolVersion?: number;
  currentModelId?: string;
  tierName?: string;
  availableModels?: Array<{
    modelId: string;
    name: string;
  }>;
  authMethods: Array<{
    id: string;
    name: string;
    description: string;
  }>;
  capabilities?: Record<string, unknown>;
  lastError?: string;
}

export interface ProviderConfig {
  activeProvider: ProviderKind;
  cognitionMode: CognitionMode;
  /** Default true: background simulation steps route to fastModel / low effort while interactive 1v1 & roundtables keep the deep primary model */
  fastSimulation?: boolean;
  antigravity: {
    binaryPath: string;
    appDataDir: string;
    model: string;
    effort: 'low' | 'medium' | 'high';
    sandbox: boolean;
    /** Optional opt-in (default false): use a faster sidekick model for background simulation ticks */
    fastSimulationModel?: boolean;
  };
  openaiCompat: {
    baseUrl: string;
    apiKey: string;
    model: string;
    /** Optional faster/cheaper model for background simulation ticks (defaults to `model`) */
    fastModel?: string;
  };
}

export interface DiscoveredLocalServer {
  id: string;
  name: string;
  kind: 'ollama' | 'lmstudio' | 'vllm' | 'llamacpp' | 'localai';
  baseUrl: string;
  reachable: boolean;
  models: string[];
  requiresAuth: boolean;
}

export interface DiscoveredLocalCli {
  id: 'agy' | 'claude' | 'codex' | 'gemini' | 'ollama';
  name: string;
  found: boolean;
  binaryPath: string;
  providerKind?: ProviderKind;
  note: string;
}

export interface LocalDiscoveryReport {
  scannedAt: string;
  servers: DiscoveredLocalServer[];
  clis: DiscoveredLocalCli[];
  detectedEnvProviders: Array<{
    envVar: string;
    label: string;
    suggestedBaseUrl: string;
    suggestedModel: string;
  }>;
}

export interface ProviderStatusResponse {
  config: Omit<ProviderConfig, 'openaiCompat'> & {
    openaiCompat: {
      baseUrl: string;
      hasApiKey: boolean;
      model: string;
      fastModel?: string;
    };
  };
  acp: AntigravityAcpInfo;
  discovery: LocalDiscoveryReport;
  effectiveEngine: string;
}

// ---- WebSocket Protocol Messages -------------------------------------------

export type ServerWsMessage =
  | { type: 'world_state'; payload: WorldState }
  | { type: 'tick_delta'; payload: WorldState }
  | { type: 'thought_stream'; payload: { worldId: string; npcId: string; npcName: string; delta: string; kind: 'thought' | 'message' } }
  | { type: 'provider_status'; payload: ProviderStatusResponse }
  | { type: 'notification'; payload: { level: 'info' | 'warn' | 'crisis' | 'success'; title: string; message: string } }
  | { type: 'dilemma_triggered'; payload: { worldId: string; dilemma: CrisisDilemma } }
  | { type: 'confrontation_event'; payload: { worldId: string; scene: ConfrontationScene } }
  | { type: 'ending_unlocked'; payload: { worldId: string; record: UnlockedEndingRecord } };

// ---- V4 Breakthrough Contracts ---------------------------------------------

// 1. Fog of War & Rashomon Reveal

export type EpistemicIntelReliability = 'witnessed' | 'rumor' | 'intercepted' | 'distorted';

export interface EpistemicIntelEntry {
  id: string;
  tick: number;
  clockLabel: string;
  zoneId: string;
  zoneName: string;
  actorNames: string[];
  headline: string;
  publicRumoredVersion: string;
  hiddenReality: string;
  reliability: EpistemicIntelReliability;
}

export type RashomonShockLevel = 'medium' | 'high' | 'bombshell';

export interface RashomonRevealItem {
  id: string;
  tick: number;
  clockLabel: string;
  zoneId?: string;
  zoneName: string;
  whatYouSaw: string;
  whatActuallyHappened: string;
  involvedNpcs: string[];
  shockLevel: RashomonShockLevel;
  sourceKind?: 'epistemic_intel' | 'deceptive_thought' | 'hidden_confrontation' | 'inner_monologue' | 'hypocrisy';
}

// 2. Player Promise & Hypocrisy Engine

export type PlayerPromiseStance =
  | 'pro_relief'
  | 'pro_order'
  | 'pro_reform'
  | 'pro_coverup'
  | 'pro_expose'
  | 'pro_alliance'
  | 'threat';

export type PlayerPromiseStatus = 'active' | 'kept' | 'contradicted' | 'exposed';

export interface PlayerPromiseRecord {
  id: string;
  tick: number;
  clockLabel: string;
  audienceNpcIds: string[];
  audienceNames: string[];
  quote: string;
  topic: string;
  stance: PlayerPromiseStance;
  summary: string;
  status: PlayerPromiseStatus;
  contradictedAtTick?: number;
  contradictedQuote?: string;
  exposedByNpcId?: string;
  exposedByNpcName?: string;
  exposedAtTick?: number;
}

export interface HypocrisyExposureEvent {
  id: string;
  tick: number;
  clockLabel: string;
  exposerNpcId: string;
  exposerNpcName: string;
  exposerRole: string;
  earlierPromiseQuote: string;
  earlierAudience: string;
  laterContradictionQuote: string;
  confrontationLine: string;
  credibilityPenalty: number;
}

// 3. Monte Carlo Pre-Mortem Stress Test

export type MonteCarloPolicyPreset =
  | 'baseline'
  | 'transparent_relief'
  | 'iron_crackdown'
  | 'backchannel_deal';

export interface MonteCarloRunSample {
  runIndex: number;
  seed: number;
  finalTick: number;
  endingId: string;
  endingTitle: string;
  endingRank: EndingRank;
  score: number;
  finalVitals: WorldVitals;
  finalLedger?: Array<{ id: string; label: string; value: number; unit: string }>;
  defectorNpcIds: string[];
  headline: string;
  collapseTrigger?: string;
  actionsApplied: string[];
}

export interface MonteCarloReport {
  worldId: string;
  baseTick: number;
  runCount: number;
  policyPreset: MonteCarloPolicyPreset;
  policyLabel: string;
  elapsedMs: number;
  survivalRate: number;
  collapseRate: number;
  chaosRate: number;
  avgScore: number;
  avgFinalVitals: WorldVitals;
  avgFinalLedger?: Array<{ id: string; label: string; avgValue: number; unit: string }>;
  endingDistribution: Array<{
    endingId: string;
    title: string;
    rank: EndingRank;
    count: number;
    percent: number;
  }>;
  topRiskNpcs: Array<{
    npcId: string;
    npcName: string;
    role: string;
    breakingPointRate: number;
    avgEndStress: number;
    avgEndTrust: number;
  }>;
  worstRun: MonteCarloRunSample;
  bestRun: MonteCarloRunSample;
  samples: MonteCarloRunSample[];
  executiveVerdict: string;
}

// 4. Reality & Manuscript Ingestion + Logic Audit

export type IngestionSourceKind = 'novel_manuscript' | 'meeting_brief' | 'crisis_plan';

export type ManuscriptAuditSeverity = 'high' | 'medium' | 'low';

export type ManuscriptAuditCategory =
  | 'epistemic_leak'
  | 'character_ooc'
  | 'resource_gap'
  | 'stakeholder_blindspot'
  | 'pacing';

export interface ManuscriptAuditIssue {
  id: string;
  severity: ManuscriptAuditSeverity;
  category: ManuscriptAuditCategory;
  title: string;
  detail: string;
  suggestion: string;
}

export interface ManuscriptAuditReport {
  sourceKind: IngestionSourceKind;
  detectedTitle: string;
  extractedCharacters: Array<{
    name: string;
    role: string;
    faction: string;
    suspectedAgenda: string;
  }>;
  continuityIssues: ManuscriptAuditIssue[];
  recommendedPackId: DomainLawPackId;
  rehearsalPrompts: string[];
  summary: string;
}

// 5. Multi-POV Role Relay & Hot-Seat Multi-Human Hybrid

export interface PovTimelineEntry {
  fromTick: number;
  toTick?: number;
  roleName: string;
  npcId?: string;
  title: string;
  seatName?: string;
}

export interface HotSeatPlayer {
  id: string;
  seatName: string;
  npcId: string;
  roleName: string;
  title: string;
  goalSummary: string;
  accentColor: string;
}

// 6. Pluggable Domain Law Packs

export type DomainLawPackId =
  | 'none'
  | 'ming_fiscal_court'
  | 'corporate_runway_labor'
  | 'pr_virality_optics'
  | 'geopolitics_supply_chain';

export interface DomainLawPack {
  id: DomainLawPackId;
  name: string;
  subtitle: string;
  badgeColor: string;
  themeHint: ThemeStyle;
  summary: string;
  initialLedger: ScenarioLedgerItem[];
  institutionalRules: string[];
  promptGuidance: string;
}
