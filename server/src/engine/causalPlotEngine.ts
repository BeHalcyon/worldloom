import type {
  ConfrontationExchange,
  ConfrontationScene,
  InteractionPulse,
  NpcAgent,
  RumorEntity,
  SocialPost,
  ThemeStyle,
  WorldEvent,
  WorldState,
  WorldVitals,
  WorldZone,
} from '@worldloom/shared';
import { MemoryEngine } from './memoryEngine.js';

export type KnowledgeChannel =
  | 'initial_knowledge'
  | 'direct_whisper'
  | 'witnessed'
  | 'heard_from_peer'
  | 'global_event'
  | 'player_told';

export interface KnowledgeProvenance {
  learnedAtTick: number;
  sourceNpcId?: string;
  sourceLabel: string;
  channel: KnowledgeChannel;
  zoneId: string;
  confidence: number;
}

export interface EpistemicFact {
  id: string;
  factKey: string;
  title: string;
  content: string;
  originTick: number;
  originZoneId?: string;
  originActorId?: string;
  visibility: 'private' | 'zone_local' | 'network_rumor' | 'global_broadcast';
  knowers: Record<string, KnowledgeProvenance>;
}

export interface BreakingPointRecord {
  npcId: string;
  npcName: string;
  tick: number;
  label: string;
  actionSummary: string;
  zoneId: string;
}

export interface CausalLink {
  id: string;
  tick: number;
  causeLabel: string;
  effectLabel: string;
  actorIds: string[];
}

export interface CausalWorldState {
  facts: Record<string, EpistemicFact>;
  breakingPoints: Record<string, BreakingPointRecord>;
  lastBreakingPointTick?: number;
  lastConfrontationTick?: number;
  confrontationCooldowns: Record<string, number>;
  causalLinks: CausalLink[];
  /** Raw private whisper strings mapped to owner npcId for strict leak guarding */
  privateWhisperSecrets: Array<{
    factId: string;
    ownerNpcId: string;
    text: string;
    tokens: string[];
    tick: number;
  }>;
}

type WorldWithCausal = WorldState & {
  __causalState?: CausalWorldState;
};

export interface BreakingPointBlueprint {
  label: string;
  headline: string;
  actionSummary: string;
  speech: string;
  innerCause: string;
  motiveEval: string;
  strategicChoice: string;
  vitalsImpact: Partial<WorldVitals>;
  relationshipShifts?: Record<string, number>;
  spawnRumor?: {
    title: string;
    content: string;
    truthfulness: number;
    emotionalCharge: 'fear' | 'anger' | 'hope' | 'scandal';
  };
  severity: 'high' | 'critical';
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function makeId(prefix: string, tick: number, salt: number): string {
  return `${prefix}_${tick}_${salt}_${Math.random().toString(36).slice(2, 6)}`;
}

function extractSecretTokens(text: string): string[] {
  const tokens: string[] = [];
  // Catch explicit codes / identifiers like SECRET_CODE_9981, TOKEN-123, etc.
  const codeMatches = text.match(/[A-Za-z0-9_-]{5,}/g) || [];
  tokens.push(...codeMatches);
  // Also store trimmed core phrase if short/distinctive
  const trimmed = text.trim();
  if (trimmed.length >= 6) {
    tokens.push(trimmed.slice(0, Math.min(18, trimmed.length)));
  }
  return Array.from(new Set(tokens));
}

/**
 * Strips system/UI meta prefixes from event titles so NPCs never speak like game narration.
 */
export function sanitizeEventTitleForSpeech(title: string): string {
  return title
    .replace(/^【[^】]+】\s*/g, '')
    .replace(
      /^(推演启幕|世界线分裂|造物主托梦|新流言发酵|命运卡牌触发|突发异变|临界点|临界破局|转折点|舆论风暴|正面交锋|破防抉择|抉择拍板|危机抉择降临|危机抉择|线索入档|证据质询|世界线结局|谎言穿帮|谎言曝光|因果余波|延迟余波|局势演化|AI演化|潜行者与.+密谈)[：:\s→-]*/g,
      ''
    )
    .replace(/\s*·\s*/g, '，')
    .trim();
}

function isMetaOrPrivateEventTitle(title: string): boolean {
  return /^(推演启幕|世界线分裂|造物主托梦|危机抉择降临|世界线结局|线索入档|潜行者与.+密谈)/.test(title.trim());
}

/**
 * Bespoke Character Breaking Points for all 48 built-in characters across 4 themes.
 * Each breaking point is directly anchored in the character's bio & secretAgenda.
 */
const SIGNATURE_BREAKING_POINTS: Record<string, BreakingPointBlueprint> = {
  // ===== 1. Layoff Eve (Corporate) =====
  npc_vp: {
    label: '单方面冻结期权审批',
    headline: '沈致远绕过技术线紧急提交22%清退方案，期权归属窗口骤生变数',
    actionSummary: '面对失控压力，沈致远动用总裁办签字权单方面冻结离职与期权归属审批，强推22%精准瘦身以保董事会交代。',
    speech: '现金流跑道只剩三个季度，继续拖延只会让星云全员陪葬——今天起启动22%结构重整，所有期权审批暂缓至交接验收完成。',
    innerCause: '董事会盈利红线逼近且楼内失序加剧',
    motiveEval: '若再向技术派妥协，我接任CEO的筹码与本轮融资都将泡汤',
    strategicChoice: '先下手锁死审批权，把压力转嫁到交接节点上',
    vitalsImpact: { order: 4, trust: -14, panic: 12, morale: -10 },
    relationshipShifts: { npc_cto: -22, npc_tech_lead: -20, npc_union_fe: -18 },
    severity: 'critical',
  },
  npc_cto: {
    label: '公开辞职信震荡全楼',
    headline: 'CTO林深在全员频道发布辞职抗议信，愿以个人股权兜底核心研发',
    actionSummary: '林深忍无可忍放弃幕后斡旋，公开宣布拒绝签署裁员名单，并以联合创始人身份要求高管率先降薪留住一线工程师。',
    speech: '星云的推理引擎是一行行代码熬出来的，不是PPT裁出来的！如果董事会非要卡在行权前十一天清退老兄弟，这封辞职信我今天先签。',
    innerCause: '降薪保团队的闭门游说陷入死局，管理层执意牺牲研发',
    motiveEval: '继续沉默就是替短视资本背书，与其看着心血散伙，不如亮明底线赌一把',
    strategicChoice: '公开掀桌倒逼董事会重新评估技术资产流失代价',
    vitalsImpact: { trust: 10, morale: 12, order: -10, panic: 8 },
    relationshipShifts: { npc_vp: -24, npc_tech_lead: 18, npc_dba: 16 },
    severity: 'critical',
  },
  npc_tech_lead: {
    label: '加密封存核心集群Runbook',
    headline: '首席架构师陆燃锁死GPU推理集群完整运维手册，要求白纸黑字兑现期权',
    actionSummary: '陆燃停止无偿交接，将核心调度集群排障文档设为高管只读之外的加密库，明言在期权加速归属书面落地前拒绝移交权限。',
    speech: '连续八个月扛着推理集群SLA没出过一次P0，临到行权还剩十一天就想过河拆桥？集群完整Runbook我先封存，什么时候白纸黑字保住兄弟们的期权，什么时候谈交接。',
    innerCause: '高压下察觉高管企图榨干交接后卡点清退',
    motiveEval: '手里唯一的硬筹码就是生产集群调度架构，绝不能让团队白干',
    strategicChoice: '冻结运维知识交接，用技术不可替代性逼出平等谈判',
    vitalsImpact: { order: -12, resources: -8, panic: 10, morale: 6 },
    relationshipShifts: { npc_vp: -22, npc_cto: 14, npc_union_fe: 16 },
    spawnRumor: {
      title: '核心集群交接停摆',
      content: '陆燃已封存推理集群关键运维文档，若高管拒绝保障期权归属，周五线上服务恐无人兜底！',
      truthfulness: 86,
      emotionalCharge: 'anger',
    },
    severity: 'critical',
  },
  npc_hrbp: {
    label: '匿名塞出真实约谈预警名单',
    headline: '玻璃谈话室惊现匿名预警纸条，第一批约谈对象提前获知内情',
    actionSummary: '良心彻底压倒职业恐惧，苏婉趁换班将第一批约谈名单与N+2争取要点匿名塞给几位老同事，彻底打乱了高管的保密节奏。',
    speech: '有些程序我实在没法再闭着眼睛按流程走了……名单上的人都是并肩熬过通宵的同事，至少该在被叫进玻璃房之前知道自己的真实处境。',
    innerCause: '看着老同事还在赶方案却浑然不知自己就在首批约谈名单里',
    motiveEval: '虽然可能丢掉饭碗，但眼睁睁看他们毫无防备被卡期权，我一辈子过不去',
    strategicChoice: '暗中放出预警并争取更高补偿底线，打破信息黑箱',
    vitalsImpact: { trust: -6, panic: 12, order: -8, morale: 4 },
    relationshipShifts: { npc_vp: -28, npc_intern: 22, npc_union_fe: 18 },
    spawnRumor: {
      title: 'HR首批真实约谈名单外泄',
      content: '玻璃谈话室流出一份手写预警名单，多位老员工提前得知自己被列入周五约谈！',
      truthfulness: 90,
      emotionalCharge: 'scandal',
    },
    severity: 'high',
  },
  npc_gossip_pm: {
    label: '高清残页截图引爆脉脉热榜',
    headline: '茶水间“30%瘦身残页”高清实拍冲上科技圈热搜，外部热议井喷',
    actionSummary: '为防止边缘业务线悄无声息被裁，周可可直接把残页完整细节匿名贴上脉脉热榜，用全网舆论把水彻底搅浑以自保。',
    speech: '别装看不见了，纸包不住火！打印机里掉出来的半页测算表已经全网刷屏，高管现在就算想偷偷砍掉边缘业务线，也得先问问热搜同不同意。',
    innerCause: '察觉边缘产品线危在旦夕且私下打听不到保命承诺',
    motiveEval: '只有把全楼和外界的视线都引爆，管理层才腾不出手悄悄动我',
    strategicChoice: '主动把独家素材抛向公域流量，借舆论风暴换取缓冲时间',
    vitalsImpact: { panic: 14, trust: -12, order: -8 },
    relationshipShifts: { npc_vp: -20, npc_pr_dir: -24, npc_reporter: 18 },
    severity: 'high',
  },
  npc_union_fe: {
    label: '拉起三百人联合公开信与缓工倒计时',
    headline: '陈野在天台发起《星云研发契约尊严公开信》，联署人数迅速破百',
    actionSummary: '陈野不再忍耐，把匿名互助文档正式转为实名联署公开信，号召全研发在透明赔偿与期权加速方案公布前暂停一切非紧急代码合并。',
    speech: '上家大厂暴力裁员的账我吃过一次，绝不会再吃第二次！联署文档已经上线，今天只要超过半数研发签名，高管就必须把N+3和期权条款摊在阳光下谈。',
    innerCause: '群体愤怒沸腾而高管依旧敷衍拖延',
    motiveEval: '单打独斗只会被逐个击破，唯有集体契约议价才能赢得体面',
    strategicChoice: '发起正式联署公开信与缓工施压，把暗潮推向明牌博弈',
    vitalsImpact: { order: -14, morale: 10, panic: 10, trust: -4 },
    relationshipShifts: { npc_vp: -25, npc_tech_lead: 16, npc_intern: 18 },
    severity: 'critical',
  },
  npc_dba: {
    label: '匿名公开HR系统凌晨导出审计日志',
    headline: '带精确时间戳的HR系统批量导出日志现身研发群，实锤管理层早有预谋',
    actionSummary: '许默战胜了对追责的恐惧，脱敏抹去个人指纹后，将今早04:17分HR系统批量导出百人权限表的原始审计日志发给了研发与媒体。',
    speech: '时间戳不会撒谎——凌晨四点十七分，HR后台确实批量拉取了整整一百八十条权限停用预案。我只把原始审计记录摆出来，真假诸位自己对照。',
    innerCause: '良心煎熬达到顶点，官方仍在对外否认存在名单',
    motiveEval: '虽然担着合规风险，但技术人的底线是不替谎言掩盖审计记录',
    strategicChoice: '放出脱敏审计铁证，彻底击碎模棱两可的官方话术',
    vitalsImpact: { trust: -10, panic: 12, order: -8 },
    relationshipShifts: { npc_vp: -26, npc_tech_lead: 20, npc_reporter: 18 },
    spawnRumor: {
      title: '04:17权限批量导出审计日志实锤',
      content: '安全审计日志证实今晨四点十七分有人批量导出百余名员工停权清单，时间戳铁证如山！',
      truthfulness: 95,
      emotionalCharge: 'scandal',
    },
    severity: 'critical',
  },
  npc_intern: {
    label: '工位大厅当众哽咽质问转正承诺',
    headline: '应届实习生林小桃转正答辩前情绪崩溃，工位大厅群情激愤',
    actionSummary: '刚签下合租房合同的林小桃在工位大厅当众哽咽质问答辩是否已被内定取消，真挚的无助瞬间点燃了全大厅工程师的共情与怒火。',
    speech: '离转正答辩只剩三天，我刚借钱交完旁边合租房的押一付三……哪怕真的要砍名额，能不能给我们这些刚出校门的人一句痛快实话，别让大家像傻子一样熬夜改PPT？',
    innerCause: '极度恐惧失去校招身份却始终得不到任何明确答复',
    motiveEval: '再卑微地私下打听也没人理睬，只能把委屈当众问出来求一个准信',
    strategicChoice: '公开泣声质问管理层，意外成为引爆全厅共情的导火索',
    vitalsImpact: { morale: -8, panic: 10, trust: -8 },
    relationshipShifts: { npc_hrbp: 12, npc_union_fe: 18, npc_vp: -18 },
    severity: 'high',
  },
  npc_algo_eng: {
    label: '大堂公开签署竞品双倍意向书',
    headline: '多模态算法专家韩景川当众签约竞品绿色通道，核心研发军心剧震',
    actionSummary: '经过冷静的收益折现测算，韩景川认定星云内耗已不可逆，径直走下大堂当着众人的面与猎头签署竞品意向协议。',
    speech: '我算过留在这里的风险期望值，已经彻底为负。与其花三十六小时陪高管玩猜谜游戏，不如去尊重技术履历的地方——竞品的意向书我签了。',
    innerCause: '管理层混乱失序使留任期望收益跌破底线',
    motiveEval: '情绪抗议没有溢价，趁估值未跌穿先锁定外部高薪Offer才是最优解',
    strategicChoice: '公开兑现外部Offer离场，客观上放大管理层的人才流失恐慌',
    vitalsImpact: { resources: -10, morale: -10, order: -6, panic: 8 },
    relationshipShifts: { npc_headhunter: 22, npc_vp: -16, npc_tech_lead: -8 },
    severity: 'high',
  },
  npc_headhunter: {
    label: '包车围楼发起双倍薪资挖角闪电战',
    headline: '猎头顾明轩在大堂支起竞品直通终面绿色通道，星云核心人才告急',
    actionSummary: '顾明轩看准恐慌顶点，直接把竞品VP拉进咖啡吧视频终面，群发双倍薪资签约包，精准狙击星云推理与多模态两大王牌组。',
    speech: '各位星云的架构师和算法大牛，咖啡我请——对面大厂的终面专线就在我手机里，今天下午四点前签约直接给现薪乘二加签字费，不用等到周五看谁脸色！',
    innerCause: '星云内部猜忌与焦虑已达完美收割窗口',
    motiveEval: '只要趁这三小时撬走两位核心大牛，百万猎头佣金立刻落袋',
    strategicChoice: '高调开启现场挖角绿色通道，把内部恐慌直接变现为人才迁移',
    vitalsImpact: { order: -8, resources: -10, panic: 8, trust: -6 },
    relationshipShifts: { npc_vp: -25, npc_pr_dir: -20, npc_algo_eng: 18 },
    severity: 'high',
  },
  npc_reporter: {
    label: '抢发十万加爆文《百亿AI神话崩塌前夜》',
    headline: '江晚照深度特稿全网推送！星云裁员卡期权内幕引爆资本圈震荡',
    actionSummary: '江晚照凑齐双信源交叉印证，抢在公关拦截前发出重磅长文，投资人与客户电话瞬间打爆总裁办。',
    speech: '双信源交叉核验完毕，稿件已经全网定时推送——《百亿AI神话崩塌前夜：谁在期权归属前十一天按下裁员键》。公关部如果还想靠删帖遮天，恐怕晚了十分钟。',
    innerCause: '一线爆料与内部日志形成闭合证据链，黄金发稿窗口仅剩片刻',
    motiveEval: '一篇真正扎穿资本神话的深度调查足以定义年度科技报道',
    strategicChoice: '抢先全网发稿，彻底夺走管理层的舆论控盘权',
    vitalsImpact: { panic: 14, trust: -12, order: -10 },
    relationshipShifts: { npc_pr_dir: -30, npc_vp: -28, npc_gossip_pm: 16 },
    severity: 'critical',
  },
  npc_pr_dir: {
    label: '强行锁帖并冲进总裁办倒逼N+2底线方案',
    headline: '公关总监唐镜双线亮剑：紧急压制外网热搜同时拍桌逼高层拿出诚意赔偿',
    actionSummary: '眼看舆情濒临核爆，唐镜一边启动危机撤稿预案，一边直接闯入总裁办摊牌：若今天不把N+2与期权过渡方案摆上桌面，公关部将拒绝替空话背书。',
    speech: '舆情传播系数已经爆表，光靠删帖只会把反噬放大十倍！我在外头替公司挡枪，总裁办今天就必须把可落地的N+2补偿细则拍出来，否则这把火谁也扑不灭。',
    innerCause: '外网爆文与内网骚动叠加，常规危机公关话术彻底失灵',
    motiveEval: '堵不如疏，只有倒逼高管拿出真金白银的妥协，才能保住公司体面和我的职业声誉',
    strategicChoice: '对外止血同时对内施压，强迫决策层在体面和崩盘之间二选一',
    vitalsImpact: { order: 6, trust: -4, panic: -6, morale: 4 },
    relationshipShifts: { npc_reporter: -18, npc_vp: -10, npc_hrbp: 14 },
    severity: 'high',
  },

  // ===== 2. FrostRing-7 (Frostpunk) =====
  npc_governor: {
    label: '颁布极夜铁腕应急封锁令',
    headline: '总督秦寒山强行封锁C区与反应堆闸口，宣布按生存配额军管全舱',
    actionSummary: '面对失控危局，秦寒山不再解释，直接签发《极夜第七号军管令》，以武装守卫封死C区秘库并削减非核心岗位配给。',
    speech: '破冰车队哪怕晚到七天，C区这批火种口粮就是最后八成人的活路！骂我暴君也好，冷血也罢，今天起全穹顶执行战时配额，敢越封锁线半步一律按危及全舱论处。',
    innerCause: '恐慌与抗议正在逼近哄抢临界点，一旦秘库耗空全舱将团灭',
    motiveEval: '温和解释已挡不住饥寒交迫的人群，唯有铁腕军管能强撑到救援抵达',
    strategicChoice: '以秩序换生存，宁背千古骂名也要锁死最后储备',
    vitalsImpact: { order: 14, trust: -14, panic: 10, morale: -12 },
    relationshipShifts: { npc_miner_boss: -24, npc_doctor: -18, npc_sec_cap: -10 },
    severity: 'critical',
  },
  npc_doctor: {
    label: '携患儿病历静坐议会门前强求滤芯',
    headline: '首席医师白芷以辞去总医官相逼，当众质问议会为何扣留医疗滤芯',
    actionSummary: '看着缺氧病房里喘息微弱的孩子，白芷脱下染血白大褂，手捧十二份重症病历静立议会闸门前，感召全穹顶居民齐聚声援。',
    speech: '医疗站最后三组高效滤芯撑不到明早六点，十二个孩子正躺在病床上大口喘气。如果为了所谓的长远算计连身边的孩子都能放弃，那这座穹顶就算撑到春天也早已死了！',
    innerCause: '医疗站滤芯告竭且议会仍以储备机密为由拒不放行',
    motiveEval: '温顺递交申请已经救不了人，必须用全舱声望逼出人道底线',
    strategicChoice: '公开亮出病历与辞呈，用道德感召力倒逼C区优先放行医疗物资',
    vitalsImpact: { trust: 12, morale: 10, order: -8, panic: -4 },
    relationshipShifts: { npc_governor: -16, npc_mother: 22, npc_sec_cap: 18 },
    severity: 'critical',
  },
  npc_miner_boss: {
    label: '拉响反应堆停堆半小时警示汽笛',
    headline: '工团领袖雷震带人降下副热力阀！反应堆嗡鸣骤降逼议会公开C区',
    actionSummary: '怒火攻心的雷震率工团拉响停堆警报并将副回路降至安全怠速半小时，限令总督立刻交出C区钥匙接受三方清点。',
    speech: '老子带兄弟在六十度炉膛边铲了十二年霜，喝稀汤我们没哼过一声，可凭什么有人躲在C区啃牛肉罐头？副阀我先压到怠速半小时，不开库清点，谁也别想舒舒服服烤暖气！',
    innerCause: '积怨与特权疑云突破忍耐极限，口头交涉彻底无效',
    motiveEval: '不亮出工团攥在手里的供热命脉，议会老爷永远把矿工当苦力',
    strategicChoice: '制造可控停堆震慑，强迫议会立刻接受公开核查',
    vitalsImpact: { order: -16, resources: -10, panic: 14, trust: -6 },
    relationshipShifts: { npc_governor: -28, npc_sec_cap: -20, npc_young_miner: 20 },
    severity: 'critical',
  },
  npc_reactor_eng: {
    label: '独闯超低温霜室手动稳压泄霜',
    headline: '陈工冒死钻入零下五十度外环管廊手动清霜，怒斥各方停止内斗',
    actionSummary: '眼看主供氧阀结霜逼近红线，陈工不顾手脚冻伤独自冲进外环管廊手动泄压除霜，拖着冰碴走出舱门时把扳手重重砸在地上震慑全场。',
    speech: '主阀气压刚才差点跌穿零点六二！外头吵得震天响，管子里多结三毫米冰全舱都得窒息。阀我拼命抢回来了，谁今天再敢往反应堆砸东西，先从我陈工身上跨过去！',
    innerCause: '供氧塔热力学仪表逼近不可逆停机红线',
    motiveEval: '政治口号救不了主阀，我必须用命把压力拉回安全区才能让两派闭嘴',
    strategicChoice: '冒险亲自抢修并以硬核专业威信强行止暴',
    vitalsImpact: { resources: 12, order: 8, panic: -10, morale: 10 },
    relationshipShifts: { npc_miner_boss: 14, npc_governor: 14, npc_doctor: 16 },
    severity: 'high',
  },
  npc_sec_cap: {
    label: '当众卸下枪栓拒绝镇压平民',
    headline: '治安队长霍刚哗变倒戈！宣布武装队只守公道不护私仓',
    actionSummary: '想到医疗站里正靠微弱氧气维持呼吸的妹妹，霍刚在C区铁门前当众卸下步枪弹匣，宣布治安队拒绝向手无寸铁的矿工和母亲开火。',
    speech: '我妹妹就躺在医疗站三号床吸氧。总督，您让我守秩序我认，可让我拿枪口指着讨公道的街坊去护一扇谁也不准看清的铁门——这把枪的弹匣我今天当众卸了！',
    innerCause: '强硬镇压指令与家人安危、职业良知发生剧烈撕裂',
    motiveEval: '继续盲从只会把庇护所推入血腥内战，公开亮明底线才能逼高层透明化',
    strategicChoice: '放下镇压武器转为中立护民力量，彻底改写武力平衡',
    vitalsImpact: { order: -8, trust: 14, morale: 12, panic: -6 },
    relationshipShifts: { npc_governor: -30, npc_doctor: 22, npc_miner_boss: 20 },
    severity: 'critical',
  },
  npc_smuggler: {
    label: '凿开C区通风暗管黑市高价抛售滤芯',
    headline: '黑鼠阿九打通C区秘密通风管，高价滤芯与止痛药暗流席卷水培舱',
    actionSummary: '恐慌达到高点，阿九直接动用暗管路线顺出数盒备用滤芯与罐头，在黑市漫天要价的同时偷偷把暗道草图卖给了激进矿工。',
    speech: '别拿官方配给券糊弄我，现在全穹顶最硬的通货就是崭新滤芯和青霉素！C区通风管的口子我已经撬开了，出得起价的今晚就能多活七天，出不起的自己去听议会念条例吧。',
    innerCause: '秩序松动与匮乏恐慌造就绝佳黑市套利窗口',
    motiveEval: '官方靠不住，趁乱捞够防寒服和硬通货才是唯一活路',
    strategicChoice: '撬开秘密通道双重套利，顺手把水搅得更浑掩护自己脱身',
    vitalsImpact: { resources: -8, trust: -10, panic: 10, order: -8 },
    relationshipShifts: { npc_sec_cap: -24, npc_doctor: -20, npc_young_miner: 12 },
    severity: 'high',
  },
  npc_preacher: {
    label: '配给广场极夜末日狂热布道',
    headline: '灰袍莫沉在配给广场宣称救援全灭，点燃极夜宿命恐慌浪潮',
    actionSummary: '莫沉趁寒流怒吼登上食堂高台，用极富催眠感的末世预言宣称外界早成冰原坟场，鼓动绝望的人群彻底推翻旧议会。',
    speech: '听见穹顶铁壳在零下七十度里呻吟了吗？七十二小时救援是哄骗羔羊的摇篮曲！外界早已死寂无声，继续跪在旧议会脚下领稀汤，我们只会一块冻成冰雕！',
    innerCause: '群体绝望与低温恐惧达到极易催眠共振的阈值',
    motiveEval: '旧秩序摇摇欲坠，此刻只需一把宿命之火就能接管全舱精神权威',
    strategicChoice: '公开布道放大末日绝望，借恐慌凝聚狂热追随者',
    vitalsImpact: { panic: 16, order: -14, morale: -12, trust: -10 },
    relationshipShifts: { npc_governor: -25, npc_anchor: -22, npc_scout: -24 },
    severity: 'critical',
  },
  npc_anchor: {
    label: '顶着停职禁令全舱直播原始救援杂音',
    headline: '广播员夏岚违抗封口令公开电台真实录音，全穹顶鸦雀无声倾听微弱呼号',
    actionSummary: '夏岚反锁广播室门，将截获的那段夹杂暴风雪杂音的微弱救援电波一刀未剪地推上全舱扬声器，把残酷却真实的希望交由全舱共同判断。',
    speech: '我关掉了议会审稿开关——接下来请全穹顶所有人自己听这段原始频段！信号确实极弱，风雪随时可能吞没它，但它不是谎言，外头真的有人正朝我们开过来！',
    innerCause: '谣言宣称救援已死，而官方仍要求隐瞒信号微弱的实情',
    motiveEval: '谎言哪怕出于好意，一旦穿帮就会摧毁全部信任；只有原始真相能击穿阴谋论',
    strategicChoice: '强行全舱实况播报原始无线电信号，用透明重建希望',
    vitalsImpact: { trust: 14, morale: 10, panic: -8, order: -4 },
    relationshipShifts: { npc_preacher: -26, npc_scout: 20, npc_governor: -10 },
    severity: 'high',
  },
  npc_scout: {
    label: '孤身闯入零下六十度暴风雪架设中继天线',
    headline: '雪原侦察员陆远行强开一号气闸孤身出舱，誓将破冰车队引向穹顶',
    actionSummary: '不愿再听舱内无休止争吵，陆远行背起最后两组备用锂电池强行开启一号气闸，迎着刀割般的白毛风冲向山脊中继塔。',
    speech: '里头吵三天也吵不来一克氧气。东南山脊那发照明弹是我亲眼盯到的——电池我背走了，两小时内只要山脊中继灯亮起来，全舱就知道谁在撒谎！',
    innerCause: '舱内内耗拖延了宝贵的地表引导窗口，救援信号随时会彻底失联',
    motiveEval: '与其在屋内看着大家互撕冻死，不如赌上性命把外头的破冰车队真正引回来',
    strategicChoice: '毅然单人出舱强架中继天线，用行动粉碎绝望谣言',
    vitalsImpact: { morale: 16, panic: -10, resources: -6, trust: 8 },
    relationshipShifts: { npc_anchor: 22, npc_preacher: -24, npc_reactor_eng: 16 },
    severity: 'high',
  },
  npc_mother: {
    label: '怀抱病童走入配给广场泣血陈词',
    headline: '水培区母亲林素心怀抱吸氧面罩质问两派，配给广场怒吼戛然而止',
    actionSummary: '眼看冲突一触即发，林素心举起女儿半空的便携氧气瓶走进对峙人群正中，一番朴素却撕心裂肺的诘问让剑拔弩张的两派瞬间失语。',
    speech: '我不管谁坐议会大厅、谁管C区钥匙！我女儿才八岁，她瓶里的氧只剩两格了——你们今天把阀门砸了、把彼此打倒了，谁来把明早的空气还给医疗站的孩子？！',
    innerCause: '两派冲突即将波及供氧管路，女儿生死悬于一线',
    motiveEval: '普通居民再不站出来发声，野心和怒火就会吞掉所有人',
    strategicChoice: '以母亲的血泪唤醒全舱底线良知，强行降温对抗情绪',
    vitalsImpact: { trust: 10, panic: -8, morale: 10, order: 6 },
    relationshipShifts: { npc_doctor: 20, npc_miner_boss: 10, npc_governor: -8 },
    severity: 'high',
  },
  npc_clerk: {
    label: '暗中向工团与医护交出C区双份原始账本',
    headline: '书记官周文渊临阵倒戈献出备用账本！C区每一箱罐头与滤芯流向全曝光',
    actionSummary: '眼见议会威信摇摇欲坠，精明胆怯的周文渊立刻掏出藏在夹层里的备份账本交给医护与工团，以此换取自己不被清算的豁免承诺。',
    speech: '依据应急条例第七款，我只是忠实记录每一克热卡的去向——这本副账写得清清楚楚，C区到底存了多少罐头、多少组医疗滤芯，诸位自己核对，别算在我一个书记官头上！',
    innerCause: '恐慌与抗议失控，判断旧议会极可能在这场风暴中翻船',
    motiveEval: '账本就是我唯一的保命符，再死守总督船沉了谁来救我',
    strategicChoice: '提前抛售核心机密账本完成政治跳船，彻底引爆透明度海啸',
    vitalsImpact: { order: -10, trust: -6, panic: 10, resources: 6 },
    relationshipShifts: { npc_governor: -32, npc_miner_boss: 16, npc_doctor: 14 },
    spawnRumor: {
      title: 'C区完整储备副账曝光',
      content: '书记官交出的原始账本证实C区确实存有大量医疗滤芯与七日应急口粮，此前议会隐瞒了真实数字！',
      truthfulness: 96,
      emotionalCharge: 'scandal',
    },
    severity: 'high',
  },
  npc_young_miner: {
    label: '抡起管钳带头冲击C区密闭铁门',
    headline: '年轻矿工阿拓彻底暴走！高举管钳率众猛砸C区铁门引发冲突',
    actionSummary: '被怒火与流言彻底点燃的阿拓再也不等上面谈判，抡起沉重管钳一马当先冲向C区铁门，与守门治安队爆发剧烈推搡。',
    speech: '谈个屁！他们关在里面吃香喝辣，让我们在管子里冻得手指头都掰不开！怕死的往后站，今天这扇C区铁门老子先砸开给全舱看看！',
    innerCause: '满腔热血被连续传闻与压抑彻底引爆',
    motiveEval: '再忍下去就会被人当胆小鬼欺负到死，先动手砸门才能抢回公道',
    strategicChoice: '率众强闯C区禁区，把潜在不满变成正面治安冲突',
    vitalsImpact: { order: -16, panic: 14, trust: -8, morale: -4 },
    relationshipShifts: { npc_sec_cap: -28, npc_governor: -24, npc_miner_boss: 10 },
    severity: 'critical',
  },

  // ===== 3. Echo Valley (Coastal) =====
  npc_mayor: {
    label: '孤注一掷公开三成渔民转型基金方案',
    headline: '镇长温明哲顶着贿选骂名公开财政底牌：三成土地收益永久直补渔民转型',
    actionSummary: '眼看公投撕裂失控，温明哲不再藏掖，直接把财政白皮书与三成收益定向补偿渔民船贷的草案公之于众，赌上政治前途求一份和解。',
    speech: '骂我拿财政换选票也好，说我向财团低头也罢——这本镇财政赤字账今天就摊在钟楼底下！要么把三成土地收益写进永久渔民补偿基金，要么看着学校和码头一块枯死。',
    innerCause: '流言与对立将公投推向彻底撕裂，保守沟通再无出路',
    motiveEval: '藏着折中方案只会两头挨骂，不如把全部筹码亮在阳光下争取摇摆选民',
    strategicChoice: '主动披露财政赤字与转型基金底牌，强行重启务实对话',
    vitalsImpact: { trust: 12, morale: 10, panic: -8, order: 6 },
    relationshipShifts: { npc_guild_chief: 16, npc_principal: 18, npc_podcaster: -18 },
    severity: 'high',
  },
  npc_guild_chief: {
    label: '号召百年渔船排阵封锁港湾航道',
    headline: '海伯陈守义吹响老港铜哨！二十艘渔船横列海湾抗议资本傲慢收购',
    actionSummary: '忍无可忍的老船长站上防波堤吹响出海铜哨，号召全镇渔船在展厅正对的海面一字排开，誓言若不给渔民永久共管席位绝不让步。',
    speech: '我在回声谷看潮起潮落四十年，没见过这么拿乡亲当傻子糊弄的！资本想买这片海可以，先看看码头外头二十条船答应不答应——没有渔民共管席位，这港湾一寸不卖！',
    innerCause: '感受到财团傲慢敷衍与流言挑衅触及乡土尊严底线',
    motiveEval: '空口抗议挡不住西装革履的说客，必须展示百年渔港真正的凝聚力',
    strategicChoice: '集结渔船封锁港湾造势，迫使镇府与财团正视渔民席位诉求',
    vitalsImpact: { order: -12, panic: 10, morale: 8, trust: -6 },
    relationshipShifts: { npc_lobbyist: -26, npc_fisherman: 22, npc_mayor: -12 },
    severity: 'critical',
  },
  npc_lobbyist: {
    label: '暗中删改环评附件并投放定向恐吓广告',
    headline: '财团说客维克多被曝紧急替换环评附件，同时投放撤资倒计时广告施压选民',
    actionSummary: '眼看赞成票滑坡，维克多动用公关经费在全镇手机推送“公投不通过即刻撤资”定向广告，并试图用简化版摘要替换含海水升温2℃细节的完整环评。',
    speech: '从商业合规角度讲，我们提交的都是符合现行标准的摘要文件。至于各位是否愿意为了两度微温的理论假设放弃三千个未来岗位，市场会在明天下午给出最诚实的答案。',
    innerCause: '独立调查逼近环评海水升温2℃的核心隐忧，民调出现逆转风险',
    motiveEval: '一旦完整细节被放大，财团十城落地纪录将在回声谷折戟',
    strategicChoice: '用资本撤离恐惧对冲环保质疑，强行模糊技术漏洞抢在投票前过关',
    vitalsImpact: { trust: -14, panic: 12, order: -6 },
    relationshipShifts: { npc_journalist: -24, npc_scientist: -26, npc_guild_chief: -20 },
    severity: 'critical',
  },
  npc_journalist: {
    label: '同期刊发音频打假与财团环评隐瞒双重重磅调查',
    headline: '《回声日报》号外震动全镇！林知微同时揭穿AI伪造录音与财团2℃升温隐情',
    actionSummary: '拒绝向任何一阵营低头，林知微把完整频谱鉴伪报告和财团删减环评原始页同时印成号外发遍钟楼广场，两头不讨好却令真相大白。',
    speech: '阿K播客里那段十八秒录音在第七秒有明显AI拼接断层，是假的！但财团隐藏的局部海水升温两度评估却是真的！两边的谎言我今天一块钉在回声日报头版上！',
    innerCause: '假录音与真隐瞒同时在毒化公投，社区免疫系统濒临瘫痪',
    motiveEval: '就算同时得罪流量播客和亿万财团，新闻人的底线就是只向事实效忠',
    strategicChoice: '双线核查同步公开，用硬核证据强行把公投拉回理性轨道',
    vitalsImpact: { trust: 16, panic: -10, order: 8, morale: 10 },
    relationshipShifts: { npc_podcaster: -30, npc_lobbyist: -26, npc_scientist: 22, npc_principal: 20 },
    spawnRumor: {
      title: '双面真相号外：假录音与真环评',
      content: '回声日报实锤排污录音系AI伪造，同时揭露财团隐瞒了海水升温2℃局部风险！',
      truthfulness: 96,
      emotionalCharge: 'hope',
    },
    severity: 'critical',
  },
  npc_podcaster: {
    label: '开启百万人气情绪收割通宵直播间',
    headline: '播客主阿K挂出惊悚倒计时连麦煽动全镇，打赏飙升而广场火药味爆棚',
    actionSummary: '嗅到公投前夜最高流量红利，阿K架起补光灯开启通宵惊悚爆料直播，将未经核实的回扣阴谋论剪成十秒短视频疯狂投流。',
    speech: '家人们细思极恐！刚刚后台又有匿名U盘发来惊天大瓜，明天不把市政厅围个水泄不通，咱们回声谷就被打包卖给财团了！点赞破十万我当场念名单！',
    innerCause: '对立情绪进入沸点，直播间留存与打赏翻倍暴涨',
    motiveEval: '公投结果关我什么事，吵得越凶流量算法推得越狠',
    strategicChoice: '彻底放弃核实底线，用情绪算法把小镇对立推向高潮',
    vitalsImpact: { panic: 16, trust: -14, order: -12 },
    relationshipShifts: { npc_journalist: -25, npc_mayor: -24, npc_blogger: -22 },
    severity: 'critical',
  },
  npc_cafe_owner: {
    label: '彻夜开放灯塔咖啡馆禁播圆桌夜话',
    headline: '许念拔掉直播路由器邀全镇共饮热茶，敌对阵营首次卸下手机坐上同桌',
    actionSummary: '不忍看十五年邻里在流量撕扯中反目，许念挂起“手机入篮、禁止录像”木牌，自掏腰包熬起姜茶，硬把吵红脸的渔民和青年拉进了同一张长桌。',
    speech: '手机全放吧台筐里，摄像头关掉！在我这儿喝了十五年拿铁的老街坊，今天谁也不准念稿子、谁也不准带节奏，坐下来把心里最怕失去的东西一句句说给对面听。',
    innerCause: '邻里仇恨借短视频迅速恶化，小镇温情濒临撕裂',
    motiveEval: '只要剥离直播打赏和口号标签，大家终究是彼此认识的邻居',
    strategicChoice: '主动搭建无镜头安全对话场，用共情对冲算法极化',
    vitalsImpact: { trust: 14, morale: 14, panic: -12, order: 8 },
    relationshipShifts: { npc_guild_chief: 16, npc_entrepreneur: 16, npc_principal: 16 },
    severity: 'high',
  },
  npc_entrepreneur: {
    label: '抛出海湾科技艺术区共赢蓝图路演',
    headline: '返乡青年宋致新在广场支起模型沙盘，倡议老码头与超算中心共生改造',
    actionSummary: '眼看青年回流希望险些葬身骂战，宋致新连夜赶制出海湾生态艺术区与算力中心共生沙盘，呼吁用升级替代二选一的零和撕裂。',
    speech: '别总逼我们年轻人在背井离乡和毁掉家乡之间二选一！看看这套共生模型——老港保留渔市与文化航线，超算上闭式零排冷却，税收反哺青年返乡工坊，这才是回声谷的明天！',
    innerCause: '公投彻底滑向保守与资本的死磕，小镇未来可能双输',
    motiveEval: '只有提出超越对立的第三条路径，才能保住我的返乡梦想与运营蓝图',
    strategicChoice: '当众路演折中创新方案，抢夺中间派与年轻世代认同',
    vitalsImpact: { morale: 12, trust: 8, panic: -6, resources: 6 },
    relationshipShifts: { npc_cafe_owner: 16, npc_lobbyist: 8, npc_fisherman: 8 },
    severity: 'high',
  },
  npc_fisherman: {
    label: '将背着贷款的新渔船横堵财团展厅前坪',
    headline: '年轻渔民阿海情绪崩溃！拖车拉着新渔船横在未来展厅门前讨要船贷保障',
    actionSummary: '整夜失眠加上船贷催款短信击垮了阿海，他一怒之下联合几户渔民把刚按揭的渔船横停在玻璃展厅大门前，逼财团当场签下赔付担保。',
    speech: '我这艘船背着八十万贷款，银行下个月就扣息！你们在玻璃屋里画大饼说未来很好，海湾真要是三年没鱼，谁替我养活家里老小？不签船贷兜底书，今天这船我就不挪窝！',
    innerCause: '沉重船贷压力与排污传闻叠加，生计焦虑突破崩溃线',
    motiveEval: '体面抗议没人听，只有把生计的苦直接堵在财团门口才有人正视',
    strategicChoice: '以极端生计示威瘫痪展厅公关，硬逼各方给出实际赔付承诺',
    vitalsImpact: { order: -14, panic: 12, trust: -6 },
    relationshipShifts: { npc_lobbyist: -28, npc_guild_chief: 18, npc_sheriff: -14 },
    severity: 'critical',
  },
  npc_principal: {
    label: '发布《回声中学致全镇家长公开声明》',
    headline: '郑明德校长打破沉默！宣布以独立饮水检测与闭式冷却为背书唯一前提',
    actionSummary: '面对各方游说压力，全镇最受敬重的郑校长在钟楼前发表公开声明，亮明中间派不可动摇的两条底线，瞬间左右大批摇摆家庭选票。',
    speech: '作为教了二十年书的校长，我绝不替空洞口号背书，也不向恐慌谣言低头。我的立场只有两条：第一，第三方独立水质终身监测；第二，算力税收必须写入中学科学实验室预算！',
    innerCause: '家长群体陷入焦虑摇摆，急需理性权威划出清晰底线',
    motiveEval: '此时继续保持沉默只会让极端声音劫持下一代的未来',
    strategicChoice: '亮出有条件的理性背书标准，一举定调摇摆选民风向',
    vitalsImpact: { trust: 14, order: 10, panic: -10, morale: 10 },
    relationshipShifts: { npc_scientist: 18, npc_journalist: 18, npc_mayor: 12 },
    severity: 'high',
  },
  npc_sheriff: {
    label: '公开查获匿名U盘投递监控线索',
    headline: '治安官老高在广场叫停斗殴并亮出午夜监控截图，直指幕后刻意投毒黑手',
    actionSummary: '眼看邻里即将大打出手，老高吹响警哨强行隔开人群，并亮出昨晚有人在播客电台后巷递送匿名U盘的路口监控，震慑所有蓄意搅局者。',
    speech: '都给我住手！低头不见抬头见的乡亲，为了一段来路不明的录音就要头破血流吗？昨晚两点谁在阁楼后巷递的匿名U盘，路口监控拍得清清楚楚——谁再煽动动粗，先跟我回所里喝茶！',
    innerCause: '广场对峙濒临肢体冲突，幕后黑手持续投毒挑拨邻里',
    motiveEval: '必须亮出实证打断仇恨链条，绝不能让外来纷争毁了小镇二十年治安',
    strategicChoice: '硬核维稳叠加线索震慑，强行冷却失控现场',
    vitalsImpact: { order: 14, panic: -10, trust: 10 },
    relationshipShifts: { npc_podcaster: -24, npc_mayor: 14, npc_guild_chief: 12 },
    severity: 'high',
  },
  npc_scientist: {
    label: '当众演示闭式零排洋流模型拆穿两方谎言',
    headline: '苏博士扛着洋流模拟图杀入听证现场：闭式冷却只需多花两千万即可零污染！',
    actionSummary: '忍无可忍的苏博士直接把实验数据和预算表拍在展厅桌上，既斥责“三年鱼群绝迹”纯属伪科学，也毫不留情拆穿财团省钱不愿上闭式冷却的小算盘。',
    speech: '别拿伪科学吓唬渔民，也别拿糊弄外行的公关词骗学者！我的洋流模型清清楚楚：改用闭式循环冷却能做到零热排污，财团不过是舍不得多掏那两千万工程款！',
    innerCause: '科学结论同时遭到阴谋论和资本公关的双重歪曲',
    motiveEval: '必须把真正可行的技术折中方案与真实成本摊在公众眼前',
    strategicChoice: '用硬核科学数据同时戳破两方泡沫，指明技术破局出口',
    vitalsImpact: { trust: 16, panic: -12, morale: 12 },
    relationshipShifts: { npc_lobbyist: -24, npc_journalist: 22, npc_principal: 20 },
    severity: 'high',
  },
  npc_blogger: {
    label: '反水交出阿K嘲讽听众未剪辑原始母带',
    headline: '剪辑师小葵良心反水！曝光阿K镜头后大笑“镇民真好骗”原声素材',
    actionSummary: '看着熟悉的邻里阿姨在焦虑中落泪，小葵终于下定决心把电脑里留存的未剪辑后台录音交给了《回声日报》，彻底掀翻了流量帝国的画皮。',
    speech: '对不起老板，这期视频我剪不下去了——听着楼下王阿姨哭着问海会不会死，再听你关麦后笑称“越怕打赏越多”，我觉得自己就是帮凶。原始母带我已经交给林记者了！',
    innerCause: '良心煎熬突破底线，目睹自己剪辑的焦虑真正伤害身边街坊',
    motiveEval: '宁可丢掉这份剪辑兼职，也要阻止假恐慌继续撕裂故乡',
    strategicChoice: '交出决定性原始母带反水，一击击溃阴谋论公信力',
    vitalsImpact: { trust: 14, panic: -12, order: 8, morale: 10 },
    relationshipShifts: { npc_podcaster: -40, npc_journalist: 26, npc_cafe_owner: 20 },
    spawnRumor: {
      title: '播客主阿K后台嘲讽听众原声泄露',
      content: '剪辑师反水曝光未剪辑母带，阿K关麦后亲口承认刻意放大恐慌只为翻倍赚打赏！',
      truthfulness: 98,
      emotionalCharge: 'scandal',
    },
    severity: 'critical',
  },

  // ===== 4. Chang'an Grain (Chang'an) =====
  npc_magistrate: {
    label: '亮出虎符骤开常平仓反杀囤粮巨贾',
    headline: '京兆府尹裴清晏骤亮虎符！太仓朱门轰然洞开平价抛粮击穿西市炒作',
    actionSummary: '见囤粮豪商已倾囊吃进高价筹码，裴清晏果断收网，亲持虎符命太仓开闸按平价敞开平粜，瞬间令奇货可居的投机盘全线崩塌。',
    speech: '诸君听好——粮慌十之八九起于心慌！今日本府亲持虎符开常平仓，按旧日平价敞开供应三日，顺便看看方才加杠杆扫货的大户，此刻心里慌不慌！',
    innerCause: '囤粮大户已重仓锁死流动性，正是反手开仓一举破局的绝佳火候',
    motiveEval: '再拖半刻恐生抢米民变，此刻骤然开仓既安百姓又令奸商血本无归',
    strategicChoice: '动用官府最高信用与实粮砸盘，釜底抽薪平抑预期',
    vitalsImpact: { resources: 16, trust: 16, panic: -18, order: 12, morale: 14 },
    relationshipShifts: { npc_merchant_lord: -30, npc_good_merchant: 20, npc_weaver: 22 },
    severity: 'critical',
  },
  npc_merchant_lord: {
    label: '三万贯高息杠杆扫空西市散户存米',
    headline: '豪商沈万贯孤注一掷！借钱庄三万贯封死米行挂牌，米价一夜逼近天价',
    actionSummary: '赌定官仓陈朽不敢轻易开闸，沈万贯干脆向钱庄加息拆借三万贯现银，将西市仅剩的散户余粮一口气扫光并挂出翻倍天价木牌。',
    speech: '市价天定，商贾逐利天经地义！西市这最后两百石散粮沈某全收了——官府若真有底气开仓早就开了，如今风浪越大米越贵，三日后诸位再来求我沈家米行不迟！',
    innerCause: '压力骤增且嗅到官府迟疑，决定用重金锁死全城现货流通盘',
    motiveEval: '只要逼空三天，十倍暴利足以令沈家称霸关中粮市',
    strategicChoice: '高杠杆垄断现货并放风施压，强行推高全城恐慌预期',
    vitalsImpact: { resources: -14, panic: 16, trust: -14, order: -10 },
    relationshipShifts: { npc_magistrate: -26, npc_good_merchant: -24, npc_weaver: -26 },
    severity: 'critical',
  },
  npc_good_merchant: {
    label: '当街破仓原价施粜并联合南门商队平抑米市',
    headline: '青禾粮庄林素衣燃灯夜粜！坚持原价限购救济百工街坊并急召关中麦车',
    actionSummary: '面对同行排挤与恶意砸场，林素衣干脆撤掉门板点起灯笼，宣布青禾粮庄倾尽两日库存按原价限购供应老街坊，并派人驰马南门与丝路商队签下平价麦粉契约。',
    speech: '我林家三代吃的是街坊邻里的信誉饭，绝不赚断子绝孙的灾荒钱！账上存粮今日全部按原价每户限购三升，明晨南门两百车陇右麦粉一进城，看谁还能把西市米价捧上天！',
    innerCause: '百姓买不起米怨气沸腾，同行却还在变本加厉哄抬价格',
    motiveEval: '哪怕短期贴本，守住百年商道与街坊人心便能借商队外援绝地翻盘',
    strategicChoice: '倾仓原价稳民心同时引入域外新粮供给，直击囤积者软肋',
    vitalsImpact: { trust: 14, morale: 14, panic: -12, resources: 8 },
    relationshipShifts: { npc_merchant_lord: -26, npc_weaver: 24, npc_caravan: 20 },
    severity: 'high',
  },
  npc_storyteller: {
    label: '惊堂木连拍三响编排《西市囤米现形记》传遍百坊',
    headline: '柳三寸在醉月茶肆怒拍惊堂木！一段辛辣评书半个时辰唱穿奸商鬼蜮伎俩',
    actionSummary: '看够了米商黑心算计与小民疾苦，柳三寸不再只图茶资，当众拍响惊堂木即兴编出《西市囤米现形记》，把囤粮哄价与官仓猫腻唱得满城皆知。',
    speech: '啪——列位看官听真切！南门大水才挡了两日船，西市倒先翻了天价牌！有人嘴上念着商贾苦衷，暗地里钱庄拆银三万贯把米锁进黑库，这出戏唱到今夜，倒要看苍天饶过谁！',
    innerCause: '市井怨声载道，茶肆百耳早已拼出黑幕全貌',
    motiveEval: '说书人嘴皮子赛过十万兵，今日宁可少收豪商茶银，也要替升斗小民出一口恶气',
    strategicChoice: '以辛辣演义引爆全城舆论靶向直指囤粮豪商',
    vitalsImpact: { morale: 10, trust: -4, panic: 6, order: -4 },
    relationshipShifts: { npc_merchant_lord: -26, npc_weaver: 18, npc_scholar: 18 },
    severity: 'high',
  },
  npc_weaver: {
    label: '率百名百工坊铁匠鼓楼击鼓请愿并围堵沈家米行',
    headline: '铁匠赵大锤怒火冲天！百名工匠齐聚鼓楼鸣冤鼓并把沈家米行围得水泄不通',
    actionSummary: '半月血汗工钱买不到三升糙米，赵大锤彻底忍无可忍，拎起打铁大锤领着百余名百工坊汉子直奔鼓楼擂响鸣冤鼓，扬言日落不开仓便拆了奸商门匾。',
    speech: '半月打铁的血汗钱，今早竟只换回三升掺砂糙米！家里老小锅都揭不开了，西市私仓倒堆得像山一样高！今日日落前官仓若不开、奸商若不降价，俺们百工坊汉子就堵死这朱漆大门！',
    innerCause: '米价飙升彻底逼断工匠家庭生计，怨气沸腾至燃点',
    motiveEval: '老实排队只会一家老小挨饿，唯有鸣鼓聚众才能逼官府和米行低头',
    strategicChoice: '发动百工请愿示威，把市场恐慌升级为燃眉民变危机',
    vitalsImpact: { order: -16, panic: 14, trust: -8, morale: 4 },
    relationshipShifts: { npc_merchant_lord: -30, npc_magistrate: -12, npc_widow: 18 },
    severity: 'critical',
  },
  npc_moneylender: {
    label: '闻风骤然抽贷反手做空沈家米行',
    headline: '钱算盘冷血倒戈！突然逼沈万贯当夜归还三万贯高息拆借，豪商阵营内讧爆雷',
    actionSummary: '察觉官府与商队随时可能砸盘，冷酷精明的钱算盘毫不留情立刻启动抽贷条款，派伙计堵门催讨本息并暗中准备低价抄底沈家米铺地契。',
    speech: '算盘珠子一响，黄金白银分毫不让。沈舵主，南门风向已经变了，你压在粮库里的杠杆撑不过明晨——那三万贯拆借今夜子时前必须连本带利回笼，还不上就拿东市三间粮铺抵债吧！',
    innerCause: '察觉局势动荡且官仓或外粮随时可能砸穿高价泡沫',
    motiveEval: '商战里没有永远的盟友，抢在崩盘前半步抽贷反手抄底才稳赚不赔',
    strategicChoice: '冷酷抽贷引爆囤粮阵营资金链断裂，趁火打劫吞并资产',
    vitalsImpact: { panic: -6, resources: 10, trust: -6, order: 4 },
    relationshipShifts: { npc_merchant_lord: -38, npc_granary_clerk: -16 },
    severity: 'high',
  },
  npc_granary_clerk: {
    label: '惊慌涂改常平仓账册当场露馅',
    headline: '太仓惊变！主簿孙仓曹深夜妄图涂改陈米私账被差役撞破，官仓亏空三成坐实',
    actionSummary: '极度恐惧御史清点揭穿以陈换新的贪墨旧案，孙仓曹浑身发抖地偷偷翻出账册试图伪造霉变损耗单，反被巡夜差役人赃并获，全城哗然！',
    speech: '慢、慢着！不是下官贪墨——这三成陈米是去年秋雨受潮的正常折耗，按例须先报户部核销才能开仓清点……求大人容下官两日核对旧账，千万别现在封门查验啊！',
    innerCause: '开仓核查风声步步紧逼，私换陈米的三成亏空眼看藏不住了',
    motiveEval: '再拖延两天就能借水患把亏空平掉，若此刻被查必是掉脑袋的大罪',
    strategicChoice: '病急乱投医涂改账目，结果弄巧成拙令贪腐丑闻彻底引爆',
    vitalsImpact: { trust: -14, panic: 12, order: -10 },
    relationshipShifts: { npc_censor: -30, npc_magistrate: -28, npc_merchant_lord: -14 },
    spawnRumor: {
      title: '孙仓曹私改常平账册被撞破',
      content: '常平仓管粮主簿因勾结奸商以陈换新亏空三成，情急改账当场暴露，官仓实情引发满城震怒！',
      truthfulness: 95,
      emotionalCharge: 'scandal',
    },
    severity: 'critical',
  },
  npc_censor: {
    label: '当街亮出御史金牌查封私仓捉拿仓鼠',
    headline: '青天震长安！微服御史狄铁面于鼓楼亮出尚方令牌，直扑太仓与囤粮黑库',
    actionSummary: '手握实证的狄铁面不再微服隐忍，拂袖亮出巡察御史金牌，当众宣读沈万贯勾结仓吏私换官粮之罪，令鼓楼百姓山呼雷动。',
    speech: '仓鼠不除，开一百次官仓也填不满人心贪壑！本官微服巡察三日，沈家私库与太仓往来暗账俱在袖中——来人，传御史台金牌，封存囤积黑仓，锁拿蠹虫问罪！',
    innerCause: '奸商与蠹吏合谋盘剥百姓已至肆无忌惮之境',
    motiveEval: '再等下去必酿民变，唯有雷霆亮牌严惩硕鼠才能重塑朝廷法度公信',
    strategicChoice: '当街公开御史身份与罪证，铁腕斩断官商勾结链条',
    vitalsImpact: { order: 14, trust: 18, morale: 16, panic: -12 },
    relationshipShifts: { npc_granary_clerk: -35, npc_merchant_lord: -35, npc_magistrate: 18, npc_scholar: 22 },
    severity: 'critical',
  },
  npc_caravan: {
    label: '两百车陇右新麦轰然涌入明德南门平价开售',
    headline: '丝路破局！阿史那商队与官府签下免税契约，两百车平价麦粉直驱西市',
    actionSummary: '权衡暴利风险与长远商路后，豪爽精明的商队首领果断拒掉沈万贯的高价买断，与京兆府换得关中免税通关文牒，挥鞭驱赶两百车陇右新麦直入西市平价倾销。',
    speech: '哈哈！发一时横财哪比得上换一张关中十年的免税通关文牒？弟兄们卸帆起车——这两百车陇右新磨的好麦粉今天就按平价卖给长安百姓，顺便请西市囤米的老爷们喝壶冷茶！',
    innerCause: '西市米价虚高至荒唐地步，正逢商队一举扬名与换取长远税惠的黄金窗口',
    motiveEval: '帮囤积者抬轿风险极高，帮官府和百姓解围则名利与十年免税双收',
    strategicChoice: '果断向市场倾泻两百车实粮供给，一举扭转稀缺预期',
    vitalsImpact: { resources: 18, panic: -14, trust: 12, morale: 14 },
    relationshipShifts: { npc_good_merchant: 22, npc_magistrate: 20, npc_merchant_lord: -26 },
    severity: 'high',
  },
  npc_messenger: {
    label: '冲破拦截当街高举水文捷报宣读漕船通航',
    headline: '南门驿卒陈快马嘶声破谣！亲手高举加盖官印水文公文证实漕船后日抵长安',
    actionSummary: '察觉暗中有人重金收买甚至企图半路阻拦，忠厚的驿卒陈快马干脆策马直冲鼓楼十字街，当着全坊百姓的面高举红漆官印水文公文放声高呼。',
    speech: '乡亲们别再抢米了！洛阳加急官文在此，火漆印还没凉——下游秋雨只滞了漕船两日，河闸早已疏通，三万石江南新米后日午时就进明德门！有人花银子让我晚交半日，俺绝不干这缺德事！',
    innerCause: '发现奸商企图重金截留捷报继续骗百姓抢米，危在旦夕',
    motiveEval: '哪怕只晚半个时辰，全城百姓的家底就被假谣言榨干了，必须当街公之于众',
    strategicChoice: '绕过暗算直接当众亮出真官文，一击粉碎断粮源头谣言',
    vitalsImpact: { trust: 16, panic: -16, morale: 14, order: 8 },
    relationshipShifts: { npc_merchant_lord: -28, npc_magistrate: 22, npc_widow: 24 },
    spawnRumor: {
      title: '火漆官文实锤：江南漕船后日抵长安',
      content: '急递铺驿卒当街亮出洛阳官印水文文书，证实运河已通航、三万石新米后日即达，断粮纯属奸商造谣！',
      truthfulness: 99,
      emotionalCharge: 'hope',
    },
    severity: 'critical',
  },
  npc_widow: {
    label: '倾囊抱出娶亲铜钱带头引发百工坊抢米踩踏',
    headline: '恐慌失控！温大娘红着眼掏出攒了一年的彩礼钱抢购糙米，整条里弄陷入抢兑狂潮',
    actionSummary: '听着四邻越传越玄的五百文一斗谣言，焦虑彻底崩溃的温大娘含泪抱出给儿子娶亲攒下的整罐铜钱冲向米行，引得满街犹豫百姓纷纷跟风疯抢。',
    speech: '别劝我了！早上还是两百文，午后就飙到四百文，再等明天这罐攒给娃娶亲的铜钱连半袋糠都买不着！街坊们快抢吧，手里攥着米袋子才活得过这个秋啊！',
    innerCause: '持续飙升的米价与恐惧彻底压垮普通市民的心理防线',
    motiveEval: '不顾一切把铜钱全换成实米囤在床底，哪怕挨骂也比看着全家饿肚子强',
    strategicChoice: '恐慌性倾囊挤兑，触发邻里羊群效应放大抢购浪潮',
    vitalsImpact: { panic: 14, resources: -10, order: -10, trust: -8 },
    relationshipShifts: { npc_merchant_lord: -20, npc_good_merchant: 6 },
    severity: 'high',
  },
  npc_scholar: {
    label: '鼓楼血书张贴《斥囤米十问》檄文震动全坊',
    headline: '太学生顾长风挥毫泼墨！《斥囤米十问》贴满鼓楼照壁，数百士民齐声诵读',
    actionSummary: '满腔激愤化作如椽大笔，顾长风登上鼓楼高台当众宣读犀利檄文，字字拷问米行囤奇居货与官仓迟迟不开之弊，掀起士林与市井共振的清议风暴。',
    speech: '圣贤有云，民以食为天！今日一问沈家米行，无灾而倍价何以称商道？二问常平仓吏，封条重锁却畏清点何以对苍生？此《十问》今日贴于鼓楼照壁，请全长安明眼人共鉴！',
    innerCause: '目睹奸商横行与官吏敷衍，士子清流之气激荡至极',
    motiveEval: '唯有以犀利言论照亮暗室，方能逼出官府清查与透明告示之制',
    strategicChoice: '挥毫贴榜发动公开清议施压，抢占全城道义制高点',
    vitalsImpact: { morale: 12, trust: 6, order: -6, panic: 4 },
    relationshipShifts: { npc_merchant_lord: -28, npc_censor: 20, npc_storyteller: 18 },
    severity: 'high',
  },

  // ===== 5. Red Cliffs Eve (赤壁前夜 · 建安十三年江东三日) =====
  npc_sunquan: {
    label: '柴桑堂上拔剑斩案，严斥主降之议',
    headline: '剑锋落案！孙权当众砍断奏案一角，立誓江东绝不跪降北朝！',
    actionSummary: '群臣主降之声不绝于耳，年轻的江东之主终于按捺不住心中傲骨，拔剑砍下案角，当堂令诸将吏再敢言降者与此案同。',
    speech: '诸位不必再劝了！你们皆可回家做太平富贵翁，唯独我孙仲谋退无可退——再有言当迎曹操者，便如此案！',
    innerCause: '朝堂畏战情绪蔓延，再不亮出决断便军心尽散',
    motiveEval: '兄长遗业绝不能断送在我手里，必须以铁血姿态压住怯战之风',
    strategicChoice: '当众拔剑断案，逼全堂站队主战',
    vitalsImpact: { morale: 16, order: 12, panic: -8, trust: 4 },
    relationshipShifts: { npc_zhouyu: 18, npc_zhangzhao: -20, npc_lusu: 14 },
    severity: 'critical',
  },
  npc_zhouyu: {
    label: '升帐点将并当众布下火攻军令',
    headline: '大都督周瑜鄱阳水寨升帐誓师，铁军战船连夜驶入长江南岸！',
    actionSummary: '眼看主降流言动摇士气，周瑜索性不再藏锋，升帐点齐三万精锐水军，逐条拆穿曹操虚报八十万之诈，震动全军。',
    speech: '曹军远来疲惫、水土不服，马无草料、兵染疫病，这哪里是八十万雄师，分明是送上门来的功劳！三军整帆，随我破曹！',
    innerCause: '谣言动摇水寨军心且北军步步紧逼',
    motiveEval: '唯有以统帅气魄碾碎怯战流言，才能稳住火攻暗局',
    strategicChoice: '高调升帐点兵，抢占全军气势制高点',
    vitalsImpact: { morale: 18, order: 10, panic: -10, trust: 6 },
    relationshipShifts: { npc_sunquan: 12, npc_zhangzhao: -18, npc_huanggai: 14 },
    severity: 'critical',
  },
  npc_zhangzhao: {
    label: '率吴郡老臣伏阶哭谏，要求暂缓开战',
    headline: '长史张昭率江东十余元老伏阶请命，柴桑朝堂陷入激烈对峙！',
    actionSummary: '见主战呼声愈烈，张昭不顾脸面率一众吴郡老臣伏地长跪，痛陈中原兵祸惨烈，要求孙权莫拿六郡苍生作孤注一掷。',
    speech: '主公！中原十室九空就在眼前，江东百年基业岂可全押在一场险战上？老臣哪怕今日撞死在殿柱前，也要替江南百姓求一条生路！',
    innerCause: '担忧开战覆灭江东士族与百姓生机',
    motiveEval: '哪怕背负怯战骂名，也要用老臣分量最后拉主公一把',
    strategicChoice: '集结士族元老伏阶死谏，迫使朝堂重议战降',
    vitalsImpact: { morale: -10, order: -8, panic: 10, trust: -4 },
    relationshipShifts: { npc_zhouyu: -20, npc_ganning: -22, npc_luji: 12 },
    severity: 'high',
  },
  npc_lusu: {
    label: '力保孙刘联盟，当众立下身家担保',
    headline: '鲁肃孤身拦下猜忌风波，愿以项上人头担保孙刘联军同心破曹！',
    actionSummary: '见东吴内部猜疑诸葛亮之声四起，老好人鲁肃罕见地拍案而起，当众立誓愿以身家性命担保联刘抗曹大计。',
    speech: '大敌当前，还在算计盟友？曹军铁蹄踏过江来，难道会分清谁是江东、谁是荆州？谁若先拆孙刘的台，先从我鲁子敬身上踏过去！',
    innerCause: '同盟信任濒临碎裂，内耗将毁掉唯一胜算',
    motiveEval: '宁可得罪同僚也要死死钉住孙刘合纵这根柱子',
    strategicChoice: '公开以性命作保，强行弥合周瑜与诸葛亮裂痕',
    vitalsImpact: { trust: 16, morale: 10, panic: -8, order: 4 },
    relationshipShifts: { npc_zhugeliang: 18, npc_zhouyu: 10, npc_sunquan: 12 },
    severity: 'high',
  },
  npc_zhugeliang: {
    label: '江畔点破季风天时，一言震慑满堂怀疑',
    headline: '诸葛亮江东驿馆轻摇羽扇论天时：“三日之内，大江必起东南风！”',
    actionSummary: '面对江东将士对隆冬无东南风的质疑与暗箭猜忌，诸葛亮从容登台详析江雾水气之变，一番话令质疑者尽皆变色。',
    speech: '大江秋冬岂无反风之日？诸位只管备好火船干柴，三日之内东南风必起——若到时风向不转，亮愿留项上首级于柴桑！',
    innerCause: '猜忌与观望拖慢了火攻筹备节奏',
    motiveEval: '必须用无可辩驳的气定神闲稳住东吴军心，也为自己挣得喘息空间',
    strategicChoice: '当众立下东风军令状，彻底扭转议论风向',
    vitalsImpact: { morale: 14, trust: 10, panic: -10 },
    relationshipShifts: { npc_lusu: 16, npc_pangtong: 14, npc_zhangzhao: -14 },
    severity: 'high',
  },
  npc_huanggai: {
    label: '军帐拍案痛骂周瑜，血染军棍演活苦肉计',
    headline: '水寨巨震！老将黄盖顶撞大都督惨遭五十军棍，帐外降兵尽皆变色！',
    actionSummary: '见营中暗探迟迟不肯彻底相信降意，老将黄盖索性在点将台上当众撕破脸大骂周瑜，硬生生挨下五十军棍血透战袍。',
    speech: '黄某追随老主公南征北战的时候，你周公瑾还在读竹简呢！如今拿几万弟兄性命去撞铁板，老夫不奉陪了！打死我也认了！',
    innerCause: '细作犹疑未定，必须下猛药令北岸深信不疑',
    motiveEval: '挨一顿皮肉苦换曹营放松警惕，这出苦肉戏越逼真火攻越稳',
    strategicChoice: '以血肉之躯演活君臣失和，诱导蔡中急报曹操',
    vitalsImpact: { panic: 8, morale: -4, trust: 6, order: 4 },
    relationshipShifts: { npc_caizhong: 24, npc_ganning: 10, npc_zhouyu: 8 },
    severity: 'critical',
  },
  npc_ganning: {
    label: '率锦帆夜袭渡口，当场掀翻细作暗哨',
    headline: '甘宁挂铃夜巡渡口！当街掀翻曹营眼线暗桩，怒斥士族怯战！',
    actionSummary: '忍受不了营中阴云与士族白眼，甘宁提刀带五十名锦帆亲兵突袭渡口暗哨，把鬼祟探子按在泥地里，震动全营。',
    speech: '老子在水上跑船的时候还没怕过谁！前头抓着北岸的耗子，后头还有老爷们商量投降？今夜谁敢再往江北递半张纸片，刀不认人！',
    innerCause: '压抑已久的血性与对细作横行的怒火彻底爆发',
    motiveEval: '先立军威肃清渡口，叫朝堂文官看看谁才是保江东的真汉子',
    strategicChoice: '以悍将雷霆手段震慑暗探与主降派',
    vitalsImpact: { order: 8, morale: 12, panic: 4, trust: -4 },
    relationshipShifts: { npc_caizhong: -30, npc_zhangzhao: -18, npc_huanggai: 14 },
    severity: 'high',
  },
  npc_jianggan: {
    label: '连夜偷渡窃书北返，自以为立下不世奇功',
    headline: '驿馆人去楼空！蒋干怀揣偷来的密信连夜解缆北归曹营！',
    actionSummary: '酒醒后在案头“无意”摸到蔡瑁张允通吴密信，惊慌又狂喜的蒋干顾不得辞行，趁三更雾重偷解小舟划向北岸。',
    speech: '嘘，别出声！公瑾醉得人事不省，这封要命的密书竟落在我手里——丞相见了此信，定当记我蒋子翼头功一件！',
    innerCause: '急于在曹操面前建功且深信自己洞穿了东吴机密',
    motiveEval: '趁周瑜未醒立刻带信逃回北岸，立功保命全在此一举',
    strategicChoice: '连夜盗书北返，无意间替周瑜完成反间杀局',
    vitalsImpact: { morale: 10, panic: -6, trust: 4 },
    relationshipShifts: { npc_zhouyu: -10, npc_caizhong: -16 },
    severity: 'high',
  },
  npc_caizhong: {
    label: '铤而走险放飞北岸密鸽，试图泄露暗港火船',
    headline: '渡口烽燧警铃大作！伪降将领蔡中半夜放飞密鸽被巡哨察觉！',
    actionSummary: '眼看水寨防备越收越紧，怕自己暴露的蔡中一咬牙在渡口芦苇丛里放出最后一只暗鸽，试图将火船动向报给北岸。',
    speech: '别拦我！这不过是军中寻常报平安的家书……你们凭什么抓人？我既已归顺江东，怎会做北岸细作！',
    innerCause: '身陷重围恐慌见顶，担心既立不了功又保不住命',
    motiveEval: '赌最后一把把情报送过江去，否则留在水寨迟早死无葬身之地',
    strategicChoice: '冒险发信泄密，引爆水寨抓捕风波',
    vitalsImpact: { panic: 12, trust: -10, order: -6 },
    relationshipShifts: { npc_ganning: -26, npc_zhouyu: -24, npc_huanggai: -18 },
    severity: 'critical',
  },
  npc_pangtong: {
    label: '拍案离亭孤舟渡江，亲赴曹营布下连环死局',
    headline: '凤雏现身！庞统冷笑离岸直赴江北，扬言三日内锁尽曹操战船！',
    actionSummary: '看够了柴桑堂上的扯皮，庞统仰天一笑收起酒葫芦，登舟北渡去见曹操，准备亲手把连环铁索套上北军战舰。',
    speech: '江东满堂名士吵了三天还没吵明白，倒不如我这丑汉过江走一遭——替曹公把战船拴结实了，好让周郎一把火省些力气！',
    innerCause: '不耐烦朝堂空谈，决定亲自入局落子',
    motiveEval: '唯有亲赴曹营献连环计，方能叫天下见识凤雏手段',
    strategicChoice: '单舟北渡行险计，为火烧赤壁埋下决定性伏笔',
    vitalsImpact: { morale: 14, trust: 8, panic: -8 },
    relationshipShifts: { npc_zhouyu: 16, npc_zhugeliang: 14, npc_jianggan: 10 },
    severity: 'high',
  },
  npc_xiaoqiao: {
    label: '散尽私财慰劳水军家眷，击碎铜雀台谣言',
    headline: '乔婉别院开箱散帛慰劳前线将士家眷，吴郡后宅惶恐骤消！',
    actionSummary: '听闻后宅贵妇纷纷雇船逃难、动摇军心，乔婉干脆敞开别院大门，取出嫁妆锦帛分赠前线水兵家眷，从容立誓与江东共存亡。',
    speech: '外头传什么铜雀锁二乔，不过是北岸吓唬妇孺的腌臜把戏！夫君在江上拼命，我乔婉就坐在这柴桑城里一步不挪，谁还怕什么流言！',
    innerCause: '流言已开始从后宅瓦解前线军心',
    motiveEval: '既然谣言拿我做文章，便由我亲手把这份怯懦压下去',
    strategicChoice: '以名门女眷之身公开镇定后院，稳住江东民心',
    vitalsImpact: { morale: 14, trust: 12, panic: -12 },
    relationshipShifts: { npc_zhouyu: 12, npc_luji: 14, npc_zhangzhao: 6 },
    severity: 'high',
  },
  npc_luji: {
    label: '力排吴郡族议，亲押三十艘宗族粮船驰援水寨',
    headline: '吴郡陆氏倒向主战！陆绩亲率三十艘满载新米与箭矢的族船驶入大营！',
    actionSummary: '在宗族长辈反复犹豫之际，陆绩拍案立言“宁作江南鬼，不为北朝奴”，亲自押运陆氏三十艘粮船直抵前线大营。',
    speech: '族中诸叔放心，若有闪失由绩一人担之！今日陆氏三十艘粮船尽归水寨，江东士族并非只知保产苟活之辈！',
    innerCause: '前线吃紧而世家观望已到临界时刻',
    motiveEval: '与其坐等战败任人宰割，不如押上陆氏威望搏一场江东生机',
    strategicChoice: '破除士族封锁，全力输血前线军需',
    vitalsImpact: { resources: 18, trust: 14, morale: 12, panic: -10 },
    relationshipShifts: { npc_sunquan: 18, npc_xiaoqiao: 12, npc_zhangzhao: -12 },
    severity: 'high',
  },

  // ===== 6. Palace Tea (深宫毒茶：凤仪宫三日) =====
  npc_empress: {
    label: '亮出凤印当殿封查贵妃宫苑',
    headline: '沈昭华不再隐忍！手持中宫凤印下令连夜核查御药房与贵妃贴身账目！',
    actionSummary: '眼见萧贵妃步步紧逼试图坐实废后罪名，皇后干脆撕破表面和气，高举凤印当众反查贵妃收买太医的旧迹。',
    speech: '妹妹既一口咬定本宫谋害，那就把这潭水彻底搅清！来人，请苏公公作证，把御药房西柜出入簿和贵妃昨夜送出去的两匣东珠一并抬上殿来！',
    innerCause: '萧贵妃苦肉逼宫步步紧逼，再忍便要痛失中宫',
    motiveEval: '与其被动自证清白，不如凭中宫凤印反客为主先掀宿敌底牌',
    strategicChoice: '当殿亮出中宫权威反向清查，瞬间打乱贵妃节奏',
    vitalsImpact: { order: 10, trust: 8, panic: 6, morale: 8 },
    relationshipShifts: { npc_concubine: -28, npc_maid: 16, npc_eunuch: 10 },
    severity: 'critical',
  },
  npc_concubine: {
    label: '披发闯御前泣血跪求废后',
    headline: '萧令仪彻底掀桌！披散长发直奔殿前泣告中宫谋害，六宫震动！',
    actionSummary: '察觉验毒风向渐渐对自己不利，萧贵妃干脆把苦肉计演到极致，披发泣血控诉凤仪宫包庇毒妇，逼苏公公立刻上报御前。',
    speech: '臣妾今日哪怕拼着这条性命不要，也要请皇上替臣妾做主！茶是凤仪宫送的、人是凤仪宫押的，难道非要臣妾真断了气才算铁证吗！',
    innerCause: '验毒真相随时可能拆穿苦肉计，必须抢先将事态闹大',
    motiveEval: '只要逼得圣心先入为主动怒，皇后就算有理也辩不清',
    strategicChoice: '以极致苦肉哭闹掀翻六宫秩序，赌圣宠压过真相',
    vitalsImpact: { panic: 16, order: -14, trust: -12, morale: -8 },
    relationshipShifts: { npc_empress: -30, npc_physician: -18, npc_eunuch: -10 },
    severity: 'critical',
  },
  npc_newcomer: {
    label: '深夜潜入冷宫逼交碎翡翠并嫁祸贵妃',
    headline: '冷宫偏院暗影闪动！林晚晴借旧案流言彻底点燃两宫死战！',
    actionSummary: '眼见小桃随时要供出半枚翡翠耳坠，林晚晴心一横主动抛出三年前冷宫冤案与贵妃收买太医的实据，将满宫怒火全数引向萧令仪。',
    speech: '诸位都在查这半钱鹤顶砂，怎么没人问问三年前冷宫雪夜里跪死的那位林氏姐姐？萧贵妃手里沾着的人命，难道比半盏不致命的茶还轻吗！',
    innerCause: '耳坠线索逼近暴露边缘，必须先发制人引爆血海旧仇',
    motiveEval: '就算拉着自己一起沉入深渊，也要亲手撕下萧贵妃的宠冠画皮',
    strategicChoice: '主动掀开三年前冷宫旧冤，以复仇真相震动全宫',
    vitalsImpact: { panic: 12, trust: -6, order: -10, morale: 6 },
    relationshipShifts: { npc_concubine: -35, npc_empress: -10, npc_maid: -16 },
    severity: 'critical',
  },
  npc_physician: {
    label: '当众撕毁假脉案呈上真实银针验毒录',
    headline: '御药房首座周济川豁出老命说真话！当殿揭穿“鹤顶砂微毒不致命”实底！',
    actionSummary: '左右为难的周济川终究怕欺君抄家，一咬牙当众退回贵妃东珠、呈上真实银针验毒录，明言毒量极轻且带着西柜松烟味。',
    speech: '老臣行医三十载，宁可今日辞官归田也不敢在御前写假脉案！这盏茶里的鹤顶砂连半只雀儿都毒不死，贵妃娘娘脉象平顺得很，真正蹊跷的是药里那股西柜松烟味！',
    innerCause: '两宫施压到达极限，做假脉案随时可能招来满门抄斩',
    motiveEval: '唯有把银针实录原原本本呈出来，才能既保脑袋又洗清御药房失察',
    strategicChoice: '公开真实毒性与药柜线索，彻底击穿苦肉戏码',
    vitalsImpact: { trust: 16, panic: -14, order: 12, morale: 10 },
    relationshipShifts: { npc_concubine: -30, npc_empress: 18, npc_eunuch: 16 },
    severity: 'high',
  },
  npc_eunuch: {
    label: '传御前封宫手谕强行收押嫌疑人',
    headline: '苏连海搬出御前金牌宣布六宫封锁！限令天黑前交出换药真凶！',
    actionSummary: '眼看寿宴迫在眉睫而流言愈演愈烈，苏连海不再打圆场，直接亮出御前手谕封锁四处宫门，限令各宫逐一核对耳坠与药柜记录。',
    speech: '各位主子都别再拿话搪塞咱家了！皇上的寿宴断不能叫毒茶丑闻搅黄——从此刻起四门落锁，谁身上有松烟药味、谁缺了半枚翡翠耳坠，一查便知！',
    innerCause: '六宫失控危及御前寿宴颜面，再拖必遭天子问罪',
    motiveEval: '必须借御前雷霆权威强行定调，绝不能背上失职黑锅',
    strategicChoice: '封宫硬核搜证，强压谣言并逼真凶现形',
    vitalsImpact: { order: 16, panic: -6, trust: 4 },
    relationshipShifts: { npc_empress: 8, npc_concubine: -12, npc_physician: 12 },
    severity: 'high',
  },
  npc_maid: {
    label: '带泪冲出冷宫当众举起半枚碎翡翠耳坠',
    headline: '端茶宫女小桃拼死翻出偏院！当着六宫众目高举真凶半枚翡翠耳坠！',
    actionSummary: '怕在冷宫被悄悄灭口的小桃彻底爆发求生本能，趁看守松懈直冲凤仪宫前坪，哭喊着高举那半枚沾着松烟味的碎翡翠耳坠。',
    speech: '奴婢不要糊里糊涂死在慎刑司！这半枚碎翡翠就是昨夜暗廊里撞翻茶盘那人耳上扯下来的——袖口满是御药房的苦药香，大家一对照旧册就知道是谁！',
    innerCause: '恐惧灭口达到顶点，唯有当众亮证才能换一条活路',
    motiveEval: '藏着耳坠必死无疑，当众喊出来反倒没人敢轻易杀我灭口',
    strategicChoice: '破釜沉舟当众呈证，瞬间扭转全案走向',
    vitalsImpact: { trust: 14, panic: -10, order: 8, morale: 10 },
    relationshipShifts: { npc_empress: 24, npc_newcomer: -32, npc_concubine: -16 },
    severity: 'critical',
  },

  // ===== 7. Celebrity Scandal (顶流塌房 48 小时：热搜公关战) =====
  npc_star: {
    label: '情绪崩溃开启凌晨无脚本直播回应',
    headline: '顾言瞒着经纪人深夜开播！眼眶通红回应录音却当场说漏旧情细节！',
    actionSummary: '扛不住铺天盖地私信咒骂的顾言绕过程岚直接打开直播间，晒出部分税单自证清白，却在网友追问旧爱时慌乱露怯引发更大争议。',
    speech: '阴阳合同真的全是造谣，税单我明早就能全晒出来！至于两年前感情上的事……我当时确实年轻糊涂做错了，可你们能不能别再逼死我了！',
    innerCause: '掉粉与解约焦虑压垮神经，无法再躲在声明背后',
    motiveEval: '想靠卖惨与坦白一半真相挽回粉丝，却掩不住心虚',
    strategicChoice: '脱离公关剧本亲自开播，令战局陡生不可控变数',
    vitalsImpact: { panic: 10, trust: -4, order: -10, morale: -6 },
    relationshipShifts: { npc_agent: -22, npc_fanlead: -10, npc_ex: -12 },
    severity: 'critical',
  },
  npc_agent: {
    label: '豪掷公关预算强压热搜并甩出对家大瓜',
    headline: '程岚雷霆反击！连撤三条爆词条并精准甩出对家秘恋顶包热搜榜一！',
    actionSummary: '眼看品牌解约倒计时逼近红线，铁血经纪人程岚果断动用压箱底的对家猛料空降热搜榜首，同时发出十份点名律所起诉书震慑狗仔。',
    speech: '想趁高奢官宣前啃顾言一块肉？没那么容易！完整完税审计明天上午发，至于恶意剪辑诽谤的营销号——法务起诉书已经寄到茶室门口了！',
    innerCause: '品牌解约在即且热搜持续失控，常规辟谣已失效',
    motiveEval: '必须用铁血手腕夺回舆论主动权，给陆总看到掌控力',
    strategicChoice: '资本控盘与对家大瓜齐发，硬抢 24 小时翻盘窗口',
    vitalsImpact: { order: 14, resources: -12, panic: -10, trust: -6 },
    relationshipShifts: { npc_paparazzi: -26, npc_brand: 16, npc_ex: -20 },
    severity: 'critical',
  },
  npc_ex: {
    label: '实名晒出未剪辑录屏与当年网暴铁证',
    headline: '林初夏实名发文震爆热搜！澄清阴阳合同造假，同时晒出顾言当年抹黑铁证！',
    actionSummary: '彻底看透工作室继续泼脏水的把戏，林初夏拒绝狗仔炒作，亲自用实名账号发出一刀未剪的原始录屏与当年被网暴证据，赢得路人压倒性支持。',
    speech: '我实名发这一条：第一，阴阳合同是狗仔乱剪的，我绝不替假料背书；第二，这两年水军骂我疯女人的每一条证据都在这儿——顾言，我不要钱，只要你一句公开道歉！',
    innerCause: '工作室水军再度造谣敲诈勒索，彻底突破忍耐底线',
    motiveEval: '唯有把真伪一刀切开、实名摆出铁证，才能让全网看清谁在撒谎',
    strategicChoice: '切割狗仔假料并直击核心旧账，抢占绝对道德高地',
    vitalsImpact: { trust: 16, panic: -8, morale: 12, order: 6 },
    relationshipShifts: { npc_star: -28, npc_agent: -26, npc_paparazzi: -18, npc_fanlead: 14 },
    severity: 'critical',
  },
  npc_paparazzi: {
    label: '全网直播间放出下集聊天记录引爆热搜熔断',
    headline: '狗仔老K 彻底撕破脸！百万在线直播甩出顾言私下吐槽粉丝截图，热搜当场瘫痪！',
    actionSummary: '没等来工作室的八位数封口费反收到律师函，王克冷笑一声直接开启百万直播间，把最致命的私下吐槽粉丝聊天记录甩上大屏。',
    speech: '家人们看好了啊！程大经纪人刚给我寄的律师函还热乎呢，那就请四千万粉丝自己亲眼看看，你们熬夜打投捧出来的哥哥私底下管你们叫什么！',
    innerCause: '工作室强硬发函断了财路，索性用最大流量反杀',
    motiveEval: '谈不拢钱就彻底赚爆流量，顺手把顶流和公关一起埋了',
    strategicChoice: '直播核爆级放料，直接点燃全网与粉圈双崩盘',
    vitalsImpact: { panic: 20, trust: -18, order: -14, morale: -16 },
    relationshipShifts: { npc_star: -32, npc_agent: -30, npc_fanlead: -14 },
    severity: 'critical',
  },
  npc_fanlead: {
    label: '百万大粉站当众关站脱粉回踩发长文',
    headline: '粉圈大地震！大粉头周糖置顶万字脱粉回踩长文，三千反黑群瞬间解散！',
    actionSummary: '终于确认工作室一直在敷衍欺骗粉丝，心碎透顶的周糖当众清空三年应援置顶，发长文曝光工作室长期压榨粉丝打投的内幕。',
    speech: '三年熬夜反黑、真金白银冲销量，我们把你当光，你却只把我们当好糊弄的挡箭牌！今天起大粉站正式关站——以后你的烂摊子，自己收拾去吧！',
    innerCause: '三年真心换来公关欺骗，核心执念彻底崩塌',
    motiveEval: '宁可亲手砸碎自己捧出来的偶像，也绝不继续帮骗子洗地',
    strategicChoice: '高调脱粉回踩倒戈，彻底抽干顶流的最后护城河',
    vitalsImpact: { panic: 16, trust: -14, resources: -14, morale: -16 },
    relationshipShifts: { npc_star: -40, npc_agent: -28, npc_ex: 18 },
    severity: 'critical',
  },
  npc_brand: {
    label: '正式发布高奢品牌暂停合作声明并启动风控审核',
    headline: '高奢官微发布正式风控声明！陆明轩暂缓全球官宣，限 12 小时内交出完税审计！',
    actionSummary: '眼看舆论持续失控危及品牌百年声誉，陆明轩果断按下全城巨幕广告暂停键，发出冷峻专业的官方风控声明，把最后生死球踢回工作室。',
    speech: '本品牌始终秉持诚信与社会责任。鉴于近期网络争议尚未彻底明晰，我们决定暂缓原定官宣计划，并保留依据合约追究违约责任的全部权利。',
    innerCause: '负面舆情突破高奢安全红线，巴黎总部施压止损',
    motiveEval: '抢在舆论反噬品牌前优雅切割，进可索赔退可观望反转',
    strategicChoice: '公开暂缓官宣立威，将商业生死压力彻底推向顶点',
    vitalsImpact: { order: 12, resources: -14, panic: 8, trust: 6 },
    relationshipShifts: { npc_agent: -16, npc_star: -24, npc_ex: 10 },
    severity: 'high',
  },

  // ===== 8. Ming Silk Reform (改稻为桑：嘉靖四十年浙江七日) =====
  npc_huzongxian: {
    label: '悬督抚令旗强拦掘堤并发勘合急借外省平价粮',
    headline: '胡宗宪拍案亮出浙直总督令旗！严令封守新安江大堤并星夜发勘合向江西借粮！',
    actionSummary: '眼看郑泌昌、何茂才欲借春汛毁堤逼民，胡宗宪不再隐忍，亲自调派督抚亲兵进驻淳安分水堤，并顶着严党压力行文邻省筹借平价官粮。',
    speech: '前线三万抗倭将士的命是命，淳安建德数十万百姓的命也是命！今日我胡宗宪把总督令旗插在分水堤上——谁敢擅挖一锹土，先按军法斩首再题本奏闻！',
    innerCause: '东南民变迫在眉睫，再向严党退让便会彻底失守抗倭后院',
    motiveEval: '唯有先保住河堤、打通外省平价粮道，才能在西苑与百姓之间寻出一条生路',
    strategicChoice: '以浙直总督军政大权强行止损，逼藩臬退回谈判桌',
    vitalsImpact: { trust: 14, order: 12, panic: -12, morale: 12 },
    relationshipShifts: { npc_hairui: 24, npc_tanlun: 18, npc_qidazhu: 20, npc_hemaocai: -28, npc_zhengmichang: -22 },
    severity: 'critical',
  },
  npc_yangjinshui: {
    label: '连夜发出内廷密札切割外官并严逼沈家交丝',
    headline: '杨金水骤然翻脸切割！江南织造局连夜封存勘合，宣称毁堤买田皆系外廷私行！',
    actionSummary: '察觉浙江风波已瞒不住西苑，杨金水抢先向司礼监吕芳发去密札撇清织造局干系，同时铁面无情逼沈一石按期交足生丝顶罪。',
    speech: '咱家丑话说在前头！江南织造局只奉旨督办五十万匹西洋丝绸，至于谁动了分水堤、谁私印了买田文契，那是外廷布政司和按察司的账，与宫里半分干系没有！',
    innerCause: '分润底账与毁堤风声逼近内廷红线，必须立刻自保切割',
    motiveEval: '只要赶在西苑动怒前把脏水推给外官与沈一石，司礼监便能全身而退',
    strategicChoice: '弃卒切割并倒打一耙，令严党藩臬顿时腹背受敌',
    vitalsImpact: { order: 6, panic: 10, trust: -12 },
    relationshipShifts: { npc_zhengmichang: -26, npc_hemaocai: -24, npc_shenyishi: -34, npc_huzongxian: -10 },
    severity: 'critical',
  },
  npc_zhengmichang: {
    label: '抛出严府催办私札向浙江各司强压「以改兼赈」',
    headline: '郑泌昌公堂亮出京城催文！布政使司强发三千份买田契书限三日签押改桑！',
    actionSummary: '见改桑进度停滞且风声渐紧，布政使郑泌昌狗急跳墙，抬出严府催办私札逼迫地方强推买田，并扬言不签契者按抗旨阻挠国策参劾。',
    speech: '诸位都睁眼瞧瞧京城催文！五十万匹西洋丝绸差一匹都是欺君大罪——淳安建德春汛难保，由官商出面买田改桑正是以改兼赈的唯一出路，谁再阻挠本官立刻上揭帖参奏！',
    innerCause: '丝绸死单与严府问责双重逼近，兼并肥差眼看落空',
    motiveEval: '拿国策大帽压死胡宗宪与海瑞，趁乱把生米煮成熟饭',
    strategicChoice: '高压强推买田文契，激化官民与藩抚矛盾',
    vitalsImpact: { resources: 8, panic: 16, trust: -18, order: -8, morale: -14 },
    relationshipShifts: { npc_hairui: -28, npc_qidazhu: -30, npc_huzongxian: -20, npc_shenyishi: -24 },
    severity: 'critical',
  },
  npc_hemaocai: {
    label: '调派按察司巡防兵硬闯淳安欲以「通倭」拿办护堤乡勇',
    headline: '何茂才震怒发兵！按察使司派兵直扑淳安县衙，扬言拿办「通倭刁民」齐大柱！',
    actionSummary: '恼羞成怒的按察使何茂才无视胡宗宪劝阻，竟派巡防营兵丁直逼淳安，企图给守堤百姓扣上「通倭作乱」死罪并震慑海瑞。',
    speech: '反了天了！一帮刁民敢持械堵住分水堤，还有个七品县令在背后撑腰？按察司兵马立刻拿办带头通倭的齐大柱，谁敢阻拦按同党论处！',
    innerCause: '掘堤密谋受阻且手谕恐将败露，企图以刑名武力先下手灭口',
    motiveEval: '只要坐实淳安乡勇通倭，既能顺势放水淹田又能一举拔掉海瑞',
    strategicChoice: '强行派兵抓人激怒全县，把浙江推向民变边缘',
    vitalsImpact: { panic: 20, trust: -20, order: -14, morale: -16 },
    relationshipShifts: { npc_hairui: -34, npc_qidazhu: -36, npc_huzongxian: -26, npc_tanlun: -22 },
    severity: 'critical',
  },
  npc_hairui: {
    label: '怀揣《大明律》冒雨拦堤并当众宣读淳安十八日余粮实账',
    headline: '海瑞青袍立于分水堤头！手捧《大明律》当众宣读严州粮簿，震动杭州官场！',
    actionSummary: '面对按察司兵马与藩台威压，正七品知县海瑞毫不退缩，将亲勘的淳安建德余粮实数与强买田契当众张贴公堂，并宣布连夜起草直奏密疏。',
    speech: '《大明律》明文：故决河防害民田庐者斩！淳安官仓只剩十八日余粮，不先借平价米来，海瑞今日就站在这分水堤上——要掘堤，先从本县尸首上踏过去！',
    innerCause: '百姓口粮与河堤危在旦夕，官场推诿已至忍无可忍之境',
    motiveEval: '宁以七品乌纱和一条性命撞破铁幕，也要把真实粮账摊到天下人眼前',
    strategicChoice: '孤身护堤亮账立誓上疏，彻底点燃清流与民心反扑',
    vitalsImpact: { trust: 16, morale: 16, panic: -8, order: 6 },
    relationshipShifts: { npc_qidazhu: 28, npc_tanlun: 20, npc_huzongxian: 14, npc_hemaocai: -30, npc_zhengmichang: -28 },
    severity: 'critical',
  },
  npc_tanlun: {
    label: '启动台州军粮通道并星夜发出直抵裕王府的浙江实情密札',
    headline: '谭纶果断出手！打通外省漕粮急运水路，并将严州实勘密札星夜发往京城！',
    actionSummary: '眼看杭州局势濒临失控，台州知府谭纶果断借抗倭粮道先拨急粮稳住严州，同时经裕王清流暗线把浙江兼并黑幕直报京师。',
    speech: '东南防倭与浙西百姓唇齿相依！台州水路先调急粮济淳安，严州毁堤与分润实情我也已封蜡发往京城——郑藩台、何臬台，这回内阁票拟可遮不住天下耳目了！',
    innerCause: '局势拖延将同时危及海防与民命，必须兵政双轨破局',
    motiveEval: '外粮入浙可安民心，密札入京可震慑严党，方能替胡宗宪解开死结',
    strategicChoice: '同步打通粮道与清流密道，扭转浙江一边倒的强压格局',
    vitalsImpact: { trust: 14, resources: 10, morale: 12, panic: -10, order: 8 },
    relationshipShifts: { npc_huzongxian: 20, npc_hairui: 22, npc_zhengmichang: -24, npc_hemaocai: -24 },
    severity: 'high',
  },
  npc_shenyishi: {
    label: '决绝掀开暗柜二十年官商分润真账并开私家米船济民',
    headline: '沈一石绝地掀桌！运河码头当众捧出二十年官商分润底册，满城衙门大震！',
    actionSummary: '彻底看穿杨金水与郑泌昌准备抄家灭口的冷酷算计，沈一石不再充当替罪皇商，当众亮出记清织造局与严党抽成的真账本并开船平价放米。',
    speech: '世人只骂我沈一石是囤田奸商，今天就把这二十年的真账翻给杭州城瞧瞧！织造局抽了多少、布政司吞了多少、我沈家早被掏成什么空壳——要我顶罪，咱们一块儿上西苑对账！',
    innerCause: '兔死狗烹绝境已至，与其含冤抄家不如掀翻黑幕自救',
    motiveEval: '唯有把所有人的名字摊在阳光下，自己和丝行老小才有一线生机',
    strategicChoice: '公开二十年官商分润铁账，直接炸穿织造局与严党利益链',
    vitalsImpact: { trust: 14, resources: 8, panic: 10, order: -8, morale: 10 },
    relationshipShifts: { npc_yangjinshui: -36, npc_zhengmichang: -34, npc_hemaocai: -30, npc_hairui: 26, npc_tanlun: 20 },
    severity: 'critical',
  },
  npc_qidazhu: {
    label: '敲响铜锣聚起两县抗倭老乡勇冒雨死守新安江分水堤',
    headline: '淳安铜锣震天！齐大柱率数百抗倭乡勇与乡亲连夜筑垒死守新安江分水堤！',
    actionSummary: '听闻按察司派人夜动堤坝且欲扣「通倭」大帽，血性庄稼汉齐大柱敲响铜锣聚起两县乡民，高举当年抗倭功牌誓与大堤共存亡。',
    speech: '父老乡亲们都看清楚！俺齐大柱肩上这道倭寇刀疤还在，今天有人想挖大堤淹咱祖田，还想扣俺们通倭的帽子——只要官府不运平价粮来，咱两县人就拿血肉挡在这堤口上！',
    innerCause: '活命田产与全村清白遭到致命威胁，底层忍耐彻底击穿',
    motiveEval: '亮出抗倭功牌与守堤决心，既震慑掘堤兵丁又盼青天官老爷主持公道',
    strategicChoice: '大规模乡民护堤对峙，迫使杭州大员直面生死民意',
    vitalsImpact: { panic: 14, order: -12, morale: 14, trust: -6 },
    relationshipShifts: { npc_hairui: 24, npc_hemaocai: -38, npc_zhengmichang: -32, npc_huzongxian: 8 },
    severity: 'critical',
  },
};

function buildDynamicBreakingPoint(npc: NpcAgent, zoneName: string, theme: ThemeStyle): BreakingPointBlueprint {
  const highAnger = npc.emotions.anger >= npc.emotions.fear;
  const agendaCore = npc.secretAgenda.slice(0, 36);
  const label = highAnger ? `${npc.role}公开摊牌破局` : `${npc.role}应急自保突围`;
  const themeFlavor =
    theme === 'changan'
      ? '满坊众目睽睽之下'
      : theme === 'frostpunk'
        ? '极寒穹顶警报声中'
        : theme === 'coastal'
          ? '海风卷起公投风波之际'
          : '全楼戒备森严之时';

  return {
    label,
    headline: `${npc.name}（${npc.role.split('·')[0].trim()}）在${zoneName}忍无可忍，当众亮出底牌采取决绝行动！`,
    actionSummary: `${themeFlavor}，${npc.name}压力突破阈值，围绕自身隐秘目标（${agendaCore}）采取了破釜沉舟的公开动作。`,
    speech: highAnger
      ? `在${zoneName}忍到现在已经够久了！既然没人愿意把实话摆上台面，以我${npc.role}的身份，今天就把这件事彻底挑明——${npc.beliefs[0]?.statement || agendaCore}！`
      : `眼下${zoneName}的局势已经撑不住体面了，我必须先按自己的底线行动：${agendaCore}，诸位各自好自为之！`,
    innerCause: `${zoneName}持续高压与情绪过载突破心理承受阈值`,
    motiveEval: `再按常规隐忍将彻底失去主动权，必须立刻围绕“${agendaCore}”孤注一掷`,
    strategicChoice: highAnger ? '公开撕破脸正面施压，强行重塑现场议程' : '果断先手自保，抢在秩序崩溃前锁定退路',
    vitalsImpact: highAnger ? { order: -10, panic: 10, morale: 4 } : { resources: -8, panic: 9, trust: -8 },
    severity: 'high',
  };
}

/**
 * CausalPlotEngine
 *
 * Implements Worldloom V2's three core causal & epistemic engines:
 *  1. Epistemic Knowledge Provenance — guarantees strict spatial/social information isolation.
 *  2. Character Breaking Points — unique bio & secretAgenda-grounded plot actions under extreme stress.
 *  3. Live Multi-Turn NPC-to-NPC Confrontations — 4-turn dramatic clashes between rivals (trust <= -30)
 *     occupying the same hot zone (tension > 50), referencing shared epistemically-known facts.
 */
export class CausalPlotEngine {
  public static ensureInitialized(world: WorldState): CausalWorldState {
    const w = world as WorldWithCausal;
    if (!w.__causalState) {
      w.__causalState = {
        facts: {},
        breakingPoints: {},
        confrontationCooldowns: {},
        causalLinks: [],
        privateWhisperSecrets: [],
      };
    }

    if (!world.confrontations) {
      world.confrontations = [];
    }

    const state = w.__causalState;

    // Ensure every NPC has knownFactIds initialized
    for (const npc of world.npcs) {
      if (!npc.knownFactIds) npc.knownFactIds = [];
    }

    // Bidirectional sync of initial rumors & epistemic provenance
    this.syncRumorCarriersAndFacts(world, world.environment.tick);

    // Register global initial premise/milestone once
    for (const ev of world.events) {
      if (ev.kind === 'milestone' && ev.tick === 0) {
        const factId = `fact:ev:${ev.id}`;
        if (!state.facts[factId]) {
          const knowers: Record<string, KnowledgeProvenance> = {};
          for (const npc of world.npcs) {
            knowers[npc.id] = {
              learnedAtTick: 0,
              sourceLabel: '开局公知背景',
              channel: 'initial_knowledge',
              zoneId: npc.zoneId,
              confidence: 90,
            };
            if (!npc.knownFactIds!.includes(factId)) npc.knownFactIds!.push(factId);
          }
          state.facts[factId] = {
            id: factId,
            factKey: `event:${ev.id}`,
            title: sanitizeEventTitleForSpeech(ev.title) || world.title,
            content: ev.description,
            originTick: 0,
            originZoneId: ev.zoneId,
            visibility: 'global_broadcast',
            knowers,
          };
        }
      }
    }

    return state;
  }

  /**
   * Enforces strict 1-to-1 consistency between every `rumor.carrierIds` and every `npc.knownRumorIds`,
   * AND guarantees every known rumor has a valid EpistemicFact entry.
   * Eliminates the V1 carrier/knownRumorIds desync bug completely!
   */
  public static syncRumorCarriersAndFacts(world: WorldState, tick: number): void {
    const w = world as WorldWithCausal;
    const state = w.__causalState;
    if (!state) return;

    const npcById = new Map(world.npcs.map((n) => [n.id, n]));
    const rumorById = new Map(world.rumors.map((r) => [r.id, r]));

    // 1. Clean stale rumor IDs from NPCs & ensure carrierIds contains every NPC who knows it
    for (const npc of world.npcs) {
      npc.knownRumorIds = Array.from(new Set(npc.knownRumorIds.filter((rId) => rumorById.has(rId))));
      for (const rId of npc.knownRumorIds) {
        const rumor = rumorById.get(rId)!;
        if (!rumor.carrierIds.includes(npc.id)) {
          rumor.carrierIds.push(npc.id);
        }
      }
    }

    // 2. Ensure every NPC in rumor.carrierIds ALSO has rumor.id in npc.knownRumorIds & EpistemicFact
    for (const rumor of world.rumors) {
      rumor.carrierIds = Array.from(new Set(rumor.carrierIds.filter((id) => npcById.has(id))));
      rumor.believerIds = Array.from(new Set(rumor.believerIds.filter((id) => rumor.carrierIds.includes(id))));

      const factId = `fact:rumor:${rumor.id}`;
      let fact = state.facts[factId];
      if (!fact) {
        fact = {
          id: factId,
          factKey: `rumor:${rumor.id}`,
          title: rumor.title,
          content: rumor.content,
          originTick: rumor.createdAtTick,
          originActorId: rumor.originActorId,
          visibility: 'network_rumor',
          knowers: {},
        };
        state.facts[factId] = fact;
      }

      for (const carrierId of rumor.carrierIds) {
        const npc = npcById.get(carrierId);
        if (!npc) continue;
        if (!npc.knownRumorIds.includes(rumor.id)) {
          npc.knownRumorIds.push(rumor.id);
        }
        if (!fact.knowers[npc.id]) {
          fact.knowers[npc.id] = {
            learnedAtTick: rumor.createdAtTick === 0 ? 0 : tick,
            sourceNpcId: rumor.originActorId !== npc.id ? rumor.originActorId : undefined,
            sourceLabel: rumor.originActorId === npc.id ? '亲自发起' : `知晓传闻“${rumor.title}”`,
            channel: rumor.createdAtTick === 0 ? 'initial_knowledge' : 'heard_from_peer',
            zoneId: npc.zoneId,
            confidence: clamp(rumor.truthfulness, 15, 95),
          };
        }
        if (!npc.knownFactIds) npc.knownFactIds = [];
        if (!npc.knownFactIds.includes(factId)) {
          npc.knownFactIds.push(factId);
        }
      }
    }
  }

  /**
   * Records a strictly PRIVATE whisper planted on a single NPC.
   * ZERO other NPCs receive provenance!
   */
  public static recordPrivateWhisper(world: WorldState, npc: NpcAgent, whisperText: string, tick: number): EpistemicFact {
    const state = this.ensureInitialized(world);
    const trimmed = whisperText.trim();
    const existing = state.privateWhisperSecrets.find((s) => s.ownerNpcId === npc.id && s.text === trimmed);
    if (existing && state.facts[existing.factId]) {
      return state.facts[existing.factId];
    }

    const factId = makeId('fact_wh', tick, npc.avatarSeed);
    const fact: EpistemicFact = {
      id: factId,
      factKey: `whisper:${factId}`,
      title: `潜意识密讯`,
      content: trimmed,
      originTick: tick,
      originZoneId: npc.zoneId,
      originActorId: npc.id,
      visibility: 'private',
      knowers: {
        [npc.id]: {
          learnedAtTick: tick,
          sourceLabel: '脑海深处突现的隐秘直觉',
          channel: 'direct_whisper',
          zoneId: npc.zoneId,
          confidence: 78,
        },
      },
    };
    state.facts[factId] = fact;
    state.privateWhisperSecrets.push({
      factId,
      ownerNpcId: npc.id,
      text: trimmed,
      tokens: extractSecretTokens(trimmed),
      tick,
    });
    if (!npc.knownFactIds) npc.knownFactIds = [];
    if (!npc.knownFactIds.includes(factId)) npc.knownFactIds.push(factId);
    return fact;
  }

  /**
   * Records a zone-local fact or rumor transmission ONLY for co-located peers in `speakerNpc.zoneId`.
   */
  public static recordZoneLocalTransmission(
    world: WorldState,
    params: {
      factKey: string;
      title: string;
      content: string;
      speakerNpc: NpcAgent;
      recipients: NpcAgent[];
      tick: number;
      visibility?: 'zone_local' | 'network_rumor';
      confidence?: number;
    }
  ): EpistemicFact {
    const state = this.ensureInitialized(world);
    const { factKey, title, content, speakerNpc, recipients, tick } = params;
    const zoneName = world.zones.find((z) => z.id === speakerNpc.zoneId)?.name || speakerNpc.zoneId;
    const factId = `fact:${factKey}`;

    let fact = state.facts[factId];
    if (!fact) {
      fact = {
        id: factId,
        factKey,
        title,
        content,
        originTick: tick,
        originZoneId: speakerNpc.zoneId,
        originActorId: speakerNpc.id,
        visibility: params.visibility || 'zone_local',
        knowers: {},
      };
      state.facts[factId] = fact;
    }

    if (!fact.knowers[speakerNpc.id]) {
      fact.knowers[speakerNpc.id] = {
        learnedAtTick: tick,
        sourceLabel: `自己在【${zoneName}】提出`,
        channel: 'witnessed',
        zoneId: speakerNpc.zoneId,
        confidence: params.confidence ?? 75,
      };
      if (!speakerNpc.knownFactIds) speakerNpc.knownFactIds = [];
      if (!speakerNpc.knownFactIds.includes(factId)) speakerNpc.knownFactIds.push(factId);
    }

    // STRICT spatial invariant: ONLY propagate to recipients physically in the SAME zone!
    for (const peer of recipients) {
      if (peer.id === speakerNpc.id) continue;
      if (peer.zoneId !== speakerNpc.zoneId) continue;
      if (!fact.knowers[peer.id]) {
        fact.knowers[peer.id] = {
          learnedAtTick: tick,
          sourceNpcId: speakerNpc.id,
          sourceLabel: `在【${zoneName}】亲耳听见${speakerNpc.name}说起`,
          channel: 'heard_from_peer',
          zoneId: speakerNpc.zoneId,
          confidence: params.confidence ?? 62,
        };
      }
      if (!peer.knownFactIds) peer.knownFactIds = [];
      if (!peer.knownFactIds.includes(factId)) peer.knownFactIds.push(factId);
    }

    return fact;
  }

  /**
   * Registers newly added global events (fate cards / custom global events / turning points)
   * into the Epistemic Ledger — NEVER registers private whispers or private player dialogues!
   */
  public static ingestWorldEventsToEpistemicLedger(world: WorldState): void {
    const state = this.ensureInitialized(world);
    for (const ev of world.events) {
      if (isMetaOrPrivateEventTitle(ev.title)) continue;
      if (
        ev.kind === 'player_action' ||
        ev.kind === 'rumor_outbreak' ||
        ev.kind === 'dialogue' ||
        ev.kind === 'clue_found' ||
        ev.kind === 'ending'
      ) {
        continue;
      }

      const isGlobal =
        ev.kind === 'turning_point' ||
        ev.kind === 'crisis' ||
        ev.kind === 'dilemma' ||
        (ev.kind === 'intervention' && (ev.title.startsWith('命运卡牌触发') || ev.severity === 'critical'));

      if (!isGlobal) continue;

      const factId = `fact:ev:${ev.id}`;
      if (state.facts[factId]) continue;

      const cleanTitle = sanitizeEventTitleForSpeech(ev.title);
      const knowers: Record<string, KnowledgeProvenance> = {};
      for (const npc of world.npcs) {
        knowers[npc.id] = {
          learnedAtTick: ev.tick,
          sourceLabel: '全城公开消息',
          channel: 'global_event',
          zoneId: npc.zoneId,
          confidence: 88,
        };
        if (!npc.knownFactIds) npc.knownFactIds = [];
        if (!npc.knownFactIds.includes(factId)) npc.knownFactIds.push(factId);
      }

      state.facts[factId] = {
        id: factId,
        factKey: `event:${ev.id}`,
        title: cleanTitle,
        content: ev.description,
        originTick: ev.tick,
        originZoneId: ev.zoneId,
        visibility: 'global_broadcast',
        knowers,
      };
    }
  }

  /**
   * STRICT Epistemic Rumor Filter:
   * Returns ONLY rumors explicitly in `npc.knownRumorIds`! NEVER leaks via `r.virality > 65`!
   */
  public static getKnownRumorsForNpc(world: WorldState, npc: NpcAgent): RumorEntity[] {
    this.ensureInitialized(world);
    const knownSet = new Set(npc.knownRumorIds);
    return world.rumors.filter((r) => knownSet.has(r.id));
  }

  /**
   * STRICT Epistemic Event Filter:
   * Returns ONLY events that `npc` legitimately witnessed, participated in, or received via public global broadcast.
   * Strictly blocks:
   *  - Any whisper ("造物主托梦") not owned by `npc`
   *  - Any private player dialogue ("潜行者与...密谈") not involving `npc` or `npc.zoneId`
   *  - Any rumor_outbreak for a rumor not in `npc.knownRumorIds`
   *  - Any meta system titles ("推演启幕", "世界线分裂")
   *  - Any non-global conflict/confrontation/breaking_point from another zone unless `npc` has provenance
   */
  public static getVisibleEventsForNpc(world: WorldState, npc: NpcAgent, maxCount = 6): WorldEvent[] {
    const state = this.ensureInitialized(world);
    const knownRumorTitles = new Set(
      world.rumors.filter((r) => npc.knownRumorIds.includes(r.id)).map((r) => r.title)
    );
    const knownFactIds = new Set(npc.knownFactIds || []);

    const visible: WorldEvent[] = [];
    for (let i = world.events.length - 1; i >= 0; i--) {
      const ev = world.events[i];
      if (ev.kind === 'clue_found' || ev.kind === 'ending') continue;
      if (isMetaOrPrivateEventTitle(ev.title)) continue;
      if (ev.description.includes('潜意识') && !ev.actorIds.includes(npc.id)) continue;

      if (ev.kind === 'player_action') {
        if (!ev.actorIds.includes(npc.id) && ev.zoneId !== npc.zoneId) continue;
      } else if (ev.kind === 'rumor_outbreak') {
        const cleanTitle = sanitizeEventTitleForSpeech(ev.title);
        const knowsThisRumor =
          ev.actorIds.includes(npc.id) ||
          ev.zoneId === npc.zoneId ||
          knownRumorTitles.has(cleanTitle) ||
          Array.from(knownRumorTitles).some((rt) => ev.title.includes(rt));
        if (!knowsThisRumor) continue;
      } else if (ev.kind === 'confrontation' || ev.kind === 'conflict' || ev.kind === 'dialogue') {
        const hasProvenance =
          ev.actorIds.includes(npc.id) ||
          ev.zoneId === npc.zoneId ||
          knownFactIds.has(`fact:ev:${ev.id}`);
        if (!hasProvenance) continue;
      } else if (ev.kind === 'breaking_point') {
        const hasProvenance =
          ev.actorIds.includes(npc.id) ||
          ev.zoneId === npc.zoneId ||
          ev.severity === 'critical' ||
          knownFactIds.has(`fact:ev:${ev.id}`);
        if (!hasProvenance) continue;
      }

      // Final guard: ensure this event doesn't carry another NPC's private whisper secret token
      if (this.textLeaksForeignSecret(world, npc, `${ev.title} ${ev.description}`, state)) {
        continue;
      }

      visible.push(ev);
      if (visible.length >= maxCount) break;
    }

    return visible;
  }

  /**
   * STRICT Epistemic GraphRAG Filter:
   * Removes any GraphRAG snippet mentioning unknown rumors, whispers, or foreign secret tokens.
   */
  public static filterGraphSnippetsForNpc(world: WorldState, npc: NpcAgent, snippets: string[]): string[] {
    const state = this.ensureInitialized(world);
    const unknownRumorTitles = world.rumors
      .filter((r) => !npc.knownRumorIds.includes(r.id))
      .map((r) => r.title);

    return snippets.filter((line) => {
      if (/造物主托梦|潜意识|推演启幕|线索入档|危机抉择降临|世界线结局/.test(line)) return false;
      for (const unkTitle of unknownRumorTitles) {
        if (unkTitle.length >= 3 && line.includes(unkTitle)) return false;
      }
      if (this.textLeaksForeignSecret(world, npc, line, state)) return false;
      return true;
    });
  }

  /**
   * Returns true if `text` contains a private whisper secret token belonging to another NPC
   * that `npc` has NOT legitimately learned via spatial/rumor propagation!
   */
  public static textLeaksForeignSecret(
    world: WorldState,
    npc: NpcAgent,
    text: string,
    existingState?: CausalWorldState
  ): boolean {
    const state = existingState || this.ensureInitialized(world);
    if (state.privateWhisperSecrets.length === 0) return false;

    const npcKnownRumorCorpus = world.rumors
      .filter((r) => npc.knownRumorIds.includes(r.id))
      .map((r) => `${r.title} ${r.content}`)
      .join(' ');
    const npcOwnMemoryCorpus = npc.memories.map((m) => m.summary).join(' ');

    for (const secret of state.privateWhisperSecrets) {
      if (secret.ownerNpcId === npc.id) continue;
      const fact = state.facts[secret.factId];
      if (fact && fact.knowers[npc.id]) continue;

      // Check if npc already legitimately learned this token through a propagated known rumor or memory
      const legitimatelyLearned = secret.tokens.some(
        (tok) => npcKnownRumorCorpus.includes(tok) || npcOwnMemoryCorpus.includes(tok)
      );
      if (legitimatelyLearned) continue;

      for (const tok of secret.tokens) {
        if (tok.length >= 4 && text.includes(tok)) {
          return true;
        }
      }
    }
    return false;
  }

  public static getKnownFactsForNpc(world: WorldState, npc: NpcAgent): EpistemicFact[] {
    const state = this.ensureInitialized(world);
    return Object.values(state.facts)
      .filter((f) => Boolean(f.knowers[npc.id]))
      .sort((a, b) => (b.knowers[npc.id]?.learnedAtTick ?? 0) - (a.knowers[npc.id]?.learnedAtTick ?? 0));
  }

  /**
   * Returns a concrete shared fact/rumor/event legitimately known by BOTH npcA and npcB
   * (used to ground live multi-turn confrontations without any epistemic leakage).
   */
  public static getSharedKnownTopic(
    world: WorldState,
    npcA: NpcAgent,
    npcB: NpcAgent
  ): { title: string; content: string; sourceKind: 'rumor' | 'event' | 'belief' } {
    const sharedRumor = world.rumors.find(
      (r) => npcA.knownRumorIds.includes(r.id) && npcB.knownRumorIds.includes(r.id)
    );
    if (sharedRumor) {
      return { title: sharedRumor.title, content: sharedRumor.content, sourceKind: 'rumor' };
    }

    const visA = this.getVisibleEventsForNpc(world, npcA, 6);
    const visBIds = new Set(this.getVisibleEventsForNpc(world, npcB, 6).map((e) => e.id));
    const sharedEv = visA.find((e) => visBIds.has(e.id));
    if (sharedEv) {
      return {
        title: sanitizeEventTitleForSpeech(sharedEv.title) || world.title,
        content: sharedEv.description,
        sourceKind: 'event',
      };
    }

    return {
      title: npcA.beliefs[0]?.statement.slice(0, 18) || world.title,
      content: npcA.beliefs[0]?.statement || world.environment.headline,
      sourceKind: 'belief',
    };
  }

  /**
   * Respects resolved narrative flags so decisive reconciliations / verdicts are NEVER
   * undone 1-2 ticks later by contradictory canned breaking points!
   */
  private static isBreakingPointSuppressedByFlags(world: WorldState, npcId: string): boolean {
    const flags = new Set(world.narrativeFlags || []);
    if (flags.size === 0) return false;

    if (flags.has('scandal_reconciled')) {
      if (['npc_star', 'npc_ex', 'npc_brand', 'npc_fanlead'].includes(npcId)) return true;
    }
    if (flags.has('paparazzi_sued') && npcId === 'npc_paparazzi') {
      return true;
    }
    if (flags.has('paparazzi_bought') && !flags.has('scandal_full_exposed') && npcId === 'npc_paparazzi') {
      return true;
    }
    if (flags.has('palace_empress_cleared') || flags.has('palace_truth_resolved')) {
      if (['npc_empress', 'npc_concubine', 'npc_maid', 'npc_physician', 'npc_eunuch'].includes(npcId)) {
        return true;
      }
    }
    if (flags.has('layoff_reconciled')) {
      if (['npc_vp', 'npc_cto', 'npc_tech_lead', 'npc_union_fe'].includes(npcId)) return true;
    }
    if (flags.has('chibi_fire_victory')) {
      if (['npc_zhangzhao', 'npc_caizhong', 'npc_jianggan'].includes(npcId)) return true;
    }
    if (flags.has('ming_counterfactual_reform')) {
      if (['npc_huzongxian', 'npc_hairui', 'npc_tanlun', 'npc_qidazhu', 'npc_shenyishi'].includes(npcId)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Respects resolved narrative flags so reconciled characters do NOT randomly blow up
   * in contradictory "公开翻脸" scenes right after making peace!
   */
  private static isConfrontationSuppressedByFlags(world: WorldState, npcIdA: string, npcIdB: string): boolean {
    const flags = new Set(world.narrativeFlags || []);
    if (flags.size === 0) return false;

    const pair = new Set([npcIdA, npcIdB]);
    if (flags.has('scandal_reconciled')) {
      const reconciledSet = new Set(['npc_star', 'npc_ex', 'npc_brand', 'npc_fanlead', 'npc_agent']);
      if (reconciledSet.has(npcIdA) && reconciledSet.has(npcIdB)) return true;
    }
    if (flags.has('paparazzi_sued') && pair.has('npc_paparazzi')) {
      return true;
    }
    if (flags.has('palace_empress_cleared') || flags.has('palace_truth_resolved')) {
      const palaceResolved = new Set(['npc_empress', 'npc_concubine', 'npc_maid', 'npc_physician', 'npc_eunuch']);
      if (palaceResolved.has(npcIdA) && palaceResolved.has(npcIdB)) return true;
    }
    if (flags.has('layoff_reconciled')) {
      const layoffSet = new Set(['npc_vp', 'npc_cto', 'npc_tech_lead', 'npc_union_fe', 'npc_hrbp']);
      if (layoffSet.has(npcIdA) && layoffSet.has(npcIdB)) return true;
    }
    if (flags.has('ming_counterfactual_reform')) {
      const mingSet = new Set(['npc_huzongxian', 'npc_hairui', 'npc_tanlun', 'npc_qidazhu', 'npc_shenyishi']);
      if (mingSet.has(npcIdA) && mingSet.has(npcIdB)) return true;
    }
    return false;
  }

  /**
   * PILLAR 2: Character Breaking Points
   * When an NPC's fear/anger/stress crosses threshold, executes their unique bio & secretAgenda plot action!
   */
  public static evaluateBreakingPoints(
    world: WorldState,
    tick: number,
    newEvents: WorldEvent[],
    newPosts: SocialPost[],
    uniquifySpeech?: (candidates: string[], speakerId: string) => string
  ): BreakingPointRecord | null {
    if (tick < 2) return null;
    const state = this.ensureInitialized(world);
    const ticksSinceLastBp = tick - (state.lastBreakingPointTick ?? -99);

    // Find the most emotionally overloaded NPC who hasn't hit their breaking point yet
    const candidates = world.npcs
      .filter(
        (npc) =>
          !npc.breakingPointTriggered &&
          !state.breakingPoints[npc.id] &&
          !this.isBreakingPointSuppressedByFlags(world, npc.id)
      )
      .map((npc) => {
        const overload = npc.emotions.fear * 0.38 + npc.emotions.anger * 0.38 + npc.emotions.stress * 0.32;
        const extremeEmergency =
          npc.emotions.stress >= 91 || npc.emotions.fear >= 91 || npc.emotions.anger >= 91;
        const hitThreshold =
          npc.emotions.stress >= 80 ||
          npc.emotions.fear >= 82 ||
          npc.emotions.anger >= 82 ||
          overload >= 78;
        const pacedReady = ticksSinceLastBp >= 3 || extremeEmergency;
        return { npc, overload, triggered: hitThreshold && pacedReady };
      })
      .filter((c) => c.triggered)
      .sort((a, b) => b.overload - a.overload);

    if (candidates.length === 0) return null;

    const chosen = candidates[0].npc;
    state.lastBreakingPointTick = tick;
    const zone = world.zones.find((z) => z.id === chosen.zoneId) || world.zones[0];
    const bp =
      SIGNATURE_BREAKING_POINTS[chosen.id] ||
      buildDynamicBreakingPoint(chosen, zone?.name || chosen.zoneId, world.theme);

    chosen.breakingPointTriggered = true;
    chosen.breakingPointLabel = bp.label;

    const record: BreakingPointRecord = {
      npcId: chosen.id,
      npcName: chosen.name,
      tick,
      label: bp.label,
      actionSummary: bp.actionSummary,
      zoneId: chosen.zoneId,
    };
    state.breakingPoints[chosen.id] = record;

    // Apply vitals impact safely
    const v = world.environment.vitals;
    if (bp.vitalsImpact.order) v.order = clamp(v.order + bp.vitalsImpact.order, 0, 100);
    if (bp.vitalsImpact.trust) v.trust = clamp(v.trust + bp.vitalsImpact.trust, 0, 100);
    if (bp.vitalsImpact.resources) v.resources = clamp(v.resources + bp.vitalsImpact.resources, 0, 100);
    if (bp.vitalsImpact.panic) v.panic = clamp(v.panic + bp.vitalsImpact.panic, 0, 100);
    if (bp.vitalsImpact.morale) v.morale = clamp(v.morale + bp.vitalsImpact.morale, 0, 100);

    // Apply relationship ripples
    if (bp.relationshipShifts) {
      for (const [otherId, delta] of Object.entries(bp.relationshipShifts)) {
        chosen.relationships[otherId] = clamp((chosen.relationships[otherId] ?? 0) + delta, -100, 100);
        const other = world.npcs.find((n) => n.id === otherId);
        if (other) {
          other.relationships[chosen.id] = clamp((other.relationships[chosen.id] ?? 0) + delta, -100, 100);
        }
      }
    }

    // Release a bit of pent-up stress after acting out; update activity & speech bubble
    const isHistoricalStyle =
      world.theme === 'changan' ||
      world.scenarioId === 'ming_silk_reform' ||
      world.scenarioId === 'palace_tea' ||
      world.scenarioId === 'chibi_eve';
    const bpTag = isHistoricalStyle ? '孤注一掷' : '破防抉择';
    chosen.emotions.stress = clamp(chosen.emotions.stress - 10, 5, 100);
    chosen.currentActivity = `${bpTag}：${bp.label}`;

    const finalSpeech = uniquifySpeech ? uniquifySpeech([bp.speech], chosen.id) : bp.speech;

    chosen.currentBubble = {
      text: finalSpeech.slice(0, 42) + (finalSpeech.length > 42 ? '…' : ''),
      kind: 'alert',
      tick,
    };

    const innerMonologue = `${chosen.name}在${zone?.name || chosen.zoneId}彻底忍无可忍（${bp.label}）：${bp.innerCause}，${bp.motiveEval}；因此我决定${bp.strategicChoice}。`;
    chosen.thoughtHistory.push({
      id: makeId('th_bp', tick, chosen.avatarSeed),
      tick,
      observation: `在【${zone?.name || chosen.zoneId}】情绪临界突破（恐惧${Math.round(chosen.emotions.fear)}/愤怒${Math.round(chosen.emotions.anger)}/压力${Math.round(chosen.emotions.stress)}）`,
      innerMonologue,
      chosenAction: (bp.vitalsImpact.order ?? 0) < 0 ? 'rally' : 'broadcast_post',
      publicSpeech: finalSpeech,
      isDeceptive: false,
      engineUsed: 'system2_local',
      latencyMs: 1,
      causalChain: {
        observedFact: bp.innerCause,
        motiveEval: bp.motiveEval,
        strategicChoice: bp.strategicChoice,
      },
    });
    if (chosen.thoughtHistory.length > 24) chosen.thoughtHistory.shift();

    // Optional rumor spawn (strictly localized to same-zone peers + speaker!)
    let spawnedRumorId: string | undefined;
    if (bp.spawnRumor && !world.rumors.some((r) => r.title === bp.spawnRumor!.title)) {
      const sameZonePeers = world.npcs.filter((n) => n.id !== chosen.id && n.zoneId === chosen.zoneId);
      const carrierIds = [chosen.id, ...sameZonePeers.map((n) => n.id)];
      const newRumor: RumorEntity = {
        id: makeId('rum_bp', tick, chosen.avatarSeed),
        title: bp.spawnRumor.title,
        content: bp.spawnRumor.content,
        originActorId: chosen.id,
        originActorName: chosen.name,
        createdAtTick: tick,
        truthfulness: bp.spawnRumor.truthfulness,
        virality: clamp(68 + world.environment.rules.rumorVirality * 0.25, 45, 96),
        emotionalCharge: bp.spawnRumor.emotionalCharge,
        carrierIds,
        believerIds: [chosen.id],
        mutationHistory: [],
      };
      world.rumors.unshift(newRumor);
      if (world.rumors.length > 14) world.rumors.pop();
      for (const cId of carrierIds) {
        const peer = world.npcs.find((n) => n.id === cId);
        if (peer && !peer.knownRumorIds.includes(newRumor.id)) {
          peer.knownRumorIds.push(newRumor.id);
        }
      }
      spawnedRumorId = newRumor.id;
      this.syncRumorCarriersAndFacts(world, tick);
    }

    // Record Breaking Point WorldEvent
    const bpEvent: WorldEvent = {
      id: makeId('ev_bp', tick, chosen.avatarSeed),
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'breaking_point',
      title: `${bpTag}：${chosen.name} · ${bp.label}`,
      description: bp.actionSummary,
      zoneId: chosen.zoneId,
      actorIds: [chosen.id],
      impact: bp.vitalsImpact,
      severity: bp.severity,
    };
    world.events.push(bpEvent);
    newEvents.push(bpEvent);

    if (bp.severity === 'critical') {
      world.environment.headline = `【临界破局】${bp.headline}`;
    }

    // Emit dramatic SocialPost
    const bpPost: SocialPost = {
      id: makeId('post_bp', tick, chosen.avatarSeed),
      tick,
      clockLabel: world.environment.clockLabel,
      authorId: chosen.id,
      authorName: chosen.name,
      authorRole: chosen.role,
      authorFactionId: chosen.factionId,
      channel: 'public_square',
      content: finalSpeech,
      sentiment: (bp.vitalsImpact.trust ?? 0) > 0 ? 0.35 : -0.78,
      likes: Math.round(chosen.influence * 4.5 + 18),
      reposts: Math.round(chosen.influence * 3.2 + 12),
      replies: [],
      zoneId: chosen.zoneId,
      rumorId: spawnedRumorId,
      tags: [zone?.name || '现场', bpTag, bp.label],
      engineUsed: 'system2_local',
    };
    world.posts.unshift(bpPost);
    if (world.posts.length > 80) world.posts.pop();
    newPosts.push(bpPost);

    // Record episodic memory & epistemic provenance for same-zone witnesses (or global if critical)
    MemoryEngine.recordEpisode(world, chosen, {
      tick,
      zoneId: chosen.zoneId,
      category: 'breaking_point',
      actorIds: [],
      summary: `情绪突破极限，触发【${bp.label}】：${bp.actionSummary.slice(0, 42)}`,
      verbatimQuote: finalSpeech,
      salience: 1.0,
      emotionalImpact: (bp.vitalsImpact.morale ?? 0) >= 0 ? 0.35 : -0.65,
      verified: true,
      mirrorToNpcMemories: true,
    });

    const witnesses =
      bp.severity === 'critical'
        ? world.npcs.filter((n) => n.id !== chosen.id)
        : world.npcs.filter((n) => n.id !== chosen.id && n.zoneId === chosen.zoneId);

    for (const wNpc of witnesses.slice(0, bp.severity === 'critical' ? 6 : 4)) {
      if (wNpc.zoneId === chosen.zoneId) {
        MemoryEngine.recordEpisode(world, wNpc, {
          tick,
          zoneId: chosen.zoneId,
          category: 'breaking_point',
          actorIds: [chosen.id],
          summary: isHistoricalStyle
            ? `亲眼目睹${chosen.name}忍无可忍触发【${bp.label}】`
            : `亲眼目睹${chosen.name}破防触发【${bp.label}】`,
          salience: 0.9,
          emotionalImpact: -0.45,
          verified: true,
          mirrorToNpcMemories: true,
        });
      }
    }

    this.recordZoneLocalTransmission(world, {
      factKey: `bp:${chosen.id}:${tick}`,
      title: `${chosen.name}·${bp.label}`,
      content: bp.actionSummary,
      speakerNpc: chosen,
      recipients: world.npcs.filter((n) => n.zoneId === chosen.zoneId),
      tick,
      visibility: 'zone_local',
      confidence: 95,
    });

    state.causalLinks.push({
      id: makeId('link_bp', tick, chosen.avatarSeed),
      tick,
      causeLabel: bp.innerCause,
      effectLabel: `${chosen.name}触发【${bp.label}】`,
      actorIds: [chosen.id],
    });

    return record;
  }

  /**
   * PILLAR 3: Live Multi-Turn NPC-to-NPC Confrontations
   * Triggered when two rivals (`trust <= -30`) occupy the SAME zone during `zone.tension > 50`.
   * Executes a vivid 4-turn (2 full back-and-forth exchanges) scene referencing shared known facts/evidence!
   */
  public static evaluateAndRunConfrontation(
    world: WorldState,
    tick: number,
    newEvents: WorldEvent[],
    newPosts: SocialPost[],
    uniquifySpeech?: (candidates: string[], speakerId: string) => string
  ): ConfrontationScene | null {
    const state = this.ensureInitialized(world);
    if (!world.confrontations) world.confrontations = [];

    // Pace confrontations globally (at least 2 ticks between live scenes) so each clash lands with impact
    if (typeof state.lastConfrontationTick === 'number' && tick - state.lastConfrontationTick < 2) {
      return null;
    }

    // Find eligible hot zones (tension > 50) containing at least one rival pair (trust <= -30)
    const eligiblePairs: Array<{
      zone: WorldZone;
      initiator: NpcAgent;
      target: NpcAgent;
      minTrust: number;
      heatScore: number;
    }> = [];

    for (const zone of world.zones) {
      if (zone.tension <= 50) continue;
      const occupants = world.npcs.filter((n) => n.zoneId === zone.id);
      if (occupants.length < 2) continue;

      for (let i = 0; i < occupants.length; i++) {
        for (let j = i + 1; j < occupants.length; j++) {
          const a = occupants[i];
          const b = occupants[j];
          if (this.isConfrontationSuppressedByFlags(world, a.id, b.id)) continue;
          const relAB = a.relationships[b.id] ?? 0;
          const relBA = b.relationships[a.id] ?? 0;
          const minTrust = Math.min(relAB, relBA);
          if (minTrust > -30) continue;

          const pairKey = [a.id, b.id].sort().join('::');
          const lastTick = state.confrontationCooldowns[pairKey] ?? -99;
          if (tick - lastTick < 9) continue;

          // Initiator is the angrier / more extraverted rival
          const scoreA = a.emotions.anger * 0.7 + a.traits.extraversion * 30;
          const scoreB = b.emotions.anger * 0.7 + b.traits.extraversion * 30;
          const initiator = scoreA >= scoreB ? a : b;
          const target = initiator.id === a.id ? b : a;

          eligiblePairs.push({
            zone,
            initiator,
            target,
            minTrust,
            heatScore: zone.tension + Math.abs(minTrust) + (initiator.emotions.anger + target.emotions.anger) * 0.4,
          });
        }
      }
    }

    if (eligiblePairs.length === 0) return null;

    eligiblePairs.sort((a, b) => b.heatScore - a.heatScore);
    const chosen = eligiblePairs[0];
    const { zone, initiator, target } = chosen;
    const pairKey = [initiator.id, target.id].sort().join('::');
    state.confrontationCooldowns[pairKey] = tick;
    state.lastConfrontationTick = tick;

    const shared = this.getSharedKnownTopic(world, initiator, target);
    const initBelief = initiator.beliefs[0]?.statement || '这笔账今天必须算清';
    const tgtBelief = target.beliefs[0]?.statement || '你少拿片面之词混淆视听';
    const seed = tick * 31 + initiator.avatarSeed * 17 + target.avatarSeed * 13;

    const exchanges = this.buildConfrontationExchanges({
      world,
      zone,
      initiator,
      target,
      sharedTitle: shared.title,
      initBelief,
      tgtBelief,
      seed,
      uniquifySpeech,
    });

    const trustDelta = -10;
    initiator.relationships[target.id] = clamp((initiator.relationships[target.id] ?? -30) + trustDelta, -100, 100);
    target.relationships[initiator.id] = clamp((target.relationships[initiator.id] ?? -30) + trustDelta, -100, 100);

    initiator.emotions.anger = clamp(initiator.emotions.anger + 9, 0, 100);
    initiator.emotions.stress = clamp(initiator.emotions.stress + 7, 0, 100);
    target.emotions.anger = clamp(target.emotions.anger + 8, 0, 100);
    target.emotions.stress = clamp(target.emotions.stress + 8, 0, 100);
    zone.tension = clamp(zone.tension + 8, 0, 100);

    // Macro vitals react gently to public rival clash
    world.environment.vitals.panic = clamp(world.environment.vitals.panic + 3.2, 0, 100);
    world.environment.vitals.trust = clamp(world.environment.vitals.trust - 2.6, 0, 100);
    world.environment.vitals.order = clamp(world.environment.vitals.order - 2.4, 0, 100);

    const bystanders = world.npcs.filter(
      (n) => n.zoneId === zone.id && n.id !== initiator.id && n.id !== target.id
    );
    const bystanderNames = bystanders.slice(0, 2).map((b) => b.name);

    const outcomeSummary =
      bystanderNames.length > 0
        ? `在${bystanderNames.join('、')}注视下，${initiator.name}与${target.name}就“${shared.title}”爆发激烈正面交锋，双方互信再降 ${Math.abs(trustDelta)}，${zone.name}紧张度飙升至 ${Math.round(zone.tension)}。`
        : `${initiator.name}与${target.name}在【${zone.name}】围绕“${shared.title}”正面撕破脸，双方关系恶化至 ${Math.round(initiator.relationships[target.id])}。`;

    const scene: ConfrontationScene = {
      id: makeId('conf', tick, initiator.avatarSeed + target.avatarSeed),
      tick,
      clockLabel: world.environment.clockLabel,
      zoneId: zone.id,
      zoneName: zone.name,
      initiatorId: initiator.id,
      initiatorName: initiator.name,
      targetId: target.id,
      targetName: target.name,
      triggerReason: `同处高张力区域【${zone.name}】（紧张度${Math.round(zone.tension)}）且互信跌至 ${Math.round(chosen.minTrust)}，因“${shared.title}”当面爆发对峙`,
      exchanges,
      outcomeSummary,
      trustDelta,
    };

    world.confrontations.push(scene);
    if (world.confrontations.length > 16) world.confrontations.shift();

    // Speech bubbles & activities on 2.5D map
    initiator.currentActivity = `与${target.name}当面交锋`;
    target.currentActivity = `反击${initiator.name}质询`;
    initiator.currentBubble = {
      text: exchanges[0].speech.slice(0, 42) + (exchanges[0].speech.length > 42 ? '…' : ''),
      kind: 'alert',
      tick,
    };
    target.currentBubble = {
      text: exchanges[1].speech.slice(0, 42) + (exchanges[1].speech.length > 42 ? '…' : ''),
      kind: 'alert',
      tick,
    };

    // Visual confrontation pulses on 2.5D map
    const pulse: InteractionPulse = {
      id: makeId('pls_cf', tick, initiator.avatarSeed),
      tick,
      fromNpcId: initiator.id,
      toNpcId: target.id,
      kind: 'confrontation',
      label: `正面交锋`,
    };
    world.pulses.push(pulse);

    // Record WorldEvent (kind: 'confrontation')
    const confEvent: WorldEvent = {
      id: makeId('ev_cf', tick, initiator.avatarSeed),
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'confrontation',
      title: `正面交锋：${initiator.name} × ${target.name}（${zone.name}）`,
      description: `${exchanges[0].speakerName}：“${exchanges[0].speech.slice(0, 34)}” → ${exchanges[1].speakerName}反击：“${exchanges[1].speech.slice(0, 34)}”`,
      zoneId: zone.id,
      actorIds: [initiator.id, target.id],
      impact: { panic: 3, trust: -3, order: -2 },
      severity: zone.tension > 70 ? 'critical' : 'high',
    };
    world.events.push(confEvent);
    newEvents.push(confEvent);

    // Emit rich multi-turn SocialPost (Turn 1 as main content, Turns 2..4 + bystander witness as replies!)
    const replies: SocialPost['replies'] = exchanges.slice(1).map((ex, idx) => ({
      id: makeId('cf_rep', tick, idx + 1),
      authorId: ex.speakerId,
      authorName: ex.speakerName,
      content: ex.speech,
      sentiment: ex.emotionTone === 'furious' || ex.emotionTone === 'accusing' ? -0.82 : -0.58,
    }));

    // Bystander takes sides & reacts in the feed
    if (bystanders.length > 0) {
      const witness = bystanders[0];
      const favorsInit = (witness.relationships[initiator.id] ?? 0) >= (witness.relationships[target.id] ?? 0);
      const favored = favorsInit ? initiator : target;
      const disfavored = favorsInit ? target : initiator;
      witness.relationships[favored.id] = clamp((witness.relationships[favored.id] ?? 0) + 5, -100, 100);
      witness.relationships[disfavored.id] = clamp((witness.relationships[disfavored.id] ?? 0) - 5, -100, 100);

      const witnessPools: Record<ThemeStyle, string[]> = {
        corporate: [
          `我在${zone.name}工位旁听得清清楚楚，${favored.name}把“${shared.title}”的症结点透了，${disfavored.name}这次圆不回去。`,
          `${zone.name}这会儿连键盘声都停了——站在${witness.role}角度讲，${favored.name}拿出的账明显比${disfavored.name}更硬气。`,
          `当众撕成这样谁也别想捂盖子，${favored.name}把话挑到明面上，全楼都该重新审视“${shared.title}”。`,
        ],
        frostpunk: [
          `冷雾里大家全都听见了——${favored.name}替${zone.name}问出了最扎心的实话，${disfavored.name}拿条例压不住人心！`,
          `都冻到这份上了还遮遮掩掩？我看${favored.name}比${disfavored.name}敞亮得多，这笔关于“${shared.title}”的账早该算清。`,
          `${zone.name}里喘气声都僵住了，${favored.name}这一番硬顶让大伙彻底看清谁在替全舱扛事。`,
        ],
        coastal: [
          `海风里这番当面对质全广场都听到了——${favored.name}把“${shared.title}”讲在理上，${disfavored.name}明显底气不足。`,
          `乡亲们眼睛都亮着呢，${favored.name}敢当面叫板${disfavored.name}，说明明天公投前的迷雾该散了。`,
          `在${zone.name}旁听了全程，我虽不想邻里伤和气，但这件事上${favored.name}确实占着公道。`,
        ],
        changan: [
          `好一场当街对簿！在${zone.name}亲耳听来，${favored.name}字字切中“${shared.title}”要害，${disfavored.name}分明心虚理亏！`,
          `满坊看客皆有耳目，${favored.name}这番质问掷地有声，倒叫${disfavored.name}半句体面话都接不上来。`,
          `且看这西市风波如何收场——论起“${shared.title}”的是非曲直，在下这票投给${favored.name}！`,
        ],
      };
      const scenarioWitnessPools: Record<string, string[]> = {
        ming_silk_reform: [
          `在${zone.name}亲耳听完这番交锋，${favored.name}字字切中“${shared.title}”实账要害，${disfavored.name}那套官场托词分明站不住脚！`,
          `堂前众人皆有耳目，${favored.name}把粮账与《大明律》摊在明面上，倒叫${disfavored.name}半句体面话都接不上！`,
          `这出浙江改桑大戏越演越真——论起“${shared.title}”的是非利害，明眼人自然看得出${favored.name}占着实理！`,
        ],
        palace_tea: [
          `在${zone.name}听见这番对峙，${favored.name}句句直指“${shared.title}”破绽，${disfavored.name}脸色都白了三分！`,
          `六宫耳目众多，${favored.name}这番当面拆穿掷地有声，${disfavored.name}怕是再难拿体面话糊弄过去。`,
          `凤仪宫烛影之下是非难掩——单论“${shared.title}”，旁观者心里早就偏向${favored.name}了。`,
        ],
      };
      const witnessCandidates =
        scenarioWitnessPools[world.scenarioId] || witnessPools[world.theme] || witnessPools.corporate;
      const witnessLine = uniquifySpeech
        ? uniquifySpeech(witnessCandidates, witness.id)
        : witnessCandidates[seed % witnessCandidates.length];
      replies.push({
        id: makeId('cf_wit', tick, witness.avatarSeed),
        authorId: witness.id,
        authorName: witness.name,
        content: witnessLine,
        sentiment: -0.42,
      });

      MemoryEngine.recordEpisode(world, witness, {
        tick,
        zoneId: zone.id,
        category: 'confrontation',
        actorIds: [initiator.id, target.id],
        summary: `在【${zone.name}】目睹${initiator.name}与${target.name}围绕“${shared.title}”当面激烈对峙`,
        salience: 0.92,
        emotionalImpact: -0.45,
        verified: true,
        mirrorToNpcMemories: true,
      });
    }

    const confPost: SocialPost = {
      id: makeId('post_cf', tick, initiator.avatarSeed),
      tick,
      clockLabel: world.environment.clockLabel,
      authorId: initiator.id,
      authorName: initiator.name,
      authorRole: initiator.role,
      authorFactionId: initiator.factionId,
      channel: 'public_square',
      content: exchanges[0].speech,
      innerSubtext: exchanges[0].innerThought ? `【对峙潜台词】${exchanges[0].innerThought.slice(0, 68)}` : undefined,
      sentiment: -0.82,
      likes: Math.round((initiator.influence + target.influence) * 2.1 + 12),
      reposts: Math.round((initiator.influence + target.influence) * 1.4 + 8),
      replies,
      zoneId: zone.id,
      tags: [zone.name, '正面交锋', '阵营对决'],
      engineUsed: 'system2_local',
    };
    world.posts.unshift(confPost);
    if (world.posts.length > 80) world.posts.pop();
    newPosts.push(confPost);

    // Record into both rivals' memories, thoughtHistory & Epistemic Ledger
    MemoryEngine.recordEpisode(world, initiator, {
      tick,
      zoneId: zone.id,
      category: 'confrontation',
      actorIds: [target.id],
      summary: `在【${zone.name}】与${target.name}就“${shared.title}”爆发正面交锋，彼此关系彻底僵化`,
      verbatimQuote: exchanges[0].speech,
      salience: 0.95,
      emotionalImpact: -0.6,
      verified: true,
      mirrorToNpcMemories: true,
    });
    MemoryEngine.recordEpisode(world, target, {
      tick,
      zoneId: zone.id,
      category: 'confrontation',
      actorIds: [initiator.id],
      summary: `在【${zone.name}】遭${initiator.name}当面发难质询“${shared.title}”，我强硬回击`,
      verbatimQuote: exchanges[1].speech,
      salience: 0.95,
      emotionalImpact: -0.6,
      verified: true,
      mirrorToNpcMemories: true,
    });

    this.recordZoneLocalTransmission(world, {
      factKey: `conf:${scene.id}`,
      title: `${initiator.name}与${target.name}在${zone.name}正面交锋`,
      content: outcomeSummary,
      speakerNpc: initiator,
      recipients: [target, ...bystanders],
      tick,
      visibility: 'zone_local',
      confidence: 96,
    });

    state.causalLinks.push({
      id: makeId('link_cf', tick, initiator.avatarSeed),
      tick,
      causeLabel: `敌对双方同处高压【${zone.name}】且围绕“${shared.title}”立场尖锐冲突`,
      effectLabel: `${initiator.name} × ${target.name}爆发4回合正面交锋`,
      actorIds: [initiator.id, target.id],
    });

    return scene;
  }

  private static getCleanWorldPlaceName(world: WorldState): string {
    const byTheme: Record<ThemeStyle, string> = {
      corporate: '星云大厦',
      frostpunk: '霜环穹顶',
      coastal: '回声谷',
      changan: '长安西市',
    };
    if (world.scenarioId === 'ming_silk_reform') return '浙江官场';
    if (world.scenarioId === 'palace_tea') return '凤仪宫';
    if (world.scenarioId === 'celebrity_scandal') return '热搜圈';
    if (world.scenarioId === 'chibi_eve') return '江东柴桑';
    if (world.scenarioId === 'layoff_eve') return '星云大厦';
    if (world.scenarioId === 'frost_ring') return '霜环七号';
    if (world.scenarioId === 'echo_valley') return '回声谷';
    if (world.scenarioId === 'changan_grain') return '长安西市';
    const firstSeg = world.title.split(/[：:·\s—\-]/)[0]?.trim();
    return firstSeg && firstSeg.length >= 2 && firstSeg.length <= 10 ? firstSeg : byTheme[world.theme] || '这里';
  }

  private static truncateClauseCleanly(raw: string, maxLen = 38): string {
    const stripEnd = (s: string) => s.replace(/[。！？!?，,；;：:、——\-]+$/g, '').trim();
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (cleaned.length <= maxLen) return stripEnd(cleaned);
    const punct = /[，。！？；：、——,.;!?]/;
    for (let i = maxLen; i >= Math.min(14, maxLen); i--) {
      if (punct.test(cleaned[i - 1])) {
        return stripEnd(cleaned.slice(0, i - 1));
      }
    }
    return stripEnd(cleaned.slice(0, maxLen));
  }

  private static buildConfrontationExchanges(params: {
    world: WorldState;
    zone: WorldZone;
    initiator: NpcAgent;
    target: NpcAgent;
    sharedTitle: string;
    initBelief: string;
    tgtBelief: string;
    seed: number;
    uniquifySpeech?: (candidates: string[], speakerId: string) => string;
  }): ConfrontationExchange[] {
    const { world, zone, initiator, target, sharedTitle, initBelief, tgtBelief, seed, uniquifySpeech } = params;
    const placeName = this.getCleanWorldPlaceName(world);
    const panicNum = Math.round(world.environment.vitals.panic);
    const trustNum = Math.round(world.environment.vitals.trust);
    const stripEndPunct = (s: string) => s.replace(/[。！？!?，,；;]+$/g, '').trim();
    const cleanPublicBelief = (actor: NpcAgent, raw: string): string => {
      const cleaned = this.truncateClauseCleanly(raw, 38);
      // Scheming/low-agreeableness characters keep cynical private beliefs in innerThought and defend publicly!
      const isCynicalPrivate =
        /民意很容易引导|越乱.*溢价|流量密码|没有永远的盟友|账本就是我的保命符|借账平掉|绝不敢轻易砸盘|硬通货|春汛把稻田冲了|分水堤一决|水淹两县|刁民不卖地|抄家顶罪|装疯|替人上断头台|榨成了空壳|推人顶罪|白手套|偷换|苦肉计|假脉案/.test(
          raw
        );
      if (!isCynicalPrivate) return cleaned;
      if (world.scenarioId === 'ming_silk_reform') {
        if (['npc_zhengmichang', 'npc_hemaocai', 'npc_yangjinshui'].includes(actor.id)) {
          return '改稻为桑事关五十万匹西洋丝绸国策，浙江上下自当克期完差';
        }
        if (actor.id === 'npc_shenyishi') {
          return '沈家丝行二十年奉公采办，只盼衙门照章核明真账';
        }
        if (actor.id === 'npc_qidazhu') {
          return '只要官府护住新安江分水堤、先给平价口粮，俺们淳安乡亲绝不抗命';
        }
        return '凡事须以《大明律》、严州民命与东南抗倭大局为重，绝不容私心坏法';
      }
      if (world.scenarioId === 'palace_tea') return '六宫之事皆须讲规矩、凭实证，绝不容私心妄断';
      if (world.scenarioId === 'celebrity_scandal') return '一切都以公开证据与最终结果说话';
      const publicDefenses: Record<ThemeStyle, string> = {
        corporate: `一切按专业契约与市场规律行事`,
        frostpunk: `一切调度均以全穹顶熬过极夜为先`,
        coastal: `这份方案能为回声谷带来看得见的就业与税收`,
        changan: `商贸往来本就是随行就市、按律经营`,
      };
      return publicDefenses[world.theme] || '我只按事实与规矩办事';
    };
    const iBelief = cleanPublicBelief(initiator, initBelief);
    const tBelief = cleanPublicBelief(target, tgtBelief);
    const topic = this.truncateClauseCleanly(sharedTitle, 22);
    const confIndex = (world.confrontations?.length ?? 0) + 1;

    const pick = (arr: string[], speakerId: string, offset: number): string => {
      const start = Math.abs(seed + confIndex * 7 + offset) % arr.length;
      const rotated = arr.map((_, idx) => arr[(start + idx) % arr.length]);
      return uniquifySpeech ? uniquifySpeech(rotated, speakerId) : rotated[0];
    };

    const poolsByTheme: Record<
      ThemeStyle,
      { t1: string[]; t2: string[]; t3: string[]; t4: string[] }
    > = {
      corporate: {
        t1: [
          `${target.name}，正好在${zone.name}碰个正着——关于“${topic}”，别再拿${target.role}那套对齐话术敷衍，${iBelief}，今天当着同事面把账说清楚！`,
          `别急着合电脑，${target.name}。${zone.name}里大家消息早就互通了，“${topic}”闹到全楼刷屏，你敢不敢直视我的眼睛讲句实话？`,
          `${target.name}，咱们把体面话先放一边！围绕“${topic}”，我干${initiator.role}看穿了你们那套KPI算盘——${iBelief}，这事你准备怎么收场？`,
          `巧得很啊${target.name}，我正找你核对“${topic}”的时间线。${zone.name}这会儿没人想听空头画饼，给一句能落地的底线话吧！`,
          `全楼期权窗口近在眼前，${target.name}却还在${zone.name}装作若无其事？“${topic}”摆在桌面上，${iBelief}，你还要遮到周五下午六点吗？`,
        ],
        t2: [
          `${initiator.name}，你拿${initiator.role}的身份在${zone.name}带情绪倒挺顺手。先把真实报表和合规记录拿出来——${tBelief}，轮不到你替全公司定调！`,
          `少把内部群里的碎片截图当尚方宝剑，${initiator.name}！围绕“${topic}”你煽风点火安的什么心大家都懂，${tBelief}，这根红线我寸步不退。`,
          `冷静点吧${initiator.name}，在${zone.name}提高嗓门解决不了现金流和交付问题。${tBelief}，真要拍板也得按事实和数字说话！`,
          `真亏你在${zone.name}说得出口，${initiator.name}。${target.role}背着多大压力你算过吗？“${topic}”背后牵一发动全身，${tBelief}，别拿口号绑架全局！`,
          `扣帽子可比扛责任轻松多了，${initiator.name}。关于“${topic}”我手头掌握的实情比你全得多——${tBelief}，少在这儿制造恐慌！`,
        ],
        t3: [
          `听听你说的多轻巧！${placeName}恐慌都飙到${panicNum}、信任跌剩${trustNum}了，你那套公关说辞连实习生都哄不住！今天不亮底牌，谁也别想体面过关！`,
          `好一句“按数字说话”——那咱们就把“${topic}”的原始流水和名单逐行晒给全楼看！${target.name}，看你还能拿什么保住${target.role}的脸面！`,
          `别再拿公司大局当挡箭牌了，${target.name}！从“${topic}”捅破窗户纸那一刻起，信任就已经透支干净，再拖延下去整个核心团队都会散架！`,
          `你越是急着在${zone.name}压口径，越证明“${topic}”戳中了要害！${target.name}，今天话已经撂这儿了，咱们就在${placeName}摊牌到底！`,
          `少拿合规和流程吓唬人，${target.name}！大家熬了这么多个通宵不是为了给你们的报表垫背，${zone.name}里这笔账今天必须见个分晓！`,
        ],
        t4: [
          `行，既然在${zone.name}话不投机，那就省点口水。${initiator.name}，等${placeName}这三十六小时尘埃落定，咱们看看究竟是谁算错盘！`,
          `威胁对我没用，${initiator.name}。你执意把“${topic}”当子弹打，那谈判门从现在起关上了——后面在${placeName}各凭筹码见真章！`,
          `记牢你今天在${zone.name}撂下的狠话，${initiator.name}。职场博弈靠的不是嗓门大，等真正亮底牌那一刻，希望你还笑得出来。`,
          `懒得陪你在${zone.name}演情绪戏，${initiator.name}。${placeName}最后谁站着走出大门，明天傍晚自有分晓，好自为之！`,
          `把精力省下来盯着你自己那摊事吧，${initiator.name}。今天这道梁子结下了，咱们各自按自己的底线往下走！`,
        ],
      },
      frostpunk: {
        t1: [
          `${target.name}，正好在${zone.name}拦住你！供氧效率都快跌穿红线了，关于“${topic}”你还藏着掖着——${iBelief}，今天给全舱一个痛快说法！`,
          `站住别走，${target.name}！零下七十度的冷雾里大家拼着命撑着，${zone.name}全在追问“${topic}”，你凭什么顶着${target.role}名头装聋作哑？`,
          `${target.name}，暖气管道都结霜了，你的心比外头冰原还硬！“${topic}”铁证摆在眼前——${iBelief}，这笔生存账今天必须在${zone.name}算清！`,
          `别拿极夜应急法案压人了，${target.name}！我在${zone.name}盯了你一路，“${topic}”到底伤了多少人的命，你心里难道没数？`,
          `狭路相逢啊${target.name}！全舱热汤越舀越稀，“${topic}”却闹得人心惶惶——${iBelief}，敢不敢当着大伙的面把实账摊开？`,
        ],
        t2: [
          `${initiator.name}，你在${zone.name}吼得震天响能换来一克氧气吗？${tBelief}——先把配给账和压力表看明白了再对我指手画脚！`,
          `少拿煽动口号拿捏人心，${initiator.name}！外头破冰车队还没见影，“${topic}”要是被你炒成暴动，${tBelief}，全舱都得陪葬！`,
          `真是站着说话不腰疼，${initiator.name}。我身为${target.role}每天都在算七天后的死线，${tBelief}，你以为谁愿意在${zone.name}挨骂？`,
          `闭嘴吧${initiator.name}！关于“${topic}”你只拣顺耳的怒话讲，怎么不提一旦秩序垮了谁来守热力阀？${tBelief}，这一点没商量！`,
          `拿命赌气最容易，扛着全穹顶活下去才难！${initiator.name}，别在${zone.name}搅散最后一点纪律——${tBelief}！`,
        ],
        t3: [
          `还拿活下去当特权的遮羞布！全舱恐慌飙到${panicNum}、信任跌到${trustNum}，再照你这套做法，不等冻死大伙先被猜忌逼疯了！`,
          `少拿暴动吓唬人，${target.name}！真正把${placeName}推到悬崖边的是“${topic}”背后那堆黑箱！今日在${zone.name}不交钥匙给交代，绝不收手！`,
          `每多拖一个钟头，医疗站和反应堆就多一份险情！${target.name}，你继续死撑着面子，待会儿怒火烧到${zone.name}可别怪没人提醒你！`,
          `全舱眼睛都在看着呢，${target.name}！你嘴上句句为了生存，手底下却死捂着“${topic}”不放——今天这层画皮非撕下来不可！`,
          `冻伤的手都能握紧扳手，你真当大伙不敢讨公道？${target.name}，关于“${topic}”咱俩今天在${zone.name}彻底把底线划清！`,
        ],
        t4: [
          `多说无益，${initiator.name}。极夜还有长夜要熬，你尽管在${zone.name}鼓噪，等寒潮过去看谁能活着站在${placeName}！`,
          `那就撕破脸吧，${initiator.name}！我绝不会为了讨好你的怒火去赌全穹顶的命，从这刻起各守各的铁律，走着瞧！`,
          `记住你在${zone.name}说的每个字，${initiator.name}。一旦因为“${topic}”砸坏供氧秩序，全舱每一条人命都记在你头上！`,
          `想硬碰硬尽管放马过来，${initiator.name}。我走过十年极地风雪，还不至于被你在${zone.name}几句狠话吓退半步！`,
          `省点力气留着抗寒吧，${initiator.name}。在${placeName}谁对谁错，破冰救援抵达那天自然水落石出！`,
        ],
      },
      coastal: {
        t1: [
          `${target.name}，公投就剩最后一天了，正好在${zone.name}碰见你！围绕“${topic}”你到底还藏了多少半真半假的话？${iBelief}，当着乡亲们说透！`,
          `别绕路走啊${target.name}！海风把“${topic}”吹遍全镇了，你在${zone.name}顶着${target.role}招牌四处游说，敢不敢把真实数据摊开对质？`,
          `${target.name}，邻里们被“${topic}”折腾得整夜睡不着！我站在${initiator.role}立场把话搁这儿——${iBelief}，今天别想轻飘飘糊弄过去！`,
          `好个巧遇，${target.name}！这会儿${zone.name}没开直播补光灯，咱们摘掉套话直说：“${topic}”是不是你在背后推波助澜？`,
          `钟楼指针一格格往前走，${target.name}还在${zone.name}兜售那套话术？关于“${topic}”，${iBelief}，你对得起喝同一湾海水的乡亲吗？`,
        ],
        t2: [
          `${initiator.name}，别把海港当成你一家的一言堂！关于“${topic}”请拿出经得起核验的实据——${tBelief}，情绪演说替不了理性公投！`,
          `少在${zone.name}给我贴标签，${initiator.name}！你口口声声为了小镇好，可“${topic}”闹成这样谁最得利？${tBelief}，这笔账选民心里有杆秤！`,
          `真有意思，${initiator.name}。身为${target.role}我每一句话都有出处，倒是你抓着“${topic}”放大焦虑——${tBelief}，别把乡亲当傻瓜哄！`,
          `话别说得那么绝对，${initiator.name}！在${zone.name}靠嗓门压不住不同意见，${tBelief}，明天投票箱会给出最诚实的答案！`,
          `你这套居高临下的指责我听腻了，${initiator.name}。围绕“${topic}”各方诉求摆在明面上，${tBelief}，我半步都不会让！`,
        ],
        t3: [
          `听听吧！全镇恐慌已经冲到${panicNum}、互信掉到${trustNum}，好好一座${placeName}被“${topic}”撕成两半！${target.name}，你真能心安理得？`,
          `别等投票箱封口才后悔，${target.name}！今天在${zone.name}把“${topic}”的真凭实据摆上桌，看你那套漂亮辞令还能骗走几张选票！`,
          `乡亲们不是你们PPT和流量视频里的数字！${target.name}，再拿“${topic}”敷衍${zone.name}，明天公投广场绝不会给你留半点颜面！`,
          `既然你寸步不让，那我也把话挑明：${target.name}，围绕“${topic}”的底细很快就会公之于众，到时候看谁在${placeName}抬不起头！`,
          `把邻里情分和海湾前途拿来当筹码，你可真下得去手！${target.name}，今天在${zone.name}咱们彻底分道扬镳！`,
        ],
        t4: [
          `行啊，${initiator.name}。公投结果明晚就揭晓，咱们不必在${zone.name}继续浪费唇舌，让${placeName}全体镇民用选票判高低！`,
          `别以为喊得响就握着真理，${initiator.name}。明天太阳升起来的时候，大家自会看清究竟是谁在真正守卫${placeName}！`,
          `道不同不相为谋，${initiator.name}。你守着你的偏见，我走我的正道——“${topic}”的真相绝不会照你编的剧本落幕！`,
          `在${zone.name}吵红脸改不了一张选票，${initiator.name}。话已至此，明天听证会和投票箱前再见真章！`,
          `留着力气去面对明天的真实数据吧，${initiator.name}。今日这番挑衅我记下了，咱们${placeName}走着瞧！`,
        ],
      },
      changan: {
        t1: [
          `${target.name}，且留步！在这${zone.name}众目睽睽之下，关于“${topic}”休要再拿${target.role}的官腔商话敷衍——${iBelief}，今日须当面剖个明白！`,
          `冤家路窄啊${target.name}！西市米价一夜翻腾，“${topic}”传遍一百零八坊，你在${zone.name}安稳坐着，良心当真过得去么？`,
          `${target.name}，莫装糊涂了！满城百姓锅里揭不开盖，“${topic}”分明与你们脱不了干系——${iBelief}，敢不敢当街对簿公堂？`,
          `好一个巧遇，${target.name}！我身为${initiator.role}正愁找不着正主，“${topic}”背后藏着多少私账猫腻，今日在${zone.name}全数亮出来吧！`,
          `天子脚下朗朗乾坤，${target.name}却借着“${topic}”在${zone.name}翻云覆雨！${iBelief}，你真当满城百工与官府全是瞎子不成？`,
        ],
        t2: [
          `${initiator.name}，休在${zone.name}血口喷人！你顶着${initiator.role}名头空口白牙便欲定罪？${tBelief}——有本事拿实账与官文说话！`,
          `呵，好一张利嘴啊${initiator.name}！“${topic}”本是秋雨市况使然，你偏要借题发挥在${zone.name}煽动民心——${tBelief}，休想拿大帽子压人！`,
          `荒谬至极，${initiator.name}！我行事向来合乎章程与市规，关于“${topic}”岂容你一面之词污蔑？${tBelief}，寸步不让！`,
          `莫把茶肆里捕风捉影的段子当圣旨，${initiator.name}！在${zone.name}叫嚣半日何曾拿出一纸铁证？${tBelief}，切莫自误！`,
          `真是站着说话不觉腰酸，${initiator.name}！你只顾着在${zone.name}博个好名声，可曾算过其中利害？${tBelief}，休要多管闲事！`,
        ],
        t3: [
          `事到如今还在巧舌如簧！全城恐慌已蹿至${panicNum}、人心信任跌剩${trustNum}，你那套冠冕堂皇的托词连三岁孩童都骗不过！今日不给交代绝不罢休！`,
          `好一个“拿实账说话”！${target.name}，待“${topic}”的真凭实据当街摊在${zone.name}石板上，看你还能拿什么保住这身衣冠！`,
          `每多耽搁半个时辰，百工坊里便多一户揭不开锅！${target.name}，你执意捂着“${topic}”不松口，就不怕暮鼓敲响时民怒难平么？`,
          `嘴上满是商道法度，暗地里净干些见不得光的勾当！${target.name}，今日在${zone.name}既然撕破脸皮，便彻底把旧账新账一并清算！`,
          `别拿朝廷旧例与市价天定来搪塞了，${target.name}！“${topic}”早已把你们的底裤扒得干干净净，这回在${placeName}你休想全身而退！`,
        ],
        t4: [
          `话不投机半句多，${initiator.name}！你尽管在${zone.name}大放厥词，三日之后风波落定，且看${placeName}究竟是谁笑到最后！`,
          `吓唬谁呢，${initiator.name}！既然你执意拿“${topic}”发难，那今日情面尽断——往后在${placeName}各凭手段，走着瞧！`,
          `狂言易出，收场难料！${initiator.name}，记好你此刻在${zone.name}说的每句话，莫等日后反噬到自家头上才追悔莫及！`,
          `哼，雕虫小技也敢在${zone.name}卖弄！${initiator.name}，我的底牌尚未掀开一半，这出戏才唱到中场，咱们拭目以待！`,
          `清者自清，胜负自有天定！${initiator.name}，懒得在此与你作口舌之争，明晨${placeName}开市之时再见真章！`,
        ],
      },
    };

    type MingCamp = 'yan' | 'qingliu' | 'merchant' | 'peasant';
    const getMingCamp = (actor: NpcAgent): MingCamp => {
      if (['npc_zhengmichang', 'npc_hemaocai', 'npc_yangjinshui'].includes(actor.id)) return 'yan';
      if (actor.id === 'npc_shenyishi') return 'merchant';
      if (actor.id === 'npc_qidazhu') return 'peasant';
      return 'qingliu';
    };
    const isLateAct = world.environment.tick >= Math.max(6, (world.environment.maxTicks || 10) - 2);
    const buildMingPool = (): { t1: string[]; t2: string[]; t3: string[]; t4: string[] } => {
      const iCamp = getMingCamp(initiator);
      const tCamp = getMingCamp(target);

      const t1ByCamp: Record<MingCamp, string[]> = {
        yan: [
          `${target.name}，且留步！五十万匹西洋丝绸死单催得急如星火，你在${zone.name}借“${topic}”一再掣肘，误了国策你担待得起么？`,
          `好个冤家路窄啊，${target.name}！朝廷国库空虚、织造局催文三日一至，你在${zone.name}拿“${topic}”阻挠改桑，居心何在？`,
          `${target.name}，休在${zone.name}唱高调了！${iBelief}——你光顾着博清名，可曾想过交不出丝绸谁来顶罪？`,
          `巧得很，${target.name}！省司与织造局都在等浙江实数，“${topic}”闹成这样，你在${zone.name}坐得住么？`,
          `上下体统何在，${target.name}？国策当前你偏拿“${topic}”挑刺——${iBelief}，今日须在${zone.name}给个准信！`,
        ],
        qingliu: [
          `${target.name}，且留步！在这${zone.name}当着众人面，关于“${topic}”休要再拿国策体面敷衍——${iBelief}，今日须把银粮真账算个明白！`,
          `大明律法与东南民命当前，${target.name}却借着“${topic}”在${zone.name}暗做文章！${iBelief}，真当满浙官民都是瞎子不成？`,
          `${target.name}，莫装糊涂了！严州春荒余粮见底，“${topic}”关乎数十万生灵活命——${iBelief}，敢不敢当堂对质？`,
          `巧得很，${target.name}！我正愁寻不着正主，“${topic}”背后到底藏着多少官商私账与田契猫腻，今日在${zone.name}一并摊开！`,
          `新安江水情与抗倭后方皆系一线，${target.name}还在${zone.name}强推“${topic}”——${iBelief}，就不怕激起东南大变么？`,
        ],
        merchant: [
          `${target.name}，小人实在被逼到绝路了！沈家二十年银子七成进了衙门与织造局，如今“${topic}”还要拿我丝行垫背？`,
          `${target.name}留步！在${zone.name}众目睽睽之下，关于“${topic}”总得给商号留条活路——${iBelief}，莫要兔死狗烹！`,
          `世人只道我沈家富可敌国，${target.name}心里最清楚那全是空壳！围绕“${topic}”再逼下去，谁也别想体面收场！`,
          `巧得很，${target.name}！我正要把这二十年采买往来与“${topic}”一笔笔核清——${iBelief}，可别拿草民当替罪羔羊！`,
          `${target.name}，做生意讲究有来有往，哪有骂名我背、银子你们分的道理？在${zone.name}把“${topic}”说清楚吧！`,
        ],
        peasant: [
          `${target.name}！俺们淳安庄稼人不是不肯种桑，可官仓没米娃儿吃啥？你们在${zone.name}拿“${topic}”逼乡亲卖祖田，天理何在！`,
          `站住，${target.name}！俺在沿海跟着官军杀过倭寇，没死在倭刀下，倒要死在你们围绕“${topic}”耍的手段里么？`,
          `${target.name}，别拿官威吓唬庄稼汉！新安江分水堤下是两县十万亩活命田，“${topic}”这笔血账俺今日在${zone.name}讨定了！`,
          `俺齐大柱是个粗人，可分得清谁要俺们活、谁要俺们死！${target.name}，关于“${topic}”——${iBelief}！`,
          `乡亲们都在堤口淋着雨等着活命，${target.name}却在${zone.name}打“${topic}”的算盘——真当淳安人任你们宰割不成？`,
        ],
      };

      const t2ByCamp: Record<MingCamp, string[]> = {
        yan: [
          `${initiator.name}，休在${zone.name}含血喷人！空口白牙便欲污蔑朝廷命官？${tBelief}——有本事拿实据与题本说话！`,
          `呵，好一张利嘴啊，${initiator.name}！“${topic}”牵涉国库亏空与西苑圣意，你倒急着在${zone.name}唱高调——${tBelief}，休想扣大帽子！`,
          `真是站着说话不觉腰酸，${initiator.name}！你只顾着在${zone.name}博清名，可曾算过京城严府与司礼监这本难念的经？${tBelief}！`,
          `莫把道听途说的流言当铁证，${initiator.name}！在${zone.name}慷慨陈词半日，可曾想过交不足丝绸谁来向朝廷交代？${tBelief}！`,
          `荒谬至极，${initiator.name}！一切皆按朝廷章程办差，关于“${topic}”岂容你一面之词污蔑？${tBelief}，寸步不让！`,
        ],
        qingliu: [
          `${initiator.name}，休拿“国策体面”压人！《大明律》白纸黑字写着害民者斩——${tBelief}，这根底线本官寸步不让！`,
          `呵，好一个“体恤圣意”！${initiator.name}，逼反严州百姓、动摇抗倭后方才是真陷圣上于不义——${tBelief}！`,
          `别把强买民田说得冠冕堂皇，${initiator.name}！在${zone.name}摆开严州实存粮簿算一算，${tBelief}，休想蒙蔽上下！`,
          `清名与乌纱我都早置之度外，${initiator.name}！围绕“${topic}”只认民命与律法——${tBelief}，谁敢坏法本官奉陪到底！`,
          `荒唐！${initiator.name}在${zone.name}只算官商私利、不算百姓口粮——${tBelief}，待实账呈上御案自有公断！`,
        ],
        merchant: [
          `${initiator.name}息怒！草民不过夹在衙门与织造局中间的一介商贾，“${topic}”实非沈家所愿——${tBelief}！`,
          `话可不能全往沈家头上扣啊，${initiator.name}！丝行账房里二十年白条摞得比人高，${tBelief}，莫把老实商人逼上绝路！`,
          `${initiator.name}明鉴，在${zone.name}喊打喊杀凑不出半匹生丝！围绕“${topic}”，${tBelief}，真要掀账册谁都讨不了好！`,
          `草民只求保住丝行上下一口安稳饭，${initiator.name}！关于“${topic}”，${tBelief}，何必把祸水全引到小人身上？`,
          `笑话！${initiator.name}以为沈家真吞得了那十万亩田？${tBelief}，到了今天这步田地，小人手里的真账可不是吃素的！`,
        ],
        peasant: [
          `${initiator.name}，少拿官话绕俺们庄稼人！官仓没米、河堤闹鬼，${tBelief}——俺们只要活路，不认什么强买契书！`,
          `呵，你们老爷嘴里满是“国策”，可地里一粒新稻还没熟呢！${initiator.name}，${tBelief}，谁动分水堤俺们跟谁拼命！`,
          `俺虽是一介草民，可《大明律》海青天给大伙念过！${initiator.name}，关于“${topic}”，${tBelief}，少拿通倭帽子压良民！`,
          `别在${zone.name}吓唬庄稼汉，${initiator.name}！俺们扛过长刀杀过倭寇，${tBelief}，今天宁可站着死也不贱卖祖田！`,
          `听听你说的多轻巧，${initiator.name}！有本事你去淳安啃两天树皮试试——${tBelief}，乡亲们绝不低头！`,
        ],
      };

      const t3ByCamp: Record<MingCamp, string[]> = {
        yan: [
          `放肆，${target.name}！在${zone.name}拿“${topic}”大做文章、公然掣肘改桑国策，莫非真以为头顶乌纱铁打的不成？今日不配合完差休怪无情！`,
          `好一个铁骨铮铮！${target.name}，待织造局与省司参劾题本递进京城，看你拿什么保住${zone.name}这摊差事！`,
          `别在${zone.name}拿民怨当挡箭牌了，${target.name}！五十万匹死单迟一日便多一分罪责，“${topic}”由不得你意气用事！`,
          `嘴上句句仁义道德，实则拖垮浙江钱粮！${target.name}，关于“${topic}”今日把话挑明，耽误国用你负全责！`,
          `不识时务，${target.name}！围绕“${topic}”硬扛到底，最后只会连累满省同僚一起吃挂落！`,
        ],
        qingliu: [
          `事到如今还在巧舌如簧，${target.name}！在${zone.name}扯着“${topic}”打官腔，连淳安农夫都骗不过！今日不交实账绝不罢休！`,
          `好一个“拿实据说话”！${target.name}，待“${topic}”的真凭实据随直奏密疏摆上御案，看你还能拿什么保住头顶乌纱！`,
          `每多拖延半日，严州便多一分断炊之险、沿海便多一分欠饷之忧！${target.name}，你在${zone.name}执意捂着“${topic}”，不怕东南生变么？`,
          `嘴上满是体恤圣心，暗地里净干些兼并民田、卸磨杀驴的勾当！${target.name}，今日在${zone.name}就“${topic}”把新账旧账算清！`,
          `别再拿朝廷体面当遮羞布了，${target.name}！“${topic}”早已把你们的算盘照得通透，这回在${zone.name}休想蒙混过关！`,
        ],
        merchant: [
          `逼人太甚啊，${target.name}！在${zone.name}撕破了脸，真叫小人把“${topic}”背后二十年分润账册掀出来，大伙一起见官！`,
          `好，既然${target.name}不肯给沈家留半寸活路，那“${topic}”这笔烂账今天就在${zone.name}彻底抖个底朝天！`,
          `银子是沈家垫的，骂名是沈家背的，${target.name}如今还想在${zone.name}过河拆桥？这回草民绝不白白替人顶罪！`,
          `别拿大狱吓唬草民了，${target.name}！进了大狱反倒省得夜里遭人灭口，“${topic}”的底账早有人替我留着副册！`,
          `事已至此多说无益，${target.name}！围绕“${topic}”谁吃得最肥，满杭州丝行与码头人人心如明镜！`,
        ],
        peasant: [
          `少在${zone.name}拿官腔糊弄乡亲，${target.name}！围绕“${topic}”今天不给句准话，两县乡亲就在县衙和堤口讨个公道！`,
          `俺们庄稼人认死理，${target.name}！你越是在${zone.name}遮掩“${topic}”，大伙儿越知道你们没安好心！`,
          `有种就去把平价米运到严州码头，${target.name}！空口白牙拿“${topic}”压人，淳安百姓绝不吃这一套！`,
          `俺肩头这刀疤是杀倭寇留的，不是让贪官欺负的！${target.name}，“${topic}”这笔账乡亲们记牢了！`,
          `天塌下来大家一块扛，可想拿“${topic}”断两县百姓活路，${target.name}趁早死了这条心！`,
        ],
      };

      const t4ByCamp: Record<MingCamp, string[]> = {
        yan: [
          `话不投机半句多，${initiator.name}！你尽管在${zone.name}放狠话，待八百里加急题本抵京批红之时，且看浙江官场谁笑到最后！`,
          `狂言易出，收场难料！${initiator.name}，记好你此刻在${zone.name}说的每个字，莫等朝廷严查下来反噬自身！`,
          `哼，这点把戏也敢在${zone.name}卖弄！${initiator.name}，${isLateAct ? '七日大局即将落子定音，咱们走着瞧！' : '嘉靖四十年这局大棋远未定盘，咱们拭目以待！'}`,
          `吓唬谁呢，${initiator.name}！既然执意拿“${topic}”发难，今日情面尽断——往后各凭手段见真章！`,
          `多说无益，${initiator.name}！是非功过自有内阁票拟与司礼监公断，咱们拭目以待！`,
        ],
        qingliu: [
          `是非曲直自有《大明律》与青史明断！${initiator.name}，懒得在${zone.name}作口舌之争，待西苑圣裁南下再见真章！`,
          `话不投机半句多，${initiator.name}！你尽管搬出京城靠山，${isLateAct ? '七日限期已近，真相很快便大白于天下！' : '公道自在人心，本官奉陪到底！'}`,
          `记好你今日在${zone.name}的嘴脸，${initiator.name}！待严州实账与直奏密疏呈上御案，看谁还笑得出来！`,
          `乌纱可丢，律法不可废！${initiator.name}，今日既然撕破脸，往后公堂之上只凭铁证说话！`,
          `威胁吓不倒清白人，${initiator.name}！围绕“${topic}”本官一查到底，绝不姑息！`,
        ],
        merchant: [
          `好，既然${initiator.name}在${zone.name}不留半分余地，那沈某也不再装傻——${isLateAct ? '大限将至，谁先上断头台还不一定！' : '往后各走各的阳关道，账本上见真章！'}`,
          `多说无益，${initiator.name}！草民命贱，却绝不会糊里糊涂替人背黑账——今日一别，后会有期！`,
          `官字两张口，小人辩不过${initiator.name}！可运河码头千双眼睛看着，“${topic}”的真账总有见天日的时候！`,
          `承蒙${initiator.name}今日把话说透，沈某心里反倒亮堂了——往后是生是死，各自凭本事吧！`,
          `茶凉人散，${initiator.name}保重！围绕“${topic}”这出戏，唱到散场才知谁最体面！`,
        ],
        peasant: [
          `跟你这号官老爷多说一句都是废话，${initiator.name}！俺回堤口守着乡亲去，谁敢夜里动堤石，咱拿锄头见真章！`,
          `吓唬谁呢，${initiator.name}！俺齐大柱连倭寇都不怕，还怕你在${zone.name}耍威风？走着瞧！`,
          `好自为之吧，${initiator.name}！${isLateAct ? '七日工夫眼看就到头，老天爷和百姓都睁着眼看着呢！' : '大堤在俺们就在，休想叫淳安人低头！'}`,
          `官话俺听不懂，俺只认海青天和实在米粮！${initiator.name}，今日话撂这儿了，乡亲们绝不让步！`,
          `懒得在${zone.name}跟你磨牙，${initiator.name}！真要硬来，全严州庄稼汉陪你闹到底！`,
        ],
      };

      return {
        t1: t1ByCamp[iCamp],
        t2: t2ByCamp[tCamp],
        t3: t3ByCamp[iCamp],
        t4: t4ByCamp[tCamp],
      };
    };

    const poolsByScenario: Record<string, { t1: string[]; t2: string[]; t3: string[]; t4: string[] }> = {
      ming_silk_reform: buildMingPool(),
      palace_tea: {
        t1: [
          `${target.name}，且留步！在这${zone.name}众目睽睽之下，关于“${topic}”休要再拿体面话搪塞——${iBelief}，今日须当面剖个明白！`,
          `好个冤家路窄啊，${target.name}！半盏毒茶搅得六宫彻夜难安，“${topic}”正闹到御前，你在${zone.name}安稳坐着，心里真没半分亏欠？`,
          `${target.name}，莫再在${zone.name}装糊涂了！寿宴鼓乐明天就要敲响，“${topic}”分明与你脱不了干系——${iBelief}，敢不敢当殿对质？`,
          `巧得很，${target.name}！我正愁找不着正主，“${topic}”背后藏着多少宫闱私心，今日在${zone.name}一并摊在烛火底下吧！`,
          `红墙深宫里别当旁人全是瞎子，${target.name}！你借着“${topic}”在${zone.name}兴风作浪——${iBelief}，这笔账今日必算个清楚！`,
        ],
        t2: [
          `${initiator.name}，休要在${zone.name}含血喷人！空口白牙便想在宫里给人定罪？${tBelief}——有本事把实证呈到御前去！`,
          `呵，好一张利嘴啊，${initiator.name}！“${topic}”尚未查清脉案真伪，你倒急着在${zone.name}兴师问罪——${tBelief}，休想拿大帽子压人！`,
          `荒谬至极，${initiator.name}！深宫行走皆有法度规矩，关于“${topic}”岂容你一面之词污蔑？${tBelief}，我寸步不让！`,
          `莫把宫廊里捕风捉影的闲话当圣旨，${initiator.name}！在${zone.name}咄咄逼人半日，何曾拿出一件实据？${tBelief}，切莫自误！`,
          `真是站着说话不觉腰酸，${initiator.name}！你只顾着在${zone.name}借题发挥，可曾想过闹到龙颜大怒谁来收场？${tBelief}，休要多管闲事！`,
        ],
        t3: [
          `事到如今还在巧舌如簧！六宫上下早就人心惶惶、猜忌四起，你那套冠冕堂皇的托词连小宫女都骗不过！今日不给交代绝不罢休！`,
          `好一个“呈到御前”！${target.name}，待“${topic}”的实证与脉案当殿摊在烛火下，看你还能拿什么保住这身荣宠体面！`,
          `每多耽搁半个时辰，凤仪宫寿宴便多一分凶险！${target.name}，你执意捂着“${topic}”不松口，就不怕天亮前彻底露馅么？`,
          `嘴上满是姐妹情分与宫规礼数，暗地里净干些见不得光的算计！${target.name}，今日在${zone.name}既然撕破脸皮，便把旧账新账一并清算！`,
          `别拿宫规体面来搪塞了，${target.name}！“${topic}”早已把你的算盘照得清清楚楚，这回在${placeName}你休想全身而退！`,
        ],
        t4: [
          `话不投机半句多，${initiator.name}！你尽管在${zone.name}大放厥词，三日寿宴尘埃落定之时，且看${placeName}究竟是谁笑到最后！`,
          `吓唬谁呢，${initiator.name}！既然你执意拿“${topic}”发难，那今日情面尽断——往后在深宫各凭手段，走着瞧！`,
          `狂言易出，收场难料！${initiator.name}，记好你此刻在${zone.name}说的每句话，莫等日后反噬到自家宫门才追悔莫及！`,
          `哼，这点把戏也敢在${zone.name}卖弄！${initiator.name}，我的底牌尚未掀开一半，这出戏才唱到中场，咱们拭目以待！`,
          `清者自清，圣心自有明断！${initiator.name}，懒得在此与你作口舌之争，明晨御前见真章！`,
        ],
      },
      celebrity_scandal: {
        t1: [
          `${target.name}，正好在${zone.name}撞个正着——关于“${topic}”，别再拿公关通稿那套官腔敷衍，${iBelief}，今天当面把话挑明！`,
          `别急着扣手机，${target.name}！全网热搜早就炸穿广场了，“${topic}”挂在榜首下不来，你敢不敢直视我的眼睛说句真话？`,
          `${target.name}，把公关剧本先放一边吧！围绕“${topic}”，我早就看穿了你们这套热搜算盘——${iBelief}，这局你准备怎么收场？`,
          `巧得很啊，${target.name}！我正找你对质“${topic}”的原片时间线。${zone.name}这会儿没人想听空头声明，给一句痛快底线吧！`,
          `离高奢全球官宣就剩几十小时，${target.name}还在${zone.name}装没事人？“${topic}”摆在全网眼前，${iBelief}，你真以为能捂得住？`,
        ],
        t2: [
          `${initiator.name}，你在${zone.name}借着热搜带节奏倒挺顺手。先把完整原证据摆出来——${tBelief}，轮不到你替全网定罪！`,
          `少拿剪辑片段和匿名小号当实锤，${initiator.name}！围绕“${topic}”你煽风点火图的什么圈里谁不懂？${tBelief}，这根底线我寸步不退！`,
          `冷静点吧，${initiator.name}！在${zone.name}嗓门再大也压不住明早舆论反转，${tBelief}，最后还得看谁手里握着硬实锤！`,
          `真亏你在${zone.name}说得出口，${initiator.name}！“${topic}”背后牵着多少商业合约和真心，${tBelief}，别拿情绪绑架全局！`,
          `造谣泼脏水可比扛结果轻松多了，${initiator.name}！关于“${topic}”我手头的实情比你全得多——${tBelief}，少在这儿装无辜！`,
        ],
        t3: [
          `听听你说得多轻巧！全网口碑早就崩成一锅粥、路人信任碎了一地，你那套律所声明连粉丝都哄不住！今天不亮真底牌谁也别想翻篇！`,
          `好一句“看实锤说话”——那咱们就把“${topic}”的原始录屏和凭证全晒到热搜广场！${target.name}，看你明天怎么保住体面！`,
          `别拿商业大局当挡箭牌了，${target.name}！从“${topic}”炸上热搜那一刻起，撒谎的代价就已经算不清，再硬撑只会彻底塌房！`,
          `你越是急着在${zone.name}压词条封口，越证明“${topic}”戳中了七寸！${target.name}，今天话撂这儿了，咱们就在热搜上见真章！`,
          `少拿律师函吓唬人，${target.name}！内娱发完律师函第二天被打脸的还少吗？${zone.name}这笔账今天必须算个水落石出！`,
        ],
        t4: [
          `行，既然在${zone.name}话不投机，那就省点口水。${initiator.name}，等这四十八小时热搜大战落幕，看看究竟是谁彻底出局！`,
          `威胁对我没用，${initiator.name}！你执意把“${topic}”当核弹扔，那体面谈判从现在起结束——后面热搜榜上各凭本事！`,
          `记牢你今天在${zone.name}撂下的狠话，${initiator.name}！娱乐圈比的是谁笑到最后，等真正亮底牌那一刻，希望你还笑得出来。`,
          `懒得陪你在${zone.name}演受害者戏码，${initiator.name}！明晚官宣倒计时归零之时，全网自然会给出最诚实的判词，好自为之！`,
          `留着力气应付明天的热搜反转吧，${initiator.name}！今天这道梁子结下了，咱们各自按自己的底线往下走！`,
        ],
      },
    };

    const pool = poolsByScenario[world.scenarioId] || poolsByTheme[world.theme] || poolsByTheme.corporate;

    return [
      {
        speakerId: initiator.id,
        speakerName: initiator.name,
        speakerRole: initiator.role,
        speech: pick(pool.t1, initiator.id, 1),
        innerThought: `${target.name}就在${zone.name}眼前，互信跌穿底线；借“${topic}”当众逼宫最契合我的筹谋（${initiator.secretAgenda.slice(0, 26)}）。`,
        emotionTone: 'accusing',
      },
      {
        speakerId: target.id,
        speakerName: target.name,
        speakerRole: target.role,
        speech: pick(pool.t2, target.id, 2),
        innerThought: `${initiator.name}想在${zone.name}当众给我扣帽子，我绝不能示弱退半步，必须护住“${target.secretAgenda.slice(0, 26)}”。`,
        emotionTone: 'defensive',
      },
      {
        speakerId: initiator.id,
        speakerName: initiator.name,
        speakerRole: initiator.role,
        speech: pick(pool.t3, initiator.id, 3),
        innerThought: `${target.name}还在顽抗，趁此刻紧张度飙升再加一把火，把围观者的立场彻底拉向我这边！`,
        emotionTone: 'furious',
      },
      {
        speakerId: target.id,
        speakerName: target.name,
        speakerRole: target.role,
        speech: pick(pool.t4, target.id, 4),
        innerThought: `已经没法体面收场了，与其继续缠斗泄底，不如放句硬话转入暗线布局。`,
        emotionTone: 'cold',
      },
    ];
  }
}
