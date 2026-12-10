import type {
  DominantMood,
  NpcActionType,
  NpcAgent,
  RumorEntity,
  WorldEnvironment,
  WorldEvent,
  WorldState,
  WorldZone,
} from '@worldloom/shared';

export interface CognitiveRequest {
  systemPrompt: string;
  userPrompt: string;
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  priority?: 'interactive' | 'simulation';
  sessionKey?: string;
  effortOverride?: 'low' | 'medium' | 'high';
  onDelta?: (delta: string, kind: 'thought' | 'message') => void;
}

export interface CognitiveResponse {
  text: string;
  thoughts?: string;
  engineUsed: 'system2_acp' | 'system2_llm' | 'system2_local';
  latencyMs: number;
  model?: string;
}

export interface NpcDeliberationContext {
  worldTitle: string;
  scenarioId?: string;
  theme: WorldState['theme'];
  npc: NpcAgent;
  zone: WorldZone;
  allZones: WorldZone[];
  nearbyNpcs: NpcAgent[];
  allNpcs: NpcAgent[];
  environment: WorldEnvironment;
  activeRumors: RumorEntity[];
  recentEvents: WorldEvent[];
  graphContextSnippets: string[];
  playerMessage?: {
    senderName: string;
    text: string;
    credibility: number;
  };
}

export interface NpcDeliberationResult {
  observation: string;
  innerMonologue: string;
  chosenAction: NpcActionType;
  publicSpeech: string;
  targetZoneId?: string;
  targetNpcId?: string;
  isDeceptive: boolean;
  moodDelta: {
    fear?: number;
    anger?: number;
    hope?: number;
    trust?: number;
    stress?: number;
  };
  newRumor?: {
    title: string;
    content: string;
    truthfulness: number;
    emotionalCharge: 'fear' | 'anger' | 'hope' | 'scandal';
  };
  beliefShift?: {
    topic: string;
    confidenceDelta: number;
    stanceDelta: number;
  };
  dominantMoodHint?: DominantMood;
  engineUsed: 'system2_acp' | 'system2_llm' | 'system2_local';
  latencyMs: number;
}
