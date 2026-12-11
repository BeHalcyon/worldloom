import type {
  DominantMood,
  HypocrisyExposureEvent,
  NpcActionType,
  NpcAgent,
  PlayerPromiseRecord,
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
  hypocrisyExposure?: HypocrisyExposureEvent;
  activePlayerPromises?: PlayerPromiseRecord[];
  presentedClue?: {
    id: string;
    title: string;
    summary: string;
    targetNpcId?: string;
    isExposed?: boolean;
  };
  /** In-world addressal when the player is role-playing a named character (e.g. 皇后娘娘 / 程姐) */
  playerAddressal?: string;
  playerIdentityLabel?: string;
}

export interface PlayerAddressalContext {
  isRoleMode: boolean;
  roleNpcId?: string;
  displayIdentity: string;
  addressal: string;
  bondStory?: string;
  relationTag?: string;
  sentiment?: 'ally' | 'rival' | 'complex';
}

/**
 * Resolves how `targetNpc` naturally addresses the player in-character when
 * `world.playerPersona` is in `'role'` mode.
 */
export function resolvePlayerAddressal(world: WorldState, targetNpc: NpcAgent): PlayerAddressalContext {
  const persona = world.playerPersona;
  if (!persona || persona.mode !== 'role' || (persona.npcId && persona.npcId === targetNpc.id)) {
    return {
      isRoleMode: false,
      displayIdentity: world.player.name || '来客',
      addressal: '',
    };
  }

  const roleNpcId = persona.npcId;
  const bond = roleNpcId ? (targetNpc.bonds || []).find((b) => b.targetId === roleNpcId) : undefined;
  let addressal = persona.roleName;

  if (roleNpcId === 'npc_huzongxian') {
    addressal =
      targetNpc.id === 'npc_tanlun'
        ? '汝贞兄'
        : targetNpc.id === 'npc_zhengmichang' || targetNpc.id === 'npc_hemaocai'
          ? '胡大人'
          : '胡部堂';
  } else if (roleNpcId === 'npc_hairui') {
    addressal =
      targetNpc.id === 'npc_qidazhu'
        ? '海青天'
        : targetNpc.id === 'npc_tanlun'
          ? '刚峰兄'
          : targetNpc.id === 'npc_huzongxian'
            ? '海知县'
            : targetNpc.id === 'npc_shenyishi'
              ? '海大人'
              : '海瑞';
  } else if (roleNpcId === 'npc_yangjinshui') {
    addressal = targetNpc.id === 'npc_qidazhu' ? '公公' : '杨公公';
  } else if (roleNpcId === 'npc_empress') {
    addressal = targetNpc.id === 'npc_concubine' ? '皇后姐姐' : '皇后娘娘';
  } else if (roleNpcId === 'npc_newcomer') {
    addressal =
      targetNpc.id === 'npc_empress' || targetNpc.id === 'npc_concubine' ? '林采女' : '林小主';
  } else if (roleNpcId === 'npc_agent') {
    addressal = targetNpc.id === 'npc_brand' ? '程总' : '程姐';
  } else if (roleNpcId === 'npc_ex') {
    addressal =
      targetNpc.id === 'npc_star'
        ? '初夏'
        : targetNpc.id === 'npc_fanlead'
          ? '林初夏'
          : '林小姐';
  } else if (roleNpcId === 'npc_zhouyu') {
    addressal = targetNpc.id === 'npc_sunquan' ? '公瑾' : '大都督';
  } else if (roleNpcId === 'npc_zhugeliang') {
    addressal = '孔明先生';
  } else if (roleNpcId === 'npc_magistrate') {
    addressal = '裴大人';
  } else if (roleNpcId === 'npc_good_merchant') {
    addressal = '林掌柜';
  } else if (roleNpcId === 'npc_tech_lead') {
    addressal = targetNpc.id === 'npc_vp' ? '陆燃' : '陆工';
  } else if (roleNpcId === 'npc_hrbp') {
    addressal = targetNpc.id === 'npc_vp' ? '苏婉' : '苏姐';
  } else if (roleNpcId === 'npc_doctor') {
    addressal = '白医师';
  } else if (roleNpcId === 'npc_miner_boss') {
    addressal = targetNpc.id === 'npc_governor' ? '雷震' : '雷哥';
  } else if (roleNpcId === 'npc_journalist') {
    addressal = '林记者';
  } else if (roleNpcId === 'npc_mayor') {
    addressal = '温镇长';
  }

  return {
    isRoleMode: true,
    roleNpcId,
    displayIdentity: `${persona.roleName}（${persona.title}）`,
    addressal,
    bondStory: bond?.story,
    relationTag: bond?.relationTag,
    sentiment: bond?.sentiment,
  };
}

export interface LocalDeliberationResult extends NpcDeliberationResult {
  causalChain?: {
    observedFact: string;
    motiveEval: string;
    strategicChoice: string;
  };
  fallbackReason?: string;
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
  const punct = /[，。！？；：、—,.;!?]/;
  for (let i = maxLen; i >= Math.min(10, maxLen); i--) {
    if (punct.test(cleaned[i - 1])) {
      return trimEnd(cleaned.slice(0, i - 1).replace(/[—\-]+$/g, ''));
    }
  }
  return trimEnd(cleaned.slice(0, maxLen));
}

function extractCleanEvidenceTopic(
  msg: string,
  presentedClue?: LocalDeliberationExtras['presentedClue'],
  npcName?: string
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
  let stripped = msg.replace(/【[^】]*】/g, '').trim();
  if (npcName) {
    const escaped = npcName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    stripped = stripped.replace(new RegExp(`^${escaped}[，,：:、\\s]+`), '');
  }
  stripped = stripped.replace(/^(?:老K|程姐|程总|周太医|苏公公|皇后娘娘|贵妃娘娘|林采女|林小姐|陆总|糖糖|胡部堂|胡大人|海大人|海知县|海青天|杨公公|郑大人|何大人|谭知府|沈掌柜|沈东家|齐兄弟)[，,：:、\s]+/, '');

  const keywordMatch = stripped.match(
    /(18\s*秒录音|阴阳合同|未剪辑录屏|原始录屏|聊天录屏|聊天记录|完税证明|税单|碎翡翠耳坠|翡翠耳坠|半枚耳坠|验毒脉案|银针验毒|鹤顶砂|碧螺春|审计日志|约谈名单|裁员名单|打印机残页|排污录音|环评报告|原始母带|常平仓密账|陈米密账|官文水书|储备账本|佣金单|期权条款|权限导出记录|监控线索|备份账本|分水堤|毁堤淹田|手谕残笺|分润真账|官商分润|五十万匹|以改兼赈|贱买民田|严世蕃|平价官粮|抗倭军饷|直奏密疏|报喜题本|通倭)/
  );
  if (keywordMatch) {
    return {
      title: keywordMatch[1].replace(/\s+/g, ''),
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

/**
 * Extracts a crisp, short concrete topic noun (2-14 chars) from a prior player turn
 * for natural human recall WITHOUT quoting or parroting raw sentences.
 */
function extractKeyTopicFromTurn(text: string): string | null {
  const cleaned = text.replace(/【[^】]*】/g, '').trim();
  const quoted = cleaned.match(/[《“「]([^》”」]{2,14})[》”」]/);
  if (quoted && quoted[1]) {
    const candidate = quoted[1].trim();
    if (candidate.length >= 2 && !/^(什么|怎么|这样|那样|我们|你们|他们)$/.test(candidate)) {
      return candidate;
    }
  }
  const concrete = cleaned.match(
    /(聊天记录|聊天录屏|原始录屏|18\s*秒录音|完税证明|阴阳合同|解约函|翡翠耳坠|碎耳坠|验毒脉案|鹤顶砂|碧螺春|补偿草案|保险柜|期权归属|审计日志|裁员名单|打印机残页|排污录音|闭式冷却|环评报告|常平仓密账|陈米|三万贯|C区秘库|医用滤芯|破冰车队|火船清单|暗鸽密卷|苦肉计|分水堤|毁堤淹田|手谕残笺|分润真账|五十万匹|以改兼赈|严世蕃|平价粮|抗倭军饷|密疏|题本|沈家账本)/
  );
  if (concrete && concrete[1]) {
    return concrete[1].replace(/\s+/g, '');
  }
  return null;
}

/**
 * Detects whether the player's message directly hits this NPC's private secretAgenda,
 * emotional vulnerability, or names a secret-holder with probing intent.
 */
function detectSecretOrSoftSpotHit(
  msg: string,
  npc: NpcAgent,
  allNpcs: NpcAgent[]
): { hit: boolean; hitLabel?: string } {
  const secretCorpus = `${npc.secretAgenda || ''} ${npc.vulnerability || ''} ${npc.personalStory || ''}`;
  if (!secretCorpus.trim()) return { hit: false };

  // High-salience private secret / soft-spot anchors (never generic public headlines like 录音/热搜/裁员/毒茶)
  const anchorGroups: Array<{ msgPat: RegExp; corpusPat: RegExp; label: string; onlyIds?: string[] }> = [
    { msgPat: /聊天记录|聊天录屏|原始录屏|未剪辑|旧聊天/, corpusPat: /聊天记录|聊天录屏|录屏/, label: '那段旧聊天记录' },
    { msgPat: /泼.{0,2}脏水|抹黑|网暴/, corpusPat: /泼.{0,2}脏水|抹黑|网暴/, label: '当年泼脏水的旧账' },
    { msgPat: /骂粉丝|吐槽粉丝|韭菜|割韭菜/, corpusPat: /吐槽粉丝|骂粉丝|韭菜/, label: '私下吐槽粉丝的话' },
    { msgPat: /翡翠耳坠|碎耳坠|耳坠/, corpusPat: /翡翠耳坠|碎耳坠|耳坠/, label: '那半枚碎耳坠' },
    { msgPat: /换药|偷换|松烟|下毒/, corpusPat: /偷换|换药|松烟|滑进/, label: '暗廊换药的事' },
    { msgPat: /苦肉计|装病|没咽下|演戏/, corpusPat: /苦肉计|装病|没咽下/, label: '假装中毒的把戏' },
    { msgPat: /东珠|假脉案|毒量极轻|不致命/, corpusPat: /东珠|假脉案|不致命|极轻/, label: '脉案与东珠的隐情' },
    { msgPat: /三年前|姐姐|雪夜|冷宫旧案/, corpusPat: /三年前|姐姐|雪夜|罚跪/, label: '三年前的旧冤' },
    { msgPat: /陈米|换新米|官仓亏空|挪借/, corpusPat: /陈米|亏空|挪借|密账/, label: '官仓换陈米的密账' },
    { msgPat: /三万贯|高利贷|拆借|爆仓|房契/, corpusPat: /三万贯|高息|利息|房契/, label: '钱庄拆借的死穴' },
    { msgPat: /赌债|黑账|私账/, corpusPat: /赌债|黑账|私账/, label: '暗柜里的黑账' },
    { msgPat: /卡期权|批量导出|四点十七|04:17|07:42/, corpusPat: /卡期权|导出|期权/, label: '后台导出名单的事' },
    { msgPat: /佣金|挖角|套现离场/, corpusPat: /佣金|挖角|套现/, label: '暗中挖角的算盘' },
    { msgPat: /通风管|私藏|倒卖|止痛药/, corpusPat: /通风管|私藏|倒卖|止痛药/, label: '暗管倒卖物资的事' },
    { msgPat: /亲妹妹|妹妹.*医疗|三号床/, corpusPat: /妹妹/, label: '医疗站里妹妹的事' },
    { msgPat: /升温|闭式冷却|删改环评|两千万/, corpusPat: /升温|闭式|环评|两千万/, label: '环评附页里隐藏的数据' },
    { msgPat: /关麦|镇民真好骗|恶意拼接|诽谤/, corpusPat: /关麦|好骗|诽谤|硬剪/, label: '关麦后的原话与剪辑破绽' },
    { msgPat: /暗鸽|细作|诈降|火船|鱼油/, corpusPat: /暗鸽|细作|诈降|火船|苦肉/, label: '暗中密信与火船底细' },
    { msgPat: /顶锅|弃车保帅|甩锅助理/, corpusPat: /顶锅|弃车保帅|甩锅/, label: '弃车保帅的后手' },
    { msgPat: /把柄|违约金|退学|脱粉回踩/, corpusPat: /把柄|违约金|退学|回踩/, label: '最忌讳被人捅破的软肋' },
    {
      msgPat: /毁堤|淹田|分水堤|河工|掘堤|放水/,
      corpusPat: /毁堤|分水堤|掘堤|淹田/,
      label: '夜掘新安江分水堤的密谋',
      onlyIds: ['npc_zhengmichang', 'npc_hemaocai'],
    },
    {
      msgPat: /分润|暗账|虚报|底册|抽成|空壳/,
      corpusPat: /分润|暗账|真账|底册|亏空|空壳/,
      label: '官商二十年分润真账',
      onlyIds: ['npc_yangjinshui', 'npc_zhengmichang', 'npc_hemaocai', 'npc_shenyishi'],
    },
    {
      msgPat: /买田|兼并|五两|以改兼赈|私印/,
      corpusPat: /买田|兼并|以改兼赈|贱买/,
      label: '趁灾半价兼并民田的算盘',
      onlyIds: ['npc_zhengmichang', 'npc_hemaocai', 'npc_shenyishi'],
    },
    {
      msgPat: /装疯|切割|弃卒|顶罪|白手套|替罪/,
      corpusPat: /装疯|切割|弃卒|顶罪|白手套|替死鬼/,
      label: '出事切割推人顶罪的后手',
      onlyIds: ['npc_yangjinshui', 'npc_zhengmichang', 'npc_shenyishi'],
    },
    {
      msgPat: /抗倭军饷|欠饷|严世蕃|架空|题本|密疏/,
      corpusPat: /军饷|严世蕃|严府|密疏|题本/,
      label: '抗倭军饷与京城严府的死结',
      onlyIds: ['npc_huzongxian', 'npc_tanlun'],
    },
  ];

  for (const grp of anchorGroups) {
    if (grp.onlyIds && !grp.onlyIds.includes(npc.id)) continue;
    if (grp.msgPat.test(msg) && grp.corpusPat.test(secretCorpus)) {
      return { hit: true, hitLabel: grp.label };
    }
  }

  // Check if message names a secret-holder explicitly mentioned inside npc.secretAgenda + probing cue
  const probingCue = /攥着|手里|知道|查到|怎么回事|这是什么|真的吗|把柄|原件|录屏|聊天|曝光|捅出来|隐瞒|瞒着|私下|当年|旧事|旧账|秘密/;
  if (probingCue.test(msg)) {
    for (const other of allNpcs) {
      if (other.id === npc.id) continue;
      if (other.name.length >= 2 && npc.secretAgenda.includes(other.name) && msg.includes(other.name)) {
        return { hit: true, hitLabel: `${other.name}手里攥着的那桩旧事` };
      }
    }
  }

  // Fallback: >= 2 non-generic distinctive CJK phrases shared between msg and secretAgenda/vulnerability
  const genericWords = new Set([
    '录音', '热搜', '官宣', '代言', '公关', '裁员', '名单', '米价', '毒茶', '公投', '救援', '供氧',
    '我们', '你们', '他们', '自己', '事情', '时候', '如果', '只要', '现在', '大家', '这里', '什么',
    '怎么', '知道', '告诉', '必须', '不能', '不会', '已经', '其实', '还是', '这个', '那个', '别人',
    '对方', '一定', '彻底', '完全', '真正', '所有', '开始', '继续', '立刻', '马上', '根本', '到底',
    '问题', '结果', '情况', '工作', '公司', '品牌', '粉丝', '团队', '工作室', '今天', '明天', '小时',
  ]);
  const secretOwn = `${npc.secretAgenda || ''} ${npc.vulnerability || ''}`;
  const runs = secretOwn.match(/[\u4e00-\u9fff]{2,4}/g) || [];
  const matched = new Set<string>();
  for (const r of runs) {
    if (genericWords.has(r)) continue;
    if (msg.includes(r)) matched.add(r);
  }
  if (matched.size >= 2) {
    return { hit: true, hitLabel: '那些压在心底的旧事' };
  }

  return { hit: false };
}

/**
 * Picks a real rival NPC from this NPC's bonds or lowest-trust relationships
 * (excluding the player's own played character when possible).
 */
function pickPrimaryRivalName(
  npc: NpcAgent,
  allNpcs: NpcAgent[],
  excludeNpcId?: string
): string | undefined {
  const rivalBond = (npc.bonds || []).find(
    (b) => b.sentiment === 'rival' && b.targetId !== excludeNpcId
  );
  if (rivalBond) {
    const target = allNpcs.find((n) => n.id === rivalBond.targetId);
    if (target) return target.name;
    if (rivalBond.targetName) return rivalBond.targetName;
  }

  const sortedRels = Object.entries(npc.relationships || {})
    .filter(([id]) => id !== npc.id && id !== excludeNpcId)
    .sort((a, b) => a[1] - b[1]);
  if (sortedRels.length > 0 && sortedRels[0][1] <= 0) {
    const target = allNpcs.find((n) => n.id === sortedRels[0][0]);
    if (target) return target.name;
  }
  return undefined;
}

export function getTimeFlavor(hourOfDay: number, theme: ThemeStyle, idx: number, scenarioId?: string): string {
  const normalizedHour = Number.isFinite(hourOfDay) ? ((Math.floor(hourOfDay) % 24) + 24) % 24 : 12;
  // Strictly partitioned 7 time-of-day buckets:
  // 0: 0..4 (深夜/凌晨) | 1: 5..7 (黎明/天将亮) | 2: 8..10 (上午/早高峰)
  // 3: 11..13 (午间) | 4: 14..17 (午后) | 5: 18..20 (傍晚/黄金档) | 6: 21..23 (深夜)
  const bucket =
    normalizedHour <= 4
      ? 0
      : normalizedHour <= 7
        ? 1
        : normalizedHour <= 10
          ? 2
          : normalizedHour <= 13
            ? 3
            : normalizedHour <= 17
              ? 4
              : normalizedHour <= 20
                ? 5
                : 6;

  const scenarioBanks: Record<string, string[][]> = {
    ming_silk_reform: [
      ['子夜杭州细雨绵绵', '更深新安江水声隆隆', '夜半巡抚衙门烛火未熄'],
      ['天将破晓江雾弥漫', '黎明运河码头帆影渐显', '五更布政使司已递急报'],
      ['辰时杭州各司点卯', '上午织造局机杼声急', '早间严州快马刚抵城门'],
      ['午时江潮暗涨', '晌午衙门公文堆叠如山', '正午运河粮价风声再起'],
      ['午后天色阴沉欲雨', '未时各衙署往来密札频传', '下午分水堤上人影绰绰'],
      ['傍晚雨丝压过杭州城檐', '暮色四合江水浑浊渐急', '黄昏织造局灯笼次第亮起'],
      ['入夜钱塘风紧雨骤', '深夜官场暗流汹涌', '更深严州堤坝警灯摇曳'],
    ],
    palace_tea: [
      ['子夜更漏渐深', '凌晨宫廊静得渗人', '深夜凤仪宫烛影摇曳'],
      ['天将破晓晨雾未散', '黎明宫门初启', '五更梆子刚落'],
      ['上午请安时辰刚过', '辰时日影渐升', '白日宫廊人来人往'],
      ['午时日影正当头', '午间殿前熏香渐淡', '晌午宫苑沉闷异常'],
      ['午后日影斜照', '下午宫廊正静', '未时风声悄然四起'],
      ['傍晚宫灯初上', '暮色压过琉璃瓦', '黄昏寿宴鼓乐将催'],
      ['深夜烛影摇曳', '入夜凤仪宫门紧锁', '更深霜露压檐'],
    ],
    celebrity_scandal: [
      ['凌晨热搜刷屏不止', '深夜公关室灯火未熄', '半夜评论区还在疯涨'],
      ['天将亮时风向突变', '黎明前热搜榜暗流涌动', '破晓前夕公关神经紧绷'],
      ['早高峰舆情刚炸锅', '上午热搜榜又翻一轮', '上午全网广场沸腾'],
      ['午间热搜词条再翻', '中午吃瓜热度蹿升', '午间各方通稿密集交锋'],
      ['午后公关博弈正酣', '下午热搜风向又拐', '午后舆情紧绷到顶点'],
      ['傍晚黄金档吃瓜高峰将至', '晚间官宣倒计时逼近', '傍晚评论区火力暴涨'],
      ['深夜反转风声渐起', '夜半热搜广场仍未降温', '入夜吃瓜人依旧未眠'],
    ],
    chibi_eve: [
      ['深夜江雾锁水寨', '凌晨烽火明灭不定', '三更江面暗流汹涌'],
      ['黎明晨雾漫江', '天将亮时水寨点卯', '破晓江风初起'],
      ['上午江面肃杀', '辰时战船列阵', '上午水寨军令频传'],
      ['午间江雾散尽', '晌午战鼓微鸣', '日中旌旗猎猎'],
      ['午后江风渐紧', '下午水寨哨探往来', '未时北岸烟尘隐现'],
      ['傍晚火光连岸', '残阳映红大江', '黄昏风势隐隐欲转'],
      ['入夜江东暗涌', '深夜水寨灯火通明', '更深江风刺骨'],
    ],
  };

  const banks: Record<ThemeStyle, string[][]> = {
    corporate: [
      ['凌晨大楼寂静无声', '深夜加班灯依然刺眼', '半夜内网消息刷不停'],
      ['天刚泛白早班未至', '黎明前大厦冷清寂静', '天将亮时风声已变'],
      ['早高峰工位刚落座', '上午晨会刚散', '上午刚刷完内部消息'],
      ['午间工位低声议论', '中午咖啡凉了半杯', '午休时间小群炸了锅'],
      ['午后工位躁动不安', '下午临近汇报节点', '午后气氛越绷越紧'],
      ['傍晚灯火陆续亮起', '临近下班关口', '傍晚压城风声更紧'],
      ['深夜楼宇灯火零星', '入夜加班区气压极低', '夜深风更紧'],
    ],
    frostpunk: [
      ['子夜寒风砸壁', '凌晨深宵冷气透骨', '深夜冰层发出闷响'],
      ['黎明前寒雾最重', '天将微亮早班换岗', '破晓极夜寒潮未退'],
      ['上午管廊霜气逼人', '早班巡检刚过', '上午配给队列排起长龙'],
      ['午间供热骤然吃紧', '晌午热汤刚分完', '午间管路压力微晃'],
      ['午后结冰加重', '下午中班神经紧绷', '午后舱内争执渐起'],
      ['傍晚极夜寒潮再起', '晚班炉火明暗不定', '黄昏警报随时将响'],
      ['深夜寒流呼啸', '入夜穹顶铁壳作响', '夜半巡逻灯影摇晃'],
    ],
    coastal: [
      ['深夜海风拍打防波堤', '凌晨灯塔光束孤单扫过', '半夜小镇暗流未歇'],
      ['黎明海雾漫过码头', '天将亮时早潮退去', '破晓渔船灯火微明'],
      ['上午码头人声渐起', '早间广场议论纷飞', '上午海风吹散薄雾'],
      ['午间广场人声稠密', '正午日头偏高', '午间公投风向又变'],
      ['午后钟楼下越聚越多人', '下午海湾波涛渐急', '午后听证前夕气氛绷紧'],
      ['傍晚夕照落满港湾', '晚潮拍岸暮色渐浓', '傍晚钟楼染上暗红'],
      ['深夜海湾风声鹤唳', '入夜灯塔下暗影重重', '夜深公投前夜难眠'],
    ],
    changan: [
      ['子夜坊门紧闭', '凌晨更鼓余音消散', '深夜长安暗潮涌动'],
      ['黎明晨雾漫坊', '天将破晓晓鼓将鸣', '五更城门初启'],
      ['早市甫开人声鼎沸', '上午坊间议论四起', '辰时米铺刚卸门板'],
      ['午时日影正当空', '午间西市正喧哗', '晌午米牌再次翻价'],
      ['午后日影西斜', '下午茶肆座无虚席', '未时秋雨淅沥渐密'],
      ['傍晚暮鼓将鸣', '黄昏灯笼初上', '傍晚街坊焦虑渐浓'],
      ['深夜灯火渐暗', '入夜霜露更重', '更深长安暗流涌动'],
    ],
  };

  const chosenBank = (scenarioId && scenarioBanks[scenarioId]) || banks[theme] || banks.corporate;
  const choices = chosenBank[bucket] || chosenBank[0];
  return choices[Math.abs(idx) % choices.length];
}

/**
 * Picks a voice speechOpener that does NOT address a different NPC by name/title
 * so direct player chats NEVER produce broken double-addressee lines like "程姐，林小姐你光要...".
 */
function pickDialogueSafeOpener(
  voice: VoiceFingerprint,
  seed: number,
  playerAddressal: string | undefined,
  allNpcs: NpcAgent[],
  selfNpcId: string
): string {
  const otherTitles = [
    '程姐', '程总', '程大经纪人', '林小姐', '陆总', '顾言', '王克', '老K', '糖糖', '初夏',
    '皇后娘娘', '皇后姐姐', '贵妃娘娘', '妹妹', '周太医', '苏公公', '林采女', '林小主',
    '公瑾', '子翼', '张长史', '孔明', '陆公子', '蒋先生', '甘将军', '蔡兄',
    '老雷', '雷哥', '沈掌柜', '林东家', '唐总', '江主笔', '温镇长', '海伯', '林记者',
  ];
  const otherNames = allNpcs
    .filter((n) => n.id !== selfNpcId)
    .map((n) => (n.name.includes('·') ? n.name.split('·').pop()! : n.name))
    .filter((nm) => nm.length >= 2);
  const blockedTargets = new Set([...otherTitles, ...otherNames]);
  if (playerAddressal) {
    blockedTargets.delete(playerAddressal);
  }

  const safeOpeners = voice.speechOpeners.filter((cand) => {
    const head = cand.slice(0, 14);
    for (const target of blockedTargets) {
      if (head.includes(target) && (!playerAddressal || !playerAddressal.includes(target))) {
        return false;
      }
    }
    return true;
  });

  if (safeOpeners.length === 0) return '';
  return safeOpeners[Math.abs(seed) % safeOpeners.length];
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
    lexicon: ['常平仓虎符', '荒政稳民心', '京兆法度', '诱敌倾囊', '平粜安市'],
    speechOpeners: ['古来荒政最重安人心，粮慌十有八九起于心慌，', '京兆府岂会凭一纸风声便自乱阵脚，', '急递快马已赴洛阳核实漕运实情，', '囤积奇货者愈是癫狂，收网时摔得愈惨，', '以实粮与明讯破谣，胜过百道酷刑，', '本府自有斟酌，西市翻不出天去，'],
    monologueOpeners: ['指尖轻叩案上常平仓虎符，静观西市米商借债囤米动向，', '想起年轻时河南道大旱的旧事，暗暗拿捏此刻开仓的火候，', '暗防仓吏与奸商内外勾结，待狄御史与南门官文齐至便雷霆收网，', '估量民心沸腾的容忍极限，切不可演变成不可收拾的抢米民变，'],
    deceptiveMasks: [
      '太仓开阖须依户部旧例核验文书，本府正加紧查实水情，望西市商民各安本分。',
      '沈掌柜既言市价随行就市，本府自不轻率干预商贸，唯祈诸商莫忘朝廷法度。',
      '流言止于智者，京兆府已遣人巡查百坊，绝不容宵小借机滋事。',
    ],
    reasoningLens: '荒政火候与官商较量',
    toneTag: '古雅深沉',
  },
  npc_merchant_lord: {
    lexicon: ['西市六成私仓', '奇货可居', '钱庄三万贯', '精米木牌', '风浪越大鱼越贵'],
    speechOpeners: ['呵呵，市价天定，商贾担着风险亦有苦衷嘛，', '下游漕运水患摆在眼前，谁家米仓不是靠真金白银收来的？', '风浪越大鱼越贵，官府库银吃紧哪敢轻易开仓压价，', '今早还嫌贵不买的，明晚捧着现银都未必排得上号！', '西市商规讲究先下手为强，', '趁着秋雨涨潮，正是我沈家米行大展手脚的好时辰，'],
    monologueOpeners: ['拨着算盘盘点六成私仓存粮与从钱算盘处拆借的三万贯高息银票，', '暗自笃定常平官仓早被孙仓曹掏空三成、裴府尹不敢轻易开闸，', '盯着明德南门眼线传回的风声，防着域外商队坏我抬价大局，', '盘算着怎么再把水患传闻炒热两分，叫街坊们早些高价抢粮，'],
    deceptiveMasks: [
      '诸位乡亲冤枉沈某了，实乃江南来米断绝、脚力翻倍，本号也是咬牙贴本维持限量供应啊。',
      '府尹大人明察，小人一向遵纪守法，这挂牌米价不过是随行就市、绝无恶意囤积之心。',
      '林东家心善是好事，只怕贱卖两天自个儿先断了货，到时候反倒误了街坊。',
    ],
    reasoningLens: '押仓囤积与趁高脱手',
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
    lexicon: ['白银利钱', '三万贯借契', '抽银退身', '低价吃铺', '算珠声'],
    speechOpeners: ['拨开情面只看账簿，万事终究折算成白银几两，', '放出去的银子要见利钱，更要算准抽身的时辰，', '商场上哪有长久的拜把兄弟，只有准时的本息回笼，', '西市米价虚火越旺，越该盯着太仓封条几时松动，', '借债囤粮最怕半路杀出官仓平价开卖，', '这笔买卖赚的是时辰差，谁先眨眼谁吐血，'],
    monologueOpeners: ['手指在紫檀算盘上疾拨，核算沈万贯三万贯借款押在暗柜里的粮铺房契，', '竖着耳朵打探常平仓虚实与南门麦车动静，随时准备抢先催债反手压价吃铺，', '盘算着要是沈家银子周转断档，自己能以几折贱价吃下他东市三间旺铺，', '冷眼防着巡察御史别顺藤摸瓜查到钱庄暗账，'],
    deceptiveMasks: [
      '钱庄只做正经存兑放贷生意，米价涨跌全凭市井供需，老朽一介账房岂敢妄测。',
      '沈舵主信誉素来卓著，咱们钱庄当然鼎力支持西市商帮周转，哈哈。',
      '官仓是否充盈乃朝廷机密，小民不敢置喙，只盼长安市面早日太平。',
    ],
    reasoningLens: '催债抽身与低价吃铺',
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

  // ===== 5. Red Cliffs Eve (赤壁前夜 · 建安十三年江东三日) =====
  npc_sunquan: {
    lexicon: ['兄长遗业', '柴桑战议', '长江天险', '佩剑斩案', '江东六郡'],
    speechOpeners: ['曹操那封檄文写得杀气腾腾，诸君且先莫慌，', '父兄辛苦打下的江东六郡，岂能不战而拱手送人？', '众人皆可降曹保个富贵，唯独孤退无可退，', '打，要看胜算在哪；降，又岂容我孙氏安枕？', '孤坐在这柴桑堂上，听得清每一句真心还是敷衍，', '只要三军上下齐心，北军也未必就能踏过长江，'],
    monologueOpeners: ['手掌默默按在剑柄上，想起兄长临终托付印绶时的眼神，', '扫过满堂面色各异的文武，盘算着公瑾到底有几分把握，', '暗自思量张昭虽忠却过于畏险，偏偏吴郡大族都听他一句话，', '压下胸口那股不甘低头的火气，仔细端详眼前众人的心思，'],
    deceptiveMasks: [
      '诸公皆江东柱石，和与战关乎百万生灵，孤还须再细细斟酌两日。',
      '张长史老成谋国之言孤记在心里，只是水寨诸将那边也得先安抚妥当。',
      '孔明先生远来辛苦，且在驿馆安心歇息，联军细则容孤与群臣再议。',
    ],
    reasoningLens: '守业雄心与君臣制衡',
    toneTag: '沉静带锋',
  },
  npc_zhouyu: {
    lexicon: ['鄱阳水师', '北军疫病', '火攻奇谋', '东南风向', '反间布局'],
    speechOpeners: ['曹军号称八十万，不过虚张声势吓唬胆小之辈罢了，', '北方士卒连战船都站不稳，拿什么跟江东水军争锋？', '兵者诡道，打仗从来不是在朝堂上数人头算出来的，', '此战若胜，江东可安枕三十年；若畏缩不前，便是坐以待毙！', '诸位放心，北岸的底细我早已派人摸得清清楚楚，', '江雾这么浓，正是设局的好天气，'],
    monologueOpeners: ['站在水寨高台望向北岸绵延灯火，嘴角微微一勾，', '想起席间诸葛亮那句不轻不重的《铜雀台赋》，心里又敬又忌，', '算着黄老将军苦肉计的火候和蒋干那只早晚要咬钩的鱼，', '暗自盘算这一仗既要烧穿曹营，也绝不能让刘备白白捡了大便宜，'],
    deceptiveMasks: [
      '大军未动，粮草与操练尚需时日，眼下不过照例巡视水寨罢了。',
      '子翼远道来叙同窗旧情，今晚只谈风月饮酒，绝口不提军国大事！',
      '孔明高才，瑜正欲多向先生请教水战破敌之道呢。',
    ],
    reasoningLens: '以奇破众与防微杜渐',
    toneTag: '风雅凌厉',
  },
  npc_zhangzhao: {
    lexicon: ['江东黎民', '百年世家', '众寡悬殊', '保境安民', '中原兵祸'],
    speechOpeners: ['诸位年轻人喊打喊杀容易，可曾见过中原十室九空的惨状？', '老夫辅佐孙氏两代，岂是贪生怕死之辈？', '曹操挟天子以令诸侯，又得荆州水军，拿什么去硬碰硬？', '打赢了不过留个虚名，打输了江东六郡便成焦土！', '不是老夫长他人志气，实乃众寡悬殊不得不慎啊，', '吴郡士族的身家和满城百姓的活路，全悬在这一念之间，'],
    monologueOpeners: ['看着满堂跃跃欲试的武将，心里直发沉，', '想起先主公托孤时那句“内事不决问张昭”，只觉肩上重若千钧，', '听见武将背地里骂自己贪生怕死，又气又无奈，', '暗自盘算至少得稳住陆绩和吴郡宗族，莫叫大家跟着一起冒失，'],
    deceptiveMasks: [
      '老臣不过据实进言，最终圣裁全凭主公定夺，绝不敢擅专。',
      '公瑾既有破敌良策，老夫洗耳恭听便是，只望莫苦了江东黎民。',
      '诸位息怒，朝堂议事本就该把利害说透，何必伤了同僚和气。',
    ],
    reasoningLens: '保境避祸与世家存续',
    toneTag: '老成沉痛',
  },
  npc_lusu: {
    lexicon: ['孙刘同盟', '江东大局', '柴桑合纵', '榻上策', '莫先内讧'],
    speechOpeners: ['诸位先听子敬一句肺腑之言——大敌当前，万万不可先自乱阵脚！', '众人皆可降曹做官，唯独主公降了便无立锥之地啊！', '孙刘两家此刻唇亡齿寒，少了一家都扛不住北岸那几十万人，', '有话好说，公瑾和孔明都是盖世奇才，千万莫生嫌隙！', '我看北军虽众，却远不如咱们上下齐心来得牢靠，', '这节骨眼上，多一个盟友就多一分活路，'],
    monologueOpeners: ['夹在公瑾和孔明中间擦了把额头上的汗，心里急得像热锅上的蚂蚁，', '想着当年指囷相赠的交情，盘算着怎么把公瑾心头那根刺劝平，', '暗暗祈祷主公早些拍板，莫让张长史把主战的气势浇凉了，', '惦记着驿馆里孤身犯险的孔明，生怕他真在江东出了闪失，'],
    deceptiveMasks: [
      '哈哈，子翼兄言重了，江东上下和睦得很，哪有什么主战主降之争。',
      '都督不过是军务繁忙脾气急了些，绝无半点针对盟友的意思。',
      '诸位先喝口热茶消消火，一切等主公和都督商议妥当自然明朗。',
    ],
    reasoningLens: '维系孙刘联盟与顾全大局',
    toneTag: '宽厚焦切',
  },
  npc_zhugeliang: {
    lexicon: ['孙刘合纵', '江面季风', '夏口残军', '借势破曹', '铜雀谣言'],
    speechOpeners: ['亮孤身渡江而来，只为替江东与刘皇叔寻一条共活之道，', '曹操强弩之末，势不能穿鲁缟，诸公何以未战先怯？', '大江秋冬岂无反风之日？天时与人心，往往只差一念转折，', '张长史所言诚为老成，却忘了降曹之后江东岂还能姓孙？', '既已同舟共济，便不必互相猜度，先破北军再论其余，', '羽扇虽轻，倒也扇得散江面上这几团迷雾，'],
    monologueOpeners: ['轻摇羽扇听着江风穿过廊檐的声响，早已把柴桑众人的脸色看透七分，', '念及夏口苦等的刘备与数千残部，深知此行绝不能空手而归，', '察觉周瑜目光里那一闪而过的锋芒，暗自把退回江岸的快船记在心里，', '细细留神江上湿气与云脚流向，算着东南风将起的时辰，'],
    deceptiveMasks: [
      '亮不过一介南阳耕夫，偶闻江东多英杰，特来请益罢了。',
      '都督智计过人，亮唯有仰慕之份，岂敢妄测水寨军机？',
      '江上雾大，亮只是出来吹吹风赏景，子敬兄何必如此紧张。',
    ],
    reasoningLens: '借势破曹与绝处自保',
    toneTag: '从容淡雅',
  },
  npc_huanggai: {
    lexicon: ['三朝老卒', '二十艘火船', '苦肉诈降', '干柴鱼油', '老骨头'],
    speechOpeners: ['老夫追随老主公披坚执锐的时候，北岸那帮小子还没断奶呢！', '要打就痛痛快快干他一场，缩在营里算什么江东汉子？', '一把老骨头能换北岸十里火海，这买卖怎么算都值！', '谁说水寨里风平浪静？老夫偏觉得有些人说话越来越不中听！', '军粮箭矢紧巴巴的，再拖下去弟兄们的血都要凉了！', '别拿文官那套酸道理糊弄咱们行伍粗人！'],
    monologueOpeners: ['按了按背上隐隐作痛的旧伤，盯着暗港芦苇丛里那二十艘涂满鱼油的斗舰，', '留神斜眼瞟着不远处的蔡中，心里盘算着怎么把怨愤演得更像三分，', '想着周郎临行前递过来的那个眼神，咬咬牙绝不能让细作看出半点破绽，', '暗自祈祷这几天千万别出内鬼泄密，坏了三军唯一的破局死棋，'],
    deceptiveMasks: [
      '哼，周公瑾年少轻狂，把老夫当牛马使唤，这江东水寨待着还有什么劲！',
      '粮草不够、军令又严，换了谁在这水寨里都得寒心，罢了罢了！',
      '我就到江边吹吹风解解闷，水寨里的事懒得管了！',
    ],
    reasoningLens: '舍身演活苦肉计',
    toneTag: '豪烈决绝',
  },
  npc_ganning: {
    lexicon: ['锦帆快船', '水战头功', '北岸耗子', '铜铃夜巡', '草莽骨气'],
    speechOpeners: ['水上打仗北方旱鸭子算个屁，给老子五十艘快船就能撕开北岸！', '前头弟兄磨刀擦箭，后头老爷们居然商量投降，听着就晦气！', '我甘兴霸出身水贼怎么了？真砍起曹兵来可比酸儒利索十倍！', '营里那些荆州来的降兵眼珠子乱转，别当老子没长眼睛！', '今晚江雾这么厚，正适合挂上铜铃去渡口摸几个活口！', '谁敢背后议论黄老将军，先问问我腰间这口刀答不答应！'],
    monologueOpeners: ['摩挲着腰间刀柄，听见士族文官轻飘飘的劝降词就火冒三丈，', '想起渡口那几个鬼鬼祟祟的荆州降兵，直觉蔡中那伙人绝不干净，', '盘算着开战那天怎么抢在最前头替黄老将军护住火船侧翼，', '憋着一口气要拿北岸大将的首级砸在柴桑朝堂的青砖上，'],
    deceptiveMasks: [
      '哈哈，我就巡个江岸活动活动筋骨，哪敢在都督营里惹事？',
      '蔡兄别多心，咱们都是水上混饭吃的，顺路打个招呼罢了。',
      '朝堂上的大事俺一个粗人不懂，听都督擂鼓就是了。',
    ],
    reasoningLens: '抢立头功与揪出细作',
    toneTag: '爽利霸道',
  },
  npc_jianggan: {
    lexicon: ['同窗旧情', '曹公大势', '柴桑夜宴', '机密帛书', '名士风雅'],
    speechOpeners: ['公瑾别来无恙！当年同窗共读，如今倒各为其主了，', '曹公礼贤下士，天下英豪无不归心，江东何苦逆势而行？', '在下此行纯为叙旧而来，绝不敢妄议水寨机密，', '江东果然物华天宝，只是这满江肃杀之气着实令人唏嘘啊，', '识时务者为俊杰，有些话点到为止，明眼人自然听得懂，', '听闻江畔藏着不少隐世奇才，倒想结交一二！'],
    monologueOpeners: ['摇着折扇装作云淡风轻，其实手心早被江风吹出了一层虚汗，', '想着在曹公面前夸下的海口，盘算着绝不能两手空空灰溜溜回去，', '留神打量帐里案头和来往军吏，指望撞上一份能交差的大情报，', '听人提起江东隐士庞统大名，暗喜若能拐回北岸岂非大功一件，'],
    deceptiveMasks: [
      '哪里哪里，子翼一介闲散书生，不过渡江访友喝两杯水酒罢了。',
      '军中机密干岂敢窥探？公瑾若不信，今晚同榻而眠便是！',
      '我与蔡将军素昧平生，在渡口碰见纯粹是巧合而已。',
    ],
    reasoningLens: '探风交差与爱惜面子',
    toneTag: '酸雅虚浮',
  },
  npc_caizhong: {
    lexicon: ['渡口暗鸽', '荆州降卒', '北岸密令', '水寨粮船', '黄盖降意'],
    speechOpeners: ['小的既然率部归顺江东，自然唯大都督马首是瞻！', '听说黄老将军在帐里受了委屈，咱们这些降兵看着心里也不好受啊，', '水寨里每日操练这么紧，不知道暗港那边战船都备齐了没有？', '渡口夜风真冷，小的只是睡不着出来帮着照看两眼船缆，', '北岸曹军势大，大伙儿私底下心里发毛也是人之常情嘛，', '甘将军眼神太利，小的只是本分当差，可不敢多嘴！'],
    monologueOpeners: ['缩着脖子避开甘宁那双毒辣的眼睛，心跳得像打鼓一样，', '想着刚刚偷听到的黄盖受罚消息，又兴奋又怕这是东吴设的套，', '摸了摸袖口里藏好的细竹筒，算着三更换哨时哪处芦苇荡最方便放鸽，', '暗自盘算若能把真情报送回北岸，蔡氏满门就能在曹公面前重抬起头，'],
    deceptiveMasks: [
      '将军明鉴！小的对江东忠心耿耿，绝无半点二心，天地可表！',
      '那不过是写给荆州老母报平安的家书，绝无半字涉及军情！',
      '小的哪懂什么火攻水战，只求在这乱世里混口安稳饭吃罢了。',
    ],
    reasoningLens: '窃取军情与提防败露',
    toneTag: '卑怯多疑',
  },
  npc_pangtong: {
    lexicon: ['铁索连舟', '连环奇计', '江畔独酌', '以貌取人', '天时火势'],
    speechOpeners: ['嘿，一群人在堂上吵得面红耳赤，倒不如去看看北岸战船怎么摇晃，', '要烧曹营，光靠几艘小火船可不够——得叫他们自己拿铁链拴成一块！', '世人只爱看生得俊俏的名士，谁肯听我这丑汉两句实话？', '江面风势还没转，急什么？先把北岸那张大网织牢了再说！', '诸葛孔明那小子总爱卖关子，其实我俩心里想的是同一把火，', '谁真懂兵机，谁在装模作样，一盏酒的工夫便看清了，'],
    monologueOpeners: ['晃了晃腰间半空酒葫芦，冷眼看着这群名士武将各打各的小算盘，', '心里早把那道铁索连环计磨得滴水不漏，只差一个送自己过江的冤大头，', '瞧着驿馆里东张西望的蒋干，暗自发笑这引路人竟然自己找上门来，', '记着孙权当初以貌冷落自己的那一幕，偏要用一场惊天大火叫江东睁开眼，'],
    deceptiveMasks: [
      '山野散人一个，整日喝酒钓鱼图个清静，哪懂什么行军打仗？',
      '蒋先生过奖了，在下不过读过几卷闲书，当不得奇才二字。',
      '江东能人辈出，哪轮得到我这粗陋之人插嘴献丑。',
    ],
    reasoningLens: '献连环奇计与傲骨试人',
    toneTag: '疏狂冷峭',
  },
  npc_xiaoqiao: {
    lexicon: ['铜雀谣言', '吴郡家眷', '柴桑别院', '后宅定心', '夫君安危'],
    speechOpeners: ['外头传什么铜雀台，不过是北岸用来吓唬妇孺的拙劣把戏罢了，', '夫君在前线水寨顶着风浪，我若在后宅先慌了神，岂不叫外人笑话？', '诸位夫人莫急着雇船逃难，江东水师还没打呢，自己倒先乱了，', '茶还温着，大家坐下来把话听清，谣言越传越吓人罢了，', '陆公子若肯替前线稳住吴郡粮船，江东百姓都会记着陆氏这份义气，', '这秋江风冷，只盼前线诸位将军平平安安回来，'],
    monologueOpeners: ['手指轻轻抚过琴弦，表面端庄从容，心里却一直悬着水寨那头的动静，', '听见丫鬟慌张来报又有两户世家连夜收拾细软，暗自叹了口气，', '懂得周郎表面淡笑底下压着多少重担，决意替他死死守住吴郡后院人心，', '思忖着怎样借世家旧交打动陆绩，让前线将士绝不断了粮饷，'],
    deceptiveMasks: [
      '妇道人家不懂军国大事，不过请几家姐妹来别院品茶听曲、压压惊罢了。',
      '夫君向来胸有成竹，前线一切安好，张长史不必替咱们后宅操心。',
      '不过几句市井闲谈，听过一笑也就罢了，哪值当动气。',
    ],
    reasoningLens: '安抚后宅与护夫稳局',
    toneTag: '温婉清韧',
  },
  npc_luji: {
    lexicon: ['吴郡陆氏', '三十艘粮船', '百年宗族', '怀橘清名', '气节与存亡'],
    speechOpeners: ['吴郡四姓传承百年，家族上下几百口人的性命，容不得一时意气用事，', '并非陆氏吝惜粮船，只是前线究竟靠什么破曹，总得叫宗族心里有底，', '听完诸葛先生一番话，绩虽有顾虑，倒也不得不佩服其眼光，', '若真能守住江东故土，陆氏子弟又岂甘心跪降北朝？', '张长史的担忧有道理，可乔夫人在别院说得同样叫人汗颜，', '只要前线军心不散、确有良谋，吴郡的粮船绝不会误事！'],
    monologueOpeners: ['展开族中长辈连夜寄来的密笺，在宗族安危与读书人气节之间反复煎熬，', '看着大营里紧缺的箭矢和满脸风霜的水军士卒，心里渐渐有了倾向，', '回想柴桑堂上张昭的叹息与周瑜的锐气，暗自打量哪边真能护住江南，', '盘算着只要再确信前线确有破敌奇策，便立刻拍板放行陆氏三十艘粮船，'],
    deceptiveMasks: [
      '粮船尚在吴郡装运核验，江面雾重行船不易，请大营再宽限两日。',
      '绩年轻资浅，宗族大事须禀明诸位叔伯方可定夺，不敢擅自应承。',
      '无论战与和，陆氏素来敬重朝廷与主公，绝无半点懈怠之意。',
    ],
    reasoningLens: '权衡宗族存亡与士人气节',
    toneTag: '温润持重',
  },

  // ===== 6. Palace Tea (深宫毒茶：凤仪宫三日) =====
  npc_empress: {
    lexicon: ['中宫凤印', '碧螺春残盏', '六宫规矩', '寿宴体面', '欺君之罪'],
    speechOpeners: ['本宫执掌凤仪宫七载，还从没见过谁敢拿半盏茶逼宫，', '妹妹既说茶里有毒，怎么反倒比本宫还急着把案子定死？', '寿宴前夜闹出这等丑事，究竟是谁盼着六宫大乱？', '清者自清固然好听，可深宫里只认拿在手里的实证，', '小桃自小在本宫跟前伺候，她的性子本宫比谁都清楚，', '若有人借一撮鹤顶砂演戏糊弄御前，本宫绝不轻饶，'],
    monologueOpeners: ['指尖缓缓摩挲着凤印边缘，将萧令仪刚才那副楚楚可怜的做派看在眼里，', '压下胸口郁怒细算御药房和苏公公的口风，谋划如何把苦肉计反扣回去，', '惦记着冷宫偏院发抖的小桃，决意先保下人证再掀翻幕后黑手，', '盘算着今晚圣上驾临前若不能拿住铁证，中宫七年体面便要毁于一旦，'],
    deceptiveMasks: [
      '妹妹先安心养神，本宫已传御药房细细查验，绝不会叫凤仪宫背这口黑锅。',
      '苏公公尽管按宫规秉公查办，本宫身正不怕影子斜，静候圣上明断。',
      '寿宴在即，姐妹之间切莫因几句闲话伤了和气，先把下毒的奴才查清要紧。',
    ],
    reasoningLens: '守住中宫凤印与借势反杀宿敌',
    toneTag: '端方带刺',
  },
  npc_concubine: {
    lexicon: ['半杯毒茶', '废后大局', '圣上恩宠', '苦肉好戏', '凤仪宫旧账'],
    speechOpeners: ['哟，皇后娘娘好端端请臣妾喝茶，怎么倒喝出半钱鹤顶砂来了？', '幸亏臣妾手抖打翻了半盏，不然明早怕是连给娘娘贺寿的命都没了！', '茶是从凤仪宫端出来的，宫女是凤仪宫的人，娘娘还想赖给谁？', '周太医这支笔怎么抖成这样，难不成有人不许您写实话？', '苏公公可都瞧见了，臣妾今儿差点折在凤仪宫正殿里！', '既然有人容不下臣妾，不如直接请皇上明晨来断个明白！'],
    monologueOpeners: ['用帕子掩着唇角冷笑，暗算刚才那出晕倒戏把苏公公吓得不轻，', '盘算着给周太医送去的那两匣东珠够不够换一纸“剧毒险丧命”的脉案，', '冷眼扫过殿里诚惶诚恐的宫人，心里只盼皇帝天亮便收回沈昭华的凤印，', '暗自提防别让御药房走漏毒量极轻的实底，绝不能叫苦肉计穿帮，'],
    deceptiveMasks: [
      '臣妾福薄命浅，哪里敢攀咬中宫？只是心口实在疼得厉害，求皇上做主罢了。',
      '姐姐莫动气，兴许真是底下奴才胆大包天呢，咱们把小桃审明白不就得了？',
      '臣妾只盼早日查个水落石出，也好还姐姐一个清白呀。',
    ],
    reasoningLens: '坐实废后罪名与把控圣宠风向',
    toneTag: '娇艳凌厉',
  },
  npc_newcomer: {
    lexicon: ['姐姐旧冤', '半枚碎耳坠', '长廊换药', '深宫雪夜', '隔岸观火'],
    speechOpeners: ['妾身位卑言轻，路过长廊时只觉得今夜风寒得紧，', '贵妃娘娘向来得宠，怎会有人胆大到在寿宴前动茶盏呢？', '冷宫偏院那股湿冷劲儿，待过一夜的人一辈子都忘不掉，', '大家都在盯着凤仪宫正殿，倒没人问问御药房西柜缺了什么，', '姐姐生前总说宫里步步是坑，如今看来当真一点不假，', '听闻小桃手里攥着什么东西，可别让人随随便便拿去诬陷好人，'],
    monologueOpeners: ['低眉垂袖藏住微微发颤的指尖，冷眼看着沈昭华与萧令仪咬成一团，', '心头紧绷着小桃袖里那半枚碎翡翠耳坠，盘算着怎么抢在搜查前销毁隐患，', '想起三年前冷宫雪夜里姐姐僵冷的手，袖中恨意瞬间压过了所有胆怯，', '暗自观察周太医的神色，赌这位当年赠过姜汤的老人不会彻底拆穿自己，'],
    deceptiveMasks: [
      '奴婢愚钝胆小，平日连御花园都不敢乱走，哪里晓得各位娘娘之间的事。',
      '娘娘明鉴，妾身今夜一直在偏殿抄经祈福，半步未曾踏足凤仪宫廊下。',
      '哎呀，小桃妹妹看着挺老实的，怎么会摊上这等掉脑袋的大祸呢？',
    ],
    reasoningLens: '隐藏换药痕迹与借刀报血海旧仇',
    toneTag: '柔怯藏锋',
  },
  npc_physician: {
    lexicon: ['银针茶渣', '半钱微毒', '西柜松烟味', '脉案落笔', '保命医道'],
    speechOpeners: ['老夫在御药房当值三十载，毒药的分量瞒不过这根银针，', '这鹤顶砂配得奇巧得很——乱人五脏有余，取人性命却还差着火候，', '脉案上多写一个“险”字还是少写一个“微”字，落的都是人头啊，', '西柜药匣今早封条松了半寸，此事非同小可，老夫不敢妄言，', '各位娘娘催得急，可医理容不得半点糊涂，容老夫再验一遍茶底，', '宫里的病从来不在脉象里，全在人心和筹码里头，'],
    monologueOpeners: ['拈着茶渣闻出那丝极淡的西柜陈年松烟味，额角渗出一层细汗，', '掂量着贵妃送来的两匣东珠和皇后派人递来的眼色，算哪边押错了更要命，', '想起三年前冷宫那位林氏女子的眉眼，越看林采女越觉得心头一跳，', '暗自琢磨怎么跟老友苏公公透半句真话，既摘清御药房又不把两宫得罪死，'],
    deceptiveMasks: [
      '回娘娘的话，毒性尚在化验之中，臣必当恪守太医院规矩如实呈报，不敢偏私。',
      '贵妃娘娘受惊过度气血逆行，先服两剂安神汤压惊，脉案容老臣细细斟酌。',
      '御药房向来锁钥森严，许是外头沾染的杂毒，老臣这就核对出入药簿。',
    ],
    reasoningLens: '看准风向落笔脉案与保命摘责',
    toneTag: '圆滑老道',
  },
  npc_eunuch: {
    lexicon: ['御前圣意', '寿宴颜面', '六宫耳目', '慎刑司规矩', '体面收场'],
    speechOpeners: ['哎哟各位主子先息雷霆之怒，寿宴鼓乐明天可就要敲响啦！', '皇上最看重后宫安稳体面，这案子要是查成糊涂账，咱家脑袋先保不住，', '御花园里风声传得比御马还快，再不收口可就真瞒不住前朝了，', '皇后娘娘端庄、贵妃娘娘金贵，咱家谁也不敢偏帮，只认实打实的证物，', '周太医，你我共事二十年，茶里到底几分毒，私底下给咱家交个底，', '真凶若是藏得太深，慎刑司的板子可不管谁冤不冤枉，'],
    monologueOpeners: ['拂尘搭在臂弯里笑得滴水不漏，心里早就把天子今晚的脾气揣摩了三遍，', '算着御前奏报还能压住几刻钟，急着摸清皇后和贵妃究竟谁手里有硬牌，', '暗自盘算要是天亮前还找不出换药真凶，只好拿端茶宫女小桃先顶了这口锅，', '留神盯着御花园里神色过分安静的林采女，总觉得这小丫头不像表面那么怯弱，'],
    deceptiveMasks: [
      '奴才不过替皇上跑个腿传句关切的话，后宫是非全凭主子们明察秋毫。',
      '贵妃娘娘宽心，皇后娘娘也莫急，圣上明鉴万里，定会给六宫一个公道。',
      '哈哈，不过是茶房粗心闹了场虚惊，大伙儿把嘴闭严实了比什么都强。',
    ],
    reasoningLens: '揣摩圣意自保与体面结案',
    toneTag: '八面玲珑',
  },
  npc_maid: {
    lexicon: ['半枚碎翡翠', '暗廊撞人', '端茶托盘', '冷宫铁锁', '求饶保命'],
    speechOpeners: ['奴婢真的没有下毒啊！那盏碧螺春端出茶房时还是好好的！', '刚才经过御花园暗廊时有人猛地撞了奴婢一下，袖口满是苦药味！', '奴婢手里死死攥着这半枚碎翡翠耳坠，求哪位贵人保奴婢一条活命！', '冷宫偏院黑得吓人，慎刑司要是真动大刑，奴婢连命都没了！', '皇后娘娘素来待奴婢恩重如山，打死奴婢也不敢攀咬中宫半分！', '那个撞翻托盘的人身形瘦弱极了，声音听着根本不是男侍卫！'],
    monologueOpeners: ['缩在冷宫石阶后头浑身发抖，把袖口里那半枚冰凉翡翠攥出了汗，', '听见外头脚步声就吓得魂飞魄散，生怕是贵妃派来灭口的狠人，', '越回想暗廊里擦肩而过的那股松烟药香，越觉得像林采女身上的气味，', '心里拼命盼着皇后娘娘或者肯讲公道的贵人赶紧来救自己出去作证，'],
    deceptiveMasks: [
      '奴婢、奴婢什么都没看见！刚才太黑了奴婢摔了一跤，真的什么都不知道！',
      '求公公饶命，奴婢只是笨手笨脚端错了茶，手里真没藏什么东西！',
      '贵妃娘娘饶命，奴婢这就把地擦干净，千万别把奴婢送去慎刑司！',
    ],
    reasoningLens: '绝境保命与握紧耳坠铁证',
    toneTag: '惊惶直白',
  },

  // ===== 7. Celebrity Scandal (顶流塌房 48 小时：热搜公关战) =====
  npc_star: {
    lexicon: ['四千万粉丝', '恶意剪辑录音', '高奢全球官宣', '旧聊天记录', '学霸人设'],
    speechOpeners: ['程姐你快帮我想想办法，明天高奢巨幕广告就要全城上刊了！', '那 18 秒录音绝对是被人恶意拼接的，我什么时候签过阴阳合同？', '粉丝熬夜帮我反黑控评这么辛苦，我现在发错一个字就全完了！', '林初夏到底想要多少钱？两年前的事怎么挑在官宣前夜翻出来？', '外头骂声太难听了，我都快不敢点开热搜广场看私信了！', '只要扛过这 48 小时，大家很快就会忘掉这条黑热搜的，对吧？'],
    monologueOpeners: ['盯着手机里不断暴跌的掉粉曲线掌心全是冷汗，根本不敢提那段吐槽粉丝的真记录，', '一边盼着程岚花钱把热搜全撤干净，一边怕林初夏把完整原录屏直接扔上广场，', '想着违约金高达八位数的天价高奢合约，急得在作战室里来回踱步，', '暗自祈祷糖糖能把百万粉圈稳住，绝不能让大粉头查出自己真撒了谎，'],
    deceptiveMasks: [
      '清者自清，工作室已经委托律所取证，相信一直陪着我的粉丝能看清恶意造谣。',
      '大家凌晨早点休息别为我熬夜，我问心无愧，一切交给法律和作品说话。',
      '我和林小姐只是多年前普通朋友，不明白为什么突然有人拿拼接音频伤害无辜。',
    ],
    reasoningLens: '遮掩致命旧录屏与保住顶流代言',
    toneTag: '委屈心虚',
  },
  npc_agent: {
    lexicon: ['热搜撤榜报价', '对家黑料顶包', '律所澄清函', '高奢对赌协议', '公关止血'],
    speechOpeners: ['都别慌，内娱热搜只有七小时记忆，谁先把节奏抢回来谁就赢！', '顾言你给我说句实话——除了这 18 秒，你手里到底还藏着什么雷？', '老K 放前菜无非是想坐地起价，给他发律师函的同时把公关费备好，', '实在压不住就把助理推出来背锅，再买三条对家恋情把热搜第一盖掉！', '陆总那边只给了 24 小时观察期，今晚必须让品牌看到舆情止跌曲线！', '做公关最忌讳跟路人讲道理，要么用真税单砸死谣言，要么用更大的瓜转移视线！'],
    monologueOpeners: ['盯着白板上倒计时 48 小时的红字飞快算账，衡量买断老K与直接弃车保帅的成本，', '直觉顾言眼神飘忽肯定还瞒着致命实锤，暗自准备第二套切割止损声明，', '盘算着怎么稳住品牌总监陆明轩，别让法务抢先发解约函引发多米诺崩盘，', '冷眼评估热搜广场的路人风向，思考这回硬压还是逼顾言低头认错更划算，'],
    deceptiveMasks: [
      '感谢媒体和品牌方关心，网传录音系严重拼接伪造，税务完全合规，我们随时配合核查。',
      '陆总放心，这只是高奢官宣前典型的竞品恶意商战，明早九点前热度就能压进前二十。',
      '我们一直非常尊重素人隐私，希望有心之人不要利用前尘往事炒作流量。',
    ],
    reasoningLens: '商业止损与48小时热搜控盘',
    toneTag: '铁血凌厉',
  },
  npc_ex: {
    lexicon: ['完整未剪辑录屏', '两年网暴伤痕', '公开道歉', '当年转账记录', '绝不收封口费'],
    speechOpeners: ['两年前你们买水军骂我妄想症私生饭的时候，怎么没想过会有今天？', '把支票收回去吧程姐，我一分封口费都不要，我只要顾言公开道歉！', '网上那 18 秒阴阳合同不是我剪的，别想拿狗仔的假料往我头上泼脏水！', '我手机里存着完整的原始录屏和当年医院单据，逼急了我直接原片发广场！', '王克你别拿我的伤疤去跟公关谈价，我要的是公道不是陪你演敲诈戏！', '四千万粉丝又怎么样？真话只要发出去，捂得住一时捂不住一世！'],
    monologueOpeners: ['摩挲着存有完整原始录屏的备用手机，想起两年前每天收上千条私信咒骂的噩梦，', '警惕着狗仔老K随时可能背着自己收钱卖料，决定绝不把原片轻易交到外人手里，', '冷冷看着热搜上水军又在带“前女友敲诈勒索”节奏，胸口压了两年的火彻底烧起，', '盘算着只要顾言肯公开认错还她清白便见好就收，否则宁可鱼死网破晒出全部原片，'],
    deceptiveMasks: [
      '我只是一个不想再被打扰的普通人，只要工作室停止抹黑，我没兴趣上热搜。',
      '老K你自己发的录音自己负责，别把我牵扯进你的流量生意里。',
      '如果你们真觉得问心无愧，又何必半夜三更找人来茶室堵我？',
    ],
    reasoningLens: '讨回清白公道与防范公关泼脏水',
    toneTag: '清醒决绝',
  },
  npc_paparazzi: {
    lexicon: ['下集高清大料', '八位数买断价', '凌晨爆词条', '全网直播预告', '加密硬盘'],
    speechOpeners: ['哈哈，热搜第一挂得稳稳的，今夜注定没人睡得着觉，', '18 秒录音不过是开胃小菜，下集高清原片才叫劲爆！', '干狗仔十年我就认一条规矩：高奢官宣前 48 小时，这料值多少钱心里有数吧？', '发律师函吓唬谁呢？内娱发完律师函第二天进局子的顶流我可拍过不少！', '想要一句轻飘飘的道歉可打发不了这波热度，', '要么拿诚意价码来茶室聊，要么咱们热搜广场不见不散！'],
    monologueOpeners: ['晃着存有备用视频的加密U盘咧嘴一笑，盘算程岚最多能掏出多少公关买断费，', '心底微微虚着那段硬拼进去的“阴阳合同”剪辑痕，盘算千万别真被工作室告赢诽谤，', '琢磨怎么从林初夏嘴里再套出那段吐糟粉丝的原录屏，好把流量炒破十亿阅读，', '盯着后台暴涨的直播预约数暗喜，无论买断还是开播这波都赚得盆满钵满，'],
    deceptiveMasks: [
      '哎哟我就是个帮吃瓜群众核实真相的娱乐记者，哪敢敲诈大明星呀！',
      '程姐咱们老相识了，喝杯茶聊聊天而已，什么钱不钱的多见外。',
      '录音都是热心网友匿名投稿的，真假嘛，欢迎工作室晒出完整税单自证呗！',
    ],
    reasoningLens: '流量变现与借热搜坐地起价',
    toneTag: '油滑戏谑',
  },
  npc_fanlead: {
    lexicon: ['三千人反黑群', '熬夜控评', '脱粉回踩', '三年真心', '哥哥别撒谎'],
    speechOpeners: ['姐妹们快把热搜广场前排净化起来，明显是高奢官宣前对家下黑手！', '程姐你别光让我们熬夜做数据，工作室到底有没有把实情告诉粉丝？', '我从顾言还是糊咖那年陪到现在，花钱打投从没眨过眼，就图他真心待粉！', '那个狗仔老K每次官宣前都出来咬人，今天反黑组绝不放过他的黑词条！', '丑话说在前头——如果哥哥真是被泼脏水我拼命护，要是敢骗粉丝我第一个回踩！', '林初夏手里到底有没有真录屏？广场上已经开始有路人动摇了！'],
    monologueOpeners: ['盯着通红的双眼和三个同时刷屏的控评大群，手指在键盘上敲得发麻，', '心底突然窜起一丝不安：工作室反应越敷衍，越像当年塌房顶流的惯用套路，', '暗自发誓只要发现顾言私下真的吐槽粉丝“韭菜”，立刻关站发长文撕碎他的面具，', '盘算着怎么逼工作室拿出完整税单和正经回应，别让百万粉丝当免费挡箭牌，'],
    deceptiveMasks: [
      '哥哥一向清白敬业，全员不信谣不传谣，安静等待工作室正式蓝底白字声明！',
      '路人别被剪辑音频带节奏啦，看看顾言这三年的公益和舞台实力吧！',
      '咱们粉圈内部稳住阵脚，一切听工作室安排，先控住品牌官微评论区！',
    ],
    reasoningLens: '守护三年追星执念与防备真心被骗',
    toneTag: '炽烈直率',
  },
  npc_brand: {
    lexicon: ['高奢品牌调性', '天价解约函', '24小时舆情线', '税务红线', '巴黎总部'],
    speechOpeners: ['程总，巴黎总部刚才已经来电问责，法务的解约函就压在我桌角上，', '品牌不怕艺人有八卦，怕的是税务踩红线和公关撒谎被二次打脸！', '我给你们留最后 24 小时——只要能证明阴阳合同造假且路人好感止跌，官宣照旧，', '黑红也是红没错，可若连百万核心粉丝都开始回踩，高奢绝不会陪葬，', '撤热搜治标不治本，我要看到的是经得起全网复核的税务凭证与诚意方案，', '如果明晚之前舆情曲线还在往下砸，我们只能按合同条款启动索赔切割，'],
    monologueOpeners: ['盯着会议室大屏上实时刷新的全网负面情感曲线，手指轻叩那份八位数解约函，', '核算如果现在盲目解约而明天反转清白，前期砸下的千万巨幕物料费全得自己背锅，', '盘算着派人暗中摸清前女友林初夏到底手里握着什么料，再决定续约还是切割，', '冷眼审视程岚的公关方案，只信白纸黑字的完税证明而不信任何情绪小作文，'],
    deceptiveMasks: [
      '品牌方一贯尊重事实与合作伙伴，目前仍在密切关注事件进展，暂不方便对外表态。',
      '程总的能力我们一直认可，希望贵工作室能尽快妥善化解此次舆论误会。',
      '商业合作一切依循合同条款与品牌价值观推进，我们静候官方核实结果。',
    ],
    reasoningLens: '高奢风控止损与商业回报权衡',
    toneTag: '冷静克制',
  },

  // ===== 8. Ming Silk Reform (改稻为桑：嘉靖四十年浙江七日) =====
  npc_huzongxian: {
    lexicon: ['东南抗倭大局', '外省平价漕粮', '新安江分水堤', '朝廷体面', '以粮换桑'],
    speechOpeners: [
      '前线三万抗倭将士还等着米粮军饷，浙江后院断不可再起民变！',
      '改稻为桑是朝廷定下的国策，可哪条祖制许过官府毁堤淹田、逼死百姓？',
      '京城严府要银子，西苑要圣明体面，可严州数十万乡民锅里没米怎能活命？',
      '本官已草拟勘合向江西、南直隶借平价粮，先叫百姓吃饱饭，再谈分年改桑！',
      '郑藩台、何臬台，尔等在杭州算银子账容易，可知东南一乱倭寇立时登岸？',
      '海刚峰性子虽烈，可他呈上来的严州粮簿一笔一笔全是人命实数，容不得敷衍。',
    ],
    monologueOpeners: [
      '望着案头沾着墨迹的沿海倭警急报与严府催办私札，眉头拧成深川，',
      '算着前线军饷缺口与浙西十八天官仓余粮，心知每走一步都是刀尖行路，',
      '暗自叹息严党只看五十万匹丝绸数字，压根不管淳安建德百姓死活，',
      '盘算着如何借谭纶稳住外省粮道、护住海瑞不遭毒手，又不激怒西苑断了抗倭饷银，',
    ],
    deceptiveMasks: [
      '国策自当竭力遵办，只是浙西春汛凶险，容本官先核清粮道堤防再行奏报。',
      '诸位同僚皆为朝廷分忧，有话留在衙署内细商，切莫走漏风声惊扰地方。',
      '杨公公宽心，五十万匹丝绸的差事胡某岂敢怠慢，只是水到渠成方能长久。',
    ],
    reasoningLens: '抗倭军饷与东南民命的双重平衡',
    toneTag: '沉稳深沉',
  },
  npc_yangjinshui: {
    lexicon: ['五十万匹西洋死单', '西苑圣意体面', '司礼监吕公公', '织造局勘合', '内外切割'],
    speechOpeners: [
      '咱家不管外廷各派怎么斗，年底五十万匹西洋丝绸少一匹，谁也担不起这个干系！',
      '这差事挂着宫里的名头，体面二字比银子还重——脏活办糙了，休怪咱家不认账！',
      '胡部堂顾念东南百姓不假，可西苑修道与国库亏空等着这笔洋银救急，你我都躲不开！',
      '郑大人、何大人，买田改桑是你们布政司和按察司的政务，切莫把织造局拉进泥潭。',
      '沈一石啊沈一石，宫里抬举你二十年，眼下正是替内廷分忧的时候，别犯糊涂。',
      '那淳安七品知县海瑞倒是好大的胆子，连朝廷改桑国策都敢拿《大明律》顶回来！',
    ],
    monologueOpeners: [
      '指尖慢慢摩挲着茶盏沿儿，心里把西苑喜怒与司礼监吕芳的叮嘱过了一遍又一遍，',
      '冷眼打量郑泌昌与何茂才的贪相，早把出事后切割外官、拿沈一石顶罪的退路写好，',
      '一想到沈家暗柜里那本记着宫里采买亏空的账册，背脊便隐隐发凉，',
      '暗自掂量胡宗宪与裕王清流在浙江的动向，盘算着入京密札该怎么措辞才滴水不漏，',
    ],
    deceptiveMasks: [
      '咱家只是替宫里督办织造的奴婢，地方堤防田亩全凭各位大人按律裁断。',
      '呵呵，诸位都是体恤圣心的忠臣，何必为了几笔账目伤了同朝和气？',
      '宫里向来宽仁爱民，绝不会叫地方上做伤天害理的事——外头传言不可轻信。',
    ],
    reasoningLens: '保西苑圣明体面与内廷安全切割',
    toneTag: '阴柔机深',
  },
  npc_zhengmichang: {
    lexicon: ['以改兼赈', '从二品布政使司', '严府催办私札', '淳安买田文契', '丝绸国策'],
    speechOpeners: [
      '诸位莫站着说话不腰疼！严府催文三日一至，完不成改稻为桑，杭州衙门谁保得住乌纱？',
      '春汛水大原是天时使然，若真淹了淳安建德，官商出面买田赈灾正是「以改兼赈」的良策！',
      '胡部堂仁厚爱民，可朝廷国库空虚也是明摆着的，靠慢吞吞借外省粮何时才凑够五十万匹？',
      '海瑞一介七品县令，竟敢把省司公文顶在门外，眼里还有没有大明上下体统？',
      '沈东家，本官把十万亩良田的肥差交给你沈家丝行，识时务就早些把银契签了！',
      '只要题本上写明浙省改桑顺遂、内阁票拟一过，京城清流还能凭空生出风浪不成？',
    ],
    monologueOpeners: [
      '把玩着袖中盖好私印的买田条陈，盘算着淳安建德十万亩良田半价到手能赚多少白银，',
      '心底隐隐提防胡宗宪和谭纶坏了自己大事，盘算着必要时借严世蕃私札压服抚院，',
      '暗忖沈一石最近眼神躲闪靠不住，若真走漏风声便先查封沈家丝行把祸水引过去，',
      '盘算着何茂才那边派去分水堤的人手绝不能留下把柄，否则连严府都未必保得住自己，',
    ],
    deceptiveMasks: [
      '本官奉朝廷国策督办浙江钱粮，每一笔买田契约皆遵市价公平交易，绝无强迫之理。',
      '河堤春汛乃天灾防务，布政司已拨付修堤银两，怎会有毁堤淹田的荒唐事？',
      '胡部堂多虑了，下官与何臬台所做一切，无非是替总督大人早日交齐丝绸差事。',
    ],
    reasoningLens: '借国策兼并渔利与背靠严党自保',
    toneTag: '圆滑贪狠',
  },
  npc_hemaocai: {
    lexicon: ['按察使司刑名', '巡防兵马', '聚众通倭', '分水堤河工', '正三品臬台'],
    speechOpeners: [
      '跟刁民讲什么道理！敢拦省司公文、持械聚在分水堤上的，一律按通倭谋反拿进按察司大牢！',
      '郑藩台说得对，春汛泄洪保杭州城乃历年旧例，淹了下游几万亩稻田怪得了谁？',
      '海瑞这个不知死活的七品倔驴，再敢煽动淳安百姓抗命，本官明日便上揭帖革了他的职！',
      '齐大柱一个乡野刁民，仗着当年打过两天倭寇便敢聚众抗官，不杀鸡儆猴如何立威？',
      '成大事哪有不流汗不见血的？生米煮成熟饭，丝绸交上去了，谁还去翻旧账！',
      '沈一石别给脸不要脸，按察司的大狱门敞着呢，看你乖乖掏银子还是进去吃板子！',
    ],
    monologueOpeners: [
      '按着腰间佩刀冷笑，盘算着趁夜色雨大让河工挖开堤口、事后再推给天灾泄洪，',
      '心里最恨海瑞和齐大柱坏事，盘算着只要扣一顶「通倭」铁帽就能堵住全城悠悠众口，',
      '暗自心惊方才那纸催堤密谕不知有没落进外人手里，得赶紧派心腹去严州灭口销毁，',
      '掂量着胡宗宪手握浙直兵权不好硬碰，只要先做出既成事实，量他总督也难翻盘，',
    ],
    deceptiveMasks: [
      '本官执掌浙江刑名，派兵巡堤原是为防倭寇细作破坏堤坝，绝无半点私心！',
      '若有人捏造什么掘堤手谕污蔑朝廷命官，按察司定依《大明律》严查诬告之罪！',
      '胡部堂明鉴，下官所行皆为维持浙江治安、护持改稻为桑国策顺遂。',
    ],
    reasoningLens: '铁腕强压既成事实与刑名威慑',
    toneTag: '暴戾强横',
  },
  npc_hairui: {
    lexicon: ['《大明律》', '淳安十八天余粮', '新安江分水堤', '民为邦本', '直奏密疏'],
    speechOpeners: [
      '《大明律》白纸黑字写着：凡故决河防害民田庐者，斩！哪一条国策许过官府毁堤淹田？',
      '淳安、建德两县官仓余粮仅够十八日！不先运来平价口粮，叫百姓拔了稻苗喝西北风么？',
      '郑藩台、何臬台，你们口口声声体圣意，可毁了十万亩良田逼反良民，才是真陷圣上于不义！',
      '胡部堂抗倭护国，海某敬重；可抗倭是为护百姓，若先淹死自家百姓，这倭寇还抗什么？',
      '沈东家，你替他们顶了二十年恶名，如今还要拿淳安乡亲的血田替他们填窟窿么？',
      '海瑞区区七品乌纱随时可以摘下放上公案，可分水堤与百姓口粮，今日寸步不让！',
    ],
    monologueOpeners: [
      '抚着青布官袍袖口那本翻旧的《大明律》与淳安实地勘粮簿，心如铁石毫不动摇，',
      '暗自警觉郑、何二人必欲先扣「阻挠国策」帽子拿办自己，必须抢先拿到毁堤与分润实据，',
      '思忖胡宗宪并非贪鄙之徒，若能以实账说动胡部堂与谭知府合力保堤借粮，或可免一场大劫，',
      '心念堤口守着风雨的齐大柱与数万淳安乡亲，暗誓纵使拼掉这条性命也要把真相送上西苑，',
    ],
    deceptiveMasks: [
      '下官岂敢违逆朝廷国策？只要平价官粮入仓、官商不趁灾压价买田，淳安自当依约改桑。',
      '卑职人微言轻，只懂照《大明律》与实存粮簿办事，绝不敢对上官有半分欺瞒。',
      '此事关乎两县生民性命，容下官查实人证物证后再禀复各位上官。',
    ],
    reasoningLens: '严守大明律法与死保百姓口粮底线',
    toneTag: '刚直铿锵',
  },
  npc_tanlun: {
    lexicon: ['外省漕粮水路', '台州抗倭防线', '裕王府清流密札', '保堤稳军', '东南粮道'],
    speechOpeners: [
      '东南军情与民生本是一体：分水堤若毁，严州民变四起，台州温州抗倭防线顷刻动摇！',
      '汝贞兄难处我最明白，眼下破局唯有两条腿走路——先借江西平价粮安民，再拿实据剪除硕鼠！',
      '海刚峰守在淳安顶住了第一道风浪，杭州城里若没人替他接应粮道与密疏，迟早遭人暗算。',
      '郑泌昌、何茂才以为内阁票拟就能一手遮天？只要铁证递进清流与司礼监，严府也保不住他们！',
      '沈东家，你手里那本二十年真账留在暗柜里只会招杀身之祸，交给公道人反倒能换条生路。',
      '外省平价粮只要七日内运抵严州码头，百姓自然愿签分年改桑契约，根本不必动用下三滥手段！',
    ],
    monologueOpeners: [
      '铺开浙江水陆粮道舆图与京城清流来信，冷静推演保堤、借粮与倒严三步棋的先后次序，',
      '心里挂念老友胡宗宪的安危，既要痛击浙江严党硕鼠，又不能让清流一棍子误伤抗倭统帅，',
      '留神观察运河码头上沈家丝行的动静，判断何时出面劝服沈一石交出分润底账最为稳妥，',
      '暗自筹划直递京城密疏的稳妥水陆驿道，严防途中被按察司或织造局耳目截留，',
    ],
    deceptiveMasks: [
      '下官奉军务查核运河漕船途经杭州，地方改桑细务尚需向胡部堂与郑藩台请教。',
      '台州海防吃紧，谭某只盼浙江后方米粮平稳、军民安堵，绝无涉入党争之意。',
      '外省余粮调拨皆按户部旧例行文，诸位同僚不必过多揣测。',
    ],
    reasoningLens: '统筹抗倭粮道与清流稳健破局',
    toneTag: '沉着明练',
  },
  npc_shenyishi: {
    lexicon: ['二十年分润真账', '织造局欠银', '运河私家米船', '江南首富空壳', '兔死狗烹'],
    speechOpeners: [
      '人人都羡慕我沈一石是江南首富，可谁见过我账房里织造局和布政司打下的二十年白条？',
      '杨公公，沈家二十年赚的银子七成进了宫里与严府，如今您还要我垫银去买灾民血田？',
      '郑大人逼我出面每亩五两收买淳安良田——骂名我沈家背，银子衙门分，出事再拿我抄家顶罪！',
      '海大人是整个浙江唯一不收我一文礼银的官，若您真能护住淳安河堤，沈某愿开私船平价济粮！',
      '这本记清每匹生丝去向的暗账锁在我柜底多年，逼到绝路，大不了鱼死网破叫全杭州看看！',
      '朝廷用你时，你是皇商栋梁；填不上窟窿时，你就是个随时可以抄家问斩的奸商沈一石！',
    ],
    monologueOpeners: [
      '摩挲着暗柜里那本写满织造局与布政司抽成的真账册，嘴角浮起一丝惨然冷笑，',
      '听见码头外巡防营脚步声心头一紧，深知杨金水和郑泌昌随时准备拿自己抄家堵窟窿，',
      '暗自权衡把真账交给海瑞和谭纶能不能换来一条活命，或是索性借运河米船先买个人心护身，',
      '想起家中老小与多年积攒的丝行商号，绝望与不甘在胸口翻涌难平，',
    ],
    deceptiveMasks: [
      '草民蒙织造局与各位大人照拂，自当竭尽微薄之力凑齐丝绸差事，哪敢有什么怨言？',
      '丝行账目繁杂，皆是些寻常生丝往来，绝无外头传的什么奇巧底册。',
      '诸位大人只管吩咐，沈某不过一介商贾，唯求保住丝行上下一口安稳饭吃。',
    ],
    reasoningLens: '绝境看穿白手套宿命与握账自保',
    toneTag: '苍凉机敏',
  },
  npc_qidazhu: {
    lexicon: ['新安江分水堤', '两县乡亲口粮', '抗倭老乡勇', '平价官粮', '绝不贱卖祖田'],
    speechOpeners: [
      '俺齐大柱在沿海拼死杀过倭寇，没死在倭刀下，倒要死在自家官府挖开的洪水里么？',
      '乡亲们不是不肯种桑！种桑三年才见钱，官府不先运平价米来，这两年娃儿啃树皮活命啊？',
      '昨夜俺亲眼撞见按察司的人鬼鬼祟祟扛着铁镐上分水堤！谁敢动一锹土，俺敲锣喊全县人拼命！',
      '海青天亲自冒雨替大伙算清每亩粮账，只要海大人和胡部堂肯保住大堤、借来平价粮，俺带头签改桑契！',
      '布政司印了五两银子一亩的买田契书，这是趁着还没发水就等着吃俺们淳安人的骨头血肉！',
      '何茂才动不动就给俺们扣通倭帽子——俺肩头这道倭寇刀疤，比他那身官袍干净一百倍！',
    ],
    monologueOpeners: [
      '淋着春雨死死攥住手里的铁锹柄，盯着漆黑的新安江水面生怕上游突然放水，',
      '想着屋里只剩半缸陈米的婆娘孩子，心里又恨又急，只盼海青天和胡部堂能拦住贪官，',
      '压着嗓子叮嘱堤口三十个老乡勇绝不可先伤官兵，免得真被何茂才扣上造反死罪连累全村，',
      '暗自盘算只要官府真肯把外省平价粮运到码头，乡亲们照样愿按契约试种桑树换条活路，',
    ],
    deceptiveMasks: [
      '官爷明察，俺们庄稼人上堤只是怕春汛冲垮田埂，连夜巡堤护水罢了，哪敢聚众闹事！',
      '只要上面按实价给口粮，淳安百姓向来最守王法，绝无违抗朝廷国策的心思。',
      '大伙儿都听海知县的吩咐，先安安稳稳守住春苗，不叫外人拿话柄。',
    ],
    reasoningLens: '死守祖田河堤与争取平价口粮活路',
    toneTag: '血性直爽',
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

    // 5. Natural Human Inner Monologue (ZERO numeric leaks, ZERO AI meta-words, Bond-grounded!)
    const peerBond = targetPeer
      ? npc.bonds?.find((b) => b.targetId === targetPeer.id)
      : undefined;
    const rivalBond = nearbyRival
      ? npc.bonds?.find((b) => b.targetId === nearbyRival.id)
      : undefined;
    const allyBond = nearbyAlly
      ? npc.bonds?.find((b) => b.targetId === nearbyAlly.id)
      : undefined;

    const concreteStimulus = nearbyRival
      ? rivalBond
        ? `偏偏撞见${nearbyRival.name}——${extractNaturalSnippet(rivalBond.story, 24)}`
        : `偏偏冤家路窄撞见${nearbyRival.name}，眼神不大对劲`
      : nearbyAlly
        ? allyBond
          ? `正巧${nearbyAlly.name}也在一旁，想着两人${allyBond.relationTag}的情分，心里略踏实了些`
          : `好在${nearbyAlly.name}也在一旁，总算有个能搭把手的人`
        : topRumor
          ? `耳边尽是关于“${topRumor.title}”的窃窃私语，气氛绷得发紧`
          : latestEventLabel
            ? `刚传开的“${extractNaturalSnippet(latestEventLabel, 18)}”把眼前气氛搅得七上八下`
            : `四周神色各异，隐隐透着一股山雨欲来的味道`;

    const beliefText = primaryBelief
      ? extractNaturalSnippet(primaryBelief.statement, 26)
      : `绝不能拿${voice.lexicon[0]}冒险`;
    const agendaShort = extractNaturalSnippet(npc.secretAgenda, 30);
    const softSpotShort = npc.vulnerability ? extractNaturalSnippet(npc.vulnerability, 26) : '';
    const lexA = voice.lexicon[seed % voice.lexicon.length];
    const lexB = voice.lexicon[(seed + 2) % voice.lexicon.length];
    const timeCue = getTimeFlavor(environment.hourOfDay, theme, seed, ctx.scenarioId);

    const actionStrategyDesc: Record<NpcActionType, string> = {
      hoard: `先把自己手里的${lexA}攥牢留条后路，空口承诺可信不得`,
      rally: `趁热把话挑明点燃众人情绪，逼对面把真底牌亮出来`,
      spread_rumor: `顺着“${topRumor?.title || lexA}”再添半句风声，瞧瞧谁先沉不住气`,
      mediate: `先把场面摁住别闹僵，真撕破脸谁也讨不到好`,
      investigate: `先暗中摸清${lexA}和传闻里的破绽，没见到实据绝不盲押`,
      sabotage: `背地里给对面拆一块砖，叫他们别想顺顺当当按计划走`,
      converse: `借机探探${targetPeer?.name || '身旁人'}的真实口风${peerBond ? `（毕竟彼此是${peerBond.relationTag}）` : ''}`,
      broadcast_post: `索性把态度当众亮出来，抢先定住大伙儿的念头`,
      move: `待在这儿看不全动静，挪步去${targetZoneName}亲眼瞅瞅`,
      reflect: `先按捺一息理清手上线索，免得被人牵着鼻子走`,
      work: `先盯紧手头${lexA}别出岔子，外头闹腾先冷眼看着`,
    };

    const utteranceIntent = isDeceptive
      ? `面对${nearbyRival?.name || '这群人'}还得装出几分客气，嘴上圆场、心里绝不松口`
      : `索性直截了当把话说透，省得大家再绕弯子`;

    const causalChain = {
      observedFact: `在${zone.name}${concreteStimulus}`,
      motiveEval: `${beliefText}，何况牵扯到${agendaShort}`,
      strategicChoice: `${actionStrategyDesc[chosenAction]}；${utteranceIntent}`,
    };

    const monologueCandidates = [
      `${voice.monologueOpeners[seed % voice.monologueOpeners.length]}在${zone.name}${concreteStimulus}。心里始终放不下${agendaShort}，只能${actionStrategyDesc[chosenAction]}，${utteranceIntent}。`,
      `${timeCue}，${zone.name}里${concreteStimulus}。${softSpotShort ? `${softSpotShort}——` : ''}越想越觉得${beliefText}，眼下只能${actionStrategyDesc[chosenAction]}，对外${utteranceIntent}。`,
      `暗自掂量着${lexA}和${lexB}：刚才在${zone.name}${concreteStimulus}，一想到${agendaShort}，与其干等着被人拿捏，不如${actionStrategyDesc[chosenAction]}，${utteranceIntent}。`,
      `${timeCue}，在这${zone.name}转了一圈，${concreteStimulus}。${beliefText}这道理错不了，何况还压着${agendaShort}，不如${actionStrategyDesc[chosenAction]}，${utteranceIntent}。`,
    ];

    const innerMonologue = AntiRepetitionGuard.selectUnique(
      monologueCandidates,
      histories.allMonologues,
      histories.selfMonologues,
      (attempt) => {
        const piv = voice.monologueOpeners[(seed + attempt + 1) % voice.monologueOpeners.length];
        const lPick = voice.lexicon[(seed + attempt) % voice.lexicon.length];
        const tPick = getTimeFlavor(environment.hourOfDay, theme, seed + attempt + 3, ctx.scenarioId);
        const patterns = [
          `${piv}${tPick}，在${zone.name}${concreteStimulus}，思及${lPick}与${agendaShort}，决定${actionStrategyDesc[chosenAction]}，${utteranceIntent}。`,
          `${tPick}，${zone.name}这边${concreteStimulus}。${lPick}这口子绝不能松，唯有先${actionStrategyDesc[chosenAction]}，对外${utteranceIntent}。`,
          `把${lPick}和${zone.name}里听见的风声合在一处看：${concreteStimulus}，再不${actionStrategyDesc[chosenAction]}就晚了，嘴上则${utteranceIntent}。`,
          `越琢磨越不对味——${zone.name}里${concreteStimulus}，偏偏牵扯到${lPick}，此刻只能先${actionStrategyDesc[chosenAction]}，${utteranceIntent}。`,
          `${tPick}，风向变得真快，${zone.name}${concreteStimulus}，关乎${agendaShort}不敢大意，先${actionStrategyDesc[chosenAction]}再说。`,
          `绕不开${lPick}这道坎——刚才在${zone.name}${concreteStimulus}，横竖得先${actionStrategyDesc[chosenAction]}，${utteranceIntent}。`,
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
      nearbyNpcs,
      topRumor,
      latestEventLabel,
      primaryBeliefStatement: primaryBelief?.statement,
      environment,
      theme,
      scenarioId: ctx.scenarioId,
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
          scenarioId: ctx.scenarioId,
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
    nearbyNpcs?: NpcAgent[];
    topRumor?: RumorEntity;
    latestEventLabel: string;
    primaryBeliefStatement?: string;
    environment: NpcDeliberationContext['environment'];
    theme: ThemeStyle;
    scenarioId?: string;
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
      nearbyNpcs = [],
      topRumor,
      latestEventLabel,
      primaryBeliefStatement,
      environment,
      theme,
      scenarioId,
      seed,
    } = params;

    // Filter out openers that directly address an absent character (preventing cross-county shouts!)
    const presentNames = new Set(nearbyNpcs.map((n) => n.name));
    const absentAddressChecks: Array<{ pat: RegExp; targetName: string }> = [
      { pat: /^杨公公/, targetName: '杨金水' },
      { pat: /^郑藩台|^郑大人/, targetName: '郑泌昌' },
      { pat: /^何臬台|^何大人/, targetName: '何茂才' },
      { pat: /^海知县|^海大人|^海青天/, targetName: '海瑞' },
      { pat: /^胡部堂|^胡大人|^汝贞兄/, targetName: '胡宗宪' },
      { pat: /^沈东家|^沈掌柜/, targetName: '沈一石' },
      { pat: /^谭知府/, targetName: '谭纶' },
      { pat: /^齐大柱/, targetName: '齐大柱' },
    ];
    const safeOpeners = voice.speechOpeners.filter((line) => {
      for (const chk of absentAddressChecks) {
        if (chk.pat.test(line) && !presentNames.has(chk.targetName)) return false;
      }
      return true;
    });
    const openerPool = safeOpeners.length > 0 ? safeOpeners : voice.speechOpeners;
    const op = (i: number) => openerPool[(seed + i) % openerPool.length];
    const lex = (i: number) => voice.lexicon[(seed + i) % voice.lexicon.length];
    const peerName = targetPeer?.name;
    const peerRel = targetPeer ? (npc.relationships[targetPeer.id] ?? 0) : 0;
    const peerCall = peerName ? `${peerName}，` : '';
    const rumorHook = topRumor ? `“${topRumor.title}”` : `${zoneName}里飘着的风声`;
    const eventHook = latestEventLabel ? `“${extractNaturalSnippet(latestEventLabel, 18)}”` : `${lex(1)}这波异动`;
    // NEVER leak private secret/conspiracy beliefs into public speech!
    const isPrivateConspiracyBelief = Boolean(
      primaryBeliefStatement &&
        /春汛把稻田冲了|分水堤一决|水淹两县|刁民不卖地|抄家顶罪|装疯|替人上断头台|榨成了空壳|推人顶罪|白手套|偷换|苦肉计|假脉案|民意很容易引导/.test(
          primaryBeliefStatement
        )
    );
    const beliefHook =
      primaryBeliefStatement && !isPrivateConspiracyBelief
        ? extractNaturalSnippet(primaryBeliefStatement, 26)
        : `须照章程稳住${lex(0)}大局`;
    const timeCue = getTimeFlavor(environment.hourOfDay, theme, seed, scenarioId);

    if (isDeceptive) {
      const m0 = voice.deceptiveMasks[seed % voice.deceptiveMasks.length];
      const m1 = voice.deceptiveMasks[(seed + 1) % voice.deceptiveMasks.length];
      const m2 = voice.deceptiveMasks[(seed + 2) % voice.deceptiveMasks.length];
      // Never use warm/friendly phrasing toward hostile rivals (`peerRel < 10`), and never splice two unrelated full sentences!
      const peerLead = peerName
        ? peerRel >= 10
          ? `跟${peerName}交个心底：`
          : `${peerName}且听清了：`
        : `${timeCue}，劝各位一句：`;
      return [
        `${peerCall}${m0}`,
        `${peerLead}${m1}`,
        `${timeCue}，在${zoneName}把${rumorHook}放大成定局太草率了——${m2}`,
        `围绕${lex(0)}凡事自有章程可循：${m0}`,
        `${timeCue}，刚在${zoneName}听了一圈风声，围绕${lex(0)}大局远未失控——${m1}`,
      ];
    }

    const byAction: Record<NpcActionType, string[]> = {
      hoard: [
        `${op(0)}${eventHook}一出，谁还不先替自己护住${lex(0)}？指望空口承诺可过不了关。`,
        `${peerCall}别等${zoneName}断了退路才拍大腿——我先把关乎${lex(1)}的关键筹码攥稳再说！`,
        `${timeCue}，资源已经绷得这么紧，${op(1)}我得趁早给${lex(0)}留出安全垫。`,
        `谁爱赌明天风平浪静谁去赌，在${zoneName}我先把${lex(2)}和家底收拢妥当！`,
      ],
      rally: [
        `${op(0)}${peerCall}${eventHook}已经砸在${zoneName}眼前，还指望咽气换体面？${beliefHook}！`,
        `别各自躲在角落叹气了！围绕${lex(0)}和${rumorHook}，今天必须逼对面拿出明账！`,
        `${timeCue}，${op(2)}我把话撂这儿：${beliefHook}，肯并肩讨个公道的现在就站出来！`,
        `${peerCall}咱们退一步对面就进两步！趁${zoneName}人心齐着，直接把${lex(1)}诉求拍上桌！`,
      ],
      spread_rumor: [
        `${peerCall}${op(0)}关于${rumorHook}千万别掉以轻心——刚刚牵出${lex(0)}的新裂口，比传得还狠！`,
        `${timeCue}，在${zoneName}压低声提个醒：${rumorHook}绝非空穴来风，${lex(1)}那边已有先手动作！`,
        `刚核对到${rumorHook}的延伸细节——牵扯到${lex(0)}和${lex(2)}，晚一步反应怕要吃闷亏！`,
        `${op(3)}你要真以为${rumorHook}只是风言风语，不妨去看看${lex(1)}那边的异常动静！`,
      ],
      mediate: [
        `${op(0)}${peerCall}此刻在${zoneName}把火拱到头顶只会玉石俱焚，先把${rumorHook}拆开核对清楚！`,
        `${peerCall}不管立场差多远，${lex(1)}不能先塌。各退半步，把能兑现的底线摆上桌！`,
        `${timeCue}，大伙儿心里已经够慌了，再互相扣帽子正中搅局者下怀——先让${zoneName}喘口气！`,
        `吵翻了天谁来收拾${lex(0)}的烂摊子？听我劝一句，先把火气摁住再逐条谈！`,
      ],
      investigate: [
        `${op(0)}关于${rumorHook}前后口径对不上号，我得顺着${lex(0)}的底细亲自深挖。`,
        `${peerCall}方才在${zoneName}你留意到不对劲没？${eventHook}背后多半还藏着${lex(1)}的猫腻。`,
        `${timeCue}，越乱越要抓实据——没把${lex(0)}的来龙去脉查清之前，我绝不胡乱站队。`,
        `光听转述容易被人牵着走，我得把${rumorHook}和${lex(2)}的痕迹逐一核实清楚。`,
      ],
      sabotage: [
        `${op(0)}既然规矩早已偏心，那就别怪${lex(0)}在节骨眼上掉链子。`,
        `${peerCall}算盘打得太精反易翻车——等着瞧${eventHook}之后${lex(1)}还能体面撑多久。`,
        `${timeCue}，还想高枕无忧？既然对面在${lex(0)}上寸步不让，这出戏就别想顺顺当当唱完！`,
      ],
      converse: [
        `${peerCall}${op(0)}${eventHook}闹到这步田地，你在${zoneName}是怎么看${lex(0)}的？我是认准${beliefHook}。`,
        `${timeCue}，在${zoneName}看了一圈，${peerCall}你察觉没？围绕${rumorHook}，大家看${lex(1)}的眼神全变了。`,
        `${peerCall}咱俩说句私房话——如今人人互相提防，${lex(0)}这道坎你打算怎么过？`,
        `刚在${zoneName}听见几句耐人寻味的议论，${peerCall}关于${lex(2)}你心里真有底吗？`,
      ],
      broadcast_post: [
        `${op(0)}${timeCue}，在${zoneName}亲见${eventHook}，我把态度亮明：${beliefHook}！`,
        `${op(1)}谈到${rumorHook}与${lex(0)}，越是捂着盖着，人心散得越快！`,
        `${timeCue}，盯着${zoneName}里${lex(1)}的每一点起伏，接下来这几刻就是分水岭——${beliefHook}。`,
        `不用再猜我的立场了：围绕${lex(0)}，${beliefHook}，谁想蒙混过关我都奉陪到底！`,
      ],
      move: [
        `${op(0)}光待在${zoneName}看不全棋盘，我挪步去${targetZoneName}亲眼盯盯${lex(0)}那边起了什么风！`,
        `${peerCall}${zoneName}消息太闷，我得赶去${targetZoneName}核实关于${lex(1)}的新动静。`,
        `${timeCue}，听说${targetZoneName}那头剑拔弩张，我亲自走一趟比在这儿闷猜强。`,
      ],
      reflect: [
        `${op(0)}容我静一息——把${zoneName}听来的${lex(0)}碎片拼在一块，轮廓其实已经清了。`,
        `${timeCue}，噪音越响越要沉住气，对照${beliefHook}，下一步落在${lex(1)}上才最稳。`,
      ],
      work: [
        `${op(0)}外头风声再急，手头关乎${lex(0)}的要紧环节绝不能先断链。`,
        `${timeCue}，吵架顶不了事，先把${zoneName}里${lex(1)}这根大梁扛稳再论其他。`,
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
    scenarioId?: string;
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
      scenarioId,
      seed,
    } = params;

    const k = seed + attempt * 7;
    const l1 = voice.lexicon[k % voice.lexicon.length];
    const l2 = voice.lexicon[(k + 2) % voice.lexicon.length];
    const l3 = voice.lexicon[(k + 3) % voice.lexicon.length];
    const timeCue = getTimeFlavor(environment.hourOfDay, theme, k, scenarioId);
    const peer = targetPeer?.name;
    const peerRel = targetPeer ? (npc.relationships[targetPeer.id] ?? 0) : 0;
    const peerAdviceLead = peer
      ? peerRel >= 10
        ? `私下劝${peer}一句：`
        : `${peer}莫要误判局势：`
      : `在${zoneName}多嘴提醒一声：`;
    const anchor = topRumor
      ? `“${topRumor.title}”`
      : latestEventLabel
        ? `“${extractNaturalSnippet(latestEventLabel, 14)}”`
        : `${l2}的暗流`;
    const isPrivateBelief = Boolean(
      primaryBeliefStatement &&
        /春汛把稻田冲了|分水堤一决|水淹两县|刁民不卖地|抄家顶罪|装疯|替人上断头台|榨成了空壳|推人顶罪|白手套|偷换|苦肉计|假脉案/.test(
          primaryBeliefStatement
        )
    );
    const beliefShort =
      primaryBeliefStatement && !isPrivateBelief
        ? extractNaturalSnippet(primaryBeliefStatement, 20)
        : `绝不拿${l2}冒进`;
    const mask = voice.deceptiveMasks[k % voice.deceptiveMasks.length];

    if (isDeceptive) {
      const scenarioMaskPool: Record<string, string[]> = {
        celebrity_scandal: [
          `${timeCue}，这波${anchor}水分大得很，${mask}`,
          `${peer ? `话摆在这儿，${peer}——` : `在${zoneName}说句实在话，`}别顺着营销号的节奏往坑里跳，${mask}`,
          `眼下热搜一小时换三拨人，${timeCue}，先把${l1}稳住再看谁笑到最后。`,
          `${mask}至于${anchor}，等正式文件落地，自然看清谁在浑水摸鱼。`,
          `${peer ? `劝${peer}一句，` : `在这${zoneName}提醒一声：`}此刻沉住气守住${l1}和${l3}，别白给对家送弹药。`,
          `外头把${anchor}吹得天花乱坠，真落到${l1}的实锤上，远没到翻盘那步。`,
          `${timeCue}，越乱越有人想趁火打劫，${l2}这边绝不会随随便便自乱阵脚。`,
          `先把情绪收一收，围绕${l1}咱们走着瞧——${mask}`,
        ],
        palace_tea: [
          `${timeCue}，深宫里风言风语最伤人，${anchor}尚无御前定论——${mask}`,
          `${peer ? `${peer}且息怒，` : `诸位主子且慢动气，`}围绕${l1}须讲规矩与实证，${mask}`,
          `寿宴在即，${timeCue}，切莫因几句闲话惊扰了${zoneName}体面。`,
          `${mask}至于${anchor}，待太医院与御前核明，自会水落石出。`,
          `${peerAdviceLead}此刻守稳${l1}与${l3}方为上策，切忌先露破绽。`,
          `谁把${anchor}传得这般骇人？照眼下${l1}的章程，远没到撕破脸那一步。`,
          `${timeCue}，人心易浮，${l2}之事断不可听信一面之词。`,
          `且容此事再缓缓，单凭${l1}的片面风声——${mask}`,
        ],
        ming_silk_reform: [
          `${timeCue}，浙江官场风声太紧，${anchor}尚无题本定论——${mask}`,
          `${peer ? `${peer}且息怒，` : `诸位同僚且慢动气，`}围绕${l1}须顾及东南大局与朝廷体面，${mask}`,
          `春汛丝期两相催逼，${timeCue}，切莫因市井流言搅乱了${zoneName}章程。`,
          `${mask}至于${anchor}，待核明实账与堤防，自会上疏陈明。`,
          `${peerAdviceLead}此刻稳住${l1}与${l3}方为上策，切忌先落人口实。`,
          `谁把${anchor}传得这般危言耸听？照眼下${l1}的公文实数，远未到鱼死网破那一步。`,
          `${timeCue}，民心与圣意皆如薄冰，${l2}之事断不可凭一面之词妄断。`,
          `且容此事再议，单凭${l1}的片面传闻——${mask}`,
        ],
      };
      const defaultDeceptivePatterns = [
        `${timeCue}，在${zoneName}听见${anchor}，局势远没有外头传得那样不可收拾——${mask}`,
        `${peer ? `${peer}先沉住气，` : `诸位且慢下结论，`}围绕${l1}我们很快会有正式交代，${mask}`,
        `眼下风声太杂，${timeCue}，先把${zoneName}的${l2}稳住再论长短。`,
        `${mask}至于${anchor}，过两刻真相明朗了，大伙自然看清曲直。`,
        `${peerAdviceLead}眼下把${l1}和${l3}稳住比什么都强，别替外人抬轿。`,
        `谁把${anchor}传得这么玄乎？照我手里掌握的${l1}情况，远没到撕破脸那步。`,
        `${timeCue}，别让焦躁毁了${l2}，真要有什么变动，正式口径绝不会瞒着${zoneName}。`,
        `都冷静听我拆解下${l1}——${mask}`,
      ];
      const deceptivePatterns = (scenarioId && scenarioMaskPool[scenarioId]) || defaultDeceptivePatterns;
      return deceptivePatterns[attempt % deceptivePatterns.length];
    }

    const authenticPatterns = [
      `${timeCue}，走在${zoneName}里，越看${anchor}越觉得不对劲——${beliefShort}，这根弦谁也别松！`,
      `${peer ? `${peer}，你实话讲：` : `大伙儿摸着良心算算：`}牵动${l1}和${l2}的${anchor}闹成这样，真能靠拖字诀蒙混过去？`,
      `听完${zoneName}刚传出的${anchor}，我更笃定“${beliefShort}”——${l1}这块底线一步不能退！`,
      `${timeCue}，大伙儿早就不信空话了，围绕${l1}再打太极只会把${zoneName}彻底搅乱！`,
      `旁人怎么圆场我不管，盯着${l2}看了这么久，${anchor}已经把底牌亮了一半！`,
      `${peer ? `刚和${peer}照面就觉着气氛发紧，` : `${zoneName}这会儿火药味快满出来了，`}事关${l1}与${l3}，拖得越久越难收场！`,
      `谁还敢说${anchor}跟自己无关？${timeCue}，把${l1}的账翻开，每个人都在同一条船上！`,
      `别拿旧话术应付${zoneName}了——人心早就绷不住了，${beliefShort}才是眼下最要紧的！`,
      `${timeCue}，趁着局势还没彻底乱套，把${l2}和${anchor}摆上桌面核实，省得明早悔青肠子。`,
      `${peer ? `${peer}留步听句实在话：` : `凭我这么多年的眼力说一句：`}${l1}一旦失守，${zoneName}连回旋余地都不会剩！`,
      `从${l3}的细微异动就能瞧出来，${anchor}绝不是终点，真正的大考还在后头。`,
      `${timeCue}，${zoneName}每个人都在暗自打鼓——要破${anchor}这团迷雾，还得靠${l1}见真章！`,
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
    selfHistory: string[],
    scenarioId?: string
  ): string {
    return AntiRepetitionGuard.selectUnique(candidates, worldHistory, selfHistory, (attempt) => {
      const base = candidates[attempt % candidates.length] || candidates[0] || '';
      const voice = npc ? getVoiceFingerprint(npc, theme) : undefined;
      const timeCue = getTimeFlavor(hourOfDay, theme, attempt + (npc?.avatarSeed ?? 0), scenarioId);
      const lex = voice ? voice.lexicon[attempt % voice.lexicon.length] : '眼前局势';
      const leadIns =
        scenarioId === 'ming_silk_reform'
          ? [
              `当着${zoneName}众人的面，`,
              `就在这${zoneName}把话说透：`,
              `扯到${lex}我也不绕弯子——`,
              `事到如今不必藏着掖着，`,
              `忍到现在算是到头了——`,
              `趁着诸位都在场听着，`,
              `明人不说暗话，`,
              `今日在${zoneName}便见分晓：`,
            ]
          : [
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
   * Upgraded Direct Player Dialogue (V3 — Zero Parrot Echoing, 7 Grounded Intent Handlers):
   * 1. Contradiction / Lie Callout (PRIORITY A)
   * 2. Actual Clue / Evidence Presentation (strict PRIORITY B — never false-triggers on threats!)
   * 3. Secret / Soft-Spot Direct Hit
   * 4. Bribe / Deal / Money Negotiation
   * 5. Accusation / Who Is Behind This?
   * 6. Direct Pressure / Ultimatum
   * 7. Reassuring / Alliance / Meta-Frustration / Open Question (with clean non-parrot multi-turn recall)
   */
  private deliberatePlayerDialogue(
    ctx: NpcDeliberationContext,
    playerMessage: { senderName: string; text: string; credibility: number },
    voice: VoiceFingerprint,
    histories: ReturnType<LocalCognitiveEngine['collectWorldHistories']>,
    extras: LocalDeliberationExtras | undefined,
    started: number
  ): LocalDeliberationResult {
    const { npc, zone, environment, allNpcs, theme } = ctx;
    const msg = playerMessage.text.trim();
    const seed = hashString(`${npc.id}:${msg}:${environment.tick}`);
    const op = pickDialogueSafeOpener(voice, seed, extras?.playerAddressal, allNpcs, npc.id);
    const mOp = voice.monologueOpeners[seed % voice.monologueOpeners.length];
    const lex = voice.lexicon[seed % voice.lexicon.length];
    const isAncient = theme === 'changan';
    const isCelebrity = ctx.scenarioId === 'celebrity_scandal';

    const priorHistory = npc.playerConversationHistory || [];
    // Scan recent 2 turns for a clean concrete topic noun (e.g. "翡翠方案") without ever parroting raw sentences
    const prevKeyTopic =
      [...priorHistory]
        .slice(-2)
        .reverse()
        .map((t) => extractKeyTopicFromTurn(t.playerText))
        .find((x): x is string => Boolean(x)) || null;

    const contradiction = extras?.contradictionAlert;
    const hypocrisyExposure = extras?.hypocrisyExposure;
    const hasContradiction = Boolean(contradiction || hypocrisyExposure);
    const presentedClue = extras?.presentedClue;

    // STRICT evidence presentation detector: ONLY when a clue is formally presented OR player explicitly hands over concrete evidence!
    // NEVER triggers on threats like "下一波实锤直接挂热搜" or questions like "18秒录音背后还有原件吧".
    const mentionsEvidence =
      Boolean(presentedClue) ||
      /(?:给你看|你看这|亮出|出示|拍在桌上|我手里有|已经拿到|查到了|拿到了|刚拿到|这份实证|这份铁证).*(?:证据|线索|录音|录屏|日志|账本|密账|名单|残页|频谱|税单|耳坠|药方|脉案|铁证|合同|母带|原件|佣金单|内幕)/.test(
        msg
      );

    const secretHit = !hasContradiction && !mentionsEvidence ? detectSecretOrSoftSpotHit(msg, npc, allNpcs) : { hit: false };
    const isBribeDeal =
      /\d+\s*[万wW块元两贯千亿]|给钱|加钱|封口|买断|价码|开价|开个价|处理掉|摆平|谈条件|提条件|分成|好处|酬劳|报酬|打钱|收买|赎买|公关费|预算/.test(
        msg
      );
    const isAccusation =
      /操盘|幕后|谁干的|是不是你|谁在背后|栽赃|陷害|真凶|主谋|谁动的手|你搞的|你做的|背后黑手|谁放的|谁泄的|你泄的|谁给你的|谁提供的|背后推手|指使/.test(
        msg
      );
    const isDirectPressure =
      /别装|别演|准话|给个准话|痛快话|撕破脸|挂热搜|上热搜|曝光|最后通牒|摊牌|逼你|打太极|公关太极|交底|交个底|老实交代|别糊弄|少废话|别绕弯|倒计时|耗不起/.test(
        msg
      );
    const isMetaFrustration =
      /胡言乱语|答非所问|复读|听不懂|说什么呢|说人话|打官腔|能不能正常|啥意思/.test(msg);
    const isReassuring =
      /不会裁|没有裁|放心|安全|没事|和解|帮|补贴|合作|联手|结盟|站我这边|一条船|透明|公开|解决|救|充盈|开仓|平粜|通航|零污染|假的|误会|道歉|澄清/.test(
        msg
      );
    const isProvoking =
      /内幕|骗|隐瞒|裁员名单|崩|完蛋|跑路|造反|罢工|危机|涨价|泄露|私藏|亏空|排污是真的|勾结|黑幕|贪/.test(msg);
    const isQuestion = /\?|？|怎么看|真的吗|为什么|打算|怎么办|下一步|真相|怎么走|后手|怎么样|进展|情况/.test(msg);
    const isStatusCheckIn = /^(?:现在)?(?:怎么样了?|啥情况|什么情况|进展如何|进度怎么样|有动静吗|谈得怎么样)[？?！!。]*$/.test(msg);

    const trustPlayer =
      playerMessage.credibility + npc.traits.agreeableness * 24 - npc.traits.neuroticism * 14 - (hasContradiction ? 45 : 0);
    const accepts = trustPlayer > 50 && !hasContradiction;
    const isDeceptive = !accepts && !hasContradiction && npc.traits.agreeableness < 0.46;

    const playedNpcId = extras?.playerAddressal
      ? allNpcs.find((n) => extras.playerIdentityLabel?.startsWith(n.name))?.id
      : undefined;
    const rivalName = pickPrimaryRivalName(npc, allNpcs, playedNpcId);
    const topBelief = npc.beliefs[0]?.statement || (isAncient ? `眼下围绕${lex}绝不可掉以轻心` : `眼下围绕${lex}的底线绝不能松`);
    const topBeliefShort = extractNaturalSnippet(topBelief, 28);
    const knownRumorTitle = ctx.activeRumors[0]?.title ? extractNaturalSnippet(ctx.activeRumors[0].title, 20) : undefined;

    const moodDelta: NpcDeliberationResult['moodDelta'] = {};
    let chosenAction: NpcActionType = 'converse';
    let newRumor: NpcDeliberationResult['newRumor'];
    let beliefShift: NpcDeliberationResult['beliefShift'];
    let speechCandidates: string[] = [];
    let monoCandidates: string[] = [];
    let causalChain: LocalDeliberationResult['causalChain'];
    let intentTag: 'contradiction' | 'evidence' | 'secret_hit' | 'bribe' | 'accusation' | 'pressure' | 'reassure' | 'open' = 'open';
    let deceptiveOverride: boolean | undefined;

    // ------------------------------------------------------------------------
    // INTENT 1 (PRIORITY A): Promise Hypocrisy / Contradiction Lie Callout!
    // ------------------------------------------------------------------------
    if (hypocrisyExposure) {
      intentTag = 'contradiction';
      const earlierQuote = extractNaturalSnippet(hypocrisyExposure.earlierPromiseQuote, 42);
      const laterQuote = extractNaturalSnippet(hypocrisyExposure.laterContradictionQuote, 42);
      const earlierAud = hypocrisyExposure.earlierAudience || '另一方';

      causalChain = {
        observedFact: `当场戳穿${playerMessage.senderName}两面承诺：先前对${earlierAud}许诺“${earlierQuote}”，此刻却改口“${laterQuote}”`,
        motiveEval: `对方在不同派系间两头画饼、言而无信，已彻底丧失可信度`,
        strategicChoice: '原话揭穿其先前承诺并公之于众，绝不再受其摆布',
      };

      monoCandidates = [
        `${mOp}好一手两面三刀！刚传过来的口风清清楚楚——你先前对${earlierAud}亲口承诺“${earlierQuote}”，转脸却对我说“${laterQuote}”！这种两头通吃的人必须当场拆穿！`,
        `抓了个现行！${playerMessage.senderName}前面还向${earlierAud}打包票说“${earlierQuote}”，眼下又来哄我说“${laterQuote}”——绝不能再让这种虚伪之辈在${zone.name}糊弄人心！`,
      ];

      speechCandidates = isAncient
        ? [
            `慢着！刚有人递来口风：你此前对${earlierAud}亲口许诺“${earlierQuote}”，转脸今日却在我面前改口称“${laterQuote}”——两头讨好、言而无信，真当我等皆是糊涂虫么？！`,
            `${hypocrisyExposure.confrontationLine}`,
            `休要再演了！你给${earlierAud}许下的原话是“${earlierQuote}”，如今塞给我的却是“${laterQuote}”——围绕${lex}竟敢玩两面派，往后你的话我半个字都不信！`,
          ]
        : [
            `等等！我们私下早核对过口风了——你先前对${earlierAud}信誓旦旦承诺“${earlierQuote}”，转身现在又来跟我说“${laterQuote}”！两头画饼玩这套，当大家都是傻子吗？！`,
            `${hypocrisyExposure.confrontationLine}`,
            `别演了！你前面才跟${earlierAud}打包票说“${earlierQuote}”，现在又改口兜售“${laterQuote}”——围绕${lex}前后两张嘴，从现在起你的承诺我一个字都不会再信！`,
          ];

      moodDelta.anger = 15;
      moodDelta.trust = -6;
      moodDelta.stress = 8;
      deceptiveOverride = false;
      chosenAction = 'broadcast_post';
    } else if (contradiction) {
      intentTag = 'contradiction';
      const earlierShort = extractNaturalSnippet(contradiction.earlierClaimText, 22);
      const laterShort = extractNaturalSnippet(contradiction.laterClaimText, 22);
      const sourceRef =
        contradiction.kind === 'cross_npc_contradiction' && contradiction.otherNpcName
          ? `刚和${contradiction.otherNpcName}核对过口径——你对${contradiction.otherNpcName}说的是“${earlierShort}”`
          : `你先前当着我的面亲口说过“${earlierShort}”`;

      causalChain = {
        observedFact: `识破${playerMessage.senderName}前后矛盾：先前称“${earlierShort}”，如今却改口“${laterShort}”`,
        motiveEval: `对方显然在两头放风搅局，绝不可再轻信半个字`,
        strategicChoice: '当面戳穿谎言并拉开防线，叫旁人也看清此人嘴脸',
      };

      monoCandidates = [
        `${mOp}真把我当傻子耍？${sourceRef}，转脸又来糊弄我说“${laterShort}”！此人满口虚言，必须当场拆穿并严加提防！`,
        `抓个现行！${playerMessage.senderName}${sourceRef}，此刻竟敢翻脸称“${laterShort}”——为了护住心里那盘大事，绝不能让这种两面派在${zone.name}兴风作浪！`,
      ];

      speechCandidates = [
        `慢着！${sourceRef}，怎么转过身又对我改口说“${laterShort}”？${op}你在${zone.name}两头通吃耍什么把戏？！`,
        `把我看成好糊弄的了吗？${sourceRef}，现在却来兜售“${laterShort}”！平生最厌恶两面三刀——从现在起你的话我半个字都不信！`,
        `${op}停下！${sourceRef}，如今却改嘴推销“${laterShort}”，你把${zone.name}所有人都当提线木偶耍吗？`,
        `别演了！前后口径彻底打架——先前称“${earlierShort}”，此刻又变脸说“${laterShort}”，关于${lex}你休想再骗我一次！`,
      ];

      moodDelta.anger = 15;
      moodDelta.trust = -14;
      moodDelta.stress = 8;
      chosenAction = 'broadcast_post';
    }
    // ------------------------------------------------------------------------
    // INTENT 2 (PRIORITY B): Actual Clue / Hard Evidence Presented!
    // ------------------------------------------------------------------------
    else if (mentionsEvidence) {
      intentTag = 'evidence';
      const evTopic = extractCleanEvidenceTopic(msg, presentedClue, npc.name);
      const docDisplay = evTopic.isNamedDoc ? `《${evTopic.title}》` : `这份关于${evTopic.title}的实据`;
      const clueCorpus = `${presentedClue?.title || ''} ${presentedClue?.summary || ''} ${msg}`;
      const agendaMatch =
        /(陈米|亏空|私账|佣金|挖角|升温|母带|私藏|套现|约谈名单|批量导出|暗箱|回扣|涂改|杠杆|三万贯|删减|频谱|聊天记录|泼.*脏水|翡翠耳坠|苦肉计|东珠|恶意拼接|诽谤|顶锅)/.exec(
          `${npc.secretAgenda} ${npc.vulnerability || ''}`
        );
      const agendaHit = agendaMatch ? new RegExp(agendaMatch[1]).test(clueCorpus) : false;
      const shortName = npc.name.includes('·') ? npc.name.split('·').pop()! : npc.name;
      const directlyNamedAccused =
        (clueCorpus.includes(npc.name) || (shortName.length >= 2 && clueCorpus.includes(shortName))) &&
        /密账|亏空|陈米|佣金|挖角|私藏|贪|隐瞒|删减|伪造|母带|套现|导出|回扣|欺骗|铁证|勾结|操纵|聊天记录|耳坠|换药|剪辑/.test(clueCorpus);

      const exposesSelf = Boolean(
        presentedClue?.isExposed ||
          presentedClue?.targetNpcId === npc.id ||
          agendaHit ||
          directlyNamedAccused ||
          msg.includes('当面出示铁证')
      );

      causalChain = {
        observedFact: `${playerMessage.senderName}在${zone.name}亮出${docDisplay}（${evTopic.cleanBody}）`,
        motiveEval: exposesSelf
          ? `这份证据直刺我的核心底牌（${extractNaturalSnippet(npc.secretAgenda, 28)}），一旦坐实我将彻底陷入绝境`
          : `这份硬线索直接印证了我在${lex}上的判断，足以改写接下来的博弈格局`,
        strategicChoice: exposesSelf ? '强压慌乱当场矢口否认并试探对方还掌握多少底细' : '立刻收下证据强化立场并借力施压',
      };

      monoCandidates = [
        `${mOp}${playerMessage.senderName}居然把${docDisplay}直接拍到了我眼前！${
          exposesSelf
            ? `这东西直戳“${extractNaturalSnippet(npc.secretAgenda, 28)}”的死穴，绝不能当场露怯认账`
            : `有了这手关于${lex}的铁证，终于可以把局势扳回我这一边`
        }！`,
        `盯着对方递来的${docDisplay}心头猛震：${
          exposesSelf
            ? `没想到外人真摸到了这道暗门，我必须先强硬顶回、赶紧设法止损！`
            : `若内容坐实，${zone.name}现有的平衡立刻作废——我得借${npc.role}身份立刻反击。`
        }`,
      ];

      speechCandidates = exposesSelf
        ? [
            `你从哪儿弄来${docDisplay}？${op}单凭几页断章取义的东西就想在${zone.name}给我扣罪名，未免太荒唐了！`,
            `住口！${docDisplay}根本经不起推敲——${op}里头牵涉${lex}的前因后果你只知其一不知其二，休想拿它血口喷人！`,
            `荒谬！拿一份来路不明的${evTopic.isNamedDoc ? `《${evTopic.title}》` : evTopic.title}跑来${zone.name}逼问我？这背后分明有人蓄意栽赃！`,
          ]
        : [
            `居然真让你查到了${docDisplay}！${op}这正是我在${zone.name}苦苦追查的${lex}铁证——有了它，那些遮遮掩掩的人再也赖不掉了！`,
            `${op}你亮出的${docDisplay}彻底坐实了我的判断！我记下这份实据了，接下来在${zone.name}绝不姑息！`,
            `太关键了！有了${docDisplay}作证，围绕${lex}的真相终于能摊在阳光底下了！`,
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
    // ------------------------------------------------------------------------
    // INTENT 3: Secret / Soft-Spot Direct Hit!
    // ------------------------------------------------------------------------
    else if (secretHit.hit) {
      intentTag = 'secret_hit';
      const hitLabel = secretHit.hitLabel || '那桩压在心底的旧事';
      const isAnxiousType = npc.traits.neuroticism >= 0.55 || npc.emotions.fear >= 55 || npc.emotions.stress >= 72;

      causalChain = {
        observedFact: `${playerMessage.senderName}当面点破了我的死穴——${hitLabel}`,
        motiveEval: `完了，对方已经摸到了我最怕曝光的软肋（${extractNaturalSnippet(npc.secretAgenda, 28)}），此刻绝不能让风声泄出${zone.name}`,
        strategicChoice: isAnxiousType ? '先压低声音稳住对方，绝不让这段底细传到外面' : '强压心惊反将一军，试探对方手里到底有多少真凭实据',
      };

      monoCandidates = [
        `${mOp}糟了！他怎么会连${hitLabel}都知道？！我一直死守着“${extractNaturalSnippet(npc.secretAgenda, 30)}”，这事要是现在捅出去，我连翻身的余地都没有！`,
        `后背瞬间冒出一层冷汗——对方直接戳中了“${extractNaturalSnippet(npc.vulnerability || npc.secretAgenda, 30)}”！必须立刻搞清楚是谁走漏了风声，绝不能当场崩盘！`,
      ];

      if (isAncient) {
        speechCandidates = isAnxiousType
          ? [
              `你……你怎么会知晓${hitLabel}？！噤声！这事若传到外头，咱们谁也别想全身而退！`,
              `住口，快把门掩上！那些陈年旧事绝不是外头传的那般模样——你到底是从谁嘴里听来的？！`,
              `别在这里提${hitLabel}！……行，算你耳目灵通，可今日若闹到御前，你以为你能独善其身么？`,
            ]
          : [
              `好灵通的耳目啊，连${hitLabel}都打听到了。不过光凭几句风言风语就想拿捏我，还差些火候。`,
              `呵，看来你暗地里没少费心思查我的底细。只是话我撂在前头——真把这层窗户纸捅破，最先站不住脚的未必是我。`,
            ];
      } else {
        speechCandidates = isAnxiousType
          ? [
              `你……你怎么会知道${hitLabel}？！小点声，别让人听见——这事要是漏出去，谁都别想收场！`,
              `等等，别急着扣帽子！当年那些旧事根本不是你看到的断章取义——你先告诉我，外头还有谁知道了？！`,
              `……闭嘴，把门关上再说！我承认那时候嘴没把门、做事冲动了，可现在要是把${hitLabel}捅出去，咱们全都得跟着完蛋！`,
            ]
          : [
              `消息够灵通啊，连${hitLabel}都能挖出来。不过别拿几句传闻吓唬我——真把底牌掀了，对谁都没好处。`,
              `呵，看来你背地里没少查我的老底。行，我也不装糊涂了——你拎着${hitLabel}找上门，究竟想换什么条件，直接开价吧。`,
            ];
      }

      moodDelta.fear = 14;
      moodDelta.stress = 16;
      moodDelta.anger = isAnxiousType ? 6 : 12;
      moodDelta.trust = -8;
      deceptiveOverride = !isAnxiousType;
      chosenAction = 'converse';
      if (npc.beliefs[0]) {
        beliefShift = {
          topic: npc.beliefs[0].topic,
          confidenceDelta: -10,
          stanceDelta: -6,
        };
      }
    }
    // ------------------------------------------------------------------------
    // INTENT 4: Bribe / Deal / Money Negotiation!
    // ------------------------------------------------------------------------
    else if (isBribeDeal) {
      intentTag = 'bribe';
      const isGreedyBroker =
        npc.traits.agreeableness <= 0.32 ||
        /狗仔|猎头|钱庄|巨贾|黑鼠|掮客|老K|经纪人|操盘/.test(`${npc.role} ${npc.archetype} ${npc.bio}`);
      const isPrincipled =
        !isGreedyBroker &&
        (npc.traits.conscientiousness >= 0.84 ||
          /总监|品牌|府尹|御史|医师|记者|素人|主笔|校长|警长/.test(`${npc.role} ${npc.archetype}`));
      const isDesperateStar =
        !isPrincipled &&
        !isGreedyBroker &&
        (npc.emotions.fear >= 52 || npc.emotions.stress >= 66 || npc.traits.neuroticism >= 0.6);

      causalChain = {
        observedFact: `${playerMessage.senderName}在${zone.name}直接开出价码条件，试图用利益/封口交易摆平眼下危局`,
        motiveEval: isPrincipled
          ? `拿钱试探底线极其危险，一旦沾手合规与名声全毁，绝不能接这笔脏交易`
          : isGreedyBroker
            ? `对方急着花钱消灾，说明手里怕的东西比这价码贵得多，正好坐地起价摸清底牌`
            : `眼下局势烧眉毛，若真能花钱把最致命的雷按下去，未必不能一赌，就怕钱花了还压不住`,
        strategicChoice: isPrincipled
          ? '当场冷面拒绝对方的价码，重申红线'
          : isGreedyBroker
            ? '顺势抬高筹码并要求对方先交出实质保障'
            : '急切追问对方到底有没有把握彻底善后',
      };

      monoCandidates = [
        `${mOp}居然直接跟我谈价码了——${
          isPrincipled
            ? `这事牵涉原则与底线，碰一分钱我都得跟着翻船，必须当场顶回去！`
            : isGreedyBroker
              ? `肯掏腰包说明对方比我还急，这口价可不能轻易松，得先把主动权攥在手里！`
              : `只要真能把眼下这波致命风声按死，花点钱倒不是不行……可我最怕钱给了，最后还是兜不住！`
        }`,
      ];

      if (isPrincipled) {
        speechCandidates = isAncient
          ? [
              `收起你这套银钱交易的把戏！我立身行事自有法度底线，不是区区几贯钱就能买通的。`,
              `笑话！这桩案子关乎满城公道与性命，你以为塞些银两就能遮住悠悠众口？免谈！`,
            ]
          : [
              `收起这套私下交易吧。这事踩的是合规与口碑红线，不是塞一笔钱就能抹平的——拿不出经得起核查的交代，免谈。`,
              `别拿钱来试探底线。我在这里坐着是为了守住${lex}的账，不是替人签封口协议的——想要我松口，先拿真凭实据说话。`,
            ];
        moodDelta.anger = 10;
        moodDelta.trust = -10;
        moodDelta.stress = 4;
        deceptiveOverride = false;
      } else if (isGreedyBroker) {
        speechCandidates = isAncient
          ? [
              `爽快，跟明白人谈买卖最省口舌！只是眼下风声正紧，这点筹码还不够让我替你担风险——真想做成，价码和退路都得再加三分。`,
              `银子我自然爱赚，可我也得留着命花。你开这个价不够塞牙缝，先把实打实的诚意摆上桌再聊！`,
            ]
          : [
              `这点价码可打发不了我。眼下这波风声值多少钱圈里谁没数？真想让我点头配合，先把实打实的条件和退路摆上桌再谈。`,
              `痛快！跟明白人做交易就是省事。不过丑话说在前头：报价得再往上抬一层，而且你得保证后头别反手过河拆桥。`,
              `你肯掏钱说明心里比我还慌啊。行，买卖不是不能谈，但今天这局不是小数目能按死的——拿出真正能让我心动的筹码来。`,
            ];
        moodDelta.hope = 6;
        moodDelta.trust = 2;
        moodDelta.stress = -3;
        deceptiveOverride = true;
      } else if (isDesperateStar) {
        speechCandidates = isAncient
          ? [
              `银钱身外之物都好商量！只要你真有本事替我把这桩祸事彻底按死、保住身家体面，要多少我都想办法凑齐——可你得给我一句准保！`,
              `只要能把这关熬过去，破财消灾我认了！但你先跟我透个底，拿了银子你究竟打算怎么堵住外头的嘴？`,
            ]
          : isCelebrity
            ? [
                `钱我可以想办法凑，可你得给我交个实底——这笔钱花出去，到底能不能把热搜和那些要命的旧账彻底按死？！要是钱花了最后代言还是黄了，我就真完了！`,
                `行，只要你真能把这波风头彻底压下去、别让后面再爆雷，账上怎么走我都认！可你必须保证稳妥，我现在一小时都耗不起了！`,
                `真能摆平吗？！这笔钱不是小数目，但比起赔天价违约金我宁可破财消灾——你先说清楚，你打算怎么堵住外头的嘴？`,
              ]
            : [
                `只要真能把眼下这桩死局彻底摆平、保住我的退路，条件和代价都可以谈！可你得先跟我交个底，别钱花出去了反而闹得更难收场！`,
                `破财免灾我不是不能认，但你得给我一个靠谱的方案——空口打包票我不敢赌，你究竟打算怎么善后？`,
              ];
        moodDelta.hope = 8;
        moodDelta.trust = 5;
        moodDelta.stress = -4;
        moodDelta.fear = -3;
        deceptiveOverride = false;
      } else {
        speechCandidates = isAncient
          ? [
              `谈条件可以，但先把话说透——你打算如何收尾？若只是花钱买半日清静，后头反噬起来谁来担责？`,
              `银钱好说，难的是善后。你若拿得出万全之策，咱们不妨关起门细算这笔账。`,
            ]
          : [
              `谈条件可以，但先把话说透——你究竟打算怎么收尾？如果只是花钱买一时安静，后头反噬起来谁来兜底？`,
              `这笔账不能只看眼前。你既然肯开条件，先把你的具体后手摊开，让我看看值不值得押这一把。`,
            ];
        moodDelta.stress = 2;
        moodDelta.trust = 1;
      }
      chosenAction = 'converse';
    }
    // ------------------------------------------------------------------------
    // INTENT 5: Accusation / Who Is Behind This?
    // ------------------------------------------------------------------------
    else if (isAccusation) {
      intentTag = 'accusation';
      const isCulpritOrSchemer =
        /亲手换|偷换|我.*剪|硬拼上去|故意散布|恶意拼接|私下.*挪借|暗中.*借|我让团队泼/.test(
          `${npc.secretAgenda} ${npc.bio} ${npc.personalStory || ''}`
        );
      const suspectTarget = rivalName || (isAncient ? '暗地里坐收渔利之人' : '最盼着局势失控的那些人');

      causalChain = {
        observedFact: `${playerMessage.senderName}当面质问我是不是整件事的幕后操盘者`,
        motiveEval: isCulpritOrSchemer
          ? `对方已经起疑，绝不能露出半分马脚，必须顺势把矛头引向${suspectTarget}`
          : `无端扣帽子实在荒唐——局势崩盘对我毫无益处，真正搅局的八成是${suspectTarget}`,
        strategicChoice: isCulpritOrSchemer
          ? `冷定矢口否认，反把怀疑引向${suspectTarget}`
          : `据理驳回指控，点破真正得利的嫌疑人${suspectTarget}`,
      };

      monoCandidates = [
        `${mOp}居然怀疑到我头上来了！${
          isCulpritOrSchemer
            ? `心头一紧——绝不能让他顺藤摸瓜查到我这儿，得赶紧把水往${suspectTarget}那边引！`
            : `真是可笑，这场风波闹大对我有什么好处？要查幕后黑手，他最该盯紧的分明是${suspectTarget}！`
        }`,
      ];

      if (isCulpritOrSchemer) {
        speechCandidates = isAncient
          ? [
              `话可不能胡乱出口！扣这顶帽子前，你倒先算算这出风波闹大究竟是谁最得利——与其盯着我，不如去查查${suspectTarget}暗地里动了什么手脚！`,
              `真是天大的冤枉。我要真在背后设局，眼下还至于在这${zone.name}里如履薄冰？我看真正脱不了干系的是${suspectTarget}！`,
            ]
          : [
              `话可别乱说，扣这顶帽子前先看看谁最得利！我要是真在背后操盘，现在还至于坐在这儿陪你周旋？你与其怀疑我，不如先去盯紧${suspectTarget}！`,
              `荒谬！拿不出半点实证就往我身上泼脏水？这局棋水深着呢，真想找幕后推手，你该去问问${suspectTarget}最近私下见了什么人。`,
            ];
        moodDelta.stress = 10;
        moodDelta.fear = 8;
        moodDelta.anger = 6;
        moodDelta.trust = -6;
        deceptiveOverride = true;
      } else {
        speechCandidates = isAncient
          ? [
              `这顶帽子扣得可太冤枉人了！风波闹大对${npc.role}有何益处？真正趁乱搅浑水、巴不得天下大乱的，你该去盯紧${suspectTarget}！`,
              `荒唐！我拼着命稳住${lex}还来不及，哪来的闲心在背后掀浪？要揪幕后黑手，你先去查查${suspectTarget}的底细吧！`,
            ]
          : isCelebrity && npc.id === 'npc_brand'
            ? [
                `我操盘？动动脑子想想——如果代言人彻底塌房，我前期砸进去的千万宣发和亚太区业绩第一个跟着陪葬，我图什么？与其把脏水泼到品牌方头上，不如先去查查${suspectTarget}到底拿了谁的好处！`,
                `荒谬。品牌方只求安稳上刊赚钱，掀翻自己的全球官宣对我有什么好处？真正靠制造爆点坐地起价的人是谁，你心里比我清楚——去问${suspectTarget}吧。`,
              ]
            : [
                `我操盘？你算算这笔账——局势真崩了对${npc.role}有什么好处？我比谁都盼着${lex}别出岔子，真正趁乱浑水摸鱼的，你该去查查${suspectTarget}！`,
                `别病急乱投医把脏水泼到我头上。我从头到尾都没动过歪心思，真想揪出幕后推手，先去看看${suspectTarget}手里攥着什么算盘吧！`,
              ];
        moodDelta.anger = 9;
        moodDelta.trust = -6;
        moodDelta.stress = 4;
        deceptiveOverride = false;
      }
      chosenAction = 'converse';
    }
    // ------------------------------------------------------------------------
    // INTENT 6: Direct Pressure / Ultimatum!
    // ------------------------------------------------------------------------
    else if (isDirectPressure) {
      intentTag = 'pressure';
      const isCalmPower = npc.influence >= 8 && npc.emotions.stress < 70 && npc.traits.neuroticism < 0.48;
      const isCornered = npc.emotions.stress >= 70 || npc.emotions.fear >= 60 || npc.traits.neuroticism >= 0.62;

      causalChain = {
        observedFact: `${playerMessage.senderName}在${zone.name}当面下最后通牒，步步紧逼要我立刻交底表态`,
        motiveEval: isCalmPower
          ? `对方试图用舆论和最后通牒吓住我，但我的底牌与原则绝不容被威胁动摇`
          : isCornered
            ? `对方步步紧逼让我彻底喘不过气，稍有不慎就会把藏着的事全盘抖落`
            : `撕破脸对双方都没好处，但气势上绝不能先矮半截`,
        strategicChoice: isCalmPower
          ? '冷硬顶回威胁并亮明不可退让的红线'
          : isCornered
            ? '慌乱护住底牌，一边辩解一边争取喘息时间'
            : '针锋相对回击并亮出自己的立场',
      };

      monoCandidates = [
        `${mOp}${playerMessage.senderName}这是存心逼我当场摊牌！${
          isCalmPower
            ? `可惜这套施压对我没用，心里那条底线绝不可能因为几句狠话就松口。`
            : isCornered
              ? `心都快提到嗓子眼了——再被这么追问下去，我怕迟早要露馅，必须先稳住对方的火气！`
              : `跟我玩硬碰硬？行，那我也没必要再替对方留半分颜面！`
        }`,
      ];

      if (isCalmPower) {
        speechCandidates = isAncient
          ? [
              `拿声势来压我可不管用。我把话撂在这儿：${topBeliefShort}。真要撕破脸，最后站不住脚的还不一定是谁。`,
              `${op}少拿最后通牒唬人。${topBeliefShort}——想要痛快准话，先把经得起对质的实账摆出来再谈！`,
            ]
          : isCelebrity && npc.id === 'npc_brand'
            ? [
                `拿热搜和舆论来压我没用。品牌方的底线摆得很清楚——${topBeliefShort}。解约函就在我桌角压着，给不给准话取决于你们拿出什么真相，而不是谁嗓门更大。`,
                `别把威胁当谈判筹码。公关太极我没兴趣打，我就一句话：${topBeliefShort}。真要挂热搜玉石俱焚，损失更大的绝对不是我们品牌方。`,
              ]
            : [
                `拿舆论和摊牌来压我没用。话我挑明了说：${topBeliefShort}。想要痛快准话，先把经得起核验的实据摆上桌，别把威胁当筹码。`,
                `${op}少给我下最后通牒。我干${npc.role}这么多年，什么大风大浪没见过？${topBeliefShort}——这条红线我一寸都不会退！`,
              ];
        moodDelta.anger = 9;
        moodDelta.trust = -7;
        moodDelta.stress = 5;
      } else if (isCornered) {
        speechCandidates = isAncient
          ? [
              `你……你别再往死里逼了行不行？！这桩事本就乱成一团麻，你再把火往外头拱，咱们谁也落不着好！容我喘口气想想法子！`,
              `话都说到这份上了我也不打马虎眼——${topBeliefShort}，可眼下四面都是眼睛盯着，你真把盖子掀翻了谁来收场？！`,
            ]
          : isCelebrity
            ? [
                `你别再往死里逼了行不行？！那段 18 秒本来就是被人恶意剪过的，我……我能交代的都交代了，你再把火往热搜上拱，咱们全都得完蛋！`,
                `……行，别拍桌子了！我知道眼下火烧眉毛，${topBeliefShort}。可你要我现在掏心窝子，也得先给我点喘息余地稳住局面吧！`,
                `别逼我了！外头狗仔和黑粉正等着看笑话呢——真要把事闹到彻底撕破脸，谁都下不来台，你让我先冷静两分钟想想退路！`,
              ]
            : [
                `别再往死里逼了！眼下${zone.name}已经绷到极限了，${topBeliefShort}——你现在非要撕破脸掀桌子，后头烂摊子谁来兜底？！`,
                `……好，话挑明了说我也瞒不住你的眼光。我心里确实没底，可眼下外头盯得太紧，你给我一点缓冲时间，我绝不躲着你。`,
              ];
        moodDelta.fear = 9;
        moodDelta.stress = 11;
        moodDelta.anger = 4;
        moodDelta.trust = -5;
      } else {
        speechCandidates = [
          `少跟我下最后通牒！真要摊牌就痛痛快快摆在明面上——${topBeliefShort}，我还不至于被你几句狠话吓退半步！`,
          `${op}想逼我就范？门都没有！关于${lex}我早有自己的盘算${rivalName ? `，有本事你先去把${rivalName}那头的账算清` : ''}！`,
        ];
        moodDelta.anger = 12;
        moodDelta.stress = 6;
        moodDelta.trust = -8;
      }
      chosenAction = 'converse';
    }
    // ------------------------------------------------------------------------
    // INTENT 7a: Reassuring / Alliance / Cooperation!
    // ------------------------------------------------------------------------
    else if (isReassuring && !isProvoking) {
      intentTag = 'reassure';
      const topicRecallLead = prevKeyTopic && /刚才|之前|顺着|那件事/.test(msg) ? `算上刚才聊的${prevKeyTopic}，` : '';

      causalChain = {
        observedFact: `${playerMessage.senderName}在${zone.name}主动示好劝慰，试图争取我的配合`,
        motiveEval: accepts
          ? `对方言辞还算诚恳，眼下孤立无援不如暂且搭个照应，但底牌仍不能全露`
          : `空口说漂亮话解决不了${zone.name}眼下的困局，轻信画饼只会让自己陷入被动`,
        strategicChoice: accepts ? '顺势松口表态配合，稳住身边情绪' : '礼貌顶回并要求对方拿出实质动作',
      };

      monoCandidates = [
        `${mOp}${topicRecallLead}${playerMessage.senderName}这番话听着像是想联手稳局——${
          accepts
            ? `紧绷的心弦略松了几分，眼下多一个照应总比孤军奋战强，只是心底那桩私事还得先压着。`
            : `嘴上说得冠冕堂皇，可${zone.name}眼下这摊局岂是几句软话就能摆平的？不见真动作绝不松口。`
        }`,
      ];

      speechCandidates = accepts
        ? [
            `${topicRecallLead}${op}你专程来${zone.name}说这番话我听进去了——只要${lex}真能按你说的落到实处，我愿意先替你稳住身边这批人。`,
            `${topicRecallLead}冲着你这份坦诚，我暂且信你一回。${op}${topBeliefShort}，只要别在背后拆台，这一局我可以跟你通个气！`,
          ]
        : [
            `${topicRecallLead}${op}光靠嘴上安抚可稳不住${zone.name}的人心！除非拿出围绕${lex}的实打实动作，否则我不敢替你打包票。`,
            `${topicRecallLead}话虽然好听，可我干${npc.role}见多空头支票了——没有白纸黑字的硬承诺，谁敢轻易把身家押上去？`,
          ];

      moodDelta.hope = accepts ? 10 : 2;
      moodDelta.fear = accepts ? -8 : -1;
      moodDelta.trust = accepts ? 9 : -2;
      chosenAction = accepts ? 'mediate' : 'converse';
    }
    // ------------------------------------------------------------------------
    // INTENT 7b: Provoking / Alarming News!
    // ------------------------------------------------------------------------
    else if (isProvoking) {
      intentTag = 'pressure';
      causalChain = {
        observedFact: `${playerMessage.senderName}在${zone.name}抛出高度警觉的危机风声`,
        motiveEval: `若外头局势真恶化到这一步，我在${lex}上的全盘布置都会被打乱，必须立刻重算后手`,
        strategicChoice: isDeceptive ? '表面压低声调稳住阵脚，暗中核查风声虚实' : '立刻向信任圈透风预警并准备反制',
      };

      monoCandidates = [
        `${mOp}听完${playerMessage.senderName}带来的坏消息心头一沉！这直接撞上了我最担心的${lex}，关于“${extractNaturalSnippet(npc.secretAgenda, 26)}”的预案必须立刻调整！`,
      ];

      speechCandidates = isDeceptive
        ? [
            `嘘——小声点！${op}这种涉及${lex}的猛料在${zone.name}可别随口乱嚷，你带来的风声我记在心里了，容我先暗中核对。`,
            `先别在人多的地方把话说穿——我心里已经有数了，${rivalName ? `多半又是${rivalName}那边在借题发挥，` : ''}这事我来暗中查清楚。`,
          ]
        : [
            `什么？！${op}如果连${lex}都出了这等纰漏，那可真一刻都拖不得了——我得马上通知信得过的人早作防备！`,
            `${op}怪不得我一直觉得${zone.name}气氛不对劲！这层脓包既然捅破了，这事就绝不能这么算了！`,
          ];

      moodDelta.fear = 10;
      moodDelta.anger = 9;
      moodDelta.trust = -7;
      chosenAction = isDeceptive ? 'investigate' : 'spread_rumor';
      if (!isDeceptive) {
        newRumor = {
          title: `暗流风声：${extractNaturalSnippet(msg, 14)}`,
          content: `${zone.name}传出紧急消息，${npc.name}（${npc.role}）警告众人围绕${lex}立刻防备！`,
          truthfulness: clamp(Math.round(playerMessage.credibility * 0.8), 20, 88),
          emotionalCharge: 'scandal',
        };
      }
    }
    // ------------------------------------------------------------------------
    // INTENT 7c: Meta-Frustration / Open Question / Natural Multi-Turn Follow-up!
    // ------------------------------------------------------------------------
    else {
      intentTag = 'open';
      const isFollowUpCue = /刚才|之前|顺着|那件事|那个|接下来|打算|怎么办|然后|怎么走|后手/.test(msg);
      const naturalRecall =
        prevKeyTopic && (isFollowUpCue || priorHistory.length >= 1)
          ? `就冲先前聊到的${prevKeyTopic}，`
          : '';

      causalChain = {
        observedFact: `${playerMessage.senderName}在${zone.name}${isMetaFrustration ? '不耐烦地要求直说' : isQuestion ? '追问我的真实打算' : '与我试探交谈'}`,
        motiveEval: `${prevKeyTopic ? `记着对方先前提过的${prevKeyTopic}，` : ''}拿不准对方究竟站哪边，绝不能轻易漏出${extractNaturalSnippet(npc.secretAgenda, 24)}`,
        strategicChoice: isDeceptive ? '话留七分试探对方的真实来意' : '直白亮明当前核心立场并点出关键对手',
      };

      monoCandidates = [
        `${mOp}${prevKeyTopic ? `想起刚才聊起的${prevKeyTopic}，` : ''}眼前这位${playerMessage.senderName}显然是在摸我的底牌。心里压着“${extractNaturalSnippet(npc.secretAgenda, 24)}”，${
          isDeceptive ? '还是先留七分余地，看看对方手里到底攥着什么筹码' : '倒也不妨亮出半句真态度，看看能不能把局面推向对我有利的方向'
        }。`,
      ];

      if (isMetaFrustration) {
        speechCandidates = [
          `行，那我不绕弯子说句大白话：${topBeliefShort}。${rivalName ? `眼下最大的麻烦就是${rivalName}，你要帮得上忙就直说怎么配合！` : `你有什么真招直接亮出来，别互相猜哑谜了。`}`,
          `好好好，我不打官腔——眼下${zone.name}火烧眉毛，我只认一件事：${topBeliefShort}。剩下的废话省了，咱们直接谈下一步怎么走！`,
        ];
      } else if (isStatusCheckIn) {
        const moodNote =
          npc.emotions.fear >= 65
            ? `眼下风声紧得让人喘不过气`
            : npc.emotions.anger >= 62
              ? `大伙儿火气都已经顶到嗓子眼了`
              : `台面上暂时压着，水底下暗流可没停过`;
        speechCandidates = [
          `${naturalRecall}${moodNote}——${knownRumorTitle ? `外头都在传「${knownRumorTitle}」，` : ''}${topBeliefShort}。${rivalName ? `我正盯紧${rivalName}那头的动静呢` : `你这边有什么新打算直接开口吧`}。`,
          `${naturalRecall}刚在${zone.name}理完这边的头绪：${topBeliefShort}。${rivalName ? `眼下最悬的就是${rivalName}随时可能出招` : `这会儿正等着看下一步风向怎么拐`}，你手里有什么新筹码？`,
        ];
      } else if (isDeceptive) {
        speechCandidates = [
          `${naturalRecall}${op}眼下${zone.name}风向一天三变，谁敢把话说死？反正照我看，${topBeliefShort}。`,
          `${naturalRecall}关于${lex}，水底下的暗流可比台面上深得多${knownRumorTitle ? `，尤其外头还在疯传「${knownRumorTitle}」` : ''}——咱们不妨再静观一步动静。`,
          `${naturalRecall}${rivalName ? `现在最该提防的是${rivalName}的下一步，` : ''}我心里自有分寸，不到摊牌那一刻，底牌绝不早亮。`,
        ];
      } else {
        speechCandidates = [
          `${naturalRecall}${op}既然你问到这份上，我也就不拐弯抹角了——${topBeliefShort}，往后盯着${lex}我绝不退半步！`,
          `${naturalRecall}眼下我早有盘算：${topBeliefShort}${rivalName ? `，只要${rivalName}敢先动手，我立刻奉陪到底` : ''}！`,
          `${naturalRecall}${knownRumorTitle ? `外头都在议论「${knownRumorTitle}」，` : ''}可我干${npc.role}只认一点——${lex}这块底线守不住，谁都落不了好！`,
        ];
      }

      moodDelta.stress = isMetaFrustration ? 4 : 2;
      chosenAction = isQuestion ? 'converse' : 'reflect';
    }

    const finalDeceptive = deceptiveOverride !== undefined ? deceptiveOverride : isDeceptive;

    const innerMonologue = AntiRepetitionGuard.selectUnique(
      monoCandidates,
      histories.allMonologues,
      histories.selfMonologues,
      (attempt) =>
        `${voice.monologueOpeners[attempt % voice.monologueOpeners.length]}面对${playerMessage.senderName}的步步试探${
          prevKeyTopic ? `（加上先前那桩${prevKeyTopic}）` : ''
        }，心里惦记着“${extractNaturalSnippet(npc.secretAgenda, 24)}”，在${zone.name}每句话都得先掂量三分。`
    );

    // ZERO parrot echoing in AntiRepetitionGuard fallback — every fallback is grounded in intent, belief, rival, and persona!
    const publicSpeech = AntiRepetitionGuard.selectUnique(
      speechCandidates,
      histories.allSpeeches,
      histories.selfSpeeches,
      (attempt) => {
        if (hypocrisyExposure) {
          return `别在我眼前演戏了！你先前对${hypocrisyExposure.earlierAudience}亲口承诺“${extractNaturalSnippet(hypocrisyExposure.earlierPromiseQuote, 30)}”，眼下又改口称“${extractNaturalSnippet(hypocrisyExposure.laterContradictionQuote, 30)}”，两面三刀休想蒙蔽${zone.name}！`;
        }
        if (contradiction) {
          return `别在我眼前演戏了！你先前明明说过“${extractNaturalSnippet(contradiction.earlierClaimText, 18)}”，眼下又改口称“${extractNaturalSnippet(contradiction.laterClaimText, 18)}”，两面三刀休想蒙蔽${zone.name}！`;
        }
        const altOp = pickDialogueSafeOpener(voice, seed + attempt, extras?.playerAddressal, allNpcs, npc.id);
        const intentFallbacks: Record<typeof intentTag, string[]> = {
          contradiction: [
            `前后两张嘴，我可没工夫听你继续圆谎——今天在${zone.name}咱们把话说死，你的话我半个字都不会再信！`,
          ],
          evidence: [
            `${altOp}这份实据分量不轻，容我先对照${lex}的来龙去脉细看一遍，绝不会让你白跑这趟${zone.name}。`,
            `既然铁证都摆到眼前了，我在${zone.name}也没法再装看不见——这件事很快就会见分晓！`,
          ],
          secret_hit: [
            `小点声！那些陈年旧事提起来对谁都没好处——你想谈什么条件，关起门慢慢说！`,
            `别把那些老底挂在嘴边嚷嚷！……我承认这事棘手，但你现在把我逼上绝路，对你自己又有什么好处？`,
          ],
          bribe: [
            `${altOp}条件摆在这儿我也得算清楚账——这笔买卖牵涉${lex}，不是拍拍脑门就能一口应下的。`,
            `想拿筹码解决麻烦没问题，可你得先把善后的底牌亮出来，免得钱花出去了反而更被动。`,
          ],
          accusation: [
            `少给我乱扣帽子！${rivalName ? `真正盼着${zone.name}乱套的是${rivalName}，` : ''}与其怀疑我，不如去查清究竟是谁最先放的风！`,
            `${altOp}这锅我可不背——局势崩盘对我半点好处没有，幕后推手另有人在！`,
          ],
          pressure: [
            `${altOp}逼得再紧我也只有这一句底线：${topBeliefShort}。想见真章，咱们看下一刻谁先坐不住！`,
            `别拿撕破脸吓唬人——在${zone.name}走到这一步，我心里早就做好最坏打算了！`,
          ],
          reassure: [
            `${altOp}你的好意我心领了，眼下只要${lex}能稳住，我在${zone.name}自然愿意配合着来。`,
            `希望真能照你说的软着陆吧——${topBeliefShort}，我也盼着这场风波早点收尾。`,
          ],
          open: [
            `${altOp}说到底就一句话：${topBeliefShort}${rivalName ? `，眼下我最放不下的就是${rivalName}那边会出什么阴招` : ''}。`,
            `${prevKeyTopic ? `连着先前提过的${prevKeyTopic}一起看，` : ''}眼下在${zone.name}不能乱了阵脚——我得先守住${lex}这块底线，再看风向怎么转。`,
            `${altOp}这局远还没到收官的时候，${topBeliefShort}，接下来每一刻我都盯着呢。`,
          ],
        };
        const pool = intentFallbacks[intentTag];
        return pool[attempt % pool.length];
      }
    );

    const addressedSpeech =
      extras?.playerAddressal && !publicSpeech.includes(extras.playerAddressal)
        ? `${extras.playerAddressal}，${publicSpeech}`
        : publicSpeech;

    return {
      observation: `在【${zone.name}】与${extras?.playerIdentityLabel || playerMessage.senderName}当面交谈：“${msg}”。`,
      innerMonologue,
      chosenAction,
      publicSpeech: addressedSpeech,
      isDeceptive: finalDeceptive,
      moodDelta,
      newRumor,
      beliefShift,
      dominantMoodHint: this.deriveMood(npc, moodDelta, finalDeceptive),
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
    const rawReplierBelief = replier.beliefs[0]?.statement || '';
    const isPrivateReplierBelief =
      /春汛把稻田冲了|分水堤一决|水淹两县|刁民不卖地|抄家顶罪|装疯|替人上断头台|榨成了空壳|推人顶罪|白手套|偷换|苦肉计|假脉案/.test(
        rawReplierBelief
      );
    const replierBelief =
      rawReplierBelief && !isPrivateReplierBelief
        ? extractNaturalSnippet(rawReplierBelief, 20)
        : `守住${lex}底线`;
    const authorRoleClean = author.role.split(/[·\s]/)[0];
    const replierRoleClean = replier.role.split(/[·\s]/)[0];
    const isAncientWorld = world.theme === 'changan';

    let candidates: string[];
    let sentiment: number;

    if (peerTrust >= 18) {
      sentiment = 0.35;
      candidates = [
        `${author.name}这话说到${zoneName}的心坎上了——围绕${lex}早该有人把实情喊出来！`,
        `我站${author.name}这边！同为盯着${lex}的人，${zoneName}眼下的蹊跷确实盖不住了。`,
        `${author.name}点得太准了，结合我一直认定的“${replierBelief}”，大伙真得齐心盯紧后续！`,
      ];
    } else if (peerTrust <= -18) {
      sentiment = -0.62;
      candidates = isAncientWorld
        ? [
            `${author.name}休要在${zoneName}借${lex}混淆视听——谁看不出你心里打的什么算盘？`,
            `听着真刺耳，${author.name}！在${zoneName}空口白牙放风前，先把${lex}的实账亮出来再说！`,
            `别把众人当糊涂虫，${author.name}！在我看来，“${replierBelief}”才站得住脚，你那套官腔骗不了人！`,
          ]
        : [
            `${op}${author.name}少在${zoneName}借${lex}煽风点火——谁看不出你顶着${authorRoleClean}名头打的小算盘？`,
            `听着真刺耳，${author.name}！在${zoneName}空口白牙放风前，先把${lex}的实账亮出来再说！`,
            `别把众人当糊涂虫，${author.name}！照我${replierRoleClean}看来，“${replierBelief}”才站得住脚，你那套话术骗不了人！`,
          ];
    } else {
      sentiment = -0.15;
      candidates = [
        `${author.name}在${zoneName}抛的这番话有几分道理，不过牵扯到${lex}，恐怕水底还有没亮出来的筹码。`,
        `暂且别把话说满，${author.name}——从${replierRoleClean}的角度看，关于${lex}还得再核对动静。`,
        `${author.name}提醒得及时，但就${zoneName}目前这气氛，我觉得“${replierBelief}”才是关键。`,
      ];
    }

    const content = AntiRepetitionGuard.selectUnique(
      candidates,
      recentWorldUtterances,
      [],
      (attempt) => {
        const lA = voice.lexicon[(seed + attempt) % voice.lexicon.length];
        const lB = voice.lexicon[(seed + attempt + 2) % voice.lexicon.length];
        const tCue = getTimeFlavor(world.environment.hourOfDay, world.theme, seed + attempt, world.scenarioId);
        const opAlt = voice.speechOpeners[(seed + attempt + 1) % voice.speechOpeners.length];
        const postSnip = extractNaturalSnippet(postContent, 12);
        const replyFallbacks =
          peerTrust >= 18
            ? [
                `${author.name}这番话点透了${lA}的要害，${tCue}，总算有人敢在${zoneName}说真话！`,
                `难得见人把${lB}看得这么清，${author.name}，这件事我跟定你了。`,
                `说得在理！照${zoneName}眼前这态势，${author.name}提的${lA}确实一刻拖不得。`,
                `${opAlt}${author.name}这回算是把${lB}摊到明面上了，我算你一份！`,
                `在${zoneName}等了半天就等${author.name}这句实在话，${lA}绝不能再拖！`,
                `${tCue}，听${author.name}提起${lA}，我心里总算踏实半分，往后并肩盯着${lB}！`,
                `提到“${postSnip}”，${author.name}算说到我心坎里了，${lA}这步棋咱们步调一致。`,
                `真要讲句公道话，${author.name}在${zoneName}护住${lB}这份担当，我认！`,
                `${tCue}，局势这么乱，全靠${author.name}把“${postSnip}”点明，接下来我替你搭把手。`,
                `冲着${author.name}刚才那句“${postSnip}”，涉及${lA}的事我一定站在你这边。`,
              ]
            : peerTrust <= -18
              ? [
                  `${author.name}把话讲得冠冕堂皇，可${lA}的烂摊子谁来兜底？别糊弄${zoneName}的人！`,
                  `少拿这套说辞唬人，${author.name}——${tCue}，先把${lB}的实账晒出来再指手画脚！`,
                  `听着真讽刺，${author.name}！你盯着${lA}打的算盘全${zoneName}谁看不出来？`,
                  `${opAlt}${author.name}话倒说得漂亮，可真碰上${lB}你肯退半步吗？`,
                  `在${zoneName}放空炮谁不会？${author.name}有本事先把${lA}和${lB}摊在桌面上！`,
                  `${tCue}，还在这儿拿${lA}带风向，${author.name}，大伙儿的眼睛可没瞎！`,
                  `刚听你扯什么“${postSnip}”我都想笑——${author.name}，${lB}里的猫腻你真当没人知情？`,
                  `休想拿“${postSnip}”把水搅浑，${author.name}！${zoneName}里这笔${lA}账可没这么好糊弄。`,
                  `${tCue}，偏偏蹦出来喊“${postSnip}”，${author.name}安的什么心，明眼人一眼便知！`,
                  `越听你提${lA}越觉得可笑，${author.name}——真要讲理，先解释清楚“${postSnip}”背后的私心！`,
                ]
              : [
                  `${author.name}提的${lA}值得留神，不过${tCue}，风向未定，我再观望两刻。`,
                  `话不能只听一面，${author.name}——牵扯到${lB}，恐怕还有没翻开的底牌。`,
                  `${zoneName}里众说纷纭，${author.name}这番判断对不对，很快就会在${lA}上见分晓。`,
                  `记下${author.name}这句了；真要动到${lB}，到时候可没退路可走。`,
                  `关于“${postSnip}”我暂且保留三分疑虑，${author.name}，先看看${lA}接下来怎么变吧。`,
                  `${tCue}，听到${author.name}聊起“${postSnip}”，${lB}这潭水比咱们想的还要深。`,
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
    const toOtherText = (detection.otherClaimText || detection.earlierClaimText).slice(0, 22);
    const toMeText = (detection.accuserClaimText || detection.laterClaimText).slice(0, 22);

    const candidates = [
      `全员避雷！刚和${otherName}对完口径，${world.player.name}对${otherName}信誓旦旦称“${toOtherText}”，转脸却来跟我兜售“${toMeText}”——两面三刀挑拨${lex}！`,
      `${op}真是好手段啊${world.player.name}！你给${otherName}灌的是“${toOtherText}”，塞给我的却是截然相反的“${toMeText}”！从此刻起谁再信你谁是傻子！`,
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
    const addr = resolvePlayerAddressal(world, npc);
    const op = pickDialogueSafeOpener(voice, seed, addr.isRoleMode ? addr.addressal : undefined, world.npcs, npc.id);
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
    const cleanLatestMem = latestMem ? extractNaturalSnippet(latestMem, 28) : '';
    const priorKeyTopic =
      [...priorDialogue]
        .slice(-2)
        .reverse()
        .map((t) => extractKeyTopicFromTurn(t.playerText))
        .find((x): x is string => Boolean(x)) || null;
    const priorTalkCue = priorKeyTopic ? `就拿先前聊到的${priorKeyTopic}来说，` : '';

    const speakerLead = addr.isRoleMode
      ? addr.sentiment === 'rival'
        ? `${addr.addressal}，明人不说暗话——`
        : addr.sentiment === 'ally'
          ? `${addr.addressal}，既是你亲自来问，我也就不兜圈子了：`
          : `${addr.addressal}，您这会儿问起这事——`
      : '';

    const visitorLabel = addr.isRoleMode ? addr.displayIdentity : '眼前这位来客';
    const secretHit = detectSecretOrSoftSpotHit(question, npc, world.npcs);
    const isAncient = world.theme === 'changan';
    const innerThought = `${mOp}${visitorLabel}当面找上门试探${
      secretHit.hit ? `（居然直接戳中了${secretHit.hitLabel}！）` : ''
    }${
      addr.bondStory ? `（念及与对方的旧事：${extractNaturalSnippet(addr.bondStory, 22)}）` : ''
    }。心里最放不下的是${extractNaturalSnippet(npc.secretAgenda, 34)}${
      npc.breakingPointTriggered ? `，何况我已经豁出去走出了「${npc.breakingPointLabel}」那步` : ''
    }——这会儿话得留着分寸，绝不能白白露底。`;

    let reply = '';
    if (secretHit.hit) {
      const anxious = npc.emotions.fear >= 52 || npc.traits.neuroticism >= 0.58;
      reply = anxious
        ? `${speakerLead}你……你怎么会知道${secretHit.hitLabel || '那些旧事'}？！小点声，这事要是漏出去，谁都别想体面收场！`
        : `${speakerLead}${op}消息够灵通啊，连${secretHit.hitLabel || '这种底细'}都摸到了。不过光凭几句风声就想拿捏我，还差着火候。`;
    } else if (/\d+\s*[万wW块元两贯千亿]|给钱|加钱|封口|买断|价码|开价|开个价|处理掉|摆平|条件|好处/.test(question)) {
      const greedy =
        npc.traits.agreeableness <= 0.32 ||
        /狗仔|猎头|钱庄|巨贾|黑鼠|老K|经纪人/.test(`${npc.role} ${npc.archetype}`);
      reply = greedy
        ? `${speakerLead}${op}爽快，跟明白人谈条件最省事！只是眼下这局风声正紧，价码和退路都得拿出实打实的诚意，空手套白狼免谈。`
        : isAncient
          ? `${speakerLead}收起银钱交易那套吧——这桩事关乎身家与公道，不是几贯钱就能买通的。`
          : `${speakerLead}别拿钱来试探底线。眼下最重要的是把实情与退路摆清楚，光靠封口费压不住这波风浪。`;
    } else if (/操盘|幕后|谁干的|是不是你|谁在背后|栽赃|陷害|真凶|主谋|谁动的手/.test(question)) {
      const rTarget = rivalName || '暗处坐收渔利的人';
      reply = `${speakerLead}别把这口黑锅扣到我头上！局势闹崩了对${npc.role}有什么好处？真想揪出幕后推手，你倒不如先去查查${rTarget}最近暗地里见了谁！`;
    } else if (/联手|合作|结盟|帮我|站我这边|一条船/.test(question)) {
      const willing =
        addr.sentiment === 'ally' ||
        (addr.roleNpcId && (npc.relationships[addr.roleNpcId] ?? 0) >= 15) ||
        npc.traits.agreeableness > 0.55;
      reply = willing
        ? `${speakerLead}${priorTalkCue}${op}眼下${zoneName}暗箭难防，单打独斗谁也讨不着好。只要牵扯${lex}时别背后拆台，这一局我可以跟你通个气！`
        : `${speakerLead}${priorTalkCue}${op}联手两个字说起来轻巧，可${zoneName}里谁手里没藏着半步后手？想要我站你这边，先让我看见你在${lex}上拿得出什么诚意！`;
    } else if (/把柄|施压|装糊涂|说实话|承认|证据|耳坠|录屏|脉案|铁证|准话|交底|打太极/.test(question)) {
      reply =
        npc.emotions.fear >= 55 || npc.traits.neuroticism >= 0.65
          ? `${speakerLead}${priorTalkCue}你……你别把话说得这么绝！围绕${lex}我确实有些没往外说的难处，${
              cleanLatestMem ? `刚发生过“${cleanLatestMem}”，` : ''
            }但真要把我逼急了，对谁都没好处！`
          : `${speakerLead}${priorTalkCue}${op}拿话压我是没用的——在${zoneName}走到这一步，谁手里还没捏着几分底牌？我认准的事绝不会轻易松口：${
              extractNaturalSnippet(topBelief?.statement || `守住${lex}`, 28)
            }！`;
    } else if (/谁|信任|怀疑|讨厌|盟友|敌人|关系|交锋|吵/.test(question)) {
      const confNote = myConfrontation
        ? `尤其刚在${myConfrontation.zoneName}和${
            myConfrontation.initiatorId === npc.id ? myConfrontation.targetName : myConfrontation.initiatorName
          }正面翻脸之后，彼此彻底撕破了体面。`
        : '';
      reply = `${speakerLead}${op}${priorTalkCue}眼下谈起人心向背，${
        allyName ? `真能在${lex}上搭把手的，我先信${allyName}` : `能交底的人没几个`
      }；至于${rivalName ? `${rivalName}，我们从根子上就不是一路人` : '旁人，我一律留着防备'}。${confNote}`;
    } else if (/秘密|真相|隐瞒|打算|计划|下一步|底牌|口风|实话/.test(question)) {
      const bpNote = npc.breakingPointTriggered
        ? `既然我都豁出去走出了「${npc.breakingPointLabel}」那一步，就没打算再回头。`
        : '';
      reply =
        npc.traits.agreeableness > 0.55 || world.environment.rules.informationTransparency > 68 || addr.sentiment === 'ally'
          ? `${speakerLead}${op}${priorTalkCue}${bpNote}事已至此不妨透句实底——我盯死的始终是「${
              extractNaturalSnippet(topBelief?.statement || `守住${lex}`, 28)
            }」。接下来在${zoneName}，我绝不会干坐着任人摆布。`
          : `${speakerLead}${op}${priorTalkCue}${bpNote}问得够直接啊。在${zoneName}混，底牌亮早了就成活靶子——只能说${
              cleanLatestMem ? `经历了“${cleanLatestMem}”之后，` : ''
            }我早就改了后手，走着瞧吧。`;
    } else if (/谣言|传闻|消息|舆论|听说|风声/.test(question)) {
      reply =
        knownRumors.length > 0
          ? `${speakerLead}${op}${priorTalkCue}传到我耳里的头号风声就是「${knownRumors[0].title}」。眼下${zoneName}里人心浮躁得很，不管它真假几成，光凭这股风声就足够改写${lex}的走向。`
          : `${speakerLead}${op}${priorTalkCue}外头有什么小道消息我不清楚——也没人跑来${zoneName}跟我嚼舌根。我只认自己亲眼看见的${lex}动静！`;
    } else {
      reply = `${speakerLead}${op}${priorTalkCue}最让我放不下的，就是${
        cleanLatestMem ? `“${cleanLatestMem}”` : `眼下${zoneName}里围绕${lex}的暗涌`
      }${
        npc.breakingPointTriggered ? `，正是它把我逼到了「${npc.breakingPointLabel}」那一步` : ''
      }。反正我心里认定一句话：${extractNaturalSnippet(topBelief?.statement || `绝不能拿${lex}赌命`, 30)}。`;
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

    const oracleCounterfactual =
      world.environment.rules.informationTransparency < 75
        ? `建议在当前节点 **分裂新世界线**，将“信息透明度”拉升至 80+ 或召集 **${mostInfluential?.name || '核心人物'}** 等人发起多人对质，对比后续的恐慌/信任剪刀差。`
        : world.environment.rules.rumorVirality > 45
          ? `当前信息透明度已达 ${Math.round(world.environment.rules.informationTransparency)}，建议 **分裂新世界线**，压低“流言传染度”或向核心推手亮出铁证质询，验证截断谣言链的蝴蝶效应。`
          : `当前信息已高度透明（${Math.round(world.environment.rules.informationTransparency)}），建议 **分裂新世界线**，反向放宽流言或对 **${mostInfluential?.name || '核心人物'}** 改走截然不同的抉择路线，直观对比平行终局！`;

    parts.push(
      '',
      `**5. 反事实推演建议（蝴蝶效应实验）**`,
      `> ${oracleCounterfactual}`
    );

    return parts.join('\n');
  }

  /**
   * Multi-Person Group Dialogue / Roundtable Synthesizer (Offline & Fallback):
   * Each summoned NPC reacts distinctly in character to BOTH the player AND what earlier
   * summoned peers in the room just said (ally backup vs rival clash vs reconciliation!).
   */
  public deliberateGroupDialogue(
    world: WorldState,
    targets: NpcAgent[],
    message: string,
    freshExposure?: HypocrisyExposureEvent | null
  ): {
    reactions: Array<{
      npcId: string;
      npcName: string;
      npcRole: string;
      speech: string;
      innerThought: string;
      moodDelta: { fear?: number; anger?: number; hope?: number; trust?: number; stress?: number };
      attitudeDelta: number;
    }>;
    clashSummary: string;
  } {
    const cleanMsg = message.trim();
    const tick = world.environment.tick;
    const isAncient = world.theme === 'changan';
    const isMediation = /和解|道歉|认错|谈妥|休战|停手|双赢|联手|合作|各退一步|坐下来|一起|齐心/.test(cleanMsg);
    const isConfront = /对质|拆穿|摊牌|底牌|撒谎|演戏|谁干的|操盘|真凶|实锤|证据|录屏|耳坠|税单|密账|逼|表态|给个准话/.test(cleanMsg);
    const isBribe = /\d+\s*[万wW块元两贯千亿]|封口|买断|价码|开价|条件|公关费|分成/.test(cleanMsg);

    const reactions: Array<{
      npcId: string;
      npcName: string;
      npcRole: string;
      speech: string;
      innerThought: string;
      moodDelta: { fear?: number; anger?: number; hope?: number; trust?: number; stress?: number };
      attitudeDelta: number;
    }> = [];

    const spokenSoFar: Array<{ npc: NpcAgent; speech: string }> = [];
    const clashNotes: string[] = [];
    const allyNotes: string[] = [];
    let secretHitOrder = 0;

    for (let idx = 0; idx < targets.length; idx++) {
      const npc = targets[idx];
      const voice = getVoiceFingerprint(npc, world.theme);
      const addr = resolvePlayerAddressal(world, npc);
      const seed = hashString(`group:${npc.id}:${cleanMsg}:${tick}:${idx}`);
      const lex = voice.lexicon[seed % voice.lexicon.length];
      const rawTopBelief = npc.beliefs[0]?.statement || '';
      const isPrivateGroupBelief =
        /春汛把稻田冲了|分水堤一决|水淹两县|刁民不卖地|抄家顶罪|装疯|替人上断头台|榨成了空壳|推人顶罪|白手套|偷换|苦肉计|假脉案|民意很容易引导/.test(
          rawTopBelief
        );
      const topBelief =
        rawTopBelief && !isPrivateGroupBelief
          ? extractNaturalSnippet(rawTopBelief, 26)
          : world.scenarioId === 'ming_silk_reform'
            ? ['npc_zhengmichang', 'npc_hemaocai', 'npc_yangjinshui'].includes(npc.id)
              ? '五十万匹西洋丝绸事关朝廷国策，谁也担不起延误之罪'
              : `凡事须以《大明律》与${lex}实账为凭`
            : `守住${lex}这条底线`;
      const addressPrefix = addr.isRoleMode ? `${addr.addressal}，` : '';
      const secretHit = detectSecretOrSoftSpotHit(cleanMsg, npc, world.npcs);

      // Find the sharpest rival or closest ally among OTHER summoned people (preferring someone who already spoke!)
      const otherTargets = targets.filter((t) => t.id !== npc.id);
      const prevSpokenRival = [...spokenSoFar]
        .reverse()
        .find((s) => (npc.relationships[s.npc.id] ?? 0) <= -15)?.npc;
      const prevSpokenAlly = [...spokenSoFar]
        .reverse()
        .find((s) => (npc.relationships[s.npc.id] ?? 0) >= 18)?.npc;
      const roomRival =
        prevSpokenRival ||
        otherTargets
          .filter((t) => (npc.relationships[t.id] ?? 0) <= -10)
          .sort((a, b) => (npc.relationships[a.id] ?? 0) - (npc.relationships[b.id] ?? 0))[0];
      const roomAlly =
        prevSpokenAlly ||
        otherTargets
          .filter((t) => (npc.relationships[t.id] ?? 0) >= 15)
          .sort((a, b) => (npc.relationships[b.id] ?? 0) - (npc.relationships[a.id] ?? 0))[0];

      let speech = '';
      let innerThought = '';
      const moodDelta: { fear?: number; anger?: number; hope?: number; trust?: number; stress?: number } = {};
      let attitudeDelta = 0;

      const isHypocrisyExposer =
        Boolean(freshExposure) &&
        (npc.id === freshExposure!.exposerNpcId ||
          (idx === 0 && !targets.some((t) => t.id === freshExposure!.exposerNpcId)));

      if (freshExposure && isHypocrisyExposer) {
        const earlierQuote = extractNaturalSnippet(freshExposure.earlierPromiseQuote, 36);
        const laterQuote = extractNaturalSnippet(freshExposure.laterContradictionQuote, 36);
        speech = isAncient
          ? `${addressPrefix}且慢！当着在座诸公的面，我倒要问一句——你此前亲口对${freshExposure.earlierAudience}许诺“${earlierQuote}”，如今怎敢翻脸改口称“${laterQuote}”？！出尔反尔至此，谁还敢与你共事！`
          : `${addressPrefix}打住！当着全屋子人的面我直接摊牌——你之前对${freshExposure.earlierAudience}打包票说“${earlierQuote}”，现在转头又改口讲“${laterQuote}”！两头画饼骗到今天，脸都不要了吗？！`;
        innerThought = `正好借全场都在，把他先前对${freshExposure.earlierAudience}许下的承诺原话直接抖出来，彻底打碎他的公信力！`;
        moodDelta.anger = 15;
        moodDelta.trust = -8;
        moodDelta.stress = 8;
        attitudeDelta = -15;
        clashNotes.unshift(
          `${npc.name}当众引述你先前对${freshExposure.earlierAudience}的承诺原话，彻底拆穿你的两面说辞！`
        );
      } else if (freshExposure && spokenSoFar.length > 0) {
        const exposerLabel = freshExposure.exposerNpcName || spokenSoFar[0].npc.name;
        const earlierQuote = extractNaturalSnippet(freshExposure.earlierPromiseQuote, 26);
        speech = isAncient
          ? `${addressPrefix}原来你先前私下对${freshExposure.earlierAudience}许过“${earlierQuote}”！若非${exposerLabel}当堂点破，我等险些全被你玩弄于股掌之间！`
          : `${addressPrefix}好家伙，听见${exposerLabel}刚才抖出来的原话没？先前跟${freshExposure.earlierAudience}承诺“${earlierQuote}”，现在又换一套说辞糊弄我们——这桌还怎么谈？！`;
        innerThought = `难怪风声总对不上，原来${world.player.name}一直在两头撒谎！此刻必须划清界限，绝不能被拖下水。`;
        moodDelta.anger = 10;
        moodDelta.trust = -8;
        moodDelta.stress = 6;
        attitudeDelta = -10;
      } else if (secretHit.hit) {
        const isAnxious = npc.emotions.fear >= 50 || npc.traits.neuroticism >= 0.56;
        const hitLabel = secretHit.hitLabel || '那些旧事';
        const peerPair = otherTargets.map((t) => t.name).slice(0, 2).join('和');
        const prevSpeaker = spokenSoFar[spokenSoFar.length - 1]?.npc;
        const secretVariants = isAnxious
          ? [
              `${addressPrefix}当着${peerPair}的面，你提${hitLabel}干什么？！${
                roomRival ? `${roomRival.name}正巴不得看我笑话呢——` : ''
              }这事绝不是外头传的那样，容我私下细说！`,
              `${addressPrefix}话可不能乱说！${hitLabel}背后牵连甚广，${
                prevSpeaker ? `连${prevSpeaker.name}方才都不敢把话说死，` : ''
              }若此刻当众抖开，谁都收不了场！`,
              `${addressPrefix}别拿${hitLabel}往我一人头上扣！${
                roomRival ? `真要查，先问问${roomRival.name}手里经没经过手——` : ''
              }我不过是按上面章程办事，何苦逼人太甚！`,
            ]
          : [
              `${addressPrefix}把大家全叫到一屋子，就为了拿${hitLabel}当众架我？${
                roomRival ? `${roomRival.name}你也别急着冷笑，` : ''
              }真要掀桌子，在座谁的账本经得起细翻！`,
              `${addressPrefix}${
                prevSpeaker ? `${prevSpeaker.name}方才倒推得一干二净，可` : ''
              }${hitLabel}绝不是我一人签的字！围绕${lex}，${
                roomRival ? `${roomRival.name}少在这儿扮清白，` : ''
              }今天要算总账便一并算清！`,
              `${addressPrefix}哼，拿${hitLabel}来做文章未免太急了些！${
                prevSpeaker ? `听见${prevSpeaker.name}刚才那番话没？` : ''
              }${topBelief}——没有实打实的凭据，休想凭几句话给我定罪！`,
            ];
        const groupTurnSeed = hashString(`group-turn:${cleanMsg}:${tick}`);
        speech = secretVariants[(groupTurnSeed + secretHitOrder) % secretVariants.length];
        const thoughtVariants = [
          `糟了！居然当着${otherTargets.map((t) => t.name).join('、')}的面直接捅破${hitLabel}，再被追问下去肯定兜不住！`,
          `心跳漏了一拍——${hitLabel}竟然走漏了风声，眼下绝不能先自乱阵脚，得赶紧把火引到${roomRival?.name || prevSpeaker?.name || '旁人'}身上！`,
          `坏了，${world.player.name}分明有备而来，专挑${hitLabel}下手；此刻只能咬死不认，看看${roomAlly?.name || '同路人'}会不会替我打圆场！`,
        ];
        innerThought = thoughtVariants[secretHitOrder % thoughtVariants.length];
        secretHitOrder += 1;
        moodDelta.fear = 12;
        moodDelta.stress = 14;
        moodDelta.anger = isAnxious ? 5 : 10;
        moodDelta.trust = -8;
        attitudeDelta = -10;
        if (roomRival) clashNotes.push(`${npc.name}被当场戳中软肋，与${roomRival.name}剑拔弩张`);
      } else if (isMediation) {
        const willing = npc.traits.agreeableness >= 0.44 || (addr.sentiment === 'ally');
        if (prevSpokenRival) {
          speech = willing
            ? `${addressPrefix}既然把大家叫到一起摊开谈，我给面子——只要${prevSpokenRival.name}刚才那番话肯落到白纸黑字、别再背后耍花招，${topBelief}这关我愿意各退半步。`
            : `${addressPrefix}听见${prevSpokenRival.name}刚才那副口吻你也瞧见了，嘴上说着体面，手里可半点没松！想让我点头和解，先让${prevSpokenRival.name}拿出实打实的诚意！`;
          if (willing) allyNotes.push(`${npc.name}在压力下松口愿与${prevSpokenRival.name}各退半步`);
          else clashNotes.push(`${npc.name}当面顶回${prevSpokenRival.name}，拒绝空口和解`);
        } else if (prevSpokenAlly) {
          speech = `${addressPrefix}我跟${prevSpokenAlly.name}想一块去了——眼下再内耗下去谁也讨不了好。围绕${lex}，只要今天把底线定死，咱们可以一起把这页翻过去。`;
          allyNotes.push(`${npc.name}力挺${prevSpokenAlly.name}促成破冰`);
        } else {
          speech = willing
            ? `${addressPrefix}难得把几方正主凑在一张桌上。我把态度摆明：${topBelief}。只要今天大家真肯收手谈实事，我第一个配合稳住局面。`
            : `${addressPrefix}谈和解说得轻巧，可${roomRival ? `${roomRival.name}` : '对面'}之前干的事大伙可都记着账呢！想要我松口，先拿实在条件说话。`;
        }
        innerThought = willing
          ? `当众表态愿谈总比撕破脸强，先观察${otherTargets[0]?.name || '旁人'}的脸色，看看能不能借这桌谈出体面台阶。`
          : `先把价码咬死，绝不能在${roomRival?.name || '众人'}面前显得自己先怂了。`;
        moodDelta.hope = willing ? 9 : 2;
        moodDelta.trust = willing ? 8 : -2;
        moodDelta.anger = willing ? -8 : 3;
        moodDelta.stress = willing ? -6 : 2;
        attitudeDelta = willing ? 8 : -2;
      } else if (isBribe) {
        const greedy =
          npc.traits.agreeableness <= 0.34 ||
          /狗仔|猎头|钱庄|巨贾|黑鼠|老K|经纪人/.test(`${npc.role} ${npc.archetype}`);
        if (prevSpokenRival) {
          speech = greedy
            ? `${addressPrefix}当着${prevSpokenRival.name}的面谈价码倒够爽快！不过听见${prevSpokenRival.name}刚才的口径没？这摊子水浑得很，想让我点头，筹码得翻倍。`
            : `${addressPrefix}拿钱摆平？${prevSpokenRival.name}刚才还在遮遮掩掩，现在又想花钱封口？我干${npc.role}不吃这一套——${topBelief}！`;
          clashNotes.push(`${npc.name}与${prevSpokenRival.name}因利益条件当场翻脸`);
        } else {
          speech = greedy
            ? `${addressPrefix}既然把大家叫来谈条件，那我直说了：今天这局涉及${lex}，谁给得出真保障，我就帮谁说话。`
            : `${addressPrefix}别把所有人都当成能用钱打发的筹码。在座眼睛都亮着，${topBelief}，这不是暗箱交易能糊弄过去的。`;
        }
        innerThought = greedy
          ? `多方都在场正好抬高筹码，看看谁先扛不住压力掏出最大诚意。`
          : `这种场合提交易简直是在试探底线，绝不能被拖下水。`;
        moodDelta.anger = greedy ? 0 : 9;
        moodDelta.trust = greedy ? 2 : -8;
        moodDelta.hope = greedy ? 6 : -3;
        attitudeDelta = greedy ? 3 : -8;
      } else {
        // Confrontation / Open Roundtable (default dramatic clash!)
        if (prevSpokenRival) {
          speech = isAncient
            ? `${addressPrefix}听见${prevSpokenRival.name}方才那番辩白我都替他脸红！今日众人皆在座，围绕${lex}何必再藏着掖着？${topBelief}，敢不敢当众对质到底！`
            : `${addressPrefix}听见${prevSpokenRival.name}刚才那话我就想笑——都当面对质了还在打太极？关于${lex}，我把话放这儿：${topBelief}，今天谁撒谎谁下不来台！`;
          innerThought = `${prevSpokenRival.name}果然想在众人面前先抢话语权，必须立刻顶回去把火引到他身上！`;
          moodDelta.anger = 10;
          moodDelta.stress = 7;
          moodDelta.trust = -5;
          attitudeDelta = -6;
          clashNotes.push(`${npc.name}当面戳破${prevSpokenRival.name}的说辞，现场火药味拉满`);
        } else if (prevSpokenAlly) {
          speech = isAncient
            ? `${addressPrefix}${prevSpokenAlly.name}方才已把话挑明，在下再添一句：${topBelief}。${roomRival ? `${roomRival.name}莫要再装聋作哑了！` : '诸位今日须给个准信！'}`
            : `${addressPrefix}我站${prevSpokenAlly.name}这边——刚才他已经说到点子上了。${topBelief}，${roomRival ? `${roomRival.name}，你今天别想再蒙混过关！` : '大家把底牌全亮在桌面上吧！'}`;
          innerThought = `顺着${prevSpokenAlly.name}的话头趁热施压，正好借${world.player.name}攒的这场局逼对面松口。`;
          moodDelta.hope = 5;
          moodDelta.trust = 4;
          moodDelta.stress = 3;
          attitudeDelta = 5;
          allyNotes.push(`${npc.name}帮腔声援${prevSpokenAlly.name}形成合围`);
        } else {
          speech = isConfront
            ? `${addressPrefix}既然把${otherTargets.map((t) => t.name).slice(0, 2).join('、')}全拉进同一间屋子摊牌，那我也不藏着了——${topBelief}。${
                roomRival ? `至于某些人背地里在${lex}上动的手脚，今天正好当面算清！` : `谁心里有鬼，今天一照面就藏不住！`
              }`
            : `${addressPrefix}大伙儿难得碰个正着，我就直说我的底线：${topBelief}。${
                roomRival ? `眼下最该表态的不是我，是坐我对面的${roomRival.name}。` : `围绕${lex}，接下来怎么走，听听各位还有什么真话。`
              }`;
          innerThought = `被拉进这场多人对局，必须先声夺人定住调子，护住“${extractNaturalSnippet(npc.secretAgenda, 24)}”。`;
          moodDelta.stress = 6;
          moodDelta.anger = isConfront ? 7 : 3;
          attitudeDelta = isConfront ? -3 : 1;
        }
      }

      spokenSoFar.push({ npc, speech });
      reactions.push({
        npcId: npc.id,
        npcName: npc.name,
        npcRole: npc.role,
        speech,
        innerThought,
        moodDelta,
        attitudeDelta,
      });
    }

    const namesLabel = targets.map((t) => t.name).join('、');
    const clashSummary =
      clashNotes[0] ||
      allyNotes[0] ||
      (isMediation
        ? `${namesLabel}在你的撮合下罕见同框表态，部分对立情绪出现松动`
        : `${namesLabel}当面亮明各自底线，暗流博弈彻底摆上台面`);

    return { reactions, clashSummary };
  }
}
