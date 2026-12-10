import type {
  DominantMood,
  NpcActionType,
  NpcAgent,
  RumorEntity,
  ThemeStyle,
  WorldEvent,
  WorldState,
} from '@worldloom/shared';
import {
  CausalPlotEngine,
  sanitizeEventTitleForSpeech,
  type EpistemicFact,
} from '../engine/causalPlotEngine.js';
import {
  MemoryEngine,
  type ContradictionDetection,
  type StructuredEpisode,
} from '../engine/memoryEngine.js';
import type { NpcDeliberationContext, NpcDeliberationResult } from './types.js';

export interface LocalDeliberationExtras {
  recentWorldUtterances?: string[];
  recentWorldMonologues?: string[];
  connectedZoneIds?: string[];
  knownFacts?: EpistemicFact[];
  relevantEpisodes?: StructuredEpisode[];
  contradictionAlert?: ContradictionDetection;
  presentedClue?: {
    id: string;
    title: string;
    summary: string;
    targetNpcId?: string;
    isExposed?: boolean;
  };
}

export interface LocalDeliberationResult extends NpcDeliberationResult {
  causalChain?: {
    observedFact: string;
    motiveEval: string;
    strategicChoice: string;
  };
}

interface VoiceFingerprint {
  lexicon: string[];
  speechOpeners: string[];
  monologueOpeners: string[];
  deceptiveMasks: string[];
  reasoningLens: string;
  toneTag: string;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function stripLeadingTags(text: string): string {
  return text
    .trim()
    .replace(/^@[^\s，,：:！!？?]+[\s，,：:]*/g, '')
    .replace(/^【[^】]*】[\s：:]*/g, '')
    .replace(/^「[^」]*」[\s：:]*/g, '')
    .replace(/^[“"『(（]+/g, '')
    .replace(/\s+/g, '');
}

function rawCompact(text: string): string {
  return text.replace(/\s+/g, '');
}

function buildNgrams(text: string, n: number): Set<string> {
  const cleaned = text.replace(/[\s，。！？、；：“”"‘’'【】「」（）()…—\-:,.!?]/g, '');
  const set = new Set<string>();
  if (cleaned.length < n) {
    if (cleaned.length > 0) set.add(cleaned);
    return set;
  }
  for (let i = 0; i <= cleaned.length - n; i++) {
    set.add(cleaned.slice(i, i + n));
  }
  return set;
}

function diceSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const g of a) {
    if (b.has(g)) inter += 1;
  }
  return (2 * inter) / (a.size + b.size);
}

function hasLongSharedSubstring(a: string, b: string, minLen = 12): boolean {
  const ca = a.replace(/[\s，。！？、；：“”"‘’'【】「」（）()…—\-:,.!?]/g, '');
  const cb = b.replace(/[\s，。！？、；：“”"‘’'【】「」（）()…—\-:,.!?]/g, '');
  if (ca.length < minLen || cb.length < minLen) return false;
  for (let i = 0; i <= ca.length - minLen; i += 2) {
    const chunk = ca.slice(i, i + minLen);
    if (cb.includes(chunk)) return true;
  }
  return false;
}

/**
 * Extracts a clean, natural Chinese snippet without chopping awkwardly mid-clause
 * and stripping any system/raw bracketed tags like `【当面出示铁证...】`.
 */
function extractNaturalSnippet(text: string, maxLen = 24): string {
  const cleaned = text
    .replace(/【[^】]*】/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const trimEnd = (s: string) => s.replace(/[。！？!?，,；;：:、]+$/g, '').trim();
  if (cleaned.length <= maxLen) return trimEnd(cleaned);

  // Prefer stopping at natural punctuation between min(10, maxLen) and maxLen
  const punct = /[，。！？；：、,.;!?]/;
  for (let i = maxLen; i >= Math.min(10, maxLen); i--) {
    if (punct.test(cleaned[i - 1])) {
      return trimEnd(cleaned.slice(0, i - 1));
    }
  }
  return trimEnd(cleaned.slice(0, maxLen));
}

function extractCleanEvidenceTopic(
  msg: string,
  presentedClue?: LocalDeliberationExtras['presentedClue']
): { title: string; isNamedDoc: boolean; cleanBody: string } {
  if (presentedClue?.title) {
    return {
      title: presentedClue.title.trim(),
      isNamedDoc: true,
      cleanBody: extractNaturalSnippet(presentedClue.summary || msg, 30),
    };
  }
  const bookMatch = msg.match(/《([^》]{2,26})》/);
  if (bookMatch) {
    return {
      title: bookMatch[1].trim(),
      isNamedDoc: true,
      cleanBody: extractNaturalSnippet(msg.replace(/《[^》]+》/g, ''), 28),
    };
  }
  const stripped = msg.replace(/【[^】]*】/g, '').trim();
  const keywordMatch = stripped.match(
    /(审计日志|约谈名单|裁员名单|打印机残页|排污录音|环评报告|原始母带|常平仓密账|陈米密账|官文水书|储备账本|佣金单|期权条款|权限导出记录|监控线索|备份账本)/
  );
  if (keywordMatch) {
    return {
      title: keywordMatch[1],
      isNamedDoc: false,
      cleanBody: extractNaturalSnippet(stripped, 28),
    };
  }
  return {
    title: extractNaturalSnippet(stripped, 14) || '这份关键实据',
    isNamedDoc: false,
    cleanBody: extractNaturalSnippet(stripped, 28),
  };
}

function getTimeFlavor(hourOfDay: number, theme: ThemeStyle, idx: number): string {
  const bucket = hourOfDay < 11 ? 0 : hourOfDay < 16 ? 1 : hourOfDay < 20 ? 2 : 3;
  const banks: Record<ThemeStyle, string[][]> = {
    corporate: [
      ['早间刚落座', '晨会未散', '一早刷完消息'],
      ['午后工位躁动', '咖啡凉了半杯', '临近下午节点'],
      ['傍晚压城时', '灯火陆续亮起', '临近下班关口'],
      ['深夜楼宇静寂', '加班灯光刺眼', '夜深风更紧'],
    ],
    frostpunk: [
      ['晨霜最重时', '早班刚换岗', '寒雾压顶之际'],
      ['中班供热吃紧', '管廊结冰加重', '配给刚过半晌'],
      ['极夜寒潮再起', '炉火明暗不定', '晚班警报将响'],
      ['深宵冷气透骨', '静夜风雪砸壁', '子夜冰层作响'],
    ],
    coastal: [
      ['晨雾漫过码头', '早潮刚退', '海风微凉之际'],
      ['午间广场人声稠', '日头偏高时', '正午风向又变'],
      ['夕照落满港湾', '晚潮拍岸时', '暮色染红钟楼'],
      ['夜风掠过海湾', '灯塔光束扫过', '入夜风波未歇'],
    ],
    changan: [
      ['早市甫开', '晨钟余音尚在', '清早坊门初启'],
      ['午时日影西斜', '市井正喧哗', '晌午米牌再翻'],
      ['暮鼓将鸣', '秋雨淅沥渐密', '黄昏灯笼初上'],
      ['夜市灯火通明', '更深霜露重', '入夜长安暗涌'],
    ],
  };
  const choices = (banks[theme] || banks.corporate)[bucket];
  return choices[Math.abs(idx) % choices.length];
}

/**
 * World-Wide Anti-Repetition Guard
 *
 * Strictly prevents:
 *  1. Exact duplicates (0.0%)
 *  2. Opening-8 / Opening-10 collisions (both raw AND stripped of @mentions/brackets) across ALL NPCs
 *  3. High 4-gram similarity, shared boilerplate substrings (>= 11 chars), AND repeated second-half structures!
 */
export class AntiRepetitionGuard {
  public static isDuplicateOrTooSimilar(
    candidate: string,
    worldHistory: string[],
    selfHistory: string[]
  ): boolean {
    const trimmed = candidate.trim();
    if (!trimmed) return true;

    const candRaw = rawCompact(trimmed);
    const candStripped = stripLeadingTags(trimmed);
    const candRaw10 = candRaw.slice(0, 10);
    const candRaw8 = candRaw.slice(0, 8);
    const candStrip10 = candStripped.slice(0, 10);
    const candStrip8 = candStripped.slice(0, 8);
    const candGrams = buildNgrams(trimmed, 4);
    const candTailGrams = buildNgrams(trimmed.slice(Math.floor(trimmed.length * 0.45)), 3);

    // 1. Strict global exact + opening prefix check across ALL history
    for (const h of worldHistory) {
      if (!h) continue;
      const hTrim = h.trim();
      if (hTrim === trimmed) return true;

      const hRaw = rawCompact(hTrim);
      const hStripped = stripLeadingTags(hTrim);
      if (candRaw10.length >= 6 && hRaw.slice(0, 10) === candRaw10) return true;
      if (candRaw8.length >= 6 && hRaw.slice(0, 8) === candRaw8) return true;
      if (candStrip10.length >= 6 && hStripped.slice(0, 10) === candStrip10) return true;
      if (candStrip8.length >= 6 && hStripped.slice(0, 8) === candStrip8) return true;
    }

    // 2. Self-history stricter n-gram & substring check (last 12 utterances of self)
    for (const sh of selfHistory.slice(-12)) {
      const shGrams = buildNgrams(sh, 4);
      if (diceSimilarity(candGrams, shGrams) > 0.28) return true;
      if (hasLongSharedSubstring(trimmed, sh, 11)) return true;
    }

    // 3. Recent world utterances n-gram, substring & second-half structural boilerplate check
    for (const wh of worldHistory.slice(-55)) {
      const whGrams = buildNgrams(wh, 4);
      if (diceSimilarity(candGrams, whGrams) > 0.33) return true;
      if (hasLongSharedSubstring(trimmed, wh, 12)) return true;
      if (candTailGrams.size >= 4) {
        const whTailGrams = buildNgrams(wh.slice(Math.floor(wh.length * 0.45)), 3);
        if (diceSimilarity(candTailGrams, whTailGrams) > 0.42) return true;
      }
    }

    return false;
  }

  public static selectUnique(
    candidates: string[],
    worldHistory: string[],
    selfHistory: string[],
    fallbackMutator: (attempt: number) => string
  ): string {
    for (const cand of candidates) {
      if (!this.isDuplicateOrTooSimilar(cand, worldHistory, selfHistory)) {
        return cand;
      }
    }
    for (let attempt = 0; attempt < 24; attempt++) {
      const mutated = fallbackMutator(attempt);
      if (!this.isDuplicateOrTooSimilar(mutated, worldHistory, selfHistory)) {
        return mutated;
      }
    }
    // Relaxed uniqueness pass: strictly forbid exact duplicate AND opening-10 collision
    const exactSet = new Set(worldHistory.map((h) => h.trim()));
    const open10Set = new Set(worldHistory.map((h) => rawCompact(h).slice(0, 10)));
    for (let attempt = 24; attempt < 48; attempt++) {
      const mutated = fallbackMutator(attempt);
      const mTrim = mutated.trim();
      const m10 = rawCompact(mTrim).slice(0, 10);
      if (!exactSet.has(mTrim) && !open10Set.has(m10)) {
        return mutated;
      }
    }
    return fallbackMutator(49);
  }
}

/**
 * 48 Bespoke Character Voice Fingerprints across all 4 built-in themes.
 * Guarantees every character has an unmistakable voice, lexicon, cadence, and worldview.
 */
const CHARACTER_VOICES: Record<string, VoiceFingerprint> = {
  // ===== 1. Layoff Eve (Corporate) =====
  npc_vp: {
    lexicon: ['现金流跑道', '组织人效', '董事会底线', '交接KPI', '资本周期'],
    speechOpeners: ['从本季度现金流测算来看，', '资本市场不听情绪只认报表，', '站在星云下轮融资窗口讲，', '管理层的每道签字都背着账本，', '把估值模型摊开来算，', '组织阵痛从来没有舒服的时机，'],
    monologueOpeners: ['翻了一遍董事会损益预期，', '对照Q3融资对赌节点，', '把全楼人效和交接风险折现后，', '盯着顶层落地窗外的车流盘算，'],
    deceptiveMasks: [
      '架构微调只是为了业务更聚焦，核心同学的长期回报董事会绝不会亏待。',
      '大家把精力放回交付本身，外界传的所谓数字完全偏离了我们的战略初衷。',
      '公司正在和资方推进正向方案，此刻保持专业交付才是对彼此最大的负责。',
    ],
    reasoningLens: '资本效率与CEO继任筹码',
    toneTag: '冷峻商战',
  },
  npc_cto: {
    lexicon: ['推理引擎', '技术债', '一线工程师', '架构根基', '股权兜底'],
    speechOpeners: ['代码不会陪着财报演戏，', '星云估值百亿靠的不是裁人省出来那点毛利，', '我带大家写第一行推理内核那会儿，', '拿一线核心研发去填财务窟窿，', '作为联合创始人我把话挑明，', '官僚桌上的瘦身百分比，'],
    monologueOpeners: ['听完资本线那些冰冷话术，', '回头看核心引擎团队熬过的通宵，', '掂量高管降薪换留人的胜算，', '算清技术团队散伙后的不可逆代价，'],
    deceptiveMasks: [
      '我和董事会还在拉齐技术路线预算，大家先把线上服务稳住，别急着下结论。',
      '方案还没到最终落锤那一步，我在高层会上替研发争取着缓冲空间。',
      '眼下最忌讳内部先自乱阵脚，把核心版本守住，话语权就还在技术这边。',
    ],
    reasoningLens: '工程根基与团队道义',
    toneTag: '理想硬派',
  },
  npc_tech_lead: {
    lexicon: ['GPU集群SLA', '生产库密钥', '交接Runbook', '期权归属日', '线上P0'],
    speechOpeners: ['集群监控还亮着绿灯呢，', '差十一天期权归属就玩这套，', '谁写的代码谁最清楚哪儿有暗雷，', '别跟我谈什么组织赋能，', '机房空调才十六度，心比机柜还凉，', '八个月连轴转扛下的推理延迟，'],
    monologueOpeners: ['扫了一眼调度集群告警面板，', '盘算着手里那份唯一完整的运维手册，', '对着机房服务器嗡鸣声冷静复盘，', '摸了摸口袋里的核心门禁卡细算，'],
    deceptiveMasks: [
      '行啊，交接文档我按排期慢慢整理，只是集群架构复杂，急不得。',
      '线上稳定性第一，别的八卦我没工夫掺和，先把这版监控日志跑完再说。',
      '权限流程我照规矩走，但关键参数的调优细节得等排期空出来再对齐。',
    ],
    reasoningLens: '不可替代技术筹码与兄弟权益',
    toneTag: '硬核冷幽默',
  },
  npc_hrbp: {
    lexicon: ['约谈排期', '补偿基数N+2', '合规流程', '交接面谈', '情绪缓冲'],
    speechOpeners: ['玻璃房里的谈话从来不是冰冷的勾画，', '手里压着流程单我也整晚睡不着，', '请各位先别把最坏的猜测当成定局，', '每一次组织变动背后都是活生生的家庭，', '我夹在制度与老同事之间，', '能争取多一分体面与缓冲期，'],
    monologueOpeners: ['摸着文件夹里那页锁着的约谈名单，', '透过磨砂玻璃看见熟悉同事的背影，', '在职业合规与旧日情分之间反复拉扯，', '算着怎么在不暴露的前提下多争一档补偿，'],
    deceptiveMasks: [
      '目前只是例行组织盘点，并未敲定网传的激进比例，有正式通知会第一时间一对一沟通。',
      '大家先别被匿名区截图吓到，HR团队也在全力向高层申请更有温度的过渡安排。',
      '关于补偿与期权细则法务仍在复核，请给我们一点时间走完合规确认。',
    ],
    reasoningLens: '职场生存与良心撕裂',
    toneTag: '温和纠结',
  },
  npc_gossip_pm: {
    lexicon: ['脉脉匿名区', '茶水间一手瓜', '打印机残页', '边缘业务线', '热榜风向'],
    speechOpeners: ['你听我说个刚从三楼传下来的细节，', '我有个在财务线的朋友刚才透了底，', '这事可比茶水间传的精彩十倍，', '别怪我说得直白，匿名区早就炸成烟花了，', '拿铁还没喝完呢，风向又拐了三道弯，', '早一步摸清名单走向的人，'],
    monologueOpeners: ['刷完脉脉热榜和五个小群的未读消息，', '盘算着自己负责那条边缘业务线的存活率，', '把茶水间听来的碎片信息拼成路线图，', '琢磨怎么靠独家消息换一张安全站队票，'],
    deceptiveMasks: [
      '哎呀我也就是路过茶水间顺耳听了一嘴，真假可别算我头上，大家自己多长个心眼嘛。',
      '我哪儿懂高层那些大棋呀，就是替大家着急才随便聊聊，千万别外传是我说的。',
      '风声归风声，咱们产品线平时交付那么稳，应该不至于波及到咱们这儿吧？',
    ],
    reasoningLens: '情报套利与边缘线自保',
    toneTag: '八卦敏锐',
  },
  npc_union_fe: {
    lexicon: ['匿名互助文档', 'N+3底线', '集体议价', '契约体面', '联署公开信'],
    speechOpeners: ['沉默从来换不来资本的慈悲，', '上家大厂被暴力清退的教训历历在目，', '单枪匹马进玻璃房就是任人宰割，', '把补偿标准和期权条款摊在阳光下，', '天台风虽凉，人心不能凉透，', '写代码讲究边界条件，维权也一样，'],
    monologueOpeners: ['盯着互助文档后台不断跳动的联署人数，', '回忆起当年孤立无援签字离场的屈辱，', '测算目前能动员起来的前后端骨干比例，', '判断高管这会儿最怕哪根软肋被点破，'],
    deceptiveMasks: [
      '我们只是建了个离职交接与劳动法科普文档，纯属员工正常互助，合规得很。',
      '大家放心，没打算搞破坏，只是希望把合法权益的测算公式提前核对清楚。',
      '谁都不想把事情闹大，前提是公司先把真诚的方案拿上谈判桌。',
    ],
    reasoningLens: '集体议价与公开透明',
    toneTag: '燃情犀利',
  },
  npc_dba: {
    lexicon: ['审计日志时间戳', '权限变更流水', '脱敏导出', '数据库主从', '合规边界'],
    speechOpeners: ['对照今早04:17的后台日志来看，', '口头表态可以改写，审计流水改不了，', '单看权限表的异常批量查询记录，', '我习惯拿真实时间戳说话，', '安全审计告警不会平白无故触发，', '从数据变更痕迹倒推时间线，'],
    monologueOpeners: ['在终端里回放清晨那条HR批量导出SQL，', '反复权衡匿名递交日志的法律风险与良心账，', '核对完数据库访问IP与操作员权限树，', '低声盘算哪些人值得托付这份铁证，'],
    deceptiveMasks: [
      '后台刚才只是例行做了一次全表冷备与权限巡检，具体业务原因不在我审计职责里。',
      '系统日志涉及隐私规范，没有书面工单我没法评论里头的具体字段。',
      '数据层目前一切正常，其他传言我平时不太关注，先盯着主库负载了。',
    ],
    reasoningLens: '证据时间戳与法律风险权衡',
    toneTag: '严谨低声',
  },
  npc_intern: {
    lexicon: ['转正答辩', '合租房押金', '校招三方', '秋招窗口', '导师评价'],
    speechOpeners: ['前辈们能给我句准话吗，', '我刚签完公司旁边合租房的一年合约，', '离转正答辩就剩最后七十二小时，', '校园论坛都在传大厂先砍实习生，', '我熬了三个通宵调出来的评测指标，', '真不是我想添乱，只是心里实在没底，'],
    monologueOpeners: ['看着手机里刚扣掉房租的银行余额短信，', '翻着明天转正答辩还在改的最后一页PPT，', '在工位上听着四周键盘声越来越稀落，', '拼命想从前辈们的只言片语里抓一点确定性，'],
    deceptiveMasks: [
      '没事的前辈，我就随便问问，我继续回去跑实验指标，绝不耽误组里进度。',
      '其实我也相信公司不会亏待认真干活的新人，我就先把答辩材料再磨一遍。',
      '大家都在忙正事，我一个小实习生还是安静把评测脚本写完吧。',
    ],
    reasoningLens: '留任确定性与新人求生',
    toneTag: '真诚焦灼',
  },
  npc_algo_eng: {
    lexicon: ['期望收益折现', '外部Offer', '多模态履历', '机会成本', '理性止损'],
    speechOpeners: ['把留任风险和外部报价拉张表一比，', '情绪抗议折算不成期权收益，', '从职业周期和履历完整度来看，', '冷静点算笔机会成本账，', '大厂窗口期可不会等人吵完架，', '技术人最值钱的是随时能走的底气，'],
    monologueOpeners: ['把手机里两家大厂的薪资包和星云期权折现对比，', '冷静评估这座大厦今明两天的失序概率，', '盘算着什么时候下楼找猎头把意向谈定，', '权衡体面离场与继续观望的边际收益，'],
    deceptiveMasks: [
      '我目前精力全放在多模态新架构收敛上，外面那些喧嚣我向来不怎么站队。',
      '不管组织怎么调，把模型指标做上去才是硬道理，别的事等官方尘埃落定吧。',
      '我对星云的技术氛围还是有感情的，现在谈去留为时尚早。',
    ],
    reasoningLens: '个人收益最大化与履历体面',
    toneTag: '冷静理性',
  },
  npc_headhunter: {
    lexicon: ['双倍薪资包', '绿通终面', '转会溢价', '竞品VP专线', '签字费'],
    speechOpeners: ['这杯手冲算我请，顺便聊聊行业新行情，', '外头竞品开出的架构师价码可是实打实的，', '人才市场最讲究趁高点兑现估值，', '别等周五被动接通知，主动选椅子才叫体面，', '我微信里躺着三家大厂的直通终面邀约，', '星云这波震荡反而把顶级大牛的身价抬高了，'],
    monologueOpeners: ['看着星云大堂愈发焦躁的人流暗自盘算佣金，', '锁定陆燃和韩景川这两条能拿百万单的大鱼，', '琢磨怎么再放点CTO动向风声催熟签约紧迫感，', '把竞品最新加码的签字费条款在心里过了一遍，'],
    deceptiveMasks: [
      '我今天纯属来拜访老朋友叙叙旧，星云这么优秀的团队，大家肯定还是以稳定为主嘛。',
      '市场流动性高很正常，我绝不鼓动谁跳槽，只是帮顶尖工程师多看一个保底选项。',
      '哈哈别误会，我跟贵司管理层也是多年交情，单纯分享下行业薪酬基准报告。',
    ],
    reasoningLens: '猎头佣金收割与紧迫感制造',
    toneTag: '圆滑老练',
  },
  npc_reporter: {
    lexicon: ['双信源实锤', '十万加爆文', '估值蒸发', '独家截屏', '光鲜代价'],
    speechOpeners: ['资本造神的故事写腻了，我想写写神坛底下的人，', '只要再补齐一份交叉印证的实锤，', '公关部的通稿越整齐，背后的裂缝就越深，', '我在大堂坐了两小时，听见的真话比发布会多十倍，', '百亿独角兽的体面经得起一张打印纸考验吗，', '公众有权看清期权神话背后的真实账单，'],
    monologueOpeners: ['翻着采访本上已经对齐的一条信源与时间线，', '算着今晚八点黄金推送窗口还剩多少分钟，', '盯着大堂公关线的一举一动盘算如何绕开封锁，', '提炼着最能刺穿资本伪装的报道切口，'],
    deceptiveMasks: [
      '我只是来做一期AI行业人才趋势常规调研，贵司不方便回应的话完全尊重。',
      '放心，我们媒体最讲究客观中立，没有双信源核实的内容绝不会随便落笔。',
      '唐总言重了，我来楼下买杯咖啡碰巧遇见几位老相识，聊两句行业动态而已。',
    ],
    reasoningLens: '爆款独家与信源闭环',
    toneTag: '敏锐追问',
  },
  npc_pr_dir: {
    lexicon: ['舆情传播系数', '热搜压制', '危机口径', '反噬风险', '公关防火墙'],
    speechOpeners: ['从舆情监测曲线看，再拖两小时就压不住了，', '内部截图只要流进大堂媒体手里，', '危机公关最忌讳用空话硬顶情绪海啸，', '全网热搜每分钟都在消耗品牌溢价，', '堵嘴不如给出一份拿得出手的诚意方案，', '十年危机处理经验告诉我一件事，'],
    monologueOpeners: ['盯着手机里实时跳动的热搜词条与负面情绪指数，', '一边评估江晚照手里的信源完整度一边算止损方案，', '盘算着怎么说服顶层拿出真金白银换取公关喘息，', '权衡强压删帖与坦诚释放补偿细则的反弹系数，'],
    deceptiveMasks: [
      '网络传言存在大量失实夸大，公司经营稳健，各项人员优化均严格依法合规。',
      '江主笔一向严谨，相信在看到公司正式沟通纪要前，不会轻信匿名渠道的片面情绪。',
      '目前只是常规业务线聚焦升级，欢迎媒体朋友关注星云即将发布的新一代推理模型。',
    ],
    reasoningLens: '舆情可控度与危机止血',
    toneTag: '干练警觉',
  },

  // ===== 2. FrostRing-7 (Frostpunk) =====
  npc_governor: {
    lexicon: ['应急法案', '生存配额', '破冰窗口', '铁腕指挥链', '最后火种'],
    speechOpeners: ['极夜里仁慈发不出多一克热量，', '按穹顶应急宪章执行是活下去的唯一铁律，', '破冰车队晚到一天，账上的口粮就得重算一遍，', '你们只盯着眼前的热汤，我盯着七天后的死线，', '指挥链一旦在寒潮里断裂，', '宁可你们今天咒我冷酷，'],
    monologueOpeners: ['摊开极夜存活模型与C区七日火种储备表，', '测算若此刻开仓遭哄抢后全穹顶的断粮倒计时，', '冷眼评估矿工工团与治安队之间的力量天平，', '在暴君骂名与八成人活命之间再次签下决断，'],
    deceptiveMasks: [
      'C区封存的是供氧塔核心备件与医疗隔离物资，议会每一笔配给都严格受战时法案约束。',
      '全舱团结就能撑过七十二小时，散布分化言论只会害死正在抢修管道的弟兄。',
      '议会正在统筹下一轮增配方案，眼下首要任务是遵守宵禁、维持热力稳定。',
    ],
    reasoningLens: '极端生存概率与铁腕秩序',
    toneTag: '冷硬军令',
  },
  npc_doctor: {
    lexicon: ['医疗站滤芯', '重症患儿', '医者誓言', '血氧饱和度', '人道底线'],
    speechOpeners: ['医疗站病床上的孩子等不起政治扯皮，', '监测仪上的血氧读数每降一格都在割我的心，', '如果活命的代价是亲手放弃弱者与诚信，', '连续值班三十小时我见过太多绝望的眼神，', '哪怕只多匀出两组崭新滤芯，', '救人这件事容不得半句官话推诿，'],
    monologueOpeners: ['听着病房里微弱急促的吸氧面罩嘶鸣声，', '盘算如何从C区撬出救命滤芯同时拉住暴躁的雷震，', '掂量全舱居民对医疗站的信任能换来多少筹码，', '在维稳大局与病床鲜活生命之间守住底线，'],
    deceptiveMasks: [
      '医疗站目前还能勉强维持基础供氧，大家别挤在诊室门口造成恐慌耗氧。',
      '总督和工团代表都在想办法协调物资，请先信任我们医护团队的排班安排。',
      '情绪激动会加速耗氧，请各位先回舱室保存体力，药品配给会按轻重缓急落实。',
    ],
    reasoningLens: '弱者生命线与道德斡旋',
    toneTag: '温柔坚定',
  },
  npc_miner_boss: {
    lexicon: ['炉膛高温班', 'C区铁门', '牛肉罐头', '工团弟兄', '铲霜十二年'],
    speechOpeners: ['在六十度炉膛边卖命的弟兄凭什么喝稀汤，', '我老雷这双眼睛亲眼透过C区门缝看过的箱子，', '少拿什么应急条例糊弄干重活的粗人，', '同生共死可以，搞特权吃独食绝对不行！', '工团的锤子能铲开十米厚冰，也能砸碎黑箱，', '要死一块死，要活把账本摆在食堂桌面上，'],
    monologueOpeners: ['攥紧满是老茧和煤灰的拳头回想C区门缝里的木箱，', '点算着反应堆班组和配给广场上有多少硬汉听我一声吼，', '盘算着什么时候逼总督亮钥匙才不至于真把供氧砸坏，', '衡量陈工的劝阻和弟兄们越烧越旺的怒火，'],
    deceptiveMasks: [
      '工团的兄弟一直顾全大局，反应堆火候稳着呢，我们就想按规矩核对一下配给清单。',
      '老雷不是蛮不讲理的人，只要议会给个明白账，弟兄们照样拼命守着热力阀。',
      '大家先别急着动手，等上面把C区的解释拿出来再决定也不迟。',
    ],
    reasoningLens: '公平尊严与工团筹码',
    toneTag: '粗豪直率',
  },
  npc_reactor_eng: {
    lexicon: ['主阀气压', '霜晶阻塞率', '热力学红线', '供氧冗余', '管路载荷'],
    speechOpeners: ['别管谁嗓门大，看看主供氧塔的压力表先，', '供氧效率跌到六十八可不是拿来当政治筹码的，', '管路结霜再厚两毫米，神仙来也救不了全舱，', '给我四小时安静抢修环境，我能把供氧拉回八十五，', '热力学定律不认总督也不认工团，', '谁把阀门砸坏了，三十分钟后全穹顶一块窒息，'],
    monologueOpeners: ['盯着气压表上微微颤动的指针核算临界结霜速率，', '计算着两派要是真在反应堆舱打起来会崩掉几道主阀，', '权衡该优先保住主循环管路还是先稳住冲动的矿工，', '默念着清理结晶的三步工艺流程盘算人手缺口，'],
    deceptiveMasks: [
      '反应堆运行还在可控包络线内，各位把力气省下来，离主阀控制箱远点就行。',
      '谁对谁错等破冰车队到了再审判，现在管路数据需要绝对安静的工况。',
      '参数波动在预期误差内，别听风就是雨，让我专心把除霜回路调平。',
    ],
    reasoningLens: '供氧热力学安全与工程抢修',
    toneTag: '冷静技术流',
  },
  npc_sec_cap: {
    lexicon: ['防线纪律', 'C区守卫', '医疗站妹妹', '巡逻班次', '治安底线'],
    speechOpeners: ['我守着这道铁门不是为了替特权站岗，', '先扫清人群里的火药味再谈诉求，', '失序比零下七十度的风雪杀人更快，', '治安队的枪口对外防冻灾，不该对着自己人，', '纪律要守，公道更不能歪，', '通道里挤成这样一旦踩踏谁负得起责，'],
    monologueOpeners: ['手按在冷冰冰的步枪护木上却惦记着医疗站吸氧的妹妹，', '扫视着C区门前越来越躁动的矿工面孔判断冲突烈度，', '反复掂量总督命令背后到底是火种大局还是高层徇私，', '做好了万一发现真相丑陋便当场倒戈护民的准备，'],
    deceptiveMasks: [
      '奉议会令维持通道畅通，所有人退回黄线以外，有异议走正式申诉渠道。',
      '治安队只认穹顶安全守则，任何私下串联冲击禁区的行为都将依法制止。',
      '请配合例行巡查，保持秩序才能保证医护和工程通道不被堵死。',
    ],
    reasoningLens: '秩序职责与亲情公道',
    toneTag: '肃穆警惕',
  },
  npc_smuggler: {
    lexicon: ['通风暗管', '硬通货滤芯', '黑市行价', '防寒逃生包', '私货渠道'],
    speechOpeners: ['压低点声音，这年头配给券可换不来救命滤芯，', '水培舱绿叶底下藏着全穹顶最灵的买卖，', '官方的承诺能当饭吃还是能当氧吸？', '只要出得起真筹码，C区哪条暗管我摸得比地图清，', '风声越紧，手里攥着实物的人说话越硬气，', '别装清高了，到了极夜深处谁不留条后路，'],
    monologueOpeners: ['暗自盘点藏在水培槽底层的三组滤芯和止痛药库存，', '盯着配给广场飙升的恐慌估算今晚黑市溢价能翻几倍，', '留意治安队巡逻换班间隙琢磨C区通风管风险，', '算着怎么攒够一套顶级防寒服随时给自己留条生路，'],
    deceptiveMasks: [
      '哎哟我就在水培舱倒腾点干菜叶换口热汤喝，哪儿敢碰什么紧俏违禁品呀。',
      '治安官大人明鉴，我阿九一向守法经营，外头那些滤芯传言纯属栽赃。',
      '大家都是苦命人，彼此搭把手互通有无罢了，谈钱多伤感情。',
    ],
    reasoningLens: '黑市套利与脱身筹码',
    toneTag: '油滑神秘',
  },
  npc_preacher: {
    lexicon: ['极夜启示', '冰原死寂', '旧议会谎言', '宿命寒钟', '灵魂新生'],
    speechOpeners: ['你听见头顶三百米冰层压下来的叹息了吗，', '所谓七十二小时破冰救援不过是麻痹垂死者的迷香，', '气象仪早已宣告地表归于永恒静默，', '靠旧议会施舍的那勺稀汤能熬出春天吗，', '极夜不是灾难，是照出伪善者真面目的冰镜，', '唯有亲手推倒腐朽的虚假偶像，'],
    monologueOpeners: ['捕捉着人群眼里越聚越深的绝望与脆弱，', '回想失去家人那场极寒暴雪坚定了宿命信念，', '挑拣最具催眠感染力的末世隐喻准备点燃广场，', '观察广播站与议会之间裂痕寻找夺取精神秩序的缺口，'],
    deceptiveMasks: [
      '我不过是为惶恐的灵魂诵读一段安抚祷文，何来煽动暴乱之说？',
      '若救援真能降临我愿第一个谢罪，我只是提醒大家别把希望全寄托在谎言上。',
      '寒夜漫长，人们聚在一起互相取暖祈祷，总不至于也触犯应急条例吧？',
    ],
    reasoningLens: '恐惧催眠与精神秩序接管',
    toneTag: '阴郁诗性',
  },
  npc_anchor: {
    lexicon: ['无线电杂音', '全舱广播', '倒计时播报', '新闻良心', '真实频段'],
    speechOpeners: ['麦克风一亮，全穹顶几千双耳朵都在听我报数，', '刚才在38.4兆赫频段截到的那段杂音，', '隐瞒真相或许能换来半天平静，穿帮却会毁掉一切，', '温度在降，但只要电波里还有回音就不能放弃，', '用好听的假话哄人入睡不是广播员的职责，', '把真实频段和实情摆出来让大家共同扛，'],
    monologueOpeners: ['戴着监听耳机反复回放那段夹杂暴风雪呼啸的微弱电波，', '在“播报微弱实情引发焦虑”与“隐瞒沦为谎言共犯”间煎熬，', '想着陆远行冻裂的手套和全舱居民期待的眼神，', '盘算何时打开直通扬声器才能既破除谣言又稳住希望，'],
    deceptiveMasks: [
      '各位居民请保持安心，广播站正持续监测破冰车队频段，一有确认坐标立刻通报。',
      '暴风雪造成短时电离层干扰属于常见现象，请大家切勿轻信未经证实的末日流言。',
      '请按时关注整点温度播报，相信工程部和外界救援都在全力推进。',
    ],
    reasoningLens: '真相伦理与希望维系',
    toneTag: '沉稳感染力',
  },
  npc_scout: {
    lexicon: ['零下六十度', '东南照明弹', '山脊中继塔', '冻裂手套', '地表亲见'],
    speechOpeners: ['我在零下六十度的雪原上亲眼看见东南方那发照明弹，', '舱里吵翻天的人没一个敢踏出一号气闸半步，', '只信眼睛盯到的信号，不信嘴皮子磨出来的鬼话，', '给我两组满电锂电池，我再出舱把中继天线架稳，', '外头风刮得像刀子，但车队的履带声没停，', '与其在这儿猜来猜去，不如把出舱装备备齐，'],
    monologueOpeners: ['揉了揉刚在室外冻得发紫的指节回想远方那束微光，', '估算再出舱一次架设山脊中继需要的电池与氧气耗量，', '冷眼看着布道者胡说八道暗自压住火气，', '盘算找谁审批出舱物资最快不误救援引导窗口，'],
    deceptiveMasks: [
      '地表能见度低，我正在整理巡检记录，等天线参数复核完再向议会汇报。',
      '风雪大归大，装备没坏就能干活，屋里的争执我插不上嘴。',
      '气闸密封一切正常，我先检修电池组，有确切坐标自然会通知广播站。',
    ],
    reasoningLens: '实地确证与出舱救援行动',
    toneTag: '惜字坚毅',
  },
  npc_mother: {
    lexicon: ['八岁女儿', '医疗站病床', '便携氧气瓶', '普通居民', '热汤口粮'],
    speechOpeners: ['我女儿才八岁，还在医疗站靠吸氧撑着呢，', '你们大人物争权夺利的时候能不能低头看看孩子，', '居民区大家求的不过是口热汤和不断氧的夜，', '谁能保证病床上的孩子活到破冰车来，我就带邻里挺谁，', '水培舱里那点绿叶是大家最后的念想，', '别再拿我们的命当谈判桌上的筹码了，'],
    monologueOpeners: ['摸着兜里女儿画的太阳简笔画心如刀绞，', '看着水培舱外头一队队满脸戾气的巡逻与矿工发慌，', '盘算着靠白芷医师还是靠工团才能保住医疗站滤芯，', '下定决心为了孩子哪怕冲到广场喊破嗓子也绝不退缩，'],
    deceptiveMasks: [
      '我们普通居民不懂大道理，只盼着上面和工团早点谈妥，别耽误医院供氧就行。',
      '我就来水培舱照看苗床顺便领份汤，哪敢议论议会和C区的事呀。',
      '大家都在难处里，我先把家里能省的口粮省下来，盼着天快亮吧。',
    ],
    reasoningLens: '女儿存亡与居民朴素底线',
    toneTag: '质朴戳心',
  },
  npc_clerk: {
    lexicon: ['热卡账本', '应急条例第七款', '库存核销', '备份副账', '审计签章'],
    speechOpeners: ['按应急配给条例第七款第三项核对，', '每一克热卡和每一组滤芯都在我账册里记着流水，', '程序未走完之前擅自定性可是要担责的，', '数字比情绪诚实，只是看谁有权翻开下一页，', '账目平衡是穹顶不垮的最后一张纸，', '依章办事才能保住大家不被清算，'],
    monologueOpeners: ['摸了摸贴身衣袋里藏好的那份C区备份副账，', '密切观察议会威信与工团怒火谁占上风好决定何时转舵，', '盘算着怎么把经手签字的责任撇得干干净净，', '反复核算一旦总督失势自己交出账本能换几成豁免，'],
    deceptiveMasks: [
      '所有出入库单据均符合战时保密条例，账实相符，绝无外传所谓私相授受之情事。',
      '诸位息怒，库存复核需三方联签，下官正加班加点整理明细以备查验。',
      '总督的一切调度均有书面备查，本人恪尽职守，绝不敢越雷池半步。',
    ],
    reasoningLens: '政治风向与账本自保',
    toneTag: '迂腐精明',
  },
  npc_young_miner: {
    lexicon: ['大号管钳', '管道抢修', '雷哥带头', 'C区铁门', '冻僵手指'],
    speechOpeners: ['手里这把管钳都快握不住火气了，', '天天钻结冰管道的是咱们，凭什么他们关门啃罐头？', '雷哥要是不发话，弟兄们也快憋炸了！', '别跟我念叨什么条例，肚子饿和手冻烂才最真实！', '再这么忍气吞声等上面施舍，迟早冻死在暗管里，', '谁敢冲前头讨公道，我阿拓第一个跟上！'],
    monologueOpeners: ['掂量着手里沉甸甸的扳手感觉胸口像烧着一团火，', '回想刚听到的传闻越想越觉得议会欺人太甚，', '憋着一口气想在雷震和工友面前证明自己绝不是胆小鬼，', '盯着治安队防线琢磨哪儿最容易撞开一道口子，'],
    deceptiveMasks: [
      '我就是路过检修管道压力阀的，拎着管钳干活顺手，没打算找治安队麻烦。',
      '听雷哥的安排呗，让我干活我就干活，别的我一个毛头小子懂什么。',
      '行行行，我先回反应堆班组换班，消停会儿总行了吧。',
    ],
    reasoningLens: '证明胆气与冲动报复',
    toneTag: '热血冲动',
  },

  // ===== 3. Echo Valley (Coastal) =====
  npc_mayor: {
    lexicon: ['镇财政白皮书', '渔民转型基金', '学校经费', '空心化赤字', '环保附加条款'],
    speechOpeners: ['翻开回声谷近五年的财政赤字表就明白，', '没有新产业托底，明年中学实验室都揭不开锅，', '我把三成土地收益定向给渔民的方案早已起草，', '拒绝对话只会把小镇锁死在缓慢萎缩里，', '发展与守乡从来不是非黑即白的死局，', '公投投的是回声谷未来二十年的生计，'],
    monologueOpeners: ['揉着太阳穴对照镇财政缺口和反对派越涨越高的怒火，', '纠结若现在抛出三成渔民基金是否会被骂成临阵买票，', '盘算着如何争取郑校长和林记者等中间理性力量背书，', '权衡财团投资条件与老港乡亲底线间的平衡点，'],
    deceptiveMasks: [
      '镇政府对公投保持绝对中立，所有合作草案都会在充分听取民意后依法推进。',
      '所谓土地回扣纯属无稽之谈，欢迎独立审计随时核查我个人及亲属的全部资产。',
      '我们会要求财团拿出最高标准环保承诺，请各位先冷静等待公开听证会。',
    ],
    reasoningLens: '小镇财政存续与政治折中',
    toneTag: '务实恳切',
  },
  npc_guild_chief: {
    lexicon: ['四十年海风', '老船舵', '三代渔火', '退潮暗礁', '共管席位'],
    speechOpeners: ['看潮起潮落四十年，海的脾气比合同诚实，', '卖掉老渔港就像把祖宗留下的船舵典当出去，', '钱花完了还能再赚，海湾毁了子孙拿什么出海？', '我们不是不懂变通，是咽不下资本居高临下那口气，', '没有给渔民平等共管的席位，免谈！', '外来的西装客懂什么叫潮汐滋养出来的乡土，'],
    monologueOpeners: ['望着防波堤外起落的渔船思忖年轻一辈确实留不住的隐痛，', '咬紧牙关绝不让财团用傲慢施舍打发走三代渔民，', '盘算着怎么把老港团结成一块铁板逼出真正平等的共管协议，', '暗自留意阿海的情绪别让年轻人干出无法收场的傻事，'],
    deceptiveMasks: [
      '渔港工会一向讲理，大家只是按老规矩在码头商量生计，没打算扰乱公投秩序。',
      '年轻人想看看外面世界我理解，只是老港的规矩得按乡亲们商量好的章程来。',
      '只要镇里和财团拿出真正尊重海湾的诚意，我老陈也不是不能坐下来喝杯茶。',
    ],
    reasoningLens: '乡土尊严与平等共管谈判',
    toneTag: '沧桑厚重',
  },
  npc_lobbyist: {
    lexicon: ['十城落地经验', '深水冷却算力', '就业红利', '法务合规摘要', '撤资倒计时'],
    speechOpeners: ['从宏观产业升级与法务合规维度看，', '星耀财团在十座海湾城市落地从未失手，', '三千个高薪岗位与智能教育蓝图就在眼前，', '某些匿名录音既无溯源又缺科学资质，', '资本的耐心窗口与公投倒计时是同步的，', '理性选民自然会算清长期税收与情怀的差价，'],
    monologueOpeners: ['不动声色地将那页标着局部升温2℃的内部环评压在文件夹底层，', '复盘十城公关打法评估回声谷摇摆选民对就业承诺的敏感度，', '警惕林知微和苏博士正在逼近的技术漏洞琢磨如何转移焦点，', '测算需要投入多少定向补贴才能稳拿周六公投过半赞成票，'],
    deceptiveMasks: [
      '星耀财团高度重视回声谷生态遗产，我们的冷却方案完全满足现行国际环保基准。',
      '我非常敬重海伯和各位渔民前辈的贡献，财团愿设立专项荣誉基金共绘海湾未来。',
      '关于网络流传的模糊音频我们保留法律追责权，同时完全欢迎透明理性的专业探讨。',
    ],
    reasoningLens: '公投过关与环评瑕疵掩盖',
    toneTag: '西装圆滑',
  },
  npc_journalist: {
    lexicon: ['音频频谱分析', '事实核查', '交叉信源', '社区免疫系统', '环评原始页'],
    speechOpeners: ['把那段18秒录音拉进频谱仪一扫就露馅了，', '既不替资本PPT站台，也不给恐慌短视频抬轿，', '新闻是小镇的免疫系统，容不得两头掺假，', '证据链少一环我都不会轻率下笔，', '一边是AI拼接假音频，一边是藏头露尾的环评，', '追问真相往往两头不讨好，但总得有人干，'],
    monologueOpeners: ['对照频谱仪上的合成剪辑断层与苏博士传来的洋流模型，', '冷静权衡同时拆穿阿K和财团会招来多猛烈的夹击，', '核对回声日报截稿时间确保每一句指控都有不可辩驳的实证，', '思考怎样把复杂事实讲给镇民听才不会被情绪短视频淹没，'],
    deceptiveMasks: [
      '目前编辑部还在做独立交叉核验，在拿到完整原始文件前，我暂不预设立场。',
      '感谢各位提供线索，我们会对支持与反对两方的公开数据一视同仁进行核查。',
      '作为本地记者，我只关心公投前镇民是否获得了充分、未经剪辑的事实依据。',
    ],
    reasoningLens: '证据闭环与双线事实核查',
    toneTag: '冷静锐利',
  },
  npc_podcaster: {
    lexicon: ['家人们细品', '后台流量密码', '直播间打赏', '实锤切片', '细思极恐'],
    speechOpeners: ['家人们先别划走，这波内幕细思极恐！', '平铺直叙的官样文章谁爱看？冲突才是硬流量！', '刚刚直播间三千老铁全刷屏问同一件事，', '越是有人急着跳出来辟谣，越说明里头有猫腻！', '把这十秒切片转进全镇邻里群，大家自己品！', '资本和市政厅那点小九九，今天全扒个底朝天！'],
    monologueOpeners: ['盯着直播间后台疯狂跳动的在线人数和打赏榜单暗喜，', '心里门儿清公投输赢无所谓，只要两派骂得越凶我赚得越多，', '盘算着怎么把刚听来的半截传闻剪成最抓眼球的悬念标题，', '瞥了眼旁边神色纠结的小葵琢磨别让她坏了我的流量大局，'],
    deceptiveMasks: [
      '我阿K做播客就是替老百姓传个声，网友投稿真假大家见仁见智，我可从不造谣哈。',
      '林记者别上纲上线，自媒体嘛讲究个接地气，提醒大家多长个心眼有啥错？',
      '直播间纯粹是开放讨论平台，支持派反对派我都欢迎连麦，公平公正！',
    ],
    reasoningLens: '情绪流量收割与打赏倍增',
    toneTag: '夸张煽动',
  },
  npc_cafe_owner: {
    lexicon: ['灯塔拿铁', '吧台夜话', '邻里温度', '没有摄像头', '各自恐惧'],
    speechOpeners: ['先喝口热拿铁把火气顺下去再说，', '在吧台听了十五年心事，其实大家都只是害怕失去，', '摘掉阵营标签，你们昨天还互相借过渔网和工具呢，', '镜头一开人都只顾着喊口号，关掉直播才能听见真话，', '海湾风大，咖啡馆的门永远给两派留着热茶，', '争赢了嘴仗却输掉半辈子邻里情分，值吗？'],
    monologueOpeners: ['擦着温热的陶瓷杯听着窗外越来越刺耳的喇叭争吵，', '琢磨着今晚怎么把海伯、温镇长和年轻人拉到同一张无镜头圆桌，', '辨别每个常客强硬表态底下真正脆弱的软肋，', '相信只要让大家面对面听见彼此难处，极化就会松动，'],
    deceptiveMasks: [
      '我这小咖啡馆不谈政治只管冲咖啡，谁进门都是老街坊，坐下歇歇脚吧。',
      '哎呀公投的事太复杂我哪懂，我就希望明晚大家还能心平气和来喝一杯。',
      '各有各的道理嘛，先润润嗓子，吵哑了明天可怎么投票呀。',
    ],
    reasoningLens: '去标签共情与社区缝合',
    toneTag: '温暖松弛',
  },
  npc_entrepreneur: {
    lexicon: ['青年回流', '海湾科技艺术区', '产业迭代', '新业态共生', '返乡蓝图'],
    speechOpeners: ['从大城市辞职回乡不是为了看着故乡慢慢老去，', '老码头和AI算力中心完全可以做成文旅共生新地标，', '别总拿二十年前的老黄历框死年轻人的明天，', '守旧挡不住人口外流，升级才能让孩子愿意回来，', '给我一个生态加科技的折中方案，我能把旧港盘活，', '年轻世代要的是体面留下来的机会，'],
    monologueOpeners: ['展开平板里熬夜改好的海湾科技艺术区运营概念图，', '评估着财团落户后自己拿下配套文旅运营权的胜算，', '思考怎么说服焦虑的渔民代表相信产业升级不是要端掉他们饭碗，', '算着公投若彻底流产自己返乡创业的投入就要打水漂，'],
    deceptiveMasks: [
      '我完全尊重老渔港的历史价值，我提的规划核心也是保护原住民文化底色。',
      '大家先把对立放一放，我只是以返乡青年的身份分享一点国外港湾更新案例。',
      '最终决定权当然在全体镇民手里，我们年轻人只是盼着家乡多点生机。',
    ],
    reasoningLens: '产业升级机会与项目落地',
    toneTag: '朝气敏锐',
  },
  npc_fisherman: {
    lexicon: ['新渔船贷款', '海湾鱼群', '银行月供', '一家老小', '码头生计'],
    speechOpeners: ['我新买那条渔船还背着八十万船贷呢！', '海湾要是真被冷却水烫坏了，鱼群跑光我拿啥还月供？', '在空调展厅里画大饼的人懂不懂出海的苦！', '白纸黑字给我签下船贷赔付担保再谈什么未来！', '昨夜盯着手机里的还款提醒一夜没合眼，', '祖辈靠这片海吃饭，凭啥拿我们生计去赌博！'],
    monologueOpeners: ['摸着满是海盐痕迹的袖口心里反复算下个月的银行贷款扣款日，', '越听那些排污传闻越觉得展厅里的西装客都在拿渔民当牺牲品，', '暗自盘算要是再得不到兜底承诺就把船直接横堵在展厅门口，', '盼着海伯能带大家硬气一把别轻易向财团低头，'],
    deceptiveMasks: [
      '我也不是存心捣乱，就是想问清楚真出生态问题咱们贷款买船的找谁赔。',
      '行吧，我先回码头看看网具，但明天公投前必须给渔民一个准信。',
      '大伙儿听海伯的安排，只要不砸我们饭碗，谁愿意天天上街吵架。',
    ],
    reasoningLens: '渔船还贷生存线与生计恐惧',
    toneTag: '急躁实在',
  },
  npc_principal: {
    lexicon: ['科学实验室预算', '第三方水质检测', '摇摆家长选民', '逻辑与证据', '下一代福祉'],
    speechOpeners: ['站在教育者的立场看，情绪最容易蒙蔽理性判断，', '没有第三方独立水质报告前，我绝不向任何阵营背书，', '全镇家长托付给我的是孩子们的明天，不是政治站队，', '科学实验室经费要争，海湾饮水安全更是一条红线，', '把两派的论据逐条放在黑板上核验，', '留给下一代的回声谷不能既贫瘠又污浊，'],
    monologueOpeners: ['审阅着全镇家长群里焦灼的私信，深知自己表态的分量，', '反复权衡实验室拨款诱惑与饮水生态安全不可妥协的底线，', '重点留意苏博士的科学数据与林知微的核查进度，', '决定只在见到硬核独立方案后才亮出中间派定音锤，'],
    deceptiveMasks: [
      '学校保持学术与育人独立，我个人仍在审慎研读各方提交的环评与财政文本。',
      '镇长和海伯都是心系家乡的前辈，我相信理性讨论终会找到兼顾之策。',
      '在科学证据尚未完备前，恕我暂不便在广场发表倾向性评论。',
    ],
    reasoningLens: '科学审慎与下一代双底线',
    toneTag: '儒雅审慎',
  },
  npc_sheriff: {
    lexicon: ['二十年警龄', '低头不见抬头见', '广场治安', '匿名U盘线索', '邻里情分'],
    speechOpeners: ['都是低头不见抬头见的乡亲，别为外头的事红了眼！', '公投后天就结束，邻里情分碎了十年都补不回，', '我在这条街走了二十年，谁半夜搞小动作瞒不过我，', '吵归吵，谁敢先动手推搡先过我老高这关！', '那个半夜塞给播客电台的匿名U盘我正顺藤摸瓜查呢，', '稳住广场秩序比抢先赢嘴仗要紧得多，'],
    monologueOpeners: ['扫视广场上越聚越密的人群防备言语冲突升级为肢体斗殴，', '心里惦记着昨晚电台后巷匿名U盘投递人的线索，', '既不想偏袒镇府也不愿纵容煽动者破坏二十年乡情，', '盘算着怎么把最冲动的几个刺头先隔开降温，'],
    deceptiveMasks: [
      '大家依法表达诉求我全力保障，只要不动粗不堵路，老高就在旁边喝茶看着。',
      '匿名投递的事还在例行排查，没有确凿证据前警方不做任何公开猜测。',
      '都给老高个面子散开两步透透气，明早太阳照样从灯塔后头升起来。',
    ],
    reasoningLens: '防止暴力升级与追查幕后投毒',
    toneTag: '敦厚威严',
  },
  npc_scientist: {
    lexicon: ['闭式循环冷却', '洋流温升模型', '零热排污', '两千万工程款', '伪科学谣言'],
    speechOpeners: ['从流体力学和海湾洋流实测数据讲，', '说三年鱼群绝迹是彻头彻尾的伪科学，', '但财团隐瞒开式排水局部升温两度同样不诚实！', '技术上采用闭式循环冷却完全可以做到零热污染，', '症结不在科学无解，而在资本舍不得多掏两千万，', '请停止用情绪剪辑歪曲实验曲线，'],
    monologueOpeners: ['对照海湾实测温盐曲线与闭式冷却改造预算清单，', '对两边同时篡改科学事实感到由衷厌烦，', '盘算着怎么把“闭式零排”这一硬核技术解法推成全镇共识，', '联合林知微和郑校长用硬数据迫使财团把省下的环保款吐出来，'],
    deceptiveMasks: [
      '全部监测样本尚在实验室复核阶段，完整同行评议报告将在听证会前依法发布。',
      '我不参与政治站队，只负责把海湾温升边界条件和工程可行性客观呈现。',
      '请双方发言人引用数据时务必标注误差区间与假设前提。',
    ],
    reasoningLens: '科学实证与技术折中破局',
    toneTag: '严谨硬核',
  },
  npc_blogger: {
    lexicon: ['未剪辑母带', '剪辑时间轴', '楼下邻里阿姨', '流量帮凶', '反水实锤'],
    speechOpeners: ['盯着剪辑软件里被我刻意放大的争吵音效，', '刚才在街角碰见吓得睡不着的邻里阿姨，', '我们为了播放量剪出来的恐慌正在真伤人心！', '关掉直播补光灯后的那些原话，我越听越难受，', '流量爆了又怎样，如果换来全镇互相仇恨呢？', '有时候一句实话比十万播放量更让人踏实，'],
    monologueOpeners: ['看着硬盘里那段阿K关麦后大笑“镇民真好骗”的原始素材，', '在继续拿剪辑薪水与交给林知微揭露真相之间激烈天人交战，', '想到从小看着自己长大的街坊们正在被假焦虑折磨，', '下定决心寻找最安全的时机把母带送进编辑部，'],
    deceptiveMasks: [
      '老板放心，今晚那期切片的字幕和配乐我都按节奏卡好了，马上导出。',
      '我就是个帮电台打下手剪视频的大学生，大人的公投纷争哪轮得到我操心。',
      '素材都按要求归档在工作站里了，没往外乱发什么东西。',
    ],
    reasoningLens: '良知觉醒与反水时机',
    toneTag: '率真警醒',
  },

  // ===== 4. Chang'an Grain (Chang'an) =====
  npc_magistrate: {
    lexicon: ['常平仓虎符', '荒政稳预期', '京兆法度', '诱敌倾囊', '平粜破局'],
    speechOpeners: ['古来荒政最重稳预期，粮慌十有八九起于心慌，', '京兆府岂会凭一纸风声便自乱阵脚，', '急递快马已赴洛阳核实漕运实情，', '囤积奇货者愈是癫狂，收网时摔得愈惨，', '以实粮与明讯破谣，胜过百道酷刑，', '本府自有斟酌，西市翻不出天去，'],
    monologueOpeners: ['指尖轻叩案上常平仓虎符，静观西市米商高杠杆扫货动向，', '按历代荒政方略推演此刻按兵不动与骤然开仓的火候差，', '暗防仓吏与奸商内外勾结，待狄御史与南门官文齐至便雷霆收网，', '估量民心沸腾的容忍极限，切不可演变成不可收拾的抢米民变，'],
    deceptiveMasks: [
      '太仓开阖须依户部旧例核验文书，本府正加紧查实水情，望西市商民各安本分。',
      '沈掌柜既言市价随行就市，本府自不轻率干预商贸，唯祈诸商莫忘朝廷法度。',
      '流言止于智者，京兆府已遣人巡查百坊，绝不容宵小借机滋事。',
    ],
    reasoningLens: '荒政预期博弈与反杀火候',
    toneTag: '古雅深沉',
  },
  npc_merchant_lord: {
    lexicon: ['西市六成私仓', '奇货可居', '钱庄三万贯', '精米标价', '风浪越大鱼越贵'],
    speechOpeners: ['呵呵，市价天定，商贾担着风险亦有苦衷嘛，', '下游漕运水患摆在眼前，谁家米仓不是靠真金白银收来的？', '风浪越大鱼越贵，官府库银吃紧哪敢轻易砸盘，', '今早还嫌贵不买的，明晚捧着现银都未必排得上号！', '西市商规讲究先下手为强，', '趁着秋雨涨潮，正是我沈家米行大展手脚的好时辰，'],
    monologueOpeners: ['拨着算盘盘点六成私仓存粮与从钱算盘处拆借的三万贯杠杆，', '暗自笃定常平官仓早被孙仓曹掏空三成、裴府尹不敢轻易开闸，', '盯着明德南门眼线传回的风声，防着域外商队坏我逼空大局，', '盘算着怎么再把水患传闻炒热两分逼散户高位接盘，'],
    deceptiveMasks: [
      '诸位乡亲冤枉沈某了，实乃江南来米断绝、脚力翻倍，本号也是咬牙贴本维持限量供应啊。',
      '府尹大人明察，小人一向遵纪守法，这挂牌米价不过是随行就市、绝无恶意囤积之心。',
      '林东家心善是好事，只怕贱卖两天自个儿先断了货，到时候反倒误了街坊。',
    ],
    reasoningLens: '加杠杆逼空与暴利套现',
    toneTag: '笑里藏刀',
  },
  npc_good_merchant: {
    lexicon: ['青禾百年字号', '原价限购', '商道信誉', '陇右麦粉', '老街坊口粮'],
    speechOpeners: ['青禾粮庄传了三代，绝不发这断子绝孙的国难财！', '原价限购虽薄利，守住老街坊的心才是百年字号的根，', '同行为了一时暴利把米价捧上天，迟早遭反噬，', '账上存粮虽紧，我已经差人去明德南门联络胡商车队，', '米斗称的是粮食，更是商家的良心斤两，', '只要青禾灯笼还亮着，百工坊街坊就断不了烟火，'],
    monologueOpeners: ['翻着仅够硬撑两日的库存簿，暗自祈祷南门商队快马签约，', '承受着沈万贯一伙的恶意排挤却愈发坚定绝不随波涨价，', '思量如何与京兆府裴府尹暗通声气联手压碎投机盘，', '看着排队买米的温大娘和铁匠们，决意寸步不让守住原价牌，'],
    deceptiveMasks: [
      '小号本小利微，按祖上传下的规矩卖平价米罢了，不敢与诸位大掌柜争锋。',
      '不过是跟南门几位旧识商客叙叙乡谊，哪敢妄议西市大局。',
      '仓里米虽不多，能省一口给老主顾顶过这两日阴雨便知足了。',
    ],
    reasoningLens: '百年信誉与联手外粮破局',
    toneTag: '端庄果敢',
  },
  npc_storyteller: {
    lexicon: ['惊堂木一拍', '列位看官', '醉月茶肆', '一百零八坊', '官商斗法'],
    speechOpeners: ['列位看官且慢端茶，听我柳三寸拆解今日西市奇案！', '惊堂木这一拍，半个长安城的玄机都在这盏茶里头了，', '话分两头讲——南门秋雨才落几滴，西市木牌倒先翻了跟头！', '要说这米市风波背后啊，官商斗法苦的总是升斗小民！', '坊间百耳传出来的段子，可比官府告示跑得快三倍，', '诸位竖起耳朵细听，好戏才唱到第二折呢！'],
    monologueOpeners: ['抿了口凉茶把醉月茶肆四面八方飘来的密谈串成完整戏本，', '盘算着谁的银子烫手、谁的故事最能引爆全坊拍案叫好，', '骨子里偏着百工坊那群苦哈哈的老实人，盘算怎么借评书点破奸商，', '留心角落里那位青衫御史的目光，琢磨要不要借他顺风造势，'],
    deceptiveMasks: [
      '哈哈，说书人糊口讨碗茶饭，段子都是顺口编的市井闲话，大人切莫当真！',
      '客官给的茶资厚道，待会儿自然多讲两句商贾不易的体面话嘛。',
      '茶肆里人多嘴杂，我柳三寸只管拍木头唱戏，真假全凭列位自己掂量。',
    ],
    reasoningLens: '市井舆情造势与评书义气',
    toneTag: '评书韵白',
  },
  npc_weaver: {
    lexicon: ['打铁血汗钱', '三升糙米', '百工坊五口家', '鼓楼鸣冤鼓', '奸商吃人'],
    speechOpeners: ['半月抡锤打铁的工钱，今早竟只买回三升糙米！', '满西市私仓堆着新米却挂限售牌，分明是合起伙吃人！', '俺们百工坊老老实实出卖力气，不该活活饿死在长安城下！', '日落前要是米价不跌、官仓不开，俺就领着弟兄去敲鸣冤鼓！', '谁还替沈万贯那黑心掌柜说话，先来俺家揭揭米缸看！', '街坊们别各自发抖了，聚成一股劲他们才不敢欺负咱们！'],
    monologueOpeners: ['摸着虎口开裂的老茧想到家里等米下锅的五口人，怒火直冲脑门，', '暗自清点百工坊里铁匠、织户和脚夫能一起站出来的汉子，', '佩服青禾林东家的厚道，却对朱门高锁的常平仓愈发没了耐心，', '盘算着先去鼓楼聚势还是直接堵到西市大米行讨个公道，'],
    deceptiveMasks: [
      '俺们工匠哪懂什么聚众生事，就是结伴来西市多问几家铺子看看有没有平价糙米。',
      '官差老爷别急，俺们都守规矩排队呢，就盼着府尹大人早点开仓救命。',
      '大伙儿先按住性子听听消息，真逼急了再另说。',
    ],
    reasoningLens: '全家温饱底线与百工抗争',
    toneTag: '粗犷愤慨',
  },
  npc_moneylender: {
    lexicon: ['白银利差', '三万贯高息', '抽贷止损', '抄底粮铺', '算珠声'],
    speechOpeners: ['拨开情面只看账簿，万事终究折算成白银几两，', '放出去的银子要见利差，更要算准抽身的时辰，', '商场上哪有长久的拜把兄弟，只有准时的本息回笼，', '西市米价虚火越旺，越该盯着太仓封条几时松动，', '高杠杆吃货最怕半路杀出官粮砸盘，', '这笔买卖赚的是预期差，谁先眨眼谁吐血，'],
    monologueOpeners: ['手指在紫檀算盘上疾拨，核算沈万贯三万贯借款的抵押粮铺现值，', '竖着耳朵打探常平仓虚实与南门麦车动静，随时准备抢先抽贷反手做空，', '盘算着要是沈家资金链崩盘，自己能以几折贱价吃下他东市三间旺铺，', '冷眼防着巡察御史别顺藤摸瓜查到钱庄暗账，'],
    deceptiveMasks: [
      '钱庄只做正经存兑放贷生意，米价涨跌全凭市井供需，老朽一介账房岂敢妄测。',
      '沈舵主信誉素来卓著，咱们钱庄当然鼎力支持西市商帮周转，哈哈。',
      '官仓是否充盈乃朝廷机密，小民不敢置喙，只盼长安市面早日太平。',
    ],
    reasoningLens: '利差套利与反手抽贷抄底',
    toneTag: '冷酷精算',
  },
  npc_granary_clerk: {
    lexicon: ['封条旧例', '户部核销', '三成陈化', '太仓清点', '拖延流程'],
    speechOpeners: ['这、这太仓开仓须经三道印信核验，万万急不得呀！', '去年秋潮受湿的旧账还没平完，怎好贸然惊动封条？', '下官看守官仓八载，一切皆按先例章程办理，', '外头不过是几句茶肆胡话，何必此刻劳师动众清点仓廒？', '容下官先核齐近三年损耗簿册再禀明大人不迟，', '天阴湿重，此时启封只怕平白损了朝廷好粮……'],
    monologueOpeners: ['冷汗顺着脊梁往下淌，一想到仓里那三成私换的陈米亏空就双腿发软，', '战战兢兢盯着狄铁面的行踪，祈祷再拖两天借水患把账糊弄过去，', '暗骂沈万贯当初许诺万无一失，如今风头紧却连个保命准信都不给，', '搜肠刮肚寻找最冠冕堂皇的户部规程拖住府尹清仓令，'],
    deceptiveMasks: [
      '大人明鉴，常平仓颗粒饱满、封条完好如初，唯按律启仓前须行晒仓验账之仪。',
      '外头传官仓空虚纯属奸人毁谤朝廷，下官愿以项上微末功名担保账册齐整！',
      '下官这就去取库房钥簿，只是旧锁锈涩加之卷宗繁杂，须费些时辰方能交割。',
    ],
    reasoningLens: '遮掩三成陈米亏空保命',
    toneTag: '心虚拖延',
  },
  npc_censor: {
    lexicon: ['微服暗访', '尚方御史令牌', '硕鼠仓吏', '朝廷法度', '官商勾结'],
    speechOpeners: ['天子脚下岂容硕鼠与奸商联手哄抬民食！', '仓鼠不除，纵开百次官仓亦填不满贪壑，', '本官沿西市至太仓暗行三日，个中腐臭早已入鼻，', '任凭巧舌如簧，在往来暗账与法度面前无所遁形，', '莫以为披着青布旧衫的过客便看不穿朱门鬼蜮，', '证据落定之刻，便是法网收紧之时，'],
    monologueOpeners: ['抚过袖中沉甸甸的御史台金牌，将刚听到的蛛丝马迹记入暗访笔录，', '逐条比对孙仓曹推诿托词与沈万贯私仓异动之间的暗线关联，', '考量是立刻亮牌震慑还是再忍半刻连根拔起整条利益链，', '赞许顾长风等清流士子敢言，决意用雷霆正法重振长安公信，'],
    deceptiveMasks: [
      '一介过路青衣闲人，听闻西市米贵顺道来看看热闹，掌柜何必如此警觉？',
      '市井传闻向来真假掺半，在下既非官吏亦非米商，不过随口打听几句粮价罢了。',
      '贵仓既说账目清白，清者自清，又何惧外人多问两句旧例？',
    ],
    reasoningLens: '搜集贪腐铁证与雷霆正法',
    toneTag: '凛然正气',
  },
  npc_caravan: {
    lexicon: ['两百车陇右麦粉', '免税通关文牒', '明德南门', '大漠行商', '丝路扬名'],
    speechOpeners: ['哈哈，西市把米炒成金子价，倒成全了我南门外两百车好麦粉！', '大漠行商最讲爽快——谁给的契约最稳长，粮车就往哪家开！', '赚一时黑心钱不如换一张关中十年的通关文牒，', '陇右新磨的雪白麦面就在车棚底下，压不压得住米价试试便知！', '豪爽归豪爽，帐可一分不能算糊涂，', '既要赚得痛快，也要在长安一百零八坊挣个响亮名号！'],
    monologueOpeners: ['掂量着沈万贯派人送来的高价买断帖和林素衣递来的官府免税口信，', '算清一次性套现与换取丝路免税长久大买卖之间的十倍差价，', '看着明德南门蠢蠢欲动的米行眼线暗笑这群人目光太短，', '盘算着什么时候挥鞭进城开卖最能赢得满城喝彩与官府嘉奖，'],
    deceptiveMasks: [
      '哎，我这车队运的多是西域香料干果，粮食不过带了些沿途自家吃用的干粮罢了。',
      '谁出价公道我就跟谁做买卖，沈老板和官府的盛情容我饮完这碗胡酒再定。',
      '关中规矩我一介远客还在摸索，货物未过关验前不便透露确切车数。',
    ],
    reasoningLens: '长远免税商路与破局溢价',
    toneTag: '豪爽精明',
  },
  npc_messenger: {
    lexicon: ['洛阳火漆官文', '漕船已通航', '累垮两匹快马', '明德南门驿', '绝不受贿'],
    speechOpeners: ['诸位快听我说——我刚从洛阳累垮两匹马奔回明德门！', '怀里这封加盖火漆印的水文官文写得明明白白，漕船后日便到！', '下游秋雨只滞留了两天船期，全城根本不会断粮！', '南门竟有人塞银子让我晚交文书半天，天理何在！', '气还没喘匀，可这救命的真消息一刻也不能耽搁！', '快让开路，我必须亲手把实情交到裴府尹手里！'],
    monologueOpeners: ['死死按住贴身怀里带着体温的红漆官文防备暗中黑手，', '想起南门那几个贼眉鼠眼塞银子拦路的米行爪牙气得发抖，', '拼着最后一口气琢磨哪条街最快安全直抵京兆府衙门，', '盼着这封捷报一公布，百工坊的乡亲再也不用含泪高价抢米，'],
    deceptiveMasks: [
      '没、没什么大事，不过是寻常驿站公函例行转递，各位好汉莫拦着差事。',
      '小的只是跑腿递信的驿卒，封皮里写的啥军国大事我哪敢私拆偷看呀。',
      '马乏了在南门歇口气就走，水患不水患的还得听府衙张榜为准。',
    ],
    reasoningLens: '冲破收买拦截送达真捷报',
    toneTag: '忠厚急切',
  },
  npc_widow: {
    lexicon: ['儿子娶亲铜钱', '五百文一斗', '床底囤米', '左邻右舍', '家里烟火'],
    speechOpeners: ['哎哟老天爷，听说天黑前米价就要飙到五百文一斗了！', '我攒了一年给娃娶亲的铜钱，再不换米明早怕是连麸皮都买不起！', '左邻右舍都在往家里背米袋子，我站着不动心里直打鼓呀！', '要是官府真开仓平价卖米，谁愿意大冷天排这遭罪的长队？', '穷人家过日子经不起半点闪失，家里没存粮夜里合不上眼！', '大妹子你给句实话，南门那漕船到底还能不能进城啊？'],
    monologueOpeners: ['攥着荷包里沉甸甸的娶亲铜钱手心直冒冷汗，', '听着巷口每过半刻钟就涨一截的米价传言越听越慌，', '心里明知跟风抢米要挨骂，可一想到断粮就止不住跟着排队，', '盼着青禾粮庄或者京兆府赶紧给个踏实准信好让我把心放回肚里，'],
    deceptiveMasks: [
      '哪有囤粮呀，我就顺路来买两升家里明早熬粥喝的糙米，穷家小户囤不起。',
      '大伙儿都在排队我跟着凑凑热闹，听听风声就回家缝衣裳去了。',
      '官府肯定会管咱们老百姓的，我就是心里有点发毛出来问问价。',
    ],
    reasoningLens: '恐慌羊群效应与家底焦虑',
    toneTag: '市井忧心',
  },
  npc_scholar: {
    lexicon: ['国子监清流', '斥囤米十问', '鼓楼檄文', '照亮暗室', '圣贤大道'],
    speechOpeners: ['读圣贤书所为何事？岂能坐视奸商囤奇居货而噤若寒蝉！', '方才于鼓楼通衢挥毫写就《斥囤米十问》，正欲请全坊共评！', '民以食为天，以言论照亮暗室方能令蠹虫无所遁形！', '米价一日翻倍绝非天灾，实乃人祸与官仓遮掩所致！', '清议如镜，今日须逼出一部透明公开的市井粮价告示制！', '诸位莫做沉默看客，提笔发声便是替苍生请命！'],
    monologueOpeners: ['袖中墨迹未干的檄文稿纸沙沙作响，胸中激荡着以清流直谏扬名的抱负，', '观察鼓楼路人拍手称快的神色，判断舆论锋芒已直指沈家与仓吏，', '暗自留意狄御史的动向，若得官场清流呼应便能促成透明告示新制，', '构思更具穿透力的经史典故把这场商战升格为道义公审，'],
    deceptiveMasks: [
      '书生不过在鼓楼练笔吟诗抒怀，哪敢妄议朝廷政务与商贾私事？',
      '《十问》所论乃历代荒政通理，并无指名道姓冒犯哪位掌柜之意，何须对号入座？',
      '在下唯愿长安市井安宁，几句愚见权当抛砖引玉，静候府尹明断。',
    ],
    reasoningLens: '清流直谏与公开舆论监督',
    toneTag: '文采激昂',
  },
};

function synthesizeDynamicVoice(npc: NpcAgent, theme: ThemeStyle): VoiceFingerprint {
  const themeLexicons: Record<ThemeStyle, string[]> = {
    corporate: ['季度指标', '核心权限', '内部纪要', '风控红线', '团队筹码'],
    frostpunk: ['穹顶供氧', '配给热卡', '极夜风雪', '管路气压', '火种储备'],
    coastal: ['海湾潮汐', '公投选票', '环保实测', '社区共识', '码头生计'],
    changan: ['坊市粮价', '常平官仓', '京兆法度', '市井风声', '商道银两'],
  };
  const baseLex = themeLexicons[theme] || themeLexicons.corporate;
  const roleShort = npc.role.slice(0, 6);
  const nameShort = npc.name.includes('·') ? npc.name.split('·').pop()! : npc.name;
  const seed = hashString(`${npc.id}:${npc.name}:${npc.role}`);
  const pickLex = (i: number) => baseLex[(seed + i) % baseLex.length];

  return {
    lexicon: [pickLex(0), pickLex(1), roleShort, pickLex(2), pickLex(3)],
    speechOpeners: [
      `以${nameShort}在${roleShort}岗上的见闻，`,
      `盯了这么久${pickLex(0)}的动向，`,
      `旁人怎么猜我不管，单看${pickLex(1)}，`,
      `干${roleShort}这行最忌讳糊涂站队，`,
      `把眼前${pickLex(2)}的账一笔笔算清，`,
      `事关${pickLex(3)}，谁也别想蒙混过关，`,
    ],
    monologueOpeners: [
      `身为${roleShort}暗自核对${pickLex(0)}细节，`,
      `结合${nameShort}自己的处境盘算${pickLex(1)}，`,
      `把刚目睹的风向代入${pickLex(2)}利弊账，`,
      `冷静推敲眼下${pickLex(3)}背后藏着的局，`,
    ],
    deceptiveMasks: [
      `大家先按${roleShort}既定章程稳住局面，别被未经核实的零散风声带偏。`,
      `关于${pickLex(0)}我也在多方核实，此刻互相指责解决不了任何实际问题。`,
      `诸位先各自守好本分，把${pickLex(1)}稳住，后面自然会有更清楚的交代。`,
    ],
    reasoningLens: `${roleShort}立场与${pickLex(0)}得失`,
    toneTag: npc.archetype.slice(0, 6) || '个性鲜明',
  };
}

export function getVoiceFingerprint(npc: NpcAgent, theme: ThemeStyle): VoiceFingerprint {
  return CHARACTER_VOICES[npc.id] || synthesizeDynamicVoice(npc, theme);
}

/**
 * LocalCognitiveEngine (V2 Overhaul)
 *
 * - 48 Bespoke Character Voice Fingerprints + Dynamic Custom-World Voice Synthesizer
 * - Strict Epistemic Isolation (NEVER uses `|| r.virality > 65`, NEVER leaks foreign whispers or meta titles)
 * - Explicit 4-Step Causal Inner Monologue: [Observed Fact] -> [Motive/Risk Eval] -> [Strategic Decision] -> [Utterance/Mask]
 * - Strict World-Wide Anti-Repetition Guard (0% exact dup, ~0% cross-NPC opening-10-char dup on BOTH speech & monologue)
 * - Upgraded Multi-Turn Player Dialogue, Contradiction Callouts, Clue Confrontation & Epistemically-Pure NPC Interviews
 */
export class LocalCognitiveEngine {
  private collectWorldHistories(
    ctx: NpcDeliberationContext,
    extras?: LocalDeliberationExtras
  ): {
    allSpeeches: string[];
    selfSpeeches: string[];
    allMonologues: string[];
    selfMonologues: string[];
  } {
    const allSpeeches: string[] = [...(extras?.recentWorldUtterances || [])];
    const allMonologues: string[] = [...(extras?.recentWorldMonologues || [])];
    const selfSpeeches: string[] = [];
    const selfMonologues: string[] = [];

    for (const a of ctx.allNpcs) {
      for (const th of a.thoughtHistory) {
        if (th.publicSpeech) {
          allSpeeches.push(th.publicSpeech);
          if (a.id === ctx.npc.id) selfSpeeches.push(th.publicSpeech);
        }
        if (th.innerMonologue) {
          allMonologues.push(th.innerMonologue);
          if (a.id === ctx.npc.id) selfMonologues.push(th.innerMonologue);
        }
      }
    }

    return { allSpeeches, selfSpeeches, allMonologues, selfMonologues };
  }

  public deliberate(
    ctx: NpcDeliberationContext,
    extras?: LocalDeliberationExtras
  ): LocalDeliberationResult {
    const started = Date.now();
    const { npc, zone, nearbyNpcs, environment, activeRumors, recentEvents, allZones, playerMessage, theme } = ctx;
    const voice = getVoiceFingerprint(npc, theme);
    const histories = this.collectWorldHistories(ctx, extras);

    const seed =
      hashString(`${npc.id}:${zone.id}:${environment.tick}:${npc.thoughtHistory.length}`) +
      Math.round(npc.emotions.fear * 3 + npc.emotions.anger * 5);

    // STRICT EPISTEMIC ISOLATION: ONLY rumors explicitly in npc.knownRumorIds (NEVER virality shortcut!)
    const knownRumors = activeRumors
      .filter((r) => npc.knownRumorIds.includes(r.id))
      .sort((a, b) => b.virality - a.virality);
    const topRumor = knownRumors[0];

    // Filter out meta / private events (double-guarded even if called directly without cognitiveCore!)
    const cleanRecentEvents = recentEvents.filter((ev) => {
      if (ev.kind === 'clue_found' || ev.kind === 'ending') return false;
      if (/^(推演启幕|世界线分裂|造物主托梦|危机抉择降临|世界线结局|线索入档|潜行者与.+密谈)/.test(ev.title.trim()))
        return false;
      if (ev.description.includes('潜意识') && !ev.actorIds.includes(npc.id)) return false;
      if (ev.kind === 'player_action' && !ev.actorIds.includes(npc.id) && ev.zoneId !== npc.zoneId) return false;
      if (ev.kind === 'rumor_outbreak') {
        const knownTitleHit = knownRumors.some((r) => ev.title.includes(r.title));
        if (!knownTitleHit && ev.zoneId !== npc.zoneId && !ev.actorIds.includes(npc.id)) return false;
      }
      return true;
    });
    const latestEvent = cleanRecentEvents[0];
    const latestEventLabel = latestEvent ? sanitizeEventTitleForSpeech(latestEvent.title) : '';

    const primaryBelief = [...npc.beliefs].sort((a, b) => b.confidence - a.confidence)[0];

    // Evaluate co-located ally and rival
    const sortedByTrust = [...nearbyNpcs].sort(
      (a, b) => (npc.relationships[b.id] ?? 0) - (npc.relationships[a.id] ?? 0)
    );
    const nearbyAlly = sortedByTrust.find((n) => (npc.relationships[n.id] ?? 0) >= 20);
    const nearbyRival = [...sortedByTrust].reverse().find((n) => (npc.relationships[n.id] ?? 0) <= -15);

    // 1. Direct player conversation (Multi-turn memory + Contradiction Callout + Clue Presentation!)
    if (playerMessage) {
      return this.deliberatePlayerDialogue(ctx, playerMessage, voice, histories, extras, started);
    }

    // 2. Pending Whisper ("悄悄托梦" — strictly private to this NPC!)
    if (npc.pendingWhispers.length > 0) {
      const whisper = npc.pendingWhispers[0];
      return this.deliberateWhisper(ctx, whisper, voice, nearbyAlly, nearbyRival, histories, started);
    }

    // 3. Concrete Epistemically-Grounded Observation
    const latestEpisode = extras?.relevantEpisodes?.[0] || npc.memories[npc.memories.length - 1];
    const obsParts: string[] = [`在【${zone.name}】（紧张度${Math.round(zone.tension)}）`];
    if (nearbyNpcs.length > 0) {
      obsParts.push(
        `同处现场的有${nearbyNpcs
          .slice(0, 3)
          .map((n) => `${n.name}(${Math.round(npc.relationships[n.id] ?? 0) >= 0 ? '偏友' : '偏敌'})`)
          .join('、')}`
      );
    } else {
      obsParts.push(`此刻四下无人，便于暗自理清${voice.lexicon[0]}头绪`);
    }
    if (latestEventLabel && environment.tick - latestEvent.tick <= 3) {
      obsParts.push(`刚传开“${latestEventLabel.slice(0, 22)}”`);
    } else if (topRumor) {
      obsParts.push(`耳边紧盯着已知传闻“${topRumor.title}”`);
    } else if (latestEpisode) {
      obsParts.push(`脑中记挂着“${latestEpisode.summary.slice(0, 24)}”`);
    }
    const observation = obsParts.join('；') + '。';

    // 4. Determine Deception & BDI-OCEAN Action
    const schemingScore =
      (1 - npc.traits.agreeableness) * 0.46 +
      npc.traits.openness * 0.24 +
      (npc.emotions.fear > 54 ? 0.18 : 0) +
      (nearbyRival ? 0.22 : 0);
    const isDeceptive = schemingScore > 0.56 && (nearbyRival !== undefined || environment.vitals.trust < 54);

    const scarcity = environment.rules.resourceScarcity;
    let chosenAction: NpcActionType = 'converse';
    let targetZoneId: string | undefined;
    let targetNpcId: string | undefined;
    let newRumor: NpcDeliberationResult['newRumor'];
    let beliefShift: NpcDeliberationResult['beliefShift'];
    const moodDelta: NpcDeliberationResult['moodDelta'] = {};

    if (npc.emotions.fear > 66 && scarcity > 52 && npc.traits.neuroticism > 0.48) {
      chosenAction = 'hoard';
      moodDelta.stress = 5;
      moodDelta.fear = 4;
    } else if (npc.emotions.anger > 64 && npc.traits.extraversion > 0.52) {
      chosenAction = 'rally';
      targetNpcId = (nearbyRival || nearbyNpcs[0])?.id;
      moodDelta.anger = 4;
      moodDelta.hope = 2;
    } else if (
      topRumor &&
      npc.traits.neuroticism > 0.52 &&
      environment.rules.rumorVirality > 42 &&
      seed % 3 === 0
    ) {
      chosenAction = 'spread_rumor';
      targetNpcId = nearbyNpcs[0]?.id;
      moodDelta.fear = 3;
      moodDelta.trust = -4;
    } else if (
      npc.traits.conscientiousness > 0.62 &&
      (environment.vitals.order < 64 || environment.rules.informationTransparency > 64) &&
      seed % 2 === 0
    ) {
      chosenAction = 'mediate';
      targetNpcId = (nearbyAlly || nearbyNpcs[0])?.id;
      moodDelta.trust = 5;
      moodDelta.hope = 3;
      moodDelta.fear = -3;
    } else if (npc.traits.openness > 0.6 && environment.rules.informationTransparency < 62 && seed % 3 === 1) {
      chosenAction = 'investigate';
      moodDelta.hope = 2;
      moodDelta.fear = -2;
      moodDelta.trust = 2;
    } else if (isDeceptive && npc.emotions.stress > 50 && seed % 4 === 0) {
      chosenAction = 'sabotage';
      targetNpcId = nearbyRival?.id;
      moodDelta.anger = 4;
      moodDelta.trust = -5;
    } else if (nearbyNpcs.length > 0 && seed % 5 !== 0) {
      chosenAction = seed % 2 === 0 ? 'converse' : 'broadcast_post';
      targetNpcId = (nearbyAlly || nearbyRival || nearbyNpcs[0])?.id;
    } else {
      // Respect spatial road topology STRICTLY — when connectedZoneIds is `[]` (isolated zone), NEVER teleport!
      const connectedPool =
        extras?.connectedZoneIds !== undefined
          ? allZones.filter((z) => z.id !== zone.id && extras.connectedZoneIds!.includes(z.id))
          : allZones.filter((z) => z.id !== zone.id);
      if (connectedPool.length > 0) {
        chosenAction = 'move';
        connectedPool.sort((a, b) =>
          npc.traits.extraversion > 0.55 ? b.tension - a.tension : a.tension - b.tension
        );
        targetZoneId = connectedPool[seed % Math.min(2, connectedPool.length)].id;
      } else {
        chosenAction = 'reflect';
      }
    }

    const targetPeer = nearbyNpcs.find((n) => n.id === targetNpcId) || nearbyAlly || nearbyRival || nearbyNpcs[0];
    const targetZoneName = targetZoneId
      ? allZones.find((z) => z.id === targetZoneId)?.name || targetZoneId
      : zone.name;

    // 5. Explicit 4-Step Causal Inner Monologue (Character-Voiced, ZERO double-zone, World-Wide Anti-Repetition Guarded!)
    // Note: `concreteStimulus` NEVER prefixes `在${zone.name}` so outer templates can name `zone.name` once cleanly!
    const concreteStimulus = nearbyRival
      ? `撞见立场敌对的${nearbyRival.name}(互信${Math.round(npc.relationships[nearbyRival.id] ?? 0)})`
      : nearbyAlly
        ? `碰上信得过的${nearbyAlly.name}(互信+${Math.round(npc.relationships[nearbyAlly.id] ?? 0)})`
        : topRumor
          ? `耳边围绕“${topRumor.title}”的议论令气氛紧绷(${Math.round(zone.tension)})`
          : latestEventLabel
            ? `刚传开的“${extractNaturalSnippet(latestEventLabel, 18)}”搅动了现场风向`
            : `现场紧张度升至${Math.round(zone.tension)}且全城互信滑落到${Math.round(environment.vitals.trust)}`;

    const beliefText = primaryBelief
      ? `“${extractNaturalSnippet(primaryBelief.statement, 26)}”(确信${Math.round(primaryBelief.confidence)}%)`
      : `围绕${voice.lexicon[0]}的底线判断`;
    const agendaShort = extractNaturalSnippet(npc.secretAgenda, 32);
    const lexA = voice.lexicon[seed % voice.lexicon.length];
    const lexB = voice.lexicon[(seed + 2) % voice.lexicon.length];
    const timeCue = getTimeFlavor(environment.hourOfDay, theme, seed);

    const actionStrategyDesc: Record<NpcActionType, string> = {
      hoard: `优先把${lexA}攥在手里留退路，绝不把筹码交给空头支票`,
      rally: `当众点燃现场的情绪，逼对面立刻回应我的底线`,
      spread_rumor: `顺着“${topRumor?.title || lexA}”再添一把火，试出到底谁先按捺不住`,
      mediate: `借${npc.role}威望先给现场降温止血，防止互毁局面`,
      investigate: `先核清${lexA}与传闻间的漏洞，拿到硬证据再决定押注方向`,
      sabotage: `暗中给既得利益者的盘子拆块砖，逼迫局势朝我的筹码倾斜`,
      converse: `借机试探${targetPeer?.name || '身旁人'}在${lexA}上的真实口风`,
      broadcast_post: `立刻公开发声抢占这一轮关于${lexA}的叙事主动权`,
      move: `此地视野受限，挪步去${targetZoneName}亲眼摸清另一线风向`,
      reflect: `暂且按兵不动复盘手上线索，免得被盲目情绪牵着走`,
      work: `先守稳手头${lexA}关键环节，暗中盯紧各方变数`,
    };

    const utteranceIntent = isDeceptive
      ? `面对${nearbyRival?.name || '外人'}必须披上克制面具，嘴上安抚稳局、心里绝不松动真实图谋`
      : `索性顺着${voice.toneTag}本色直截了当表态，把筹码压到明面上`;

    const causalChain = {
      observedFact: `在${zone.name}${concreteStimulus}`,
      motiveEval: `按${voice.reasoningLens}权衡，${beliefText}直指我的核心图谋（${agendaShort}）`,
      strategicChoice: `${actionStrategyDesc[chosenAction]}；${utteranceIntent}`,
    };

    const monologueCandidates = [
      `${voice.monologueOpeners[seed % voice.monologueOpeners.length]}${zone.name}里${concreteStimulus}；拿${voice.reasoningLens}一算，${beliefText}与“${agendaShort}”利害相连，故而决定${actionStrategyDesc[chosenAction]}，${utteranceIntent}。`,
      `${timeCue}，${zone.name}此刻${concreteStimulus}。结合我历来笃信的${beliefText}，若守不住“${agendaShort}”必遭反噬——最优解是${actionStrategyDesc[chosenAction]}，对外${utteranceIntent}。`,
      `${npc.name}暗自盘点${lexA}与${lexB}：在${zone.name}${concreteStimulus}后，权衡“${agendaShort}”的成败代价，与其坐等受制不如${actionStrategyDesc[chosenAction]}；表态上${utteranceIntent}。`,
      `趁着${timeCue}梳理${zone.name}头绪：${concreteStimulus}正撞上我紧盯的${lexA}——对照${beliefText}与“${agendaShort}”，唯有${actionStrategyDesc[chosenAction]}方能掌握主动，${utteranceIntent}。`,
    ];

    const innerMonologue = AntiRepetitionGuard.selectUnique(
      monologueCandidates,
      histories.allMonologues,
      histories.selfMonologues,
      (attempt) => {
        const piv = voice.monologueOpeners[(seed + attempt + 1) % voice.monologueOpeners.length];
        const lPick = voice.lexicon[(seed + attempt) % voice.lexicon.length];
        const tPick = getTimeFlavor(environment.hourOfDay, theme, seed + attempt + 3);
        const patterns = [
          `${piv}${tPick}在${zone.name}${concreteStimulus}，思及${lPick}与“${agendaShort}”的牵连，果断${actionStrategyDesc[chosenAction]}，且${utteranceIntent}。`,
          `${tPick}，${zone.name}眼下${concreteStimulus}——从${voice.reasoningLens}来看，${lPick}绝不容失守，我必须${actionStrategyDesc[chosenAction]}，对外则${utteranceIntent}。`,
          `把${lPick}账簿与${zone.name}见闻一并核对：${concreteStimulus}恰逼近“${agendaShort}”红线，与其观望不如${actionStrategyDesc[chosenAction]}，${utteranceIntent}。`,
          `${npc.role}的直觉在提醒我：${zone.name}里${concreteStimulus}背后藏着${lPick}变数，按${beliefText}推演，此刻应当${actionStrategyDesc[chosenAction]}，${utteranceIntent}。`,
          `细算${tPick}这波风向（恐慌${Math.round(environment.vitals.panic)}/信任${Math.round(environment.vitals.trust)}），${zone.name}${concreteStimulus}直接关系到“${agendaShort}”，决定${actionStrategyDesc[chosenAction]}。`,
          `绕不开${lPick}这道坎——方才在${zone.name}${concreteStimulus}，权衡利弊后我选择${actionStrategyDesc[chosenAction]}，并${utteranceIntent}。`,
        ];
        return patterns[(seed + attempt) % patterns.length];
      }
    );

    // 6. Craft Character-Voiced, Context-Grounded, Anti-Repetition Public Speech (ZERO second-half boilerplate!)
    const speechCandidates = this.buildSpeechCandidates({
      action: chosenAction,
      isDeceptive,
      npc,
      voice,
      zoneName: zone.name,
      targetZoneName,
      targetPeer,
      topRumor,
      latestEventLabel,
      primaryBeliefStatement: primaryBelief?.statement,
      environment,
      theme,
      seed,
    });

    const publicSpeech = AntiRepetitionGuard.selectUnique(
      speechCandidates,
      histories.allSpeeches,
      histories.selfSpeeches,
      (attempt) =>
        this.buildDiverseFallbackSpeech({
          attempt,
          isDeceptive,
          npc,
          voice,
          zoneName: zone.name,
          targetZoneName,
          targetPeer,
          topRumor,
          latestEventLabel,
          primaryBeliefStatement: primaryBelief?.statement,
          environment,
          theme,
          seed,
        })
    );

    // 7. Rumor escalation when spreading rumor or sabotaging (strictly from NPC's KNOWN rumor, NEVER stacking suffixes!)
    if ((chosenAction === 'spread_rumor' || chosenAction === 'sabotage') && topRumor) {
      const baseTitle = topRumor.title
        .replace(/·(新风声|升级传闻|再发酵|内幕升级|实情发酵|内幕外泄|新动向|暗流升级)+$/g, '')
        .trim();
      const alreadyHasMutation = activeRumors.some(
        (r) => r.id !== topRumor.id && r.title.startsWith(`${baseTitle}·`)
      );
      if (!alreadyHasMutation) {
        const suffixes = ['实情发酵', '内幕外泄', '暗流升级', '新动向'];
        const suffix = suffixes[seed % suffixes.length];
        const escalations = [
          `在${zone.name}刚听到更细的内情：“${baseTitle}”背后已经牵动${voice.lexicon[0]}，有人准备趁今晚动手！`,
          `连${npc.role}圈都在核对“${baseTitle}”的后续——比原先传的“${extractNaturalSnippet(topRumor.content, 22)}”还要棘手！`,
          `${voice.speechOpeners[seed % voice.speechOpeners.length]}关于“${baseTitle}”，${zone.name}这边已经嗅到${voice.lexicon[1]}异动了！`,
        ];
        newRumor = {
          title: `${baseTitle}·${suffix}`,
          content: escalations[seed % escalations.length],
          truthfulness: clamp(topRumor.truthfulness - 14, 10, 85),
          emotionalCharge: npc.emotions.anger > npc.emotions.fear ? 'anger' : 'fear',
        };
      }
    }

    if (primaryBelief) {
      beliefShift = {
        topic: primaryBelief.topic,
        confidenceDelta: chosenAction === 'investigate' ? -3 : chosenAction === 'spread_rumor' ? 5 : 2,
        stanceDelta: chosenAction === 'mediate' ? -4 : chosenAction === 'rally' ? 6 : 2,
      };
    }

    const dominantMoodHint = this.deriveMood(npc, moodDelta, isDeceptive);

    return {
      observation,
      innerMonologue,
      chosenAction,
      publicSpeech,
      targetZoneId,
      targetNpcId: targetPeer?.id,
      isDeceptive,
      moodDelta,
      newRumor,
      beliefShift,
      dominantMoodHint,
      causalChain,
      engineUsed: 'system2_local',
      latencyMs: Math.max(1, Date.now() - started),
    };
  }

  private buildSpeechCandidates(params: {
    action: NpcActionType;
    isDeceptive: boolean;
    npc: NpcAgent;
    voice: VoiceFingerprint;
    zoneName: string;
    targetZoneName: string;
    targetPeer?: NpcAgent;
    topRumor?: RumorEntity;
    latestEventLabel: string;
    primaryBeliefStatement?: string;
    environment: NpcDeliberationContext['environment'];
    theme: ThemeStyle;
    seed: number;
  }): string[] {
    const {
      action,
      isDeceptive,
      npc,
      voice,
      zoneName,
      targetZoneName,
      targetPeer,
      topRumor,
      latestEventLabel,
      primaryBeliefStatement,
      environment,
      theme,
      seed,
    } = params;

    const op = (i: number) => voice.speechOpeners[(seed + i) % voice.speechOpeners.length];
    const lex = (i: number) => voice.lexicon[(seed + i) % voice.lexicon.length];
    const peerName = targetPeer?.name;
    const peerCall = peerName ? `${peerName}，` : '';
    const rumorHook = topRumor ? `“${topRumor.title}”` : `${zoneName}里飘着的风声`;
    const eventHook = latestEventLabel ? `“${extractNaturalSnippet(latestEventLabel, 18)}”` : `${lex(1)}这波异动`;
    const beliefHook = primaryBeliefStatement ? extractNaturalSnippet(primaryBeliefStatement, 26) : `必须守住${lex(0)}底线`;
    const timeCue = getTimeFlavor(environment.hourOfDay, theme, seed);

    if (isDeceptive) {
      const m0 = voice.deceptiveMasks[seed % voice.deceptiveMasks.length];
      const m1 = voice.deceptiveMasks[(seed + 1) % voice.deceptiveMasks.length];
      const m2 = voice.deceptiveMasks[(seed + 2) % voice.deceptiveMasks.length];
      return [
        `${op(0)}${peerCall}${m0}`,
        `${peerName ? `跟${peerName}交个心底：` : `${timeCue}劝各位一句：`}${m1}`,
        `${op(2)}把${rumorHook}放大成定局太草率了——${m2}`,
        `围绕${lex(0)}咱们的根子其实拧在一处：${m0}`,
        `${timeCue}在${zoneName}听了一圈，其实没传得那么悬，${m1}`,
      ];
    }

    const byAction: Record<NpcActionType, string[]> = {
      hoard: [
        `${op(0)}${eventHook}一出，谁还不先替自己护住${lex(0)}？指望空口承诺可过不了关。`,
        `${peerCall}别等${zoneName}断了退路才拍大腿——我先把关乎${lex(1)}的关键筹码攥稳再说！`,
        `${timeCue}资源已经绷得这么紧，${op(1)}我得趁早给${lex(0)}留出安全垫。`,
        `谁爱赌明天风平浪静谁去赌，在${zoneName}我先把${lex(2)}和家底收拢妥当！`,
      ],
      rally: [
        `${op(0)}${peerCall}${eventHook}已经砸在${zoneName}眼前，还指望咽气换体面？${beliefHook}！`,
        `别各自躲在角落叹气了！围绕${lex(0)}和${rumorHook}，今天必须逼对面拿出明账！`,
        `${timeCue}了，${op(2)}我把话撂这儿：${beliefHook}，肯并肩讨个公道的现在就站出来！`,
        `${peerCall}咱们退一步对面就进两步！趁${zoneName}人心齐着，直接把${lex(1)}诉求拍上桌！`,
      ],
      spread_rumor: [
        `${peerCall}${op(0)}关于${rumorHook}千万别掉以轻心——刚刚牵出${lex(0)}的新裂口，比传得还狠！`,
        `${timeCue}在${zoneName}压低声提个醒：${rumorHook}绝非空穴来风，${lex(1)}那边已有先手动作！`,
        `刚核对到${rumorHook}的延伸细节——牵扯到${lex(0)}和${lex(2)}，晚一步反应怕要吃闷亏！`,
        `${op(3)}你要真以为${rumorHook}只是风言风语，不妨去看看${lex(1)}那边的异常动静！`,
      ],
      mediate: [
        `${op(0)}${peerCall}此刻在${zoneName}把火拱到头顶只会玉石俱焚，先把${rumorHook}拆开核对清楚！`,
        `${peerCall}不管立场差多远，${lex(1)}不能先塌。各退半步，把能兑现的底线摆上桌！`,
        `${timeCue}恐慌已冲到${Math.round(environment.vitals.panic)}，再互相扣帽子正中搅局者下怀——先让${zoneName}喘口气！`,
        `吵翻了天谁来收拾${lex(0)}的烂摊子？听我劝一句，先把情绪摁住再逐条谈条件！`,
      ],
      investigate: [
        `${op(0)}关于${rumorHook}前后口径对不上号，我得顺着${lex(0)}的原始记录亲自深挖。`,
        `${peerCall}方才在${zoneName}你留意到异常没？${eventHook}背后多半藏着${lex(1)}的暗线。`,
        `${timeCue}越乱越要抓实据——没把${lex(0)}的来龙去脉查清之前，我绝不胡乱站队。`,
        `光听转述容易被牵着走，我打算把${rumorHook}和${lex(2)}的痕迹逐一比对清楚。`,
      ],
      sabotage: [
        `${op(0)}既然规则早已偏心，那就别怪${lex(0)}这套脆弱盘子在节骨眼上掉链子。`,
        `${peerCall}算盘打得太精反易翻车——等着瞧${eventHook}之后${lex(1)}还能体面撑多久。`,
        `${timeCue}还想高枕无忧？既然上面在${lex(0)}上寸步不让，这出戏就别想按剧本演完！`,
      ],
      converse: [
        `${peerCall}${op(0)}${eventHook}闹到这步田地，你在${zoneName}是怎么掂量${lex(0)}的？我认准${beliefHook}。`,
        `${timeCue}在${zoneName}看了一圈，${peerCall}你察觉没？围绕${rumorHook}，大家看${lex(1)}的眼神全变了。`,
        `${peerCall}咱俩说句私房话——眼下信任仅剩${Math.round(environment.vitals.trust)}，${lex(0)}这道题你打算怎么选？`,
        `刚在${zoneName}听见几句耐人寻味的议论，${peerCall}关于${lex(2)}你心里真有底吗？`,
      ],
      broadcast_post: [
        `${op(0)}${timeCue}在${zoneName}亲见${eventHook}，我把态度亮明：${beliefHook}！`,
        `${op(1)}谈到${rumorHook}与${lex(0)}，越是捂着盖着，人心散得越快！`,
        `${timeCue}盯着${zoneName}里${lex(1)}的每一点起伏，接下来这几刻就是分水岭——${beliefHook}。`,
        `不用再猜我的立场了：围绕${lex(0)}，${beliefHook}，谁想蒙混过关我都奉陪到底！`,
      ],
      move: [
        `${op(0)}光待在${zoneName}看不全棋盘，我挪步去${targetZoneName}亲眼盯盯${lex(0)}那边起了什么风！`,
        `${peerCall}${zoneName}消息太闷，我得赶去${targetZoneName}核实关于${lex(1)}的新动静。`,
        `${timeCue}听说${targetZoneName}那头剑拔弩张，我亲自走一趟比在这儿闷猜强。`,
      ],
      reflect: [
        `${op(0)}容我静一息——把${zoneName}听来的${lex(0)}碎片拼在一块，轮廓其实已经清了。`,
        `${timeCue}噪音越响越要沉住气，对照${beliefHook}，下一步落在${lex(1)}上才最稳。`,
      ],
      work: [
        `${op(0)}外头风声再急，手头关乎${lex(0)}的要紧环节绝不能先断链。`,
        `${timeCue}吵架顶不了事，先把${zoneName}里${lex(1)}这根大梁扛稳再论其他。`,
      ],
    };

    const pool = byAction[action] || byAction.converse;
    return pool.map((_, i) => pool[(seed + i) % pool.length]);
  }

  /**
   * 12 structurally distinct natural-language fallback templates (6 authentic + 6 deceptive)
   * so late-game ticks NEVER hit robotic prefixes or second-half boilerplate!
   */
  private buildDiverseFallbackSpeech(params: {
    attempt: number;
    isDeceptive: boolean;
    npc: NpcAgent;
    voice: VoiceFingerprint;
    zoneName: string;
    targetZoneName: string;
    targetPeer?: NpcAgent;
    topRumor?: RumorEntity;
    latestEventLabel: string;
    primaryBeliefStatement?: string;
    environment: NpcDeliberationContext['environment'];
    theme: ThemeStyle;
    seed: number;
  }): string {
    const {
      attempt,
      isDeceptive,
      npc,
      voice,
      zoneName,
      targetPeer,
      topRumor,
      latestEventLabel,
      primaryBeliefStatement,
      environment,
      theme,
      seed,
    } = params;

    const k = seed + attempt * 7;
    const l1 = voice.lexicon[k % voice.lexicon.length];
    const l2 = voice.lexicon[(k + 2) % voice.lexicon.length];
    const l3 = voice.lexicon[(k + 3) % voice.lexicon.length];
    const timeCue = getTimeFlavor(environment.hourOfDay, theme, k);
    const peer = targetPeer?.name;
    const anchor = topRumor
      ? `“${topRumor.title}”`
      : latestEventLabel
        ? `“${extractNaturalSnippet(latestEventLabel, 14)}”`
        : `${l2}的暗流`;
    const beliefShort = primaryBeliefStatement ? extractNaturalSnippet(primaryBeliefStatement, 20) : `绝不拿${l2}冒进`;
    const mask = voice.deceptiveMasks[k % voice.deceptiveMasks.length];

    if (isDeceptive) {
      const deceptivePatterns = [
        `${timeCue}在${zoneName}听见${anchor}，其实没必要草木皆兵——${mask}`,
        `${peer ? `${peer}别听偏了，` : `诸位且慢下结论，`}${l1}这头的细账还在核平，${mask}`,
        `扯上${l2}倒显得小题大做了，${timeCue}先把${zoneName}眼前这关平稳度过去吧。`,
        `${mask}至于${anchor}，过两刻风声淡了大伙自然明白其中曲直。`,
        `${peer ? `私下劝${peer}一句：` : `在${zoneName}提醒一声：`}眼下把${l1}和${l3}稳住比什么都强，别替外人抬轿。`,
        `谁把${anchor}传得这么玄乎？照我手里${l1}的口径，局势远没到撕破脸那步。`,
        `${timeCue}别让焦躁毁了${l2}，真要有什么变动，正式口径绝不会瞒着${zoneName}。`,
        `都冷静听我拆解下${l1}——${mask}`,
      ];
      return deceptivePatterns[attempt % deceptivePatterns.length];
    }

    const authenticPatterns = [
      `${timeCue}走在${zoneName}里，越看${anchor}越觉得不对劲——${beliefShort}，这根弦谁也别松！`,
      `${peer ? `${peer}，你实话讲：` : `大伙儿摸着良心算算：`}牵动${l1}和${l2}的${anchor}闹成这样，真能靠拖字诀蒙混过去？`,
      `听完${zoneName}刚传出的${anchor}，我更笃定“${beliefShort}”——${l1}这块底线一步不能退！`,
      `${timeCue}全城信任才剩${Math.round(environment.vitals.trust)}，围绕${l1}再打太极只会把${zoneName}推向失控！`,
      `旁人怎么圆场我不管，盯着${l2}看了这么久，${anchor}已经把底牌亮了一半！`,
      `${peer ? `刚和${peer}照面就觉着气氛发紧，` : `${zoneName}这会儿火药味快满出来了，`}事关${l1}与${l3}，拖得越久代价越大！`,
      `谁还敢说${anchor}跟自己无关？${timeCue}把${l1}的账翻开，每个人都在同一条船上！`,
      `别拿旧话术应付${zoneName}了——恐慌都蹿到${Math.round(environment.vitals.panic)}了，${beliefShort}才是唯一正解！`,
      `趁着${timeCue}还没彻底失序，把${l2}和${anchor}摆上桌面核实，省得明早悔青肠子。`,
      `${peer ? `${peer}留步听句实在话：` : `凭${npc.role}多年直觉说一句：`}${l1}一旦失守，${zoneName}连回旋余地都不会剩！`,
      `从${l3}的细微异动就能瞧出来，${anchor}绝不是终点，真正的大考还在后头。`,
      `${timeCue}里${zoneName}每个人都在暗自打鼓——要破${anchor}这团迷雾，还得靠${l1}见真章！`,
    ];
    return authenticPatterns[attempt % authenticPatterns.length];
  }

  /**
   * Natural-language deduplicator for external callers (Breaking Points & Confrontations)
   * — NEVER emits robotic `Name(Role·Tick刻)直言：` prefixes!
   */
  public ensureUniqueNaturalSpeech(
    candidates: string[],
    npc: NpcAgent | undefined,
    zoneName: string,
    theme: ThemeStyle,
    hourOfDay: number,
    worldHistory: string[],
    selfHistory: string[]
  ): string {
    return AntiRepetitionGuard.selectUnique(candidates, worldHistory, selfHistory, (attempt) => {
      const base = candidates[attempt % candidates.length] || candidates[0] || '';
      const voice = npc ? getVoiceFingerprint(npc, theme) : undefined;
      const timeCue = getTimeFlavor(hourOfDay, theme, attempt + (npc?.avatarSeed ?? 0));
      const lex = voice ? voice.lexicon[attempt % voice.lexicon.length] : '眼前局势';
      const leadIns = [
        `${timeCue}，`,
        `当着${zoneName}众人直说：`,
        `扯到${lex}我也不绕弯子——`,
        `话到嘴边憋不住了：`,
        `就在这${zoneName}里摊开讲，`,
        `忍到现在算是到头了——`,
        `趁着大伙儿都在耳边听着，`,
        `明人不说暗话，`,
      ];
      return `${leadIns[attempt % leadIns.length]}${base}`;
    });
  }

  private deliberateWhisper(
    ctx: NpcDeliberationContext,
    whisper: string,
    voice: VoiceFingerprint,
    nearbyAlly: NpcAgent | undefined,
    nearbyRival: NpcAgent | undefined,
    histories: ReturnType<LocalCognitiveEngine['collectWorldHistories']>,
    started: number
  ): LocalDeliberationResult {
    const { npc, zone, environment } = ctx;
    const seed = hashString(`${npc.id}:${whisper}:${environment.tick}`);
    const gullibility =
      npc.traits.openness * 0.45 + npc.traits.neuroticism * 0.45 + (1 - npc.traits.conscientiousness) * 0.1;
    const convinced = gullibility > 0.42;
    const boldShare = npc.traits.extraversion > 0.46 || npc.emotions.anger > 52;
    const chosenAction: NpcActionType = convinced && boldShare ? 'spread_rumor' : convinced ? 'rally' : 'investigate';
    const targetPeer = nearbyAlly || nearbyRival;
    const op = voice.speechOpeners[seed % voice.speechOpeners.length];
    const mOp = voice.monologueOpeners[seed % voice.monologueOpeners.length];
    const lex = voice.lexicon[seed % voice.lexicon.length];

    const causalChain = {
      observedFact: `脑海突现强烈密讯直觉：“${whisper}”`,
      motiveEval: `结合${zone.name}的${lex}与自身图谋（${npc.secretAgenda.slice(0, 28)}），${convinced ? '此事绝非空穴来风' : '必须先试探核实真伪'}`,
      strategicChoice:
        chosenAction === 'spread_rumor'
          ? '立刻向同区域同伴放出风声抢占先机'
          : chosenAction === 'rally'
            ? '借此当众逼宫动员现场众人'
            : '暗中试探身旁人物口风核验虚实',
    };

    const monoCandidates = [
      `${mOp}脑海里猛然蹦出“${whisper}”这道挥之不去的警兆！拿${voice.reasoningLens}一对照，竟与${zone.name}里${lex}的异样严丝合缝；关乎“${npc.secretAgenda.slice(0, 28)}”，我决定立刻${causalChain.strategicChoice}。`,
      `心头骤然一紧：“${whisper}”……凭我${npc.role}对${lex}的直觉，${convinced ? '这极可能就是破局关键' : '宁可信其有先查清源头'}，绝不能坐等别人先动手，马上${causalChain.strategicChoice}。`,
    ];
    const innerMonologue = AntiRepetitionGuard.selectUnique(
      monoCandidates,
      histories.allMonologues,
      histories.selfMonologues,
      (attempt) => `${voice.monologueOpeners[attempt % voice.monologueOpeners.length]}突如其来的念头“${whisper}”直击${lex}要害，结合“${npc.secretAgenda.slice(0, 24)}”，果断${causalChain.strategicChoice}。`
    );

    const speechCandidates =
      chosenAction === 'spread_rumor'
        ? [
            `${op}${targetPeer ? `${targetPeer.name}，` : ''}刚摸到一条关乎${lex}的绝密风声——“${whisper}”！别问我怎么知道的，趁现在还来得及赶紧防备！`,
            `${targetPeer ? `压低声音告诉${targetPeer.name}：` : `在${zone.name}给各位提个醒：`}${op}“${whisper}”，这件事一旦坐实，全盘都得重洗！`,
          ]
        : chosenAction === 'rally'
          ? [
              `${op}刚刚我把几条关于${lex}的线彻底串起来了——“${whisper}”！各位不能再在${zone.name}干坐着等宰割了！`,
              `${targetPeer ? `${targetPeer.name}，` : ''}我刚想通一件细思极恐的实情：“${whisper}”！今天必须围绕${lex}立刻行动起来！`,
            ]
          : [
              `${op}${targetPeer ? `${targetPeer.name}，` : ''}你帮我参详下——我隐约察觉到“${whisper}”，和${zone.name}里${lex}的动向对得上吗？`,
              `等等……围绕${lex}我越琢磨越觉得不对劲：“${whisper}”，在场有谁能帮我核对这条线？`,
            ];

    const publicSpeech = AntiRepetitionGuard.selectUnique(
      speechCandidates,
      histories.allSpeeches,
      histories.selfSpeeches,
      (attempt) => `${voice.speechOpeners[(seed + attempt) % voice.speechOpeners.length]}关于“${whisper}”这件事，在${zone.name}盯着${lex}的人都该立刻警醒起来！`
    );

    return {
      observation: `在【${zone.name}】脑海骤然浮现隐秘直觉：“${whisper}”。`,
      innerMonologue,
      chosenAction,
      publicSpeech,
      targetNpcId: targetPeer?.id,
      isDeceptive: !boldShare && npc.traits.agreeableness < 0.45,
      moodDelta: {
        fear: convinced ? 11 : 5,
        stress: 9,
        anger: convinced && npc.traits.agreeableness < 0.5 ? 9 : 3,
        trust: convinced ? -7 : -3,
      },
      newRumor: convinced
        ? {
            title: `隐秘风声：${whisper.slice(0, 16)}${whisper.length > 16 ? '…' : ''}`,
            content: `${npc.name}（${npc.role}）在${zone.name}透露：“${whisper}”`,
            truthfulness: 44,
            emotionalCharge: /好|救|希望|充盈|通航|平价|安全/.test(whisper) ? 'hope' : 'scandal',
          }
        : undefined,
      dominantMoodHint: convinced ? (npc.emotions.anger > 55 ? 'angry' : 'anxious') : 'scheming',
      causalChain,
      engineUsed: 'system2_local',
      latencyMs: Math.max(1, Date.now() - started),
    };
  }

  /**
   * Upgraded Direct Player Dialogue:
   * - Explicit multi-turn memory recall (Turn 2+ references Turn 1's actual phrase/topic!)
   * - Immediate Contradiction / Lie Callout if player contradicted themselves or a peer!
   * - Evidence / Clue Presentation deep reaction!
   * - Character Voice Fingerprint + World-Wide Anti-Repetition Guard!
   */
  private deliberatePlayerDialogue(
    ctx: NpcDeliberationContext,
    playerMessage: { senderName: string; text: string; credibility: number },
    voice: VoiceFingerprint,
    histories: ReturnType<LocalCognitiveEngine['collectWorldHistories']>,
    extras: LocalDeliberationExtras | undefined,
    started: number
  ): LocalDeliberationResult {
    const { npc, zone, environment } = ctx;
    const msg = playerMessage.text.trim();
    const seed = hashString(`${npc.id}:${msg}:${environment.tick}`);
    const op = voice.speechOpeners[seed % voice.speechOpeners.length];
    const mOp = voice.monologueOpeners[seed % voice.monologueOpeners.length];
    const lex = voice.lexicon[seed % voice.lexicon.length];

    const priorHistory = npc.playerConversationHistory || [];
    const prevTurn = priorHistory.length > 0 ? priorHistory[priorHistory.length - 1] : undefined;
    const prevSnippet = prevTurn ? extractNaturalSnippet(prevTurn.playerText, 24) : '';
    const contradiction = extras?.contradictionAlert;
    const presentedClue = extras?.presentedClue;
    const mentionsEvidence =
      Boolean(presentedClue) || /证据|线索|录音|日志|账本|密账|名单|残页|频谱|官文|母带|实锤|铁证|佣金单|出示/.test(msg);

    const isReassuring =
      /不会裁|没有裁|放心|安全|没事|和解|帮|补贴|合作|透明|公开|解决|救|充盈|开仓|平粜|通航|零污染|假的|误会/.test(msg);
    const isProvoking =
      /内幕|骗|隐瞒|裁员名单|崩|完|跑路|曝光|造反|罢工|危机|涨价|泄露|私藏|亏空|排污是真的|勾结|黑幕|贪/.test(msg);
    const isQuestion = /\?|？|怎么看|真的吗|为什么|打算|怎么办|下一步|名单|真相/.test(msg);

    const trustPlayer =
      playerMessage.credibility + npc.traits.agreeableness * 24 - npc.traits.neuroticism * 14 - (contradiction ? 45 : 0);
    const accepts = trustPlayer > 50 && !contradiction;
    const isDeceptive = !accepts && !contradiction && npc.traits.agreeableness < 0.46;

    const moodDelta: NpcDeliberationResult['moodDelta'] = {};
    let chosenAction: NpcActionType = 'converse';
    let newRumor: NpcDeliberationResult['newRumor'];
    let beliefShift: NpcDeliberationResult['beliefShift'];
    let speechCandidates: string[] = [];
    let monoCandidates: string[] = [];
    let causalChain: LocalDeliberationResult['causalChain'];

    // PRIORITY A: Contradiction / Lie Detected!
    if (contradiction) {
      const earlierShort = extractNaturalSnippet(contradiction.earlierClaimText, 22);
      const laterShort = extractNaturalSnippet(contradiction.laterClaimText, 22);
      const sourceRef =
        contradiction.kind === 'cross_npc_contradiction' && contradiction.otherNpcName
          ? `刚和${contradiction.otherNpcName}核对过口径——你对${contradiction.otherNpcName}说的是“${earlierShort}”`
          : `你先前当着我的面亲口说过“${earlierShort}”`;

      causalChain = {
        observedFact: `识破${playerMessage.senderName}前后矛盾：先前称“${earlierShort}”，如今却改口“${laterShort}”`,
        motiveEval: `对方显然在两头放风操纵局势，公信力已跌至${Math.round(playerMessage.credibility)}，绝不可再轻信`,
        strategicChoice: '当面戳穿谎言并拉开防线，把对方的不可信公之于众',
      };

      monoCandidates = [
        `${mOp}真把我当傻子耍？${sourceRef}，转脸又来糊弄我说“${laterShort}”！结合${voice.reasoningLens}，此人满口虚言，我必须当场拆穿并严加提防！`,
        `抓个现行！${playerMessage.senderName}${sourceRef}，此刻竟敢翻脸称“${laterShort}”——为了护住“${npc.secretAgenda.slice(0, 26)}”，绝不能让这种两面派在${zone.name}兴风作浪！`,
      ];

      speechCandidates = [
        `慢着！${sourceRef}，怎么转过身又对我改口说“${laterShort}”？${op}你在${zone.name}两头通吃耍什么把戏？！`,
        `把我看成好糊弄的了吗？${sourceRef}，现在却来兜售“${laterShort}”！我身为${npc.role}最厌恶两面三刀——从现在起你的话我半个字都不信！`,
        `${op}停下！${sourceRef}，如今却改嘴推销“${laterShort}”，你把${zone.name}所有人都当提线木偶耍吗？`,
        `别演了，${playerMessage.senderName}！前后口径彻底打架——先前称“${earlierShort}”，此刻又变脸说“${laterShort}”，关于${lex}你休想再骗我一次！`,
      ];

      moodDelta.anger = 15;
      moodDelta.trust = -14;
      moodDelta.stress = 8;
      chosenAction = 'broadcast_post';
    }
    // PRIORITY B: Clue / Hard Evidence Presented!
    else if (mentionsEvidence) {
      const evTopic = extractCleanEvidenceTopic(msg, presentedClue);
      const docDisplay = evTopic.isNamedDoc ? `《${evTopic.title}》` : `这份关于${evTopic.title}的实据`;
      const clueCorpus = `${presentedClue?.title || ''} ${presentedClue?.summary || ''} ${msg}`;
      const agendaMatch =
        /(陈米|亏空|私账|佣金|挖角|升温|母带|私藏|套现|约谈名单|批量导出|暗箱|回扣|涂改|杠杆|三万贯|删减|频谱)/.exec(
          npc.secretAgenda
        );
      const agendaHit = agendaMatch ? clueCorpus.includes(agendaMatch[1]) : false;
      const shortName = npc.name.includes('·') ? npc.name.split('·').pop()! : npc.name;
      const directlyNamedAccused =
        (clueCorpus.includes(npc.name) || (shortName.length >= 2 && clueCorpus.includes(shortName))) &&
        /密账|亏空|陈米|佣金|挖角|私藏|贪|隐瞒|删减|伪造|母带|套现|导出|回扣|欺骗|铁证|勾结|操纵/.test(clueCorpus);

      const exposesSelf = Boolean(
        presentedClue?.isExposed ||
          presentedClue?.targetNpcId === npc.id ||
          agendaHit ||
          directlyNamedAccused ||
          msg.includes('当面出示铁证')
      );
      const priorRef = prevTurn ? `联系你先前跟我提过的“${prevSnippet}”，` : '';

      causalChain = {
        observedFact: `${playerMessage.senderName}在${zone.name}亮出${docDisplay}（${evTopic.cleanBody}）`,
        motiveEval: exposesSelf
          ? `这份证据直刺我的核心底牌（${extractNaturalSnippet(npc.secretAgenda, 28)}），一旦坐实我将彻底陷入绝境`
          : `这份硬线索直接印证了我在${lex}上的判断，足以改写接下来的博弈格局`,
        strategicChoice: exposesSelf ? '强压慌乱当场矢口否认并试探对方还掌握多少底细' : '立刻收下证据强化立场并借力施压',
      };

      monoCandidates = [
        `${mOp}${priorRef}${playerMessage.senderName}居然把${docDisplay}直接拍到了我眼前！${
          exposesSelf
            ? `这东西直戳“${extractNaturalSnippet(npc.secretAgenda, 28)}”的死穴，绝不能当场露怯认账`
            : `有了这手关于${lex}的铁证，终于可以把局势扳回我这一边`
        }！`,
        `盯着对方递来的${docDisplay}心头猛震：${priorRef}${
          exposesSelf
            ? `没想到外人真摸到了这道暗门，我必须先强硬顶回、赶紧设法止损！`
            : `若内容坐实，${zone.name}现有的平衡立刻作废——我得借${npc.role}身份立刻反击。`
        }`,
      ];

      speechCandidates = exposesSelf
        ? [
            `你从哪儿弄来${docDisplay}？${priorRef}${op}单凭几页断章取义的东西就想在${zone.name}给我扣罪名，未免太荒唐了！`,
            `住口！${docDisplay}根本经不起推敲——${priorRef}${op}里头牵涉${lex}的前因后果你只知其一不知其二，休想拿它血口喷人！`,
            `荒谬！${priorRef}拿一份来路不明的${evTopic.isNamedDoc ? `《${evTopic.title}》` : evTopic.title}跑来${zone.name}逼问我？这背后分明有人蓄意栽赃！`,
          ]
        : [
            `${priorRef}居然真让你查到了${docDisplay}！${op}这正是我在${zone.name}苦苦追查的${lex}铁证——有了它，那些遮遮掩掩的人再也赖不掉了！`,
            `${op}${priorRef}你亮出的${docDisplay}彻底坐实了我的判断！我记下这份实据了，接下来在${zone.name}绝不姑息！`,
            `太关键了！${priorRef}有了${docDisplay}作证，围绕${lex}的真相终于能摊在阳光底下了！`,
          ];

      moodDelta.fear = exposesSelf ? 14 : -4;
      moodDelta.stress = exposesSelf ? 14 : 4;
      moodDelta.anger = exposesSelf ? 10 : 6;
      moodDelta.trust = exposesSelf ? -10 : 10;
      moodDelta.hope = exposesSelf ? -8 : 9;
      chosenAction = exposesSelf ? 'investigate' : 'broadcast_post';
      if (npc.beliefs[0]) {
        beliefShift = {
          topic: npc.beliefs[0].topic,
          confidenceDelta: exposesSelf ? -14 : 10,
          stanceDelta: exposesSelf ? -12 : 8,
        };
      }
    }
    // PRIORITY C: Reassuring / Calming Player Input (with Multi-Turn Memory!)
    else if (isReassuring) {
      const priorRef = prevTurn ? `我记得你上次在${zone.name}刚跟我提过“${prevSnippet}”，` : '';
      causalChain = {
        observedFact: `${priorRef}${playerMessage.senderName}当面劝慰：“${msg.slice(0, 30)}”（可信度${Math.round(playerMessage.credibility)}）`,
        motiveEval: accepts
          ? `对方言辞诚恳且与我${lex}诉求有交集，可暂缓紧绷但仍须守住“${npc.secretAgenda.slice(0, 24)}”`
          : `空口安抚解决不了${zone.name}眼下的${lex}困局，轻信画饼只会让自己落入被动`,
        strategicChoice: accepts ? '顺势出面斡旋稳住身边情绪' : '礼貌顶回并要求对方拿出实质动作',
      };

      monoCandidates = [
        `${mOp}${priorRef}听${playerMessage.senderName}说“${msg.slice(0, 28)}”，${accepts ? `语气和公信力让我紧绷的神经松了三分，但仍不能忘了“${npc.secretAgenda.slice(0, 26)}”` : `嘴上安抚好听，可${zone.name}里的${lex}岂是几句软话就能摆平的`}。`,
      ];

      speechCandidates = accepts
        ? [
            `${priorRef}${op}你专程来${zone.name}说这番话我听进去了——若${lex}真能照你说的透明落地，我愿意先替你稳住身边这批人。`,
            `${priorRef}冲着你这份坦诚，我暂且信你一回。${op}只要后续真能把${lex}兑现，我在${zone.name}绝不添乱。`,
          ]
        : [
            `${priorRef}${op}光靠嘴上说“${msg.slice(0, 18)}”可安抚不了${zone.name}的人心！除非拿出关于${lex}的实打实凭证，否则我不敢替你打包票。`,
            `${priorRef}话虽然好听，可我干${npc.role}见多画饼了——围绕${lex}没有硬承诺，大家怎么可能放心？`,
          ];

      moodDelta.hope = accepts ? 10 : 2;
      moodDelta.fear = accepts ? -8 : -1;
      moodDelta.trust = accepts ? 9 : -2;
      chosenAction = accepts ? 'mediate' : 'converse';
    }
    // PRIORITY D: Provoking / Alarming Player Input (with Multi-Turn Memory!)
    else if (isProvoking) {
      const priorRef = prevTurn ? `加上你上一回跟我聊起的“${prevSnippet}”，` : '';
      causalChain = {
        observedFact: `${priorRef}${playerMessage.senderName}爆出高危消息：“${msg.slice(0, 30)}”`,
        motiveEval: `若此言属实，我在${lex}上的全盘布置将被彻底打乱，直接威胁“${npc.secretAgenda.slice(0, 24)}”`,
        strategicChoice: isDeceptive ? '表面压低声调装作镇定，暗中紧急核查源头' : '立刻将这条危险情报扩散给信任圈并准备反制',
      };

      monoCandidates = [
        `${mOp}${priorRef}听完${playerMessage.senderName}抛出的“${msg.slice(0, 28)}”心头巨震！这直接撞上了我最担心的${lex}，关于“${npc.secretAgenda.slice(0, 26)}”的所有预案必须立刻重算！`,
      ];

      speechCandidates = isDeceptive
        ? [
            `嘘——小声点！${priorRef}${op}这种涉及${lex}的猛料在${zone.name}可别乱嚷，你提到的事我记在心里了。`,
            `${priorRef}别在人多的地方把“${msg.slice(0, 18)}”说穿——我作为${npc.role}心里已经有谱，容我先暗中核对。`,
          ]
        : [
            `什么？！${priorRef}你确定“${msg.slice(0, 24)}”千真万确？${op}如果连${lex}都出了这等纰漏，我得马上通知信得过的人早作防备！`,
            `${priorRef}${op}怪不得我一直觉得${zone.name}不对劲——你刚说的“${msg.slice(0, 22)}”彻底点破了脓包，这事不能就这么算了！`,
          ];

      moodDelta.fear = 10;
      moodDelta.anger = 9;
      moodDelta.trust = -7;
      chosenAction = isDeceptive ? 'investigate' : 'spread_rumor';
      if (!isDeceptive) {
        newRumor = {
          title: `当面爆料：${msg.slice(0, 14)}`,
          content: `${playerMessage.senderName}在${zone.name}向${npc.name}披露：“${msg}”`,
          truthfulness: clamp(Math.round(playerMessage.credibility * 0.8), 20, 88),
          emotionalCharge: 'scandal',
        };
      }
    }
    // PRIORITY E: Open Question / Multi-Turn Follow-up (EXPLICITLY RECALLS TURN 1!)
    else {
      const topBelief = npc.beliefs[0]?.statement || `围绕${lex}的暗战远未结束`;
      const priorRef = prevTurn
        ? `你上一回第${prevTurn.tick}刻跟我提的“${prevSnippet}”我一直压在心里——`
        : '';

      causalChain = {
        observedFact: `${priorRef}${playerMessage.senderName}在${zone.name}${isQuestion ? '追问' : '谈及'}“${msg.slice(0, 28)}”`,
        motiveEval: `结合${voice.reasoningLens}，我需斟酌能向此人透露多少，绝不轻易暴露“${npc.secretAgenda.slice(0, 24)}”`,
        strategicChoice: isDeceptive ? '用官方/行业面具试探回应，留足后手' : '结合先前对话记忆坦率表明核心立场',
      };

      monoCandidates = [
        `${mOp}${priorRef}${playerMessage.senderName}此刻又问起“${msg.slice(0, 26)}”。权衡对方公信力(${Math.round(playerMessage.credibility)})与我的私心“${npc.secretAgenda.slice(0, 26)}”，我决定${isDeceptive ? '话留七分试探对方的真实来意' : '顺着先前的话题亮出一部分真实判断'}。`,
      ];

      speechCandidates = isDeceptive
        ? [
            `${priorRef}${op}你问到“${msg.slice(0, 18)}”我也不好妄断，以我${npc.role}的身份，眼下只能说一句：${topBelief}。`,
            `${priorRef}关于${lex}和刚才你提的“${msg.slice(0, 16)}”，水比表面深得多，咱们还是再看两刻动静吧。`,
          ]
        : [
            `${priorRef}${op}既然你再次当面问起，我就交句底：经过在${zone.name}这一遭，我越发确信“${topBelief}”，接下来我会紧盯${lex}绝不退让！`,
            `${priorRef}结合你之前那番话和现在问的“${msg.slice(0, 18)}”，我的打算很明确——身为${npc.role}，我会把${lex}的底线守到底，绝不坐以待毙！`,
          ];

      moodDelta.stress = 2;
      chosenAction = isQuestion ? 'converse' : 'reflect';
    }

    const innerMonologue = AntiRepetitionGuard.selectUnique(
      monoCandidates,
      histories.allMonologues,
      histories.selfMonologues,
      (attempt) => `${voice.monologueOpeners[attempt % voice.monologueOpeners.length]}与${playerMessage.senderName}谈及“${msg.slice(0, 20)}”${prevTurn ? `（犹记前番“${prevSnippet}”）` : ''}，从${voice.reasoningLens}计较后，按“${npc.secretAgenda.slice(0, 24)}”作出应对。`
    );

    const publicSpeech = AntiRepetitionGuard.selectUnique(
      speechCandidates,
      histories.allSpeeches,
      histories.selfSpeeches,
      (attempt) => {
        if (contradiction) {
          return `别在我眼前演戏了！你先前明明说过“${extractNaturalSnippet(contradiction.earlierClaimText, 18)}”，眼下又改口称“${extractNaturalSnippet(contradiction.laterClaimText, 18)}”，两面三刀休想蒙蔽${zone.name}！`;
        }
        const cleanMsgShort = extractNaturalSnippet(msg, 20);
        const turnFallbacks = [
          `${prevTurn ? `还记着你先前说的“${prevSnippet}”——` : ''}${voice.speechOpeners[(seed + attempt) % voice.speechOpeners.length]}你提到的“${cleanMsgShort}”我听明白了，接下来我会紧盯${lex}的动向。`,
          `${prevTurn ? `结合上一回你说的“${prevSnippet}”，` : ''}就“${cleanMsgShort}”这事，眼下在${zone.name}我绝不会盲目拍板，得先看清${lex}虚实。`,
          `${voice.speechOpeners[(seed + attempt + 2) % voice.speechOpeners.length]}关于“${cleanMsgShort}”${prevTurn ? `（连同你先前那句“${prevSnippet}”）` : ''}，我记下了，过两刻咱们看结果！`,
        ];
        return turnFallbacks[attempt % turnFallbacks.length];
      }
    );

    return {
      observation: `在【${zone.name}】与${playerMessage.senderName}当面交谈（第${priorHistory.length + 1}轮）：“${msg}”。`,
      innerMonologue,
      chosenAction,
      publicSpeech,
      isDeceptive,
      moodDelta,
      newRumor,
      beliefShift,
      dominantMoodHint: this.deriveMood(npc, moodDelta, isDeceptive),
      causalChain,
      engineUsed: 'system2_local',
      latencyMs: Math.max(1, Date.now() - started),
    };
  }

  /**
   * Composes a character-voiced, Anti-Repetition-Guarded peer reply for a SocialPost
   * (completely eliminates V1's 3 hardcoded reply lines!).
   */
  public composePeerReply(params: {
    world: WorldState;
    author: NpcAgent;
    replier: NpcAgent;
    postContent: string;
    zoneName: string;
    tick: number;
    recentWorldUtterances: string[];
  }): { content: string; sentiment: number } {
    const { world, author, replier, postContent, zoneName, tick, recentWorldUtterances } = params;
    const voice = getVoiceFingerprint(replier, world.theme);
    const peerTrust = replier.relationships[author.id] ?? 0;
    const seed = hashString(`${replier.id}:${author.id}:${tick}:${postContent.slice(0, 12)}`);
    const op = voice.speechOpeners[seed % voice.speechOpeners.length];
    const lex = voice.lexicon[seed % voice.lexicon.length];
    const replierBelief = replier.beliefs[0]?.statement.slice(0, 20) || `守住${lex}`;

    let candidates: string[];
    let sentiment: number;

    if (peerTrust >= 18) {
      sentiment = 0.35;
      candidates = [
        `${op}${author.name}这话说到${zoneName}的心坎上了——围绕${lex}早该有人把实情喊出来！`,
        `我站${author.name}这边！同为盯着${lex}的人，${zoneName}眼下的蹊跷确实盖不住了。`,
        `${author.name}点得太准了，结合我一直认定的“${replierBelief}”，大伙真得齐心盯紧后续！`,
      ];
    } else if (peerTrust <= -18) {
      sentiment = -0.62;
      candidates = [
        `${op}${author.name}少在${zoneName}借${lex}带节奏——谁看不出你顶着${author.role}名头打的小算盘？`,
        `听着真刺耳，${author.name}！在${zoneName}空口白牙放风前，先把${lex}的实账亮出来再说！`,
        `别把众人当糊涂虫，${author.name}！照我${replier.role}看来，“${replierBelief}”才站得住脚，你那套话术骗不了人！`,
      ];
    } else {
      sentiment = -0.15;
      candidates = [
        `${op}${author.name}在${zoneName}抛的这番话有几分道理，不过牵扯到${lex}，恐怕水底还有没亮出来的筹码。`,
        `暂且别把话说满，${author.name}——我站在${replier.role}角度看，关于${lex}还得再核对两刻动静。`,
        `${author.name}提醒得及时，但就${zoneName}目前这气氛，我觉得“${replierBelief}”才是关键变量。`,
      ];
    }

    const content = AntiRepetitionGuard.selectUnique(
      candidates,
      recentWorldUtterances,
      [],
      (attempt) => {
        const lA = voice.lexicon[(seed + attempt) % voice.lexicon.length];
        const lB = voice.lexicon[(seed + attempt + 2) % voice.lexicon.length];
        const tCue = getTimeFlavor(world.environment.hourOfDay, world.theme, seed + attempt);
        const replyFallbacks =
          peerTrust >= 18
            ? [
                `${author.name}这番话点透了${lA}的要害，${tCue}总算有人敢在${zoneName}说真话！`,
                `难得见人把${lB}看得这么清，${author.name}，这件事我跟定你了。`,
                `说得在理！照${zoneName}眼前这态势，${author.name}提的${lA}确实一刻拖不得。`,
              ]
            : peerTrust <= -18
              ? [
                  `${author.name}把话讲得冠冕堂皇，可${lA}的烂摊子谁来兜底？别糊弄${zoneName}的人！`,
                  `少拿这套说辞唬人，${author.name}——${tCue}先把${lB}的实账晒出来再指手画脚！`,
                  `听着真讽刺，${author.name}！你盯着${lA}打的算盘全${zoneName}谁看不出来？`,
                ]
              : [
                  `${author.name}提的${lA}值得留神，不过${tCue}风向未定，我再观望两刻。`,
                  `话不能只听一面，${author.name}——牵扯到${lB}，恐怕还有没翻开的底牌。`,
                  `${zoneName}里众说纷纭，${author.name}这番判断对不对，很快就会在${lA}上见分晓。`,
                  `记下${author.name}这句了；真要动到${lB}，到时候可没退路可走。`,
                ];
        return replyFallbacks[attempt % replyFallbacks.length];
      }
    );

    return { content, sentiment };
  }

  /**
   * Composes a blistering character-voiced angry callout when cross-NPC contradiction is discovered!
   */
  public composeContradictionCallout(
    world: WorldState,
    accuser: NpcAgent,
    detection: ContradictionDetection,
    recentWorldUtterances: string[]
  ): string {
    const voice = getVoiceFingerprint(accuser, world.theme);
    const seed = hashString(`${accuser.id}:${detection.id}`);
    const op = voice.speechOpeners[seed % voice.speechOpeners.length];
    const lex = voice.lexicon[seed % voice.lexicon.length];
    const otherName = detection.otherNpcName || '同僚';

    const candidates = [
      `全员避雷！刚和${otherName}对完口径，${world.player.name}对${otherName}信誓旦旦称“${detection.earlierClaimText.slice(0, 20)}”，转脸却来跟我兜售“${detection.laterClaimText.slice(0, 20)}”——两面三刀挑拨${lex}！`,
      `${op}真是好手段啊${world.player.name}！你给${otherName}灌的是“${detection.earlierClaimText.slice(0, 20)}”，塞给我的却是截然相反的“${detection.laterClaimText.slice(0, 20)}”！从此刻起谁再信你谁是傻子！`,
    ];

    return AntiRepetitionGuard.selectUnique(
      candidates,
      recentWorldUtterances,
      [],
      (attempt) =>
        `${voice.speechOpeners[(seed + attempt) % voice.speechOpeners.length]}刚拆穿${world.player.name}在${otherName}和我之间两头撒谎（公信力暴跌），大家千万擦亮眼别被牵着鼻子走！`
    );
  }

  private deriveMood(
    npc: NpcAgent,
    delta: NpcDeliberationResult['moodDelta'],
    isDeceptive: boolean
  ): DominantMood {
    if (isDeceptive) return 'scheming';
    const fear = clamp(npc.emotions.fear + (delta.fear ?? 0), 0, 100);
    const anger = clamp(npc.emotions.anger + (delta.anger ?? 0), 0, 100);
    const hope = clamp(npc.emotions.hope + (delta.hope ?? 0), 0, 100);
    const stress = clamp(npc.emotions.stress + (delta.stress ?? 0), 0, 100);

    if (fear > 75 && stress > 68) return 'panicked';
    if (anger > 65) return 'angry';
    if (fear > 54 || stress > 60) return 'anxious';
    if (hope > 64 && fear < 45) return 'hopeful';
    if (npc.traits.conscientiousness > 0.65 && stress > 40) return 'determined';
    return 'calm';
  }

  /**
   * Upgraded 1-on-1 Interview strictly obeying Epistemic Isolation & referencing prior turns,
   * memories, clues, breaking points, and confrontations in this NPC's unmistakable voice!
   */
  public answerInterview(world: WorldState, npc: NpcAgent, question: string): { reply: string; innerThought: string } {
    const voice = getVoiceFingerprint(npc, world.theme);
    const seed = hashString(`${npc.id}:${question}:${world.environment.tick}`);
    const op = voice.speechOpeners[seed % voice.speechOpeners.length];
    const mOp = voice.monologueOpeners[seed % voice.monologueOpeners.length];
    const lex = voice.lexicon[seed % voice.lexicon.length];

    // Epistemically isolated facts & rumors ONLY!
    const knownRumors = CausalPlotEngine.getKnownRumorsForNpc(world, npc);
    const relevantEps = MemoryEngine.retrieveRelevantEpisodes(world, npc, question, 3);
    const priorDialogue = MemoryEngine.getDialogueHistory(world, npc);
    const myConfrontation = (world.confrontations || []).find(
      (c) => c.initiatorId === npc.id || c.targetId === npc.id
    );

    const topBelief = [...npc.beliefs].sort((a, b) => b.confidence - a.confidence)[0];
    const strongestAllyId = Object.entries(npc.relationships).sort((a, b) => b[1] - a[1])[0]?.[0];
    const strongestRivalId = Object.entries(npc.relationships).sort((a, b) => a[1] - b[1])[0]?.[0];
    const allyName = world.npcs.find((n) => n.id === strongestAllyId)?.name;
    const rivalName = world.npcs.find((n) => n.id === strongestRivalId)?.name;
    const zoneName = world.zones.find((z) => z.id === npc.zoneId)?.name || npc.zoneId;

    const latestMem = relevantEps[0]?.summary || npc.memories[npc.memories.length - 1]?.summary;
    const priorTalkCue =
      priorDialogue.length > 0
        ? `你先前在第${priorDialogue[priorDialogue.length - 1].tick}刻跟我提过的“${priorDialogue[priorDialogue.length - 1].playerText.slice(0, 22)}”我仍历历在目。`
        : '';

    const innerThought = `${mOp}访谈者直奔“${question.slice(0, 24)}”而来。此刻我在${zoneName}（情绪:${npc.dominantMood}），心里最压不住的是“${npc.secretAgenda.slice(0, 34)}”${
      npc.breakingPointTriggered ? `，况且我已走出了【${npc.breakingPointLabel}】那步棋` : ''
    }——回答必须紧扣${voice.reasoningLens}，绝不能白白露底。`;

    let reply = '';
    if (/谁|信任|怀疑|讨厌|盟友|敌人|关系|交锋|吵/.test(question)) {
      const confNote = myConfrontation
        ? `尤其第${myConfrontation.tick}刻在${myConfrontation.zoneName}和${
            myConfrontation.initiatorId === npc.id ? myConfrontation.targetName : myConfrontation.initiatorName
          }正面摊牌之后，彼此彻底撕破了脸。`
        : '';
      reply = `${op}${priorTalkCue}走到第${world.environment.tick}刻谈起人心向背，${
        allyName ? `能背靠背托付${lex}的，我首推${allyName}` : `真能交底的寥寥无几`
      }；至于${rivalName ? `${rivalName}，我们从根子上就尿不到一壶里` : '其余派系，我一律留着防线'}。${confNote}`;
    } else if (/秘密|真相|隐瞒|打算|计划|下一步|底牌/.test(question)) {
      const bpNote = npc.breakingPointTriggered
        ? `既然我已经豁出去触发了【${npc.breakingPointLabel}】，也就没打算再回头。`
        : '';
      reply =
        npc.traits.agreeableness > 0.55 || world.environment.rules.informationTransparency > 68
          ? `${op}${priorTalkCue}${bpNote}事已至此不妨交句底——我盯死的核心始终是“${
              topBelief?.statement || `守住${lex}`
            }”。接下来在${zoneName}，我绝不会干等着任人摆布。`
          : `${op}${priorTalkCue}${bpNote}问得够直接啊。干${npc.role}这一行，底牌亮早了就成活靶子——只能说刚经历的“${
              latestMem || `${zoneName}这轮围绕${lex}的暗战`
            }”已经让我彻底改写了后手。`;
    } else if (/谣言|传闻|消息|舆论|听说/.test(question)) {
      reply =
        knownRumors.length > 0
          ? `${op}${priorTalkCue}传到我耳里的头号风声是“${knownRumors[0].title}”。眼下${zoneName}紧张度冲到了${Math.round(
              world.zones.find((z) => z.id === npc.zoneId)?.tension ?? 50
            )}，不管它真假几成，光凭它搅动起来的恐慌就足以改写${lex}格局。`
          : `${op}${priorTalkCue}外面有没有别的小道消息我不清楚——也没人跑来${zoneName}跟我嚼舌根。我只认自己亲眼看到的${lex}动向与眼前账目！`;
    } else {
      reply = `${op}${priorTalkCue}站在${npc.role}视角回应“${question.slice(0, 22)}”：最让我耿耿于怀的是“${
        latestMem || `在${zoneName}盯紧${lex}的一举一动`
      }”${
        npc.breakingPointTriggered ? `，正是它把我逼到了【${npc.breakingPointLabel}】那一步` : ''
      }。我始终坚持“${topBelief?.statement || `绝不能拿${lex}赌命`}”，下一刻只要关键人物微调一步，全局就会彻底分叉。`;
    }

    return { reply, innerThought };
  }

  /**
   * Upgraded Oracle Analytical Query grounded in GraphRAG, Causal Chains, Breaking Points & Confrontations.
   */
  public answerOracleQuestion(world: WorldState, question: string, graphHits: string[]): string {
    const v = world.environment.vitals;
    const topRumor = [...world.rumors].sort((a, b) => b.carrierIds.length - a.carrierIds.length)[0];
    const mostPanicked = [...world.npcs].sort((a, b) => b.emotions.fear - a.emotions.fear)[0];
    const mostInfluential = [...world.npcs].sort((a, b) => b.influence - a.influence)[0];
    const topEvents = world.events.slice(-4).reverse();
    const brokenNpcs = world.npcs.filter((n) => n.breakingPointTriggered);
    const recentConf =
      world.confrontations && world.confrontations.length > 0
        ? world.confrontations[world.confrontations.length - 1]
        : undefined;

    const parts: string[] = [
      `### 先知研判 · 基于当前世界线【${world.branches.find((b) => b.id === world.activeBranchId)?.label || '主世界线'}】（Tick ${world.environment.tick}）`,
      `针对你的问题 **「${question}」**，结合时序知识图谱（${world.graph.nodes.length} 节点 / ${world.graph.edges.length} 边）与因果演化链分析如下：`,
      '',
      `**1. 宏观系统态势**`,
      `- 秩序 **${Math.round(v.order)}** / 信任 **${Math.round(v.trust)}** / 资源 **${Math.round(v.resources)}** / 恐慌 **${Math.round(v.panic)}** / 士气 **${Math.round(v.morale)}**。`,
      `- 潜行者公信力 **${Math.round(world.player.credibility)}**（已识破前后矛盾 **${world.contradictionsDetected ?? 0}** 次）。`,
      `- 走势研判：${
        v.panic > 68
          ? '群体已跨入高敏临界区，任何局部摩擦或流言变异都可能触发雪崩式失控。'
          : v.trust > 62 && v.order > 60
            ? '理性斡旋力量占据上风，系统进入可逆转的稳态修复窗口。'
            : '系统处于高张力脆平衡，一次关键破防或敌对交锋就足以令格局倾覆。'
      }`,
      '',
      `**2. 关键因果节点（破防 / 交锋 / 传播枢纽）**`,
      `- 核心意见枢纽：**${mostInfluential?.name}（${mostInfluential?.role}）**；情绪最高危个体：**${mostPanicked?.name}**（恐惧 ${Math.round(mostPanicked?.emotions.fear ?? 0)} / 压力 ${Math.round(mostPanicked?.emotions.stress ?? 0)}）。`,
      brokenNpcs.length > 0
        ? `- 已触发心理破防：**${brokenNpcs.map((n) => `${n.name}【${n.breakingPointLabel}】`).join('、')}**。`
        : `- 尚无角色突破心理破防阈值，但高危个体已接近临界。`,
      recentConf
        ? `- 最近正面交锋：第 ${recentConf.tick} 刻 **${recentConf.initiatorName} × ${recentConf.targetName}** 于【${recentConf.zoneName}】爆发多回合激辩。`
        : `- 敌对派系尚处于冷战试探阶段，尚未在同区正面引爆交锋。`,
      topRumor
        ? `- 主导谣言链：**「${topRumor.title}」** 已通过空间接触渗透 **${topRumor.carrierIds.length}/${world.npcs.length}** 位角色（信服 ${topRumor.believerIds.length} 人，真实度 ${topRumor.truthfulness}%）。`
        : '- 尚未形成占据主导权的单一谣言链。',
    ];

    if (graphHits.length > 0) {
      parts.push('', '**3. GraphRAG 检索到的直接关联证据**', ...graphHits.slice(0, 4).map((h) => `- ${h}`));
    }

    if (topEvents.length > 0) {
      parts.push(
        '',
        '**4. 近期关键转折点**',
        ...topEvents.map((e) => `- [${e.clockLabel}] **${e.title}**：${e.description}`)
      );
    }

    parts.push(
      '',
      `**5. 反事实推演建议（蝴蝶效应实验）**`,
      `> 建议在当前节点 **分裂新世界线**，将“信息透明度”拉升至 80+ 或对 **${mostInfluential?.name || '核心人物'}** 投放针对性干预，对比 10–12 刻后的恐慌/信任剪刀差与破防链分叉。`
    );

    return parts.join('\n');
  }
}
