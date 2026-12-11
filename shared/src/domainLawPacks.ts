// ============================================================================
// Worldloom V4 - Pluggable Domain Law Packs
// Hard institutional ledgers, domain physics, and prompt discipline shared by
// server cognitive loops, manuscript ingestion audits, and client UI.
// ============================================================================

import type { DomainLawPack, DomainLawPackId, ScenarioLedgerItem, ThemeStyle } from './types.js';

export const DOMAIN_LAW_PACKS: DomainLawPack[] = [
  {
    id: 'ming_fiscal_court',
    name: '大明财政与官场铁律',
    subtitle: 'MING FISCAL & COURT LAW',
    badgeColor: '#B84B39',
    themeHint: 'changan',
    summary:
      '还原明代银粮硬账守恒、内阁票拟与司礼监批红双轨制衡、京省驿递信息差与官场替罪切割机制，彻底杜绝古装推演中的现代语境出戏。',
    initialLedger: [
      {
        id: 'silver_treasury',
        label: '太仓/藩库现银',
        value: 42,
        min: 0,
        max: 100,
        unit: '万两',
        targetLabel: '/100万两',
        tone: 'gold',
        warnAt: 34,
        dangerAt: 18,
        hint: '户部太仓与地方藩库实存折色白银；军饷、织造与赈灾皆须真金白银落地，空头支票立致哗变',
      },
      {
        id: 'grain_reserve',
        label: '官仓常平余粮',
        value: 24,
        min: 0,
        max: 90,
        unit: '天',
        tone: 'gold',
        warnAt: 20,
        dangerAt: 10,
        hint: '地方常平仓与预备仓实存口粮天数；青黄不接时跌破十日必生流民抢粮与民变',
      },
      {
        id: 'military_stipend',
        label: '边镇/抗倭军饷',
        value: 48,
        min: 0,
        max: 100,
        unit: '%',
        tone: 'teal',
        warnAt: 45,
        dangerAt: 25,
        hint: '前线兵勇粮饷实发成数；欠饷过半将引发营兵哗变或将领养寇自重',
      },
      {
        id: 'imperial_suspicion',
        label: '西苑/内廷猜忌',
        value: 36,
        min: 0,
        max: 100,
        unit: '度',
        tone: 'danger',
        invertTone: true,
        warnAt: 62,
        dangerAt: 80,
        hint: '经通政司题本、科道风闻弹劾与厂卫密奏累积；越线即召司礼监严查、削籍下诏狱',
      },
    ],
    institutionalRules: [
      '【皇权名分铁律】君父圣明不可公然质疑：一切奏议、密谈与争辩须披「体圣意、筹国用、守《大明律》、安地方」之名，绝不可出现现代口号或直斥皇帝昏庸。',
      '【银粮守恒硬账】银不凭空生、粮不无中来：每一笔赈灾、军饷或织造采办都必须指明出处（太仓拨银、邻省平粜、抄没赃产或官商垫资），不得凭空许诺调拨。',
      '【明代公文与双轨制衡】公文严格区分「题本、奏本、揭帖、密疏、塘报」（禁用清代「密折」「军机处」）；外朝内阁票拟与内廷司礼监批红互相牵制，京省驿传存在真实时滞。',
      '【体面保全与替罪切割】上级要政绩与圣明体面，同僚要保乌纱与退路；一旦激起民变、亏空或密谋泄密，权臣与内廷必优先拿基层知县、皇商或边缘幕僚切割顶罪。',
    ],
    promptGuidance:
      '所有角色须恪守明代官场礼法、公文程式与银粮硬账约束：发言须引据《大明律》、实存银粮数额、公文路径与派系利害；严禁出现现代职场术语或清代官制词汇，任何政治表态必须顾及内廷批红与地方实权双轨后果。',
  },
  {
    id: 'corporate_runway_labor',
    name: '科技企业现金流与劳动合规律',
    subtitle: 'CORPORATE RUNWAY & LABOR LAW',
    badgeColor: '#D4A359',
    themeHint: 'corporate',
    summary:
      '刻画科技公司在资本寒冬、组织瘦身与内部震荡期的真实商业硬约束：现金流跑道、N+1 劳动仲裁红线、核心生产权限与董事会治理博弈。',
    initialLedger: [
      {
        id: 'cash_runway',
        label: '现金流跑道',
        value: 11,
        min: 0,
        max: 36,
        unit: '个月',
        targetLabel: '/18个月安全线',
        tone: 'gold',
        warnAt: 9,
        dangerAt: 5,
        hint: '账面可用现金除以月净烧钱率；跌破 6 个月将触发过桥融资违约与云厂商/供应商停供',
      },
      {
        id: 'prod_stability',
        label: '核心系统稳定度',
        value: 82,
        min: 0,
        max: 100,
        unit: '%',
        tone: 'teal',
        warnAt: 65,
        dangerAt: 45,
        hint: '生产集群、核心代码库与大客户 SLA 保障率；关键架构师失控或仓促断权将直接击穿',
      },
      {
        id: 'board_confidence',
        label: '董事会/投资人信心',
        value: 56,
        min: 0,
        max: 100,
        unit: '分',
        tone: 'gold',
        warnAt: 42,
        dangerAt: 25,
        hint: '领投方与董事席位对管理层控盘能力的评分；过低将启动管理层更迭或强制拆分',
      },
      {
        id: 'labor_compliance_risk',
        label: '劳动仲裁与泄密风险',
        value: 38,
        min: 0,
        max: 100,
        unit: '度',
        tone: 'danger',
        invertTone: true,
        warnAt: 62,
        dangerAt: 78,
        hint: '违反《劳动合同法》N+1/2N 补偿、违法解约或内网录音外泄引发集体维权的爆发指数',
      },
    ],
    institutionalRules: [
      '【现金流硬预算】所有留才加薪、N+1 赔偿包、公关止损与外包替代都必须消耗真实月度现金；无新增回款或实质降本前，管理层不能同时承诺「全员不裁员」与「跑道拉长至18个月」。',
      '【劳动法与录音证据链】任何口头画饼、变相逼退或单方降薪都会被员工录音截图留证；未依法足额给付 N+1 经济补偿或未履行协商程序，集体仲裁与职场热帖将在 24 小时内引爆。',
      '【生产权限与巴士系数】手握生产数据库、核心模型权重与头部客户关系的骨干工程师掌握真实筹码；先封账号再谈离职极易诱发交接瘫痪、大客户违约或团队成建制被竞对挖角。',
      '【公司治理与部门壁垒】高管决策受董事会一票否决权、期权回购条款与竞业协议约束；HR、法务、研发与财务背负各自 KPI，绝不会无条件替一号位背黑锅执行违法指令。',
    ],
    promptGuidance:
      '所有角色须立足真实企业治理与商业算术：讨论裁员、融资、期权或系统交付时必须引用现金流月数、N+1 赔偿成本、生产库权限交接与董事会投票权；高管、HR、法务与核心研发须展现真实岗位利益博弈。',
  },
  {
    id: 'pr_virality_optics',
    name: '舆情裂变与公关攻防律',
    subtitle: 'PR VIRALITY & OPTICS LAW',
    badgeColor: '#E05A47',
    themeHint: 'corporate',
    summary:
      '模拟社交媒体 48 小时危机中的真实传播规律：史翠珊捂嘴反噬、黄金 4 小时声明自洽、品牌金主法务解约红线与粉圈/狗仔多方绞杀。',
    initialLedger: [
      {
        id: 'brand_retention',
        label: '核心商业代言留存',
        value: 75,
        min: 0,
        max: 100,
        unit: '%',
        tone: 'gold',
        warnAt: 55,
        dangerAt: 30,
        hint: '高奢与头部品牌方尚未触发道德解约条款的合同存量；跌破 30% 即面临天价连带索赔',
      },
      {
        id: 'public_credibility',
        label: '路人盘可信度',
        value: 48,
        min: 0,
        max: 100,
        unit: '分',
        tone: 'teal',
        warnAt: 38,
        dangerAt: 22,
        hint: '非核心粉丝群体对当事方声明的信任度；一次被实锤打脸的撒谎声明将令该值腰斩',
      },
      {
        id: 'pr_warchest',
        label: '公关应急弹药',
        value: 64,
        min: 0,
        max: 100,
        unit: '%',
        tone: 'gold',
        warnAt: 35,
        dangerAt: 18,
        hint: '可用公关预算、平台沟通配额与律所法务资源；频繁砸钱撤热搜会迅速耗尽弹药',
      },
      {
        id: 'backlash_heat',
        label: '热搜反噬烈度',
        value: 52,
        min: 0,
        max: 100,
        unit: '度',
        tone: 'danger',
        invertTone: true,
        warnAt: 70,
        dangerAt: 85,
        hint: '全网热搜、二创玩梗与官媒/监管点名风险指数；越线将触发全平台限流封杀',
      },
    ],
    institutionalRules: [
      '【史翠珊捂嘴反噬律】在实锤录音、完整录屏或合同原件尚未核清前，强行撤热搜、炸号或发空洞律师函只会激怒路人盘，触发全网截图备份与「做贼心虚」二次引爆。',
      '【声明时间线铁律】公开声明一经发出即被网友逐字核对时间线；若公开发言与私下记录、第三方证人或过往承诺出现矛盾，当事方将彻底丧失解释权，后续止损成本倍增。',
      '【金主法务止损红线】品牌方与平台不讲人情只看舆情曲线与合规底线：一旦涉法（偷逃税/造假）或反噬烈度越线，法务团队将在 12 小时内单方启动解约与违约金追偿。',
      '【粉圈、狗仔与对家绞杀】控评水军能暂时压住前排评论却无法挽回路人盘；狗仔与对家手握「下集猛料」，总在当事方声明最傲慢的瞬间放出以收割最高流量。',
    ],
    promptGuidance:
      '所有角色须遵循真实互联网舆情攻防与商业公关逻辑：对声明口径、时间线漏洞、录屏铁证、平台限流、水军反噬与品牌法务解约条款做出即时反应；任何撤热搜或反咬动作都须承担史翠珊效应与实锤打脸代价。',
  },
  {
    id: 'geopolitics_supply_chain',
    name: '地缘制裁与供应链硬约束律',
    subtitle: 'GEOPOLITICS & SUPPLY CHAIN LAW',
    badgeColor: '#4BA39B',
    themeHint: 'coastal',
    summary:
      '约束跨国博弈、海峡封锁、关键矿产/算力断供与多边外交中的物理与金融现实：战略库存天数、海运通航运力、二级制裁传导与盟友博弈成本。',
    initialLedger: [
      {
        id: 'strategic_stockpile',
        label: '关键物资/算力库存',
        value: 32,
        min: 0,
        max: 90,
        unit: '天',
        targetLabel: '/60天战略线',
        tone: 'gold',
        warnAt: 24,
        dangerAt: 12,
        hint: '核心芯片、能源、粮食或工业原料的实存缓冲天数；归零将引发停工停电与社会恐慌',
      },
      {
        id: 'corridor_capacity',
        label: '海运/物流通航运力',
        value: 64,
        min: 0,
        max: 100,
        unit: '%',
        tone: 'teal',
        warnAt: 45,
        dangerAt: 25,
        hint: '关键海峡、港口泊位与跨境走廊的实际通行效率；受封锁、保险拒保与海关查验直接冲击',
      },
      {
        id: 'alliance_cohesion',
        label: '盟友与条约凝聚力',
        value: 58,
        min: 0,
        max: 100,
        unit: '分',
        tone: 'gold',
        warnAt: 42,
        dangerAt: 25,
        hint: '多边伙伴遵守联合声明与配额承诺的意愿度；单边密约或出卖盟友利益会令其迅速崩解',
      },
      {
        id: 'escalation_index',
        label: '制裁与冲突升级指数',
        value: 40,
        min: 0,
        max: 100,
        unit: '度',
        tone: 'danger',
        invertTone: true,
        warnAt: 65,
        dangerAt: 82,
        hint: '从关税禁运、金融断链到军事对峙的升级阶梯；越线将锁死外交斡旋与后门渠道窗口',
      },
    ],
    institutionalRules: [
      '【物理产能与交期铁律】晶圆厂、能源航道、港口吞吐与储备库均有刚性物理上限与漫长建设周期：任何替代方案都无法在 48 小时内凭空补缺，短期只能依靠配给、溢价转口或消耗库存。',
      '【二级制裁与结算传导】金融清算受限、船运战争险暴涨与出口管制清单会迅速穿透中立第三方；即便口头中立的贸易商，在面临二级制裁风险时也会主动冻结信用证与断供。',
      '【公开辞令与后门密谈双轨】外交官与跨国高层在公开场合须维持条约体面与主权红线，真实让步（豁免清单、过境配额或分阶段解禁）往往须通过秘密后门渠道试探达成。',
      '【国内政治与泄密反噬】对外让步均受本国议会、产业游说集团与通胀痛感掣肘；若密约在落笔前被媒体或情报线泄露，双方强硬派将立刻接管议程并推高冲突升级指数。',
    ],
    promptGuidance:
      '所有角色须严格立足现实地缘政治与供应链物理约束：讨论筹码时须引用战略库存天数、航道运力、二级制裁传导、船运保险与国内游说压力；区分公开外交辞令与私下试探底线，禁止脱离物流现实的空头胜利。',
  },
];

export function getDomainLawPack(
  id: DomainLawPackId | string | null | undefined
): DomainLawPack | undefined {
  if (!id || id === 'none') return undefined;
  return DOMAIN_LAW_PACKS.find((pack) => pack.id === id);
}

export function cloneDomainLawPackLedger(
  id: DomainLawPackId | string | null | undefined
): ScenarioLedgerItem[] {
  const pack = getDomainLawPack(id);
  if (!pack) return [];
  return pack.initialLedger.map((item) => ({ ...item }));
}

const PACK_KEYWORD_RULES: Array<{ id: Exclude<DomainLawPackId, 'none'>; keywords: string[] }> = [
  {
    id: 'ming_fiscal_court',
    keywords: [
      '大明',
      '嘉靖',
      '明朝',
      '改稻为桑',
      '司礼监',
      '内阁',
      '太仓',
      '藩库',
      '巡抚',
      '知县',
      '题本',
      '抗倭',
      '皇商',
      '漕运',
      '奏本',
      '朝廷',
      '官仓',
      '盐税',
      '军饷',
    ],
  },
  {
    id: 'pr_virality_optics',
    keywords: [
      '热搜',
      '塌房',
      '公关',
      '顶流',
      '代言',
      '律师函',
      '水军',
      '控评',
      '狗仔',
      '爆料',
      '录屏',
      '舆情',
      '危机公关',
      '解约',
      '品牌方',
      '造谣',
      '实锤',
      '社交媒体',
    ],
  },
  {
    id: 'corporate_runway_labor',
    keywords: [
      '裁员',
      '现金流',
      '跑道',
      'runway',
      '董事会',
      '投资人',
      '期权',
      '架构师',
      '生产库',
      'n+1',
      '劳动仲裁',
      'hr',
      'ceo',
      'cto',
      '独角兽',
      '融资',
      '离职',
      '烧钱',
      'kpi',
      'sla',
    ],
  },
  {
    id: 'geopolitics_supply_chain',
    keywords: [
      '制裁',
      '供应链',
      '海峡',
      '港口',
      '晶圆',
      '芯片',
      '禁运',
      '关税',
      '航道',
      '能源',
      '地缘',
      '外交',
      '盟友',
      '停航',
      '稀土',
      '运力',
      '封锁',
      '条约',
      '矿产',
      '信用证',
    ],
  },
];

export function inferDomainLawPackId(text: string, themeHint?: ThemeStyle): DomainLawPackId {
  const normalized = (text || '').toLowerCase();
  let bestId: DomainLawPackId = 'none';
  let bestHits = 0;

  for (const rule of PACK_KEYWORD_RULES) {
    let hits = 0;
    for (const kw of rule.keywords) {
      if (normalized.includes(kw.toLowerCase())) {
        hits += 1;
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestId = rule.id;
    }
  }

  if (bestHits > 0) return bestId;
  if (themeHint === 'changan') return 'ming_fiscal_court';
  if (themeHint === 'coastal' || themeHint === 'frostpunk') return 'geopolitics_supply_chain';
  if (themeHint === 'corporate') return 'corporate_runway_labor';
  return 'none';
}
