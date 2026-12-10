import type {
  BeliefItem,
  DominantMood,
  EmotionVector,
  NpcAgent,
  OceanTraits,
} from '@worldloom/shared';

export interface NpcSeed {
  id: string;
  name: string;
  role: string;
  factionId: string;
  archetype: string;
  bio: string;
  secretAgenda: string;
  avatarColor: string;
  influence: number;
  speakingStyle: string;
  zoneId: string;
  traits: OceanTraits;
  emotions?: Partial<EmotionVector>;
  dominantMood?: DominantMood;
  beliefs: Array<{ topic: string; statement: string; confidence: number; stance: number; source: string }>;
  relationships?: Record<string, number>;
  knownRumorIds?: string[];
}

export function buildNpc(seed: NpcSeed, index: number): NpcAgent {
  const emotions: EmotionVector = {
    fear: seed.emotions?.fear ?? 32,
    anger: seed.emotions?.anger ?? 24,
    hope: seed.emotions?.hope ?? 48,
    trust: seed.emotions?.trust ?? 46,
    stress: seed.emotions?.stress ?? 36,
  };

  const beliefs: BeliefItem[] = seed.beliefs.map((b, i) => ({
    id: `bel_${seed.id}_${i}`,
    topic: b.topic,
    statement: b.statement,
    confidence: b.confidence,
    stance: b.stance,
    source: b.source,
    updatedAtTick: 0,
  }));

  return {
    id: seed.id,
    name: seed.name,
    role: seed.role,
    factionId: seed.factionId,
    archetype: seed.archetype,
    bio: seed.bio,
    secretAgenda: seed.secretAgenda,
    avatarColor: seed.avatarColor,
    avatarSeed: index + 11,
    influence: seed.influence,
    speakingStyle: seed.speakingStyle,
    traits: seed.traits,
    emotions,
    dominantMood: seed.dominantMood ?? 'anxious',
    zoneId: seed.zoneId,
    position: { x: 500, y: 320 },
    targetPosition: { x: 500, y: 320 },
    homeZoneId: seed.zoneId,
    currentActivity: '观察四周风向',
    beliefs,
    memories: [
      {
        id: `mem_init_${seed.id}`,
        tick: 0,
        summary: seed.bio,
        category: 'observation',
        salience: 0.85,
        emotionalImpact: -0.1,
        relatedNpcIds: [],
        zoneId: seed.zoneId,
      },
    ],
    thoughtHistory: [],
    relationships: seed.relationships ?? {},
    knownRumorIds: seed.knownRumorIds ?? [],
    pendingWhispers: [],
    lastSystem2Tick: -5,
  };
}
