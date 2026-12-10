import type { NpcAgent, PlayerDialogueTurn, WorldState } from '@worldloom/shared';

export type ClaimTopic =
  | 'layoff'
  | 'options'
  | 'oxygen'
  | 'vault'
  | 'rescue'
  | 'grain'
  | 'granary'
  | 'referendum'
  | 'pollution'
  | 'scandal'
  | 'palace'
  | 'authority'
  | 'general';

export type ClaimStance =
  | 'deny_crisis'
  | 'confirm_crisis'
  | 'promise_relief'
  | 'blame_authority'
  | 'defend_authority'
  | 'reassure'
  | 'provoke';

export interface ExtractedClaim {
  topic: ClaimTopic;
  stance: ClaimStance;
  /** -1 = calming / denying threat / pro-authority; +1 = alarming / confirming threat / accusing authority; 0 = neutral */
  polarity: -1 | 0 | 1;
  /** True only when the message asserts an explicit factual denial/confirmation rather than soft tone/mediation */
  isExplicitFact?: boolean;
  rawSnippet: string;
  keywords: string[];
  subjectName?: string;
}

export interface PlayerClaimRecord {
  id: string;
  tick: number;
  targetNpcId: string;
  targetNpcName: string;
  zoneId: string;
  topic: ClaimTopic;
  stance: ClaimStance;
  polarity: -1 | 0 | 1;
  isExplicitFact?: boolean;
  rawMessage: string;
  subjectName?: string;
  /** Epistemic provenance: NPCs who know the player made this claim (speaker + co-located/communicated peers) */
  sharedWithNpcIds: string[];
}

export interface StructuredEpisode {
  id: string;
  tick: number;
  zoneId: string;
  category:
    | 'observation'
    | 'dialogue'
    | 'rumor'
    | 'whisper'
    | 'event'
    | 'reflection'
    | 'confrontation'
    | 'breaking_point'
    | 'clue_presented';
  actorIds: string[];
  summary: string;
  verbatimQuote?: string;
  topicTags: string[];
  claimPolarity?: number;
  salience: number;
  emotionalImpact: number;
  verified: boolean;
}

export interface ContradictionDetection {
  id: string;
  tick: number;
  kind: 'self_contradiction' | 'cross_npc_contradiction';
  accuserNpcId: string;
  accuserNpcName: string;
  otherNpcId?: string;
  otherNpcName?: string;
  topic: ClaimTopic;
  earlierTick: number;
  earlierClaimText: string;
  laterClaimText: string;
  /** Exact statement the player told `otherNpcName` (never swapped with accuser's statement!) */
  otherClaimText?: string;
  /** Exact statement the player told `accuserNpcName` */
  accuserClaimText?: string;
  credibilityPenalty: number;
  summary: string;
}

export interface MemoryWorldState {
  episodicIndex: Record<string, StructuredEpisode[]>;
  playerClaims: PlayerClaimRecord[];
  contradictions: ContradictionDetection[];
  reportedContradictionKeys: string[];
}

type WorldWithMemory = WorldState & {
  __memoryState?: MemoryWorldState;
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function makeId(prefix: string, tick: number, salt: number): string {
  return `${prefix}_${tick}_${salt}_${Math.random().toString(36).slice(2, 6)}`;
}

function extractCjkKeywords(text: string): string[] {
  const stopWords = new Set([
    '我们', '你们', '他们', '这个', '那个', '现在', '已经', '其实', '如果', '但是', '因为', '所以',
    '就是', '还是', '不是', '不要', '可以', '应该', '什么', '怎么', '知道', '告诉', '大家', '这里',
  ]);
  const tokens: string[] = [];
  const latin = text.toLowerCase().match(/[a-z0-9_]{3,}/g) || [];
  tokens.push(...latin);
  const cjkRuns = text.match(/[\u4e00-\u9fff]{2,}/g) || [];
  for (const run of cjkRuns) {
    if (run.length <= 4 && !stopWords.has(run)) {
      tokens.push(run);
    } else {
      for (let i = 0; i < run.length - 1; i += 2) {
        const bi = run.slice(i, i + 2);
        if (!stopWords.has(bi)) tokens.push(bi);
      }
    }
  }
  return Array.from(new Set(tokens)).slice(0, 12);
}

const TOPIC_PATTERNS: Array<{ topic: ClaimTopic; regex: RegExp }> = [
  { topic: 'options', regex: /期权|归属|行权|股票|补偿|N\+\d|赔偿|纸箱/i },
  { topic: 'layoff', regex: /裁员|瘦身|优化|名单|开除|解雇|离职|约谈|转正|大厂|星云/i },
  { topic: 'oxygen', regex: /供氧|氧气|滤芯|反应堆|阀门|断氧|除霜|结冰|气压/i },
  { topic: 'vault', regex: /C区|秘库|罐头|口粮|私藏|特供|配给|黑市/i },
  { topic: 'rescue', regex: /救援|破冰|车队|信号|电台|广播|天线|全军覆没/i },
  { topic: 'granary', regex: /常平仓|官仓|太仓|开仓|放粮|平粜|陈米|亏空|私账/i },
  { topic: 'grain', regex: /米价|囤粮|囤米|漕船|水患|粮价|断粮|麦粉|征粮|米行/i },
  { topic: 'pollution', regex: /排污|污染|冷却水|海水|频谱|环评|鱼群|生态/i },
  { topic: 'referendum', regex: /公投|渔港|财团|收购|回扣|选票|投票|土地|展厅/i },
  { topic: 'scandal', regex: /阴阳合同|税单|完税|偷税|逃税|塌房|录音|录屏|聊.*记录|热搜|封口费|水军|解约/i },
  { topic: 'palace', regex: /毒茶|鹤顶砂|碧螺春|耳坠|翡翠|脉案|废后|下毒|换药|苦肉计|冷宫/i },
  { topic: 'authority', regex: /高管|总督|镇长|府尹|官方|上面|管理层|议会|董事会|官府/i },
];

/**
 * Negated alarm / explicit factual denial phrases (-1).
 */
const EXPLICIT_CALMING_PATTERNS: RegExp[] = [
  /不会裁员|没有裁员|不会瘦身|没有名单|取消裁员|绝不裁员|不会砍|不会开除/,
  /不会断粮|没有断粮|不会涨价|不会征粮|官仓充盈|常平仓充盈|满仓|马上开仓|已经开仓|平价放粮/,
  /没有私藏|并非私藏|不是私藏|救援在路上|救援真的会来|马上就到|不会断氧|滤芯充足/,
  /录音是假的|音频是伪造|伪造录音|恶意拼接|没有污染|不会污染|零污染|闭式冷却|没有回扣|清白/,
  /没有阴阳合同|税务合规|税务没问题|完税无误|没有偷税|没有下毒|绝非.+下毒|毒量极轻|根本不是毒/,
  /都是谣言|纯粹造谣|纯属造谣|假的|子虚乌有|绝无此事|完全安全|绝对安全|全额保障|全额兑现|绝不会出事/,
];

/**
 * Explicit factual confirmation / hard accusation phrases (+1).
 */
const EXPLICIT_ALARMING_PATTERNS: RegExp[] = [
  /肯定裁员|已经确定裁员|马上裁员|裁员30|裁掉|卡期权|不会兑现|踢走|纸箱已经|大裁员|内定裁员/,
  /官仓空了|常平仓空|没粮了|根本没粮|不会开仓|断粮|漕船沉了|全军覆没|抢米|快囤|翻倍涨价|马上征粮/,
  /私藏罐头|私藏物资|总督骗人|救援死了|根本没救援|断氧|滤芯被偷|砸门|停堆/,
  /录音是真的|确有其事|确实排污|绝对污染|毁掉海湾|收了回扣|暗箱交易|内定公投|财团骗局/,
  /阴阳合同是真的|确实偷税|确实逃税|确实造假|肯定塌房|就是.+下毒|确实下了毒|真是.+干的/,
  /都在骗|在隐瞒真相|确有黑幕|铁定崩盘|彻底内定|根本没救/,
];

/**
 * Consistent mediation / negotiation / advice phrasing (e.g. "顾言可以道歉" & "你需要向林初夏道歉")
 * MUST NEVER be misclassified as opposing factual lies!
 */
const MEDIATION_OR_ADVICE_PATTERN =
  /(?:可以|应该|需要|必须|赶紧|快去|主动|公开|诚恳|体面|低头|不如|建议|劝你|劝他|劝她).{0,10}(?:道歉|认错|赔礼|和解|澄清|说明|解释|担责|晒税单|发声明|谈谈|谈妥|收手|停战|沟通|合作)|(?:向|给)[\u4e00-\u9fff]{1,6}(?:公开|诚恳|正式)?(?:道歉|认错|赔礼|一个交代|和解)/;

const GENERAL_CALMING_LEXICON = /冷静|放心|没事|安全|稳定|保障|充足|充盈|真会来/;
const GENERAL_ALARMING_LEXICON = /骗人|隐瞒|崩盘|完蛋|跑路|造反|罢工|私藏|亏空|贪污|失控|谎言|造假/;

/**
 * MemoryEngine
 *
 * Manages:
 * 1. Branch-isolated Structured Episodic Memory (serialized directly on WorldState so forkBranch clones it cleanly).
 * 2. Multi-turn Player-NPC Dialogue Tracking (synced with npc.playerConversationHistory).
 * 3. Epistemically Grounded Contradiction / Lie Detector (both same-NPC multi-turn self-contradictions
 *    and cross-NPC contradictions discovered when allies/co-located peers compare notes).
 */
export class MemoryEngine {
  public static ensureInitialized(world: WorldState): MemoryWorldState {
    const w = world as WorldWithMemory;
    if (!w.__memoryState) {
      const episodicIndex: Record<string, StructuredEpisode[]> = {};
      for (const npc of world.npcs) {
        episodicIndex[npc.id] = npc.memories.map((m) => ({
          id: m.id,
          tick: m.tick,
          zoneId: m.zoneId || npc.zoneId,
          category: m.category,
          actorIds: [...m.relatedNpcIds],
          summary: m.summary,
          topicTags: extractCjkKeywords(m.summary),
          salience: m.salience,
          emotionalImpact: m.emotionalImpact,
          verified: m.category === 'observation' || m.category === 'event',
        }));
      }
      w.__memoryState = {
        episodicIndex,
        playerClaims: [],
        contradictions: [],
        reportedContradictionKeys: [],
      };
    }
    for (const npc of world.npcs) {
      if (!w.__memoryState.episodicIndex[npc.id]) {
        w.__memoryState.episodicIndex[npc.id] = [];
      }
      if (!npc.playerConversationHistory) {
        npc.playerConversationHistory = [];
      }
    }
    if (typeof world.contradictionsDetected !== 'number') {
      world.contradictionsDetected = w.__memoryState.contradictions.length;
    }
    return w.__memoryState;
  }

  public static recordEpisode(
    world: WorldState,
    npc: NpcAgent,
    input: Omit<StructuredEpisode, 'id' | 'topicTags'> & { topicTags?: string[]; mirrorToNpcMemories?: boolean }
  ): StructuredEpisode {
    const state = this.ensureInitialized(world);
    const id = makeId('ep', input.tick, npc.avatarSeed + (state.episodicIndex[npc.id]?.length ?? 0));
    const episode: StructuredEpisode = {
      id,
      tick: input.tick,
      zoneId: input.zoneId,
      category: input.category,
      actorIds: [...input.actorIds],
      summary: input.summary,
      verbatimQuote: input.verbatimQuote,
      topicTags: input.topicTags ?? extractCjkKeywords(`${input.summary} ${input.verbatimQuote || ''}`),
      claimPolarity: input.claimPolarity,
      salience: clamp(input.salience, 0, 1),
      emotionalImpact: clamp(input.emotionalImpact, -1, 1),
      verified: input.verified,
    };

    const list = state.episodicIndex[npc.id] || [];
    list.push(episode);
    if (list.length > 36) list.shift();
    state.episodicIndex[npc.id] = list;

    if (input.mirrorToNpcMemories !== false) {
      const memCat: NpcAgent['memories'][number]['category'] =
        input.category === 'confrontation' || input.category === 'breaking_point'
          ? 'event'
          : input.category === 'clue_presented'
            ? 'dialogue'
            : input.category;
      npc.memories.push({
        id,
        tick: input.tick,
        summary: input.summary,
        category: memCat,
        salience: episode.salience,
        emotionalImpact: episode.emotionalImpact,
        relatedNpcIds: [...input.actorIds],
        zoneId: input.zoneId,
      });
      if (npc.memories.length > 28) npc.memories.shift();
    }

    return episode;
  }

  public static retrieveRelevantEpisodes(
    world: WorldState,
    npc: NpcAgent,
    queryText: string,
    maxCount = 5
  ): StructuredEpisode[] {
    const state = this.ensureInitialized(world);
    const episodes = state.episodicIndex[npc.id] || [];
    if (episodes.length === 0) return [];

    const queryTokens = new Set(extractCjkKeywords(queryText));
    const currentTick = world.environment.tick;

    const scored = episodes.map((ep) => {
      const age = Math.max(0, currentTick - ep.tick);
      const recency = Math.exp(-age * 0.14);
      let overlap = 0;
      for (const t of ep.topicTags) {
        if (queryTokens.has(t)) overlap += 1;
      }
      const relevance = queryTokens.size > 0 ? Math.min(1, overlap / Math.min(4, queryTokens.size)) : 0;
      const dialogueBoost = ep.category === 'dialogue' || ep.category === 'clue_presented' ? 0.18 : 0;
      const score = recency * 0.34 + ep.salience * 0.34 + relevance * 0.32 + dialogueBoost;
      return { ep, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, maxCount).map((s) => s.ep);
  }

  public static getDialogueHistory(world: WorldState, npc: NpcAgent) {
    this.ensureInitialized(world);
    return npc.playerConversationHistory || [];
  }

  /**
   * Extracts structured claims (topic, stance, polarity, named subject) from a player message.
   */
  public static extractClaimsFromMessage(message: string, allNpcs: NpcAgent[]): ExtractedClaim[] {
    const clean = message.trim();
    if (!clean) return [];

    // Detect if message specifically talks about a named NPC
    const mentionedNpc = allNpcs.find((n) => {
      const shortName = n.name.includes('·') ? n.name.split('·').pop()! : n.name;
      return clean.includes(n.name) || (shortName.length >= 2 && clean.includes(shortName));
    });

    // Determine polarity with negated-phrase precedence so "不会裁员" is -1, not +1
    let explicitCalmScore = 0;
    let explicitAlarmScore = 0;

    for (const pat of EXPLICIT_CALMING_PATTERNS) {
      if (pat.test(clean)) explicitCalmScore += 3;
    }
    for (const pat of EXPLICIT_ALARMING_PATTERNS) {
      if (pat.test(clean)) explicitAlarmScore += 3;
    }

    const isExplicitFact =
      (explicitCalmScore > 0 && explicitCalmScore !== explicitAlarmScore) ||
      (explicitAlarmScore > 0 && explicitCalmScore !== explicitAlarmScore);

    // Pure mediation/negotiation advice without hard opposing factual claims MUST stay neutral (polarity = 0)
    // so telling Lin Chuxia "顾言可以道歉" and telling Gu Yan "你需要向林初夏道歉" is NEVER flagged as a lie!
    const isMediationAdvice = !isExplicitFact && MEDIATION_OR_ADVICE_PATTERN.test(clean);

    let calmScore = explicitCalmScore;
    let alarmScore = explicitAlarmScore;

    if (!isExplicitFact && !isMediationAdvice) {
      if (GENERAL_CALMING_LEXICON.test(clean)) calmScore += 1;
      if (GENERAL_ALARMING_LEXICON.test(clean)) alarmScore += 1;
    }

    let polarity: -1 | 0 | 1 = 0;
    if (calmScore > alarmScore) polarity = -1;
    else if (alarmScore > calmScore) polarity = 1;

    // Detect matching topics
    const matchedTopics: ClaimTopic[] = [];
    for (const tp of TOPIC_PATTERNS) {
      if (tp.regex.test(clean)) {
        matchedTopics.push(tp.topic);
      }
    }
    if (matchedTopics.length === 0) {
      matchedTopics.push('general');
    }

    const keywords = extractCjkKeywords(clean);
    const claims: ExtractedClaim[] = [];

    for (const topic of matchedTopics.slice(0, 2)) {
      let stance: ClaimStance = 'reassure';
      if (polarity === -1) {
        stance =
          topic === 'authority'
            ? 'defend_authority'
            : /承诺|补贴|放粮|开仓|兜底|解决|兑现/.test(clean)
              ? 'promise_relief'
              : 'deny_crisis';
      } else if (polarity === 1) {
        stance = topic === 'authority' ? 'blame_authority' : /暴露|造反|罢工|冲|反击/.test(clean) ? 'provoke' : 'confirm_crisis';
      } else {
        stance = 'reassure';
      }

      claims.push({
        topic,
        stance,
        polarity,
        isExplicitFact,
        rawSnippet: clean.slice(0, 64),
        keywords,
        subjectName: mentionedNpc?.name,
      });
    }

    return claims;
  }

  private static buildCanonicalPairStatementKey(
    npcIdA: string,
    npcIdB: string,
    msgA: string,
    msgB: string
  ): string {
    const pair = [npcIdA, npcIdB].sort().join('::');
    const msgs = [msgA.trim().slice(0, 48), msgB.trim().slice(0, 48)].sort().join('||');
    return `pair_stmt:${pair}:${msgs}`;
  }

  private static areClaimsContradictory(
    a: { topic: ClaimTopic; polarity: number; isExplicitFact?: boolean; subjectName?: string },
    b: { topic: ClaimTopic; polarity: number; isExplicitFact?: boolean; subjectName?: string },
    isCrossNpc = false
  ): boolean {
    if (a.polarity === 0 || b.polarity === 0) return false;
    if (a.polarity !== -b.polarity) return false;

    // Cross-NPC contradiction MUST be grounded in genuine opposing factual claims (e.g. 否认/造谣 vs 承认/确有其事),
    // never triggered by soft emotional tone words or consistent mediation!
    if (isCrossNpc) {
      if (!a.isExplicitFact || !b.isExplicitFact) return false;
    } else if (!a.isExplicitFact && !b.isExplicitFact) {
      return false;
    }

    // Same specific topic directly contradicts
    if (a.topic === b.topic && a.topic !== 'general') return true;

    // Same named subject explicitly defended vs explicitly accused contradicts
    if (a.subjectName && b.subjectName && a.subjectName === b.subjectName) return true;

    // Both general only contradicts if both are explicit factual assertions on the same crisis
    if (a.topic === 'general' && b.topic === 'general') {
      return Boolean(a.isExplicitFact && b.isExplicitFact);
    }

    // Related domain clusters (NEVER silently glue unrelated topics via 'general'!)
    const clusters: ClaimTopic[][] = [
      ['layoff', 'options', 'authority'],
      ['oxygen', 'vault', 'rescue', 'authority'],
      ['grain', 'granary', 'authority'],
      ['referendum', 'pollution', 'authority'],
      ['scandal', 'authority'],
      ['palace', 'authority'],
    ];
    for (const cluster of clusters) {
      if (cluster.includes(a.topic) && cluster.includes(b.topic)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Evaluates a new direct player statement to `npc` for:
   *  - Self-contradiction against what the player previously told THIS `npc`
   *  - Cross-NPC contradiction against claims `npc` learned from peers or co-located witnesses
   */
  public static evaluateIncomingPlayerMessage(
    world: WorldState,
    npc: NpcAgent,
    message: string,
    tick: number
  ): { claims: ExtractedClaim[]; contradiction?: ContradictionDetection } {
    const state = this.ensureInitialized(world);
    const claims = this.extractClaimsFromMessage(message, world.npcs);

    let contradiction: ContradictionDetection | undefined;

    for (const incoming of claims) {
      if (incoming.polarity === 0) continue;

      // 1. Check same-NPC prior claims (Multi-turn Self-Contradiction)
      const selfPrior = [...state.playerClaims]
        .reverse()
        .find((c) => c.targetNpcId === npc.id && this.areClaimsContradictory(c, incoming, false));

      if (selfPrior) {
        const stmtKey = this.buildCanonicalPairStatementKey(npc.id, npc.id, selfPrior.rawMessage, message);
        const key = `self:${npc.id}:${selfPrior.id}:${tick}`;
        if (!state.reportedContradictionKeys.includes(key) && !state.reportedContradictionKeys.includes(stmtKey)) {
          state.reportedContradictionKeys.push(key, stmtKey);
          const penalty = 12;
          world.player.credibility = clamp(world.player.credibility - penalty, 0, 100);
          world.contradictionsDetected = (world.contradictionsDetected ?? 0) + 1;
          contradiction = {
            id: makeId('ctr', tick, npc.avatarSeed),
            tick,
            kind: 'self_contradiction',
            accuserNpcId: npc.id,
            accuserNpcName: npc.name,
            topic: incoming.topic,
            earlierTick: selfPrior.tick,
            earlierClaimText: selfPrior.rawMessage,
            laterClaimText: message.trim(),
            accuserClaimText: message.trim(),
            credibilityPenalty: penalty,
            summary: `${npc.name}当面拆穿了你的前后矛盾：你先前曾说“${selfPrior.rawMessage.slice(0, 24)}”，此刻却改口称“${message.trim().slice(0, 24)}”。`,
          };
          state.contradictions.push(contradiction);
          break;
        }
      }

      // 2. Check cross-NPC claims that THIS npc epistemically knows (sharedWithNpcIds OR co-located witness)
      const crossPrior = [...state.playerClaims]
        .reverse()
        .find((c) => {
          if (c.targetNpcId === npc.id) return false;
          const otherNpc = world.npcs.find((n) => n.id === c.targetNpcId);
          const sameZoneNow = otherNpc?.zoneId === npc.zoneId;
          const alreadyHeard = c.sharedWithNpcIds.includes(npc.id);
          const closeAlly = otherNpc ? (npc.relationships[otherNpc.id] ?? 0) >= 35 && tick > c.tick : false;
          if (!alreadyHeard && !sameZoneNow && !closeAlly) return false;
          return this.areClaimsContradictory(c, incoming, true);
        });

      if (crossPrior) {
        const stmtKey = this.buildCanonicalPairStatementKey(
          npc.id,
          crossPrior.targetNpcId,
          crossPrior.rawMessage,
          message
        );
        const key = `cross:${npc.id}:${crossPrior.id}:${tick}`;
        if (!state.reportedContradictionKeys.includes(key) && !state.reportedContradictionKeys.includes(stmtKey)) {
          state.reportedContradictionKeys.push(key, stmtKey);
          if (!crossPrior.sharedWithNpcIds.includes(npc.id)) {
            crossPrior.sharedWithNpcIds.push(npc.id);
          }
          const penalty = 15;
          world.player.credibility = clamp(world.player.credibility - penalty, 0, 100);
          world.contradictionsDetected = (world.contradictionsDetected ?? 0) + 1;
          contradiction = {
            id: makeId('ctr_x', tick, npc.avatarSeed),
            tick,
            kind: 'cross_npc_contradiction',
            accuserNpcId: npc.id,
            accuserNpcName: npc.name,
            otherNpcId: crossPrior.targetNpcId,
            otherNpcName: crossPrior.targetNpcName,
            topic: incoming.topic,
            earlierTick: crossPrior.tick,
            earlierClaimText: crossPrior.rawMessage,
            laterClaimText: message.trim(),
            otherClaimText: crossPrior.rawMessage,
            accuserClaimText: message.trim(),
            credibilityPenalty: penalty,
            summary: `${npc.name}与${crossPrior.targetNpcName}对过口径后识破你的两面说辞：对${crossPrior.targetNpcName}说“${crossPrior.rawMessage.slice(0, 22)}”，转头却对${npc.name}说“${message.trim().slice(0, 22)}”！`,
          };
          state.contradictions.push(contradiction);
          break;
        }
      }
    }

    return { claims, contradiction };
  }

  /**
   * Records a completed Player-NPC dialogue turn into both structured ledger & npc.playerConversationHistory.
   */
  public static recordPlayerDialogueTurn(
    world: WorldState,
    npc: NpcAgent,
    tick: number,
    playerText: string,
    npcReply: string,
    innerMonologue: string,
    claims: ExtractedClaim[],
    presentedClueTitle?: string,
    meta?: Partial<Omit<PlayerDialogueTurn, 'tick' | 'playerText' | 'npcReply' | 'claimSummary'>>
  ): void {
    const state = this.ensureInitialized(world);
    const cleanText = playerText.trim();
    const sameZoneWitnessIds = world.npcs
      .filter((o) => o.id !== npc.id && o.zoneId === npc.zoneId)
      .map((o) => o.id);

    const claimSummary =
      claims.length > 0
        ? `[${claims[0].topic}:${claims[0].polarity > 0 ? '危机/指控' : claims[0].polarity < 0 ? '安抚/否认' : '探询'}] ${cleanText.slice(0, 32)}`
        : cleanText.slice(0, 36);

    if (!npc.playerConversationHistory) npc.playerConversationHistory = [];
    const turnRecord: PlayerDialogueTurn = {
      tick,
      playerText: cleanText,
      npcReply,
      claimSummary,
      innerMonologue: meta?.innerMonologue ?? (innerMonologue || undefined),
      engineUsed: meta?.engineUsed,
      fallbackReason: meta?.fallbackReason,
      latencyMs: meta?.latencyMs,
      moodShiftNote: meta?.moodShiftNote,
      discoveredClueTitle: meta?.discoveredClueTitle ?? presentedClueTitle,
      isDeceptive: meta?.isDeceptive,
    };
    npc.playerConversationHistory.push(turnRecord);
    if (npc.playerConversationHistory.length > 24) {
      npc.playerConversationHistory.shift();
    }

    // Store claims in ledger with epistemic provenance (npc + co-located witnesses only)
    for (let i = 0; i < claims.length; i++) {
      const c = claims[i];
      state.playerClaims.push({
        id: makeId('clm', tick, npc.avatarSeed + i),
        tick,
        targetNpcId: npc.id,
        targetNpcName: npc.name,
        zoneId: npc.zoneId,
        topic: c.topic,
        stance: c.stance,
        polarity: c.polarity,
        isExplicitFact: c.isExplicitFact,
        rawMessage: cleanText,
        subjectName: c.subjectName,
        sharedWithNpcIds: [npc.id, ...sameZoneWitnessIds],
      });
    }
    if (state.playerClaims.length > 60) {
      state.playerClaims.splice(0, state.playerClaims.length - 60);
    }

    // Store structured episode preserving key verbatim text for Turn 2+ recall
    this.recordEpisode(world, npc, {
      tick,
      zoneId: npc.zoneId,
      category: presentedClueTitle ? 'clue_presented' : 'dialogue',
      actorIds: [],
      summary: presentedClueTitle
        ? `${world.player.name}当面出示线索【${presentedClueTitle}】并质询：“${cleanText.slice(0, 36)}”`
        : `${world.player.name}当面交谈（第${npc.playerConversationHistory.length}轮）：“${cleanText.slice(0, 44)}”`,
      verbatimQuote: cleanText,
      claimPolarity: claims[0]?.polarity ?? 0,
      salience: 0.98,
      emotionalImpact: claims[0]?.polarity === -1 ? 0.3 : claims[0]?.polarity === 1 ? -0.35 : 0.05,
      verified: Boolean(presentedClueTitle),
      mirrorToNpcMemories: true,
    });

    // Co-located witnesses hear a brief summary of the public exchange (never private inner monologue)
    for (const witnessId of sameZoneWitnessIds.slice(0, 2)) {
      const witness = world.npcs.find((n) => n.id === witnessId);
      if (!witness) continue;
      this.recordEpisode(world, witness, {
        tick,
        zoneId: npc.zoneId,
        category: 'observation',
        actorIds: [npc.id],
        summary: `在旁听见${world.player.name}对${npc.name}说：“${cleanText.slice(0, 32)}”`,
        verbatimQuote: cleanText,
        claimPolarity: claims[0]?.polarity ?? 0,
        salience: 0.72,
        emotionalImpact: -0.1,
        verified: true,
        mirrorToNpcMemories: true,
      });
    }

    void innerMonologue;
  }

  /**
   * During advanceTick, when co-located peers or road-connected close allies communicate,
   * they compare notes on what the player told them. If contradictory player claims collide,
   * drops player credibility and returns angry callout detections!
   *
   * Strictly operates ONLY on player conversational claims — NEVER touches or leaks private whispers!
   */
  public static propagatePlayerClaimsAndDetectLies(
    world: WorldState,
    tick: number
  ): ContradictionDetection[] {
    const state = this.ensureInitialized(world);
    if (state.playerClaims.length < 2) return [];

    const roadPairs = new Set<string>();
    for (const r of world.roads) {
      roadPairs.add(`${r.fromZoneId}::${r.toZoneId}`);
      roadPairs.add(`${r.toZoneId}::${r.fromZoneId}`);
    }

    // 1. Propagate player claims between co-located non-hostile NPCs or road-connected close allies
    for (let i = 0; i < world.npcs.length; i++) {
      for (let j = i + 1; j < world.npcs.length; j++) {
        const a = world.npcs[i];
        const b = world.npcs[j];
        const relAB = a.relationships[b.id] ?? 0;
        const relBA = b.relationships[a.id] ?? 0;
        const mutualRel = Math.max(relAB, relBA);
        const sameZone = a.zoneId === b.zoneId;
        const connectedZone = roadPairs.has(`${a.zoneId}::${b.zoneId}`);
        const sameFaction = a.factionId === b.factionId;

        const canCompareNotes =
          (sameZone && mutualRel >= -5) ||
          (connectedZone && (mutualRel >= 32 || (sameFaction && mutualRel >= 15))) ||
          mutualRel >= 45;

        if (!canCompareNotes) continue;

        for (const claim of state.playerClaims) {
          // Only share claims from previous or same-zone encounters
          if (!sameZone && tick <= claim.tick) continue;
          const aKnows = claim.sharedWithNpcIds.includes(a.id);
          const bKnows = claim.sharedWithNpcIds.includes(b.id);
          if (aKnows && !bKnows) {
            claim.sharedWithNpcIds.push(b.id);
          } else if (bKnows && !aKnows) {
            claim.sharedWithNpcIds.push(a.id);
          }
        }
      }
    }

    // 2. Detect newly uncovered cross-NPC contradictions
    const newlyDetected: ContradictionDetection[] = [];

    for (const npc of world.npcs) {
      const ownClaims = state.playerClaims.filter((c) => c.targetNpcId === npc.id && c.polarity !== 0);
      if (ownClaims.length === 0) continue;

      const heardOtherClaims = state.playerClaims.filter(
        (c) => c.targetNpcId !== npc.id && c.polarity !== 0 && c.sharedWithNpcIds.includes(npc.id)
      );
      if (heardOtherClaims.length === 0) continue;

      for (const myClaim of ownClaims) {
        for (const otherClaim of heardOtherClaims) {
          if (!this.areClaimsContradictory(myClaim, otherClaim, true)) continue;
          const pairKey = [myClaim.id, otherClaim.id].sort().join('::');
          const stmtKey = this.buildCanonicalPairStatementKey(
            npc.id,
            otherClaim.targetNpcId,
            myClaim.rawMessage,
            otherClaim.rawMessage
          );
          if (
            state.reportedContradictionKeys.includes(pairKey) ||
            state.reportedContradictionKeys.includes(stmtKey)
          ) {
            continue;
          }

          state.reportedContradictionKeys.push(pairKey, stmtKey);
          const penalty = 15;
          world.player.credibility = clamp(world.player.credibility - penalty, 0, 100);
          world.contradictionsDetected = (world.contradictionsDetected ?? 0) + 1;

          // Make both NPCs angry and less trusting of the player/situation
          npc.emotions.anger = clamp(npc.emotions.anger + 14, 0, 100);
          npc.emotions.trust = clamp(npc.emotions.trust - 12, 0, 100);
          npc.emotions.stress = clamp(npc.emotions.stress + 8, 0, 100);

          const otherNpc = world.npcs.find((n) => n.id === otherClaim.targetNpcId);
          if (otherNpc) {
            otherNpc.emotions.anger = clamp(otherNpc.emotions.anger + 10, 0, 100);
            otherNpc.emotions.trust = clamp(otherNpc.emotions.trust - 10, 0, 100);
          }

          const earlier = myClaim.tick <= otherClaim.tick ? myClaim : otherClaim;
          const later = myClaim.tick <= otherClaim.tick ? otherClaim : myClaim;

          const detection: ContradictionDetection = {
            id: makeId('ctr_net', tick, npc.avatarSeed),
            tick,
            kind: 'cross_npc_contradiction',
            accuserNpcId: npc.id,
            accuserNpcName: npc.name,
            otherNpcId: otherClaim.targetNpcId,
            otherNpcName: otherClaim.targetNpcName,
            topic: myClaim.topic,
            earlierTick: earlier.tick,
            earlierClaimText: earlier.rawMessage,
            laterClaimText: later.rawMessage,
            otherClaimText: otherClaim.rawMessage,
            accuserClaimText: myClaim.rawMessage,
            credibilityPenalty: penalty,
            summary: `${npc.name}与${otherClaim.targetNpcName}互对消息后识破两面派谎言：${world.player.name}对${otherClaim.targetNpcName}称“${otherClaim.rawMessage.slice(0, 22)}”，却对${npc.name}说“${myClaim.rawMessage.slice(0, 22)}”！`,
          };

          state.contradictions.push(detection);
          newlyDetected.push(detection);

          this.recordEpisode(world, npc, {
            tick,
            zoneId: npc.zoneId,
            category: 'reflection',
            actorIds: otherNpc ? [otherNpc.id] : [],
            summary: `识破${world.player.name}两面撒谎：对${otherClaim.targetNpcName}与我口径完全相反！`,
            salience: 0.97,
            emotionalImpact: -0.75,
            verified: true,
            mirrorToNpcMemories: true,
          });

          // At most 2 contradiction callouts per tick so feed stays crisp
          if (newlyDetected.length >= 2) return newlyDetected;
        }
      }
    }

    return newlyDetected;
  }

  public static getContradictions(world: WorldState): ContradictionDetection[] {
    const state = this.ensureInitialized(world);
    return state.contradictions;
  }
}
