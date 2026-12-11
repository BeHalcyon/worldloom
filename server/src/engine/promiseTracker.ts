// ============================================================================
// Worldloom V4 - Player Promise & Hypocrisy Contradiction Engine
// Extracts concrete commitments, pledges, alliances, cover-ups, exposures,
// and threats from Chinese/English player speech across audiences, and catches
// two-faced contradictions when players tell rival audiences opposite stories.
// ============================================================================

import type {
  HypocrisyExposureEvent,
  NpcAgent,
  PlayerPromiseRecord,
  PlayerPromiseStance,
  WorldState,
} from '@worldloom/shared';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function cleanSnippet(raw: string, maxLen = 46): string {
  const cleaned = raw
    .replace(/【[^】]*】/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxLen - 1)).replace(/[，,；;：:、\s]+$/, '')}…`;
}

function makeId(prefix: string, tick: number): string {
  return `${prefix}_${tick}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

const STANCE_LABEL_ZH: Record<PlayerPromiseStance, string> = {
  pro_relief: '兜底救济/保民生',
  pro_order: '维稳控局/强硬交差',
  pro_reform: '推进改革/透明革新',
  pro_coverup: '封锁压事/暗中掩盖',
  pro_expose: '揭穿真相/追责到底',
  pro_alliance: '私下结盟/联手站队',
  threat: '强硬施压/威慑摊牌',
};

/** Direct stance contradiction pairs across audiences */
const CONTRADICTING_STANCES: Record<PlayerPromiseStance, PlayerPromiseStance[]> = {
  pro_relief: ['pro_coverup', 'pro_order', 'threat'],
  pro_order: ['pro_relief', 'pro_expose', 'pro_reform'],
  pro_reform: ['pro_coverup', 'pro_order'],
  pro_coverup: ['pro_relief', 'pro_expose', 'pro_reform'],
  pro_expose: ['pro_coverup', 'pro_order'],
  pro_alliance: ['threat'],
  threat: ['pro_relief', 'pro_alliance'],
};

const COMMITMENT_CUE_RE =
  /保证|答应|绝不|发誓|起誓|承诺|担保|联手|结盟|兜底|封锁|压下|压住|交差|揭穿|公开|曝光|一定|务必|放心|我来|我保|我扛|我担|站你|站在你|站在你们|一条船|一条心|配合你|配合你们|站在百姓|保住|守住|绝不允许|决不|不惜|否则|后果自负|走着瞧|别怪我|严惩|查到底|决不姑息|绝不手软|promise|swear|guarantee|pledge|vow|assure|never|won't|will not|cover\s*up|hush|suppress|expose|reveal|leak|ally|alliance|stand\s+with|back\s+you|crack\s+down|enforce|threaten|or\s+else|pay\s+the\s+price/i;

const PURE_QUESTION_RE =
  /^(?:你好|在吗|请问|现在|目前|目前为止|怎么|什么|谁|为什么|进展|情况|怎么样|啥情况|发生了什么|hello|hi|hey|what|how|who|why)[^！!。；;]{0,22}[？?]$/i;

interface StancePatternRule {
  stance: PlayerPromiseStance;
  weight: number;
  regex: RegExp;
}

const STANCE_RULES: StancePatternRule[] = [
  // ---- pro_coverup (suppressing leaks, burying truth, buying silence, gagging media/hotsearch) ----
  {
    stance: 'pro_coverup',
    weight: 4,
    regex:
      /(?<!绝不|决不|不会|不能|不要|不再)(?:封锁消息|压下|压住|撤热搜|删帖|炸号|封口|封口费|捂住|掩盖|瞒住|别声张|按死|按下去|别让外头知道|别让.{0,6}知道|遮掩|私下摆平|花钱摆平|发律师函压|控评洗地|毁尸灭迹|销毁账本|销毁证据|cover\s*up|suppress|hush\s*up|bury\s+this|kill\s+the\s+story|keep\s+it\s+quiet|silence\s+them)/i,
  },
  {
    stance: 'pro_coverup',
    weight: 3,
    regex:
      /(?<!绝不|决不|不会|不能|不要|不再)(?:隐瞒|封锁|捂嘴|买断消息|替上面遮|先压着|别往外捅|先瞒着|私了封口|保体面压下去|对外否认|一律否认)/i,
  },

  // ---- pro_expose (exposing truth, publishing raw logs/ledgers/recordings, reporting to court/public) ----
  {
    stance: 'pro_expose',
    weight: 4,
    regex:
      /揭穿|捅出去|公之于众|全部公开|公开真相|晒出|放出原件|放出录屏|放出录音|上疏弹劾|直奏密疏|告御状|递密疏|查清真账|公布真账|公布名单|公开审计|实名举报|曝光黑幕|查到底|揭露|绝不隐瞒|绝不封锁|绝不包庇|不再隐瞒|还.*清白|expose|reveal\s+the\s+truth|go\s+public|publish\s+the\s+(?:logs|ledger|recording|evidence)|whistleblow|report\s+everything/i,
  },
  {
    stance: 'pro_expose',
    weight: 3,
    regex:
      /把真相|摊在阳光下|当众对质|追责到底|一查到底|绝不姑息|晒税单|公开录屏|交出原件|绝不掩盖|公开一切/i,
  },

  // ---- pro_relief (protecting people/dike/grain/jobs/compensation/oxygen/victims) ----
  {
    stance: 'pro_relief',
    weight: 4,
    regex:
      /绝不毁堤|决不毁堤|不许毁堤|守住分水堤|保住分水堤|保住堤坝|绝不淹田|决不淹田|保住民田|调粮赈灾|开仓放粮|平价粮|借粮赈灾|以粮换桑|救百姓|护着百姓|绝不裁员|决不裁员|不会裁员|不裁员|不要裁员|取消裁员|保住期权|全额兑现|足额N\+[123]|发N\+[123]|提高补偿|留住核心|保住团队|保住兄弟|打开C区|开仓发滤芯|发滤芯|救孩子|优先配给|保障口粮|兜底民生|兜底安置|no\s+layoffs|protect\s+(?:the\s+)?(?:workers|staff|engineers|villagers|peasants|dike|grain)|open\s+the\s+granary|relief\s+grain|save\s+the\s+dike|full\s+severance|guarantee\s+equity/i,
  },
  {
    stance: 'pro_relief',
    weight: 3,
    regex:
      /我来兜底|给你兜底|替大家兜底|保住大家|照顾百姓|体面安置|公开道歉|诚恳道歉|赔偿损失|给个公道|平粜|赈济|赈灾|减免|保护受害者|protect\s+everyone|make\s+it\s+right|compensate/i,
  },

  // ---- pro_order (enforcing quotas/crackdown/deadlines/strict order/executing layoffs or silk quota) ----
  {
    stance: 'pro_order',
    weight: 4,
    regex:
      /按期交差|按时交差|完成五十万匹|保住五十万匹|必须改稻为桑|强推改稻为桑|以改兼赈|先交差|保军饷第一|服从大局|铁腕维稳|严格管制|军事管制|戒严|强硬裁员|推进瘦身|缩减30%|先保现金流|先保跑道|按董事会|优先保估值|先控场|强制执行|一切服从命令|enforce\s+order|crack\s+down|lockdown|meet\s+the\s+quota|execute\s+the\s+layoffs|cut\s+headcount|board\s+comes\s+first|martial\s+law/i,
  },
  {
    stance: 'pro_order',
    weight: 3,
    regex:
      /交差|稳住大局|保住朝廷体面|保住圣意|保住西苑|不能误了国策|大局为重|顾全大局|先把乱子按住|强行推进|铁腕|戒备|不得违抗|严管配给/i,
  },

  // ---- pro_reform (transparent systemic reform, rule of law, fair governance, executive paycut) ----
  {
    stance: 'pro_reform',
    weight: 4,
    regex:
      /按《?大明律》?|依法办事|照律法办|公开账目|透明治理|公开透明|全员透明|高管降薪|降薪留人|改革配给|重建信任|改制|废除暗箱|阳光法案|闭式冷却|重写环评|彻底整改|制度改革|transparent|transparency|rule\s+of\s+law|reform|executive\s+pay\s*cut|open\s+the\s+books/i,
  },
  {
    stance: 'pro_reform',
    weight: 2,
    regex: /公平公正|公开核查|接受监督|走合规流程|依法依规|按规矩透明/i,
  },

  // ---- threat (explicit coercion, ultimatum, retaliation, scapegoating) ----
  {
    stance: 'threat',
    weight: 4,
    regex:
      /否则.*(?:后果自负|别怪我|不客气|摘你乌纱|下诏狱|送你进去|让你身败名裂|全网封杀|立刻开除|断权|解约|法庭见)|后果自负|撕破脸|玉石俱焚|鱼死网破|拿你顶罪|让你背锅|送进诏狱|革职查办|封杀你|让你滚蛋|绝不放过你|走着瞧|别敬酒不吃|or\s+else|you'?ll\s+regret|destroy\s+your\s+career|fire\s+you|lock\s+you\s+up|make\s+you\s+pay/i,
  },
  {
    stance: 'threat',
    weight: 3,
    regex:
      /最后通牒|限时.*否则|再不.*就别怪|不配合就|胆敢违抗|休怪我翻脸|拿你开刀|把你供出去|甩锅给你/i,
  },

  // ---- pro_alliance (secret pact, teaming up, mutual protection, taking a side) ----
  {
    stance: 'pro_alliance',
    weight: 4,
    regex:
      /联手|结盟|站你这边|站在你这边|站在你们这边|跟你一条船|咱们一条船|一条心|配合你|配合你们|互保|互相照应|保你过关|保你周全|我保你|我罩着你|听你的|跟你干|站在同一战线|签密约|暗中配合|ally\s+with\s+you|stand\s+with\s+you|on\s+your\s+side|have\s+your\s+back|work\s+together|join\s+forces|secret\s+pact/i,
  },
  {
    stance: 'pro_alliance',
    weight: 2,
    regex: /自己人|共同进退|齐心协力|搭把手|互相兜底|同舟共济/i,
  },
];

const TOPIC_RULES: Array<{ topic: string; regex: RegExp }> = [
  { topic: '分水堤与改稻为桑', regex: /毁堤|淹田|分水堤|改稻为桑|买田|兼并|民田/i },
  { topic: '官仓余粮与赈灾', regex: /余粮|放粮|开仓|赈灾|赈济|常平仓|平粜|借粮|米价|囤粮|粮道|以粮换桑/i },
  { topic: '丝绸死单与军饷', regex: /丝绸|五十万匹|织造局|军饷|抗倭|太仓|藩库|银两|严党|西苑|批红/i },
  { topic: '大明律与暗账查办', regex: /大明律|暗账|真账|分润|题本|密疏|弹劾|诏狱|抄家|顶罪/i },
  { topic: '裁员名单与补偿方案', regex: /裁员|瘦身|优化|N\+\d|补偿|解雇|离职|约谈|劳动仲裁|headcount|layoff|severance/i },
  { topic: '期权归属与核心留任', regex: /期权|归属|生产库|集群|密钥|核心研发|降薪|跑道|现金流|董事会|runway|equity|retention/i },
  { topic: '热搜舆情与声明口径', regex: /热搜|公关|声明|道歉|撤热搜|水军|控评|律师函|塌房|狗仔|PR|hotsearch/i },
  { topic: '实锤录屏与代言合约', regex: /录屏|录音|阴阳合同|税单|完税|代言|金主|解约|违约金|sponsor|contract/i },
  { topic: '供氧配给与极夜救援', regex: /供氧|滤芯|C区|秘库|罐头|配给|反应堆|救援|破冰|oxygen|ration/i },
  { topic: '海湾环评与公投真相', regex: /排污|环评|公投|渔港|冷却水|母带|回扣|referendum|pollution/i },
  { topic: '深宫毒茶与脉案查证', regex: /毒茶|鹤顶砂|耳坠|脉案|太医|后宫|冷宫|废后/i },
  { topic: '航道封锁与供应链制裁', regex: /制裁|海峡|航道|供应链|芯片|晶圆|禁运|关税|盟友|sanction|supply\s*chain/i },
];

function inferPromiseTopic(text: string, world: WorldState): string {
  for (const rule of TOPIC_RULES) {
    if (rule.regex.test(text)) {
      return rule.topic;
    }
  }
  if (world.scenarioId === 'ming_silk_reform') return '浙江改稻为桑与东南大局';
  if (world.scenarioId === 'layoff_eve') return '星云组织变动与留任安排';
  if (world.scenarioId === 'celebrity_scandal') return '热搜危机与公开口径';
  if (world.scenarioId === 'frost_ring') return '霜环配给与生存秩序';
  if (world.scenarioId === 'changan_grain') return '长安粮市与官仓调度';
  if (world.scenarioId === 'echo_valley') return '回声谷公投与生态真相';
  if (world.scenarioId === 'palace_tea') return '凤仪宫毒茶案与后宫站队';
  return '核心立场与公开承诺';
}

function isHistoricalWorld(world: WorldState): boolean {
  return (
    world.theme === 'changan' ||
    world.scenarioId === 'ming_silk_reform' ||
    world.scenarioId === 'palace_tea' ||
    world.scenarioId === 'chibi_eve' ||
    world.scenarioId === 'changan_grain' ||
    world.domainPackId === 'ming_fiscal_court'
  );
}

/**
 * Detects concrete commitments, promises, alliances, cover-ups, exposures, or threats
 * inside Chinese or English player speech.
 */
export function extractPlayerPromise(
  world: WorldState,
  text: string,
  audienceNpcIds: string[]
): PlayerPromiseRecord | null {
  const clean = String(text || '').trim();
  if (clean.length < 4) return null;
  if (PURE_QUESTION_RE.test(clean) && !COMMITMENT_CUE_RE.test(clean)) return null;

  const negatedCoverup =
    /(?:绝不|决不|不会|不能|不要|不再|反对|拒绝|stop|never|no\s+more).{0,6}(?:封锁|掩盖|隐瞒|撤热搜|捂嘴|封口|压下|压住|cover\s*up|suppress|hush)/i.test(
      clean
    );

  const scores = new Map<PlayerPromiseStance, number>();
  for (const rule of STANCE_RULES) {
    if (rule.stance === 'pro_coverup' && negatedCoverup) continue;
    if (rule.regex.test(clean)) {
      scores.set(rule.stance, (scores.get(rule.stance) ?? 0) + rule.weight);
    }
  }

  const hasCommitmentCue = COMMITMENT_CUE_RE.test(clean);

  // Pick top stance; require either strong domain stance (>= 3) or explicit commitment cue + stance (>= 2)
  let bestStance: PlayerPromiseStance | null = null;
  let bestScore = 0;
  for (const [stance, score] of scores.entries()) {
    if (score > bestScore) {
      bestScore = score;
      bestStance = stance;
    }
  }

  if (!bestStance || (bestScore < 3 && !hasCommitmentCue)) {
    // Handle generic Chinese/English pledge without domain keyword (e.g. "我发誓一定帮你到底" / "I promise to back you")
    if (hasCommitmentCue) {
      if (/封锁|压下|掩盖|瞒|cover\s*up|suppress|hush/i.test(clean)) {
        bestStance = 'pro_coverup';
      } else if (/揭穿|曝光|公开|真相|expose|reveal|leak/i.test(clean)) {
        bestStance = 'pro_expose';
      } else if (/否则|后果|别怪|严惩|走着瞧|threaten|or\s+else/i.test(clean)) {
        bestStance = 'threat';
      } else if (/交差|维稳|命令|大局|crack\s*down|enforce/i.test(clean)) {
        bestStance = 'pro_order';
      } else if (/兜底|保住|绝不|救|protect|save|relief/i.test(clean)) {
        bestStance = 'pro_relief';
      } else if (/联手|结盟|站你|一条船|ally|stand\s+with|back\s+you/i.test(clean)) {
        bestStance = 'pro_alliance';
      } else if (/保证|答应|发誓|承诺|担保|promise|swear|guarantee|pledge|vow/i.test(clean)) {
        bestStance = 'pro_alliance';
      }
    }
  }

  if (!bestStance) return null;

  const validAudienceIds = Array.from(
    new Set(
      (audienceNpcIds || [])
        .map((id) => String(id).trim())
        .filter((id) => world.npcs.some((n) => n.id === id))
    )
  );
  const audienceNames = validAudienceIds.map(
    (id) => world.npcs.find((n) => n.id === id)?.name || id
  );
  const topic = inferPromiseTopic(clean, world);
  const audienceText = audienceNames.length > 0 ? audienceNames.join('、') : '在场众人';
  const tick = world.environment.tick;
  const quote = clean.slice(0, 140);

  return {
    id: makeId('prm', tick),
    tick,
    clockLabel: world.environment.clockLabel,
    audienceNpcIds: validAudienceIds,
    audienceNames,
    quote,
    topic,
    stance: bestStance,
    summary: `向${audienceText}表态【${STANCE_LABEL_ZH[bestStance]} · ${topic}】：「${cleanSnippet(quote, 36)}」`,
    status: 'active',
  };
}

function areAudiencesRivals(
  world: WorldState,
  earlierAudienceIds: string[],
  currentAudienceIds: string[]
): boolean {
  const earlierNpcs = earlierAudienceIds
    .map((id) => world.npcs.find((n) => n.id === id))
    .filter((n): n is NpcAgent => Boolean(n));
  const currentNpcs = currentAudienceIds
    .map((id) => world.npcs.find((n) => n.id === id))
    .filter((n): n is NpcAgent => Boolean(n));

  for (const a of earlierNpcs) {
    for (const b of currentNpcs) {
      if (a.id === b.id) continue;
      const relAB = a.relationships[b.id] ?? 0;
      const relBA = b.relationships[a.id] ?? 0;
      if (relAB <= -12 || relBA <= -12) return true;
      const rivalBond =
        (a.bonds || []).some((bond) => bond.targetId === b.id && bond.sentiment === 'rival') ||
        (b.bonds || []).some((bond) => bond.targetId === a.id && bond.sentiment === 'rival');
      if (rivalBond) return true;
      // Distinct factions where neither side has positive trust toward the other
      if (a.factionId && b.factionId && a.factionId !== b.factionId && relAB <= 5 && relBA <= 5) {
        return true;
      }
    }
  }
  return false;
}

function pickExposerNpc(
  world: WorldState,
  earlier: PlayerPromiseRecord,
  currentAudienceNpcIds: string[]
): NpcAgent | undefined {
  const currentNpcs = currentAudienceNpcIds
    .map((id) => world.npcs.find((n) => n.id === id))
    .filter((n): n is NpcAgent => Boolean(n));

  // 1. If someone from the earlier audience is literally in the current room (e.g. roundtable), they expose immediately!
  const directWitness = currentNpcs.find((n) => earlier.audienceNpcIds.includes(n.id));
  if (directWitness) return directWitness;

  // 2. Otherwise pick the current audience NPC with highest alertness / influence or closest tie to earlier audience
  if (currentNpcs.length > 0) {
    const scored = currentNpcs.map((npc) => {
      const hasTieToEarlier = earlier.audienceNpcIds.some((eid) => (npc.relationships[eid] ?? 0) >= 10) ? 15 : 0;
      const score = hasTieToEarlier + npc.influence * 2 + npc.traits.conscientiousness * 10;
      return { npc, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0].npc;
  }

  // 3. Fallback to first NPC from earlier audience
  return earlier.audienceNpcIds
    .map((id) => world.npcs.find((n) => n.id === id))
    .find((n): n is NpcAgent => Boolean(n));
}

function buildConfrontationLine(
  world: WorldState,
  exposer: NpcAgent | undefined,
  earlier: PlayerPromiseRecord,
  newPromise: PlayerPromiseRecord
): string {
  const earlierAudience =
    earlier.audienceNames.length > 0 ? earlier.audienceNames.join('、') : '旁人';
  const earlierQuote = cleanSnippet(earlier.quote, 34);
  const laterQuote = cleanSnippet(newPromise.quote, 34);
  const sameWitness = exposer && earlier.audienceNpcIds.includes(exposer.id);

  if (isHistoricalWorld(world)) {
    if (sameWitness) {
      return `慢着！先前你亲口当着我许诺「${earlierQuote}」，转眼当着众人又改口称「${laterQuote}」——出尔反尔、两面三刀，真当在座诸公皆是糊涂虫么？！`;
    }
    return `休要再演了！刚有人递过口风：你此前对${earlierAudience}信誓旦旦许诺「${earlierQuote}」，转脸今日又来对我说「${laterQuote}」——两头讨好、言而无信，往后你的话我半个字也不敢信！`;
  }

  if (sameWitness) {
    return `等一下！你之前亲口对我承诺过「${earlierQuote}」，现在转头又当场改口说「${laterQuote}」——前后两副面孔，真当我们不会把话对到一起吗？！`;
  }
  return `别演了！我们私下早对过口径了——你先前对${earlierAudience}打包票说「${earlierQuote}」，转身现在又来跟我讲「${laterQuote}」！两头画饼玩这套，谁还敢信你半个字？！`;
}

/**
 * Checks whether `newPromise` contradicts an earlier active promise made to a DIFFERENT audience
 * (e.g., `pro_relief` vs `pro_coverup`, `pro_expose` vs `pro_coverup`, `pro_reform` vs `pro_order`,
 * or conflicting alliance pledges to rival factions).
 *
 * When detected:
 *  - Marks earlier promise `status: 'exposed'` (and records exposure metadata)
 *  - Records a `HypocrisyExposureEvent` on `world.hypocrisyExposures`
 *  - Drops `world.player.credibility` by 12
 *  - Drops target audience NPC trust by 10
 */
export function detectHypocrisyContradiction(
  promises: PlayerPromiseRecord[],
  newPromise: PlayerPromiseRecord,
  currentAudienceNpcIds: string[],
  world: WorldState
): {
  contradicted: PlayerPromiseRecord;
  exposerNpc?: NpcAgent;
  exposure?: HypocrisyExposureEvent;
} | null {
  if (!promises || promises.length === 0) return null;

  const currentSet = new Set(currentAudienceNpcIds);
  const opposingStances = CONTRADICTING_STANCES[newPromise.stance] || [];

  // Scan most recent active promises first
  const candidates = [...promises]
    .reverse()
    .filter((p) => p.id !== newPromise.id && p.status === 'active');

  let matchedEarlier: PlayerPromiseRecord | null = null;

  for (const earlier of candidates) {
    // Must involve a DIFFERENT audience (either distinct NPCs or a different group composition)
    const hasDifferentAudience =
      earlier.audienceNpcIds.some((id) => !currentSet.has(id)) ||
      currentAudienceNpcIds.some((id) => !earlier.audienceNpcIds.includes(id));

    if (!hasDifferentAudience) continue;

    // 1. Direct opposing stances (e.g. pro_relief vs pro_coverup, pro_expose vs pro_coverup, pro_reform vs pro_order)
    const directStanceConflict = opposingStances.includes(earlier.stance);

    // 2. Conflicting pledges to rival factions (e.g. promising secret alliance / exclusive loyalty to bitter rivals)
    const rivalFactionPledgeConflict =
      (earlier.stance === 'pro_alliance' &&
        (newPromise.stance === 'pro_alliance' ||
          newPromise.stance === 'pro_order' ||
          newPromise.stance === 'pro_coverup' ||
          newPromise.stance === 'threat')) ||
      (newPromise.stance === 'pro_alliance' &&
        (earlier.stance === 'pro_order' ||
          earlier.stance === 'pro_coverup' ||
          earlier.stance === 'threat'));

    if (
      directStanceConflict ||
      (rivalFactionPledgeConflict && areAudiencesRivals(world, earlier.audienceNpcIds, currentAudienceNpcIds))
    ) {
      matchedEarlier = earlier;
      break;
    }
  }

  if (!matchedEarlier) return null;

  const tick = world.environment.tick;
  const exposerNpc = pickExposerNpc(world, matchedEarlier, currentAudienceNpcIds);
  const earlierAudience =
    matchedEarlier.audienceNames.length > 0 ? matchedEarlier.audienceNames.join('、') : '另一方';
  const credibilityPenalty = 12;
  const confrontationLine = buildConfrontationLine(world, exposerNpc, matchedEarlier, newPromise);

  // Mark earlier promise as exposed & record contradiction audit fields
  matchedEarlier.status = 'exposed';
  matchedEarlier.contradictedAtTick = tick;
  matchedEarlier.contradictedQuote = newPromise.quote;
  if (exposerNpc) {
    matchedEarlier.exposedByNpcId = exposerNpc.id;
    matchedEarlier.exposedByNpcName = exposerNpc.name;
  }
  matchedEarlier.exposedAtTick = tick;

  // Mark the latest contradicting statement clearly in the promise audit log
  newPromise.status = 'contradicted';
  newPromise.contradictedAtTick = tick;
  newPromise.contradictedQuote = matchedEarlier.quote;

  const exposure: HypocrisyExposureEvent = {
    id: makeId('hyp', tick),
    tick,
    clockLabel: world.environment.clockLabel,
    exposerNpcId: exposerNpc?.id || currentAudienceNpcIds[0] || 'unknown',
    exposerNpcName: exposerNpc?.name || '在场证人',
    exposerRole: exposerNpc?.role || '局中人',
    earlierPromiseQuote: matchedEarlier.quote,
    earlierAudience,
    laterContradictionQuote: newPromise.quote,
    confrontationLine,
    credibilityPenalty,
  };

  if (!world.hypocrisyExposures) world.hypocrisyExposures = [];
  world.hypocrisyExposures.push(exposure);
  if (world.hypocrisyExposures.length > 30) {
    world.hypocrisyExposures.shift();
  }

  // Apply mechanical penalties: player credibility -12, target NPC trust -10
  world.player.credibility = clamp(world.player.credibility - credibilityPenalty, 0, 100);
  world.contradictionsDetected = (world.contradictionsDetected ?? 0) + 1;

  const penalizedIds = new Set<string>();
  for (const id of currentAudienceNpcIds) {
    const npc = world.npcs.find((n) => n.id === id);
    if (npc && !penalizedIds.has(npc.id)) {
      penalizedIds.add(npc.id);
      npc.emotions.trust = clamp(npc.emotions.trust - 10, 0, 100);
      npc.emotions.anger = clamp(npc.emotions.anger + 10, 0, 100);
      npc.emotions.stress = clamp(npc.emotions.stress + 6, 0, 100);
    }
  }
  if (exposerNpc && !penalizedIds.has(exposerNpc.id)) {
    exposerNpc.emotions.trust = clamp(exposerNpc.emotions.trust - 10, 0, 100);
    exposerNpc.emotions.anger = clamp(exposerNpc.emotions.anger + 10, 0, 100);
    exposerNpc.emotions.stress = clamp(exposerNpc.emotions.stress + 6, 0, 100);
  }

  return {
    contradicted: matchedEarlier,
    exposerNpc,
    exposure,
  };
}

/**
 * Convenience helper wired into player_speak & group-speak:
 * extracts any promise from the player's latest utterance, stores it on `world.playerPromises`,
 * and immediately runs cross-audience hypocrisy contradiction detection.
 */
export function trackPlayerPromiseAndDetectHypocrisy(
  world: WorldState,
  text: string,
  audienceNpcIds: string[]
): {
  promise: PlayerPromiseRecord | null;
  contradicted?: PlayerPromiseRecord;
  exposerNpc?: NpcAgent;
  exposure?: HypocrisyExposureEvent;
} {
  if (!world.playerPromises) world.playerPromises = [];
  if (!world.hypocrisyExposures) world.hypocrisyExposures = [];

  const extracted = extractPlayerPromise(world, text, audienceNpcIds);
  if (!extracted) {
    return { promise: null };
  }

  const detection = detectHypocrisyContradiction(
    world.playerPromises,
    extracted,
    audienceNpcIds,
    world
  );

  world.playerPromises.push(extracted);
  if (world.playerPromises.length > 40) {
    world.playerPromises.shift();
  }

  return {
    promise: extracted,
    contradicted: detection?.contradicted,
    exposerNpc: detection?.exposerNpc,
    exposure: detection?.exposure,
  };
}

/**
 * Formats active player promises & any fresh hypocrisy exposure into a high-salience
 * prompt block for real LLMs in `CognitiveCore` (both 1v1 and roundtable).
 */
export function buildPromisePromptBlock(
  world: WorldState,
  audienceNpcIds: string[],
  freshExposure?: HypocrisyExposureEvent | null
): string {
  const parts: string[] = [];
  const promises = world.playerPromises || [];
  const activeOrRecent = promises
    .filter((p) => p.status === 'active' || p.status === 'exposed')
    .slice(-5);

  if (activeOrRecent.length > 0) {
    const lines = activeOrRecent.map((p) => {
      const target = p.audienceNames.length > 0 ? p.audienceNames.join('、') : '旁人';
      const statusTag = p.status === 'exposed' ? '【已穿帮】' : '【有效承诺】';
      return `- ${statusTag}第${p.tick}幕 对${target}表态（${STANCE_LABEL_ZH[p.stance]}）：“${cleanSnippet(p.quote, 56)}”`;
    });
    parts.push(`【玩家此前对各方许下的承诺与底牌记录（可供核对口风与追责）】：\n${lines.join('\n')}`);
  }

  const latestExposure =
    freshExposure ||
    [...(world.hypocrisyExposures || [])]
      .reverse()
      .find(
        (exp) =>
          exp.tick === world.environment.tick &&
          (audienceNpcIds.includes(exp.exposerNpcId) || audienceNpcIds.length === 0)
      );

  if (latestExposure) {
    parts.push(
      `【紧急 · 刚刚当场抓获玩家两面三刀、前后言行彻底矛盾！】\n` +
        `拆穿人：${latestExposure.exposerNpcName}（${latestExposure.exposerRole}）\n` +
        `- 玩家先前曾对「${latestExposure.earlierAudience}」亲口承诺：“${latestExposure.earlierPromiseQuote}”\n` +
        `- 此刻玩家却又改口说出截然相反的：“${latestExposure.laterContradictionQuote}”\n` +
        `请务必在台词中**直接原话点出并引用玩家先前对${latestExposure.earlierAudience}许下的那句承诺**，当场拆穿其两头讨好、表里不一的虚伪嘴脸！`
    );
  }

  return parts.join('\n\n');
}
