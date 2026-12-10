import type {
  GraphEdge,
  GraphNode,
  KnowledgeGraphState,
  NpcAgent,
  RumorEntity,
  WorldEvent,
  WorldState,
} from '@worldloom/shared';

function tokenize(text: string): string[] {
  const lower = text.toLowerCase();
  const tokens: string[] = [];
  // Latin words / numbers
  const latin = lower.match(/[a-z0-9_]{2,}/g) || [];
  tokens.push(...latin);
  // CJK characters & bigrams for accurate Chinese retrieval
  const cjk = lower.match(/[\u4e00-\u9fff]+/g) || [];
  for (const seg of cjk) {
    for (let i = 0; i < seg.length; i++) {
      tokens.push(seg[i]);
      if (i + 1 < seg.length) {
        tokens.push(seg.slice(i, i + 2));
      }
    }
  }
  return tokens;
}

/**
 * LocalTemporalGraphRAG
 *
 * Replaces MiroFish's external Zep Cloud dependency with a fast, deterministic,
 * forkable in-memory & snapshot-friendly Temporal Knowledge Graph supporting
 * CJK+English TF-IDF scoring and 2-hop spreading activation.
 */
export class LocalTemporalGraphRAG {
  public static buildInitialGraph(
    world: Pick<WorldState, 'factions' | 'zones' | 'npcs' | 'rumors' | 'events'>,
    ontologySummary: string
  ): KnowledgeGraphState {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];

    for (const f of world.factions) {
      nodes.push({
        id: `faction:${f.id}`,
        label: f.name,
        type: 'faction',
        weight: 1.4,
        color: f.color,
        metadata: { ideology: f.ideology, influence: f.influence },
        createdAtTick: 0,
      });
    }

    for (const z of world.zones) {
      nodes.push({
        id: `zone:${z.id}`,
        label: z.name,
        type: 'zone',
        weight: 1.15,
        color: z.accentColor,
        metadata: { kind: z.kind, tension: z.tension },
        createdAtTick: 0,
      });
    }

    for (const n of world.npcs) {
      nodes.push({
        id: `npc:${n.id}`,
        label: n.name,
        type: 'npc',
        weight: 0.8 + n.influence * 0.12,
        color: n.avatarColor,
        metadata: { role: n.role, mood: n.dominantMood, influence: n.influence },
        createdAtTick: 0,
      });

      edges.push({
        id: `edge:member:${n.id}:${n.factionId}`,
        source: `npc:${n.id}`,
        target: `faction:${n.factionId}`,
        relation: '属于阵营',
        weight: 0.75,
        polarity: 'neutral',
        updatedAtTick: 0,
      });

      edges.push({
        id: `edge:loc:${n.id}`,
        source: `npc:${n.id}`,
        target: `zone:${n.zoneId}`,
        relation: '位于',
        weight: 0.45,
        polarity: 'neutral',
        updatedAtTick: 0,
      });

      for (const [otherId, score] of Object.entries(n.relationships)) {
        if (Math.abs(score) >= 22 && n.id < otherId) {
          edges.push({
            id: `edge:rel:${n.id}:${otherId}`,
            source: `npc:${n.id}`,
            target: `npc:${otherId}`,
            relation: score >= 0 ? '信任同盟' : '利益对立',
            weight: Math.min(1, Math.abs(score) / 100),
            polarity: score >= 0 ? 'positive' : 'negative',
            updatedAtTick: 0,
          });
        }
      }
    }

    for (const r of world.rumors) {
      this.upsertRumorIntoGraph({ nodes, edges, ontologySummary }, r, 0);
    }

    for (const ev of world.events) {
      this.recordEventIntoGraph({ nodes, edges, ontologySummary }, ev);
    }

    return { nodes, edges, ontologySummary };
  }

  public static upsertRumorIntoGraph(graph: KnowledgeGraphState, rumor: RumorEntity, tick: number): void {
    const nodeId = `rumor:${rumor.id}`;
    const existing = graph.nodes.find((n) => n.id === nodeId);
    if (!existing) {
      graph.nodes.push({
        id: nodeId,
        label: rumor.title,
        type: 'rumor',
        weight: 0.9 + (rumor.virality / 100) * 0.9,
        color: rumor.emotionalCharge === 'hope' ? '#4BA39B' : '#E05A47',
        metadata: {
          content: rumor.content,
          truthfulness: rumor.truthfulness,
          carriers: rumor.carrierIds.length,
        },
        createdAtTick: tick,
      });
    } else {
      existing.weight = 0.9 + (rumor.carrierIds.length / 12) * 1.1;
      existing.metadata.carriers = rumor.carrierIds.length;
      existing.metadata.believers = rumor.believerIds.length;
    }

    for (const believerId of rumor.believerIds.slice(0, 12)) {
      const edgeId = `edge:believes:${believerId}:${rumor.id}`;
      if (!graph.edges.some((e) => e.id === edgeId)) {
        graph.edges.push({
          id: edgeId,
          source: `npc:${believerId}`,
          target: nodeId,
          relation: '信奉传闻',
          weight: 0.72,
          polarity: rumor.emotionalCharge === 'hope' ? 'positive' : 'negative',
          updatedAtTick: tick,
        });
      }
    }
  }

  public static recordEventIntoGraph(graph: KnowledgeGraphState, ev: WorldEvent): void {
    if (ev.severity === 'low') return;
    const nodeId = `event:${ev.id}`;
    if (!graph.nodes.some((n) => n.id === nodeId)) {
      graph.nodes.push({
        id: nodeId,
        label: ev.title,
        type: 'event',
        weight: ev.severity === 'critical' ? 1.8 : ev.severity === 'high' ? 1.4 : 1.0,
        color: ev.severity === 'critical' ? '#E05A47' : '#D4A359',
        metadata: { description: ev.description, tick: ev.tick, kind: ev.kind },
        createdAtTick: ev.tick,
      });
    }

    if (ev.zoneId) {
      const zEdgeId = `edge:evzone:${ev.id}:${ev.zoneId}`;
      if (!graph.edges.some((e) => e.id === zEdgeId)) {
        graph.edges.push({
          id: zEdgeId,
          source: nodeId,
          target: `zone:${ev.zoneId}`,
          relation: '爆发于',
          weight: 0.85,
          polarity: 'neutral',
          updatedAtTick: ev.tick,
        });
      }
    }

    for (const actorId of ev.actorIds.slice(0, 4)) {
      const aEdgeId = `edge:evactor:${ev.id}:${actorId}`;
      if (!graph.edges.some((e) => e.id === aEdgeId)) {
        graph.edges.push({
          id: aEdgeId,
          source: `npc:${actorId}`,
          target: nodeId,
          relation: '卷入事件',
          weight: 0.8,
          polarity: ev.severity === 'critical' ? 'negative' : 'neutral',
          updatedAtTick: ev.tick,
        });
      }
    }

    // Keep graph compact and crisp for 60fps interactive visualization
    if (graph.nodes.length > 72) {
      const removable = graph.nodes.filter((n) => n.type === 'event').sort((a, b) => a.createdAtTick - b.createdAtTick);
      if (removable[0]) {
        const dropId = removable[0].id;
        graph.nodes = graph.nodes.filter((n) => n.id !== dropId);
        graph.edges = graph.edges.filter((e) => e.source !== dropId && e.target !== dropId);
      }
    }
  }

  public static syncNpcRelations(graph: KnowledgeGraphState, npcs: NpcAgent[], tick: number): void {
    for (const npc of npcs) {
      const node = graph.nodes.find((n) => n.id === `npc:${npc.id}`);
      if (node) {
        node.metadata.mood = npc.dominantMood;
        node.metadata.fear = Math.round(npc.emotions.fear);
      }
      const locEdge = graph.edges.find((e) => e.id === `edge:loc:${npc.id}`);
      if (locEdge) {
        locEdge.target = `zone:${npc.zoneId}`;
        locEdge.updatedAtTick = tick;
      }

      for (const [otherId, score] of Object.entries(npc.relationships)) {
        if (npc.id >= otherId) continue;
        const relId = `edge:rel:${npc.id}:${otherId}`;
        const existing = graph.edges.find((e) => e.id === relId);
        if (Math.abs(score) >= 24) {
          if (existing) {
            existing.relation = score >= 0 ? '信任同盟' : '利益对立';
            existing.weight = Math.min(1, Math.abs(score) / 100);
            existing.polarity = score >= 0 ? 'positive' : 'negative';
            existing.updatedAtTick = tick;
          } else {
            graph.edges.push({
              id: relId,
              source: `npc:${npc.id}`,
              target: `npc:${otherId}`,
              relation: score >= 0 ? '信任同盟' : '利益对立',
              weight: Math.min(1, Math.abs(score) / 100),
              polarity: score >= 0 ? 'positive' : 'negative',
              updatedAtTick: tick,
            });
          }
        }
      }
    }
  }

  /**
   * 2-Hop Spreading Activation + Lexical Relevance GraphRAG Retriever
   */
  public static retrieve(
    graph: KnowledgeGraphState,
    query: string,
    focusNodeId?: string,
    topK = 6
  ): string[] {
    const qTokens = new Set(tokenize(query));
    const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
    const scores = new Map<string, number>();

    // Step 1: Direct lexical matching
    for (const node of graph.nodes) {
      const corpus = `${node.label} ${Object.values(node.metadata).join(' ')}`;
      const tokens = tokenize(corpus);
      let overlap = 0;
      for (const t of tokens) {
        if (qTokens.has(t)) overlap += 1;
      }
      let score = overlap * 1.4 + node.weight * 0.25;
      if (focusNodeId && node.id === focusNodeId) score += 6;
      if (score > 0.4) scores.set(node.id, score);
    }

    // Step 2: 2-hop spreading activation along graph edges
    const spread = new Map(scores);
    for (const edge of graph.edges) {
      const sScore = scores.get(edge.source) || 0;
      const tScore = scores.get(edge.target) || 0;
      if (sScore > 0) {
        spread.set(edge.target, (spread.get(edge.target) || 0) + sScore * 0.45 * edge.weight);
      }
      if (tScore > 0) {
        spread.set(edge.source, (spread.get(edge.source) || 0) + tScore * 0.45 * edge.weight);
      }
    }

    // Step 3: Rank edges connected to activated nodes and verbalize triples
    const scoredEdges = graph.edges
      .map((e) => {
        const score = ((spread.get(e.source) || 0) + (spread.get(e.target) || 0)) * (0.6 + e.weight);
        return { edge: e, score };
      })
      .filter((x) => x.score > 0.6)
      .sort((a, b) => b.score - a.score);

    const snippets: string[] = [];
    const seen = new Set<string>();
    for (const { edge } of scoredEdges) {
      const src = nodeMap.get(edge.source);
      const tgt = nodeMap.get(edge.target);
      if (!src || !tgt) continue;
      const line = `${src.label} —[${edge.relation}]→ ${tgt.label}`;
      if (!seen.has(line)) {
        seen.add(line);
        snippets.push(line);
      }
      if (snippets.length >= topK) break;
    }

    return snippets;
  }
}
