import type {
  EndingDefinition,
  MissionCondition,
  MissionObjective,
  UnlockedEndingRecord,
  WorldState,
} from '@worldloom/shared';

// ============================================================================
// MULTI-ENDING TROPHY CODEX (12 Distinct Named Endings: S / A / B / C / CHAOS)
// ============================================================================

export const ENDING_CATALOG: EndingDefinition[] = [
  {
    id: 'ending_puppet_master',
    title: '隐秘棋手 · 完美世界线',
    subtitle: 'MASTERMIND OF THE MIRRORVERSE',
    rank: 'S',
    badgeColor: '#F2C96B',
    category: 'secret',
    verdict: '你以滴水不漏的因果洞察、铁证质询与精准抉择，在暗流漩涡中完成了既定使命，堪称教科书级的社会博弈大师。',
    epilogue:
      '许多年后，历史学家复盘这场震动全城的风波时，仍惊叹于每一次危机的转折都仿佛有一双无形之手在最关键的毫秒轻推了命运齿轮——既无血色镇压，也无谣言崩盘，唯有深思熟虑后的优雅破局。',
    unlockHint: '达成所选角色使命，累计解决 ≥ 2 次危机抉择、掌握 ≥ 2 条关键线索且公信力 ≥ 72。',
  },
  {
    id: 'ending_golden_accord',
    title: '黄金共识 · 破晓协议',
    subtitle: 'THE GOLDEN ACCORD',
    rank: 'S',
    badgeColor: '#4BA39B',
    category: 'triumph',
    verdict: '秩序、信任与民心同时站上高位，恐慌被彻底驯服——对立阵营在危机尽头签下了值得载入史册的共生新约。',
    epilogue:
      '风暴散去后，昔日互相提防的派系并未彼此吞噬，而是借透明制度重构了共同体底线。人们记住了这段惊心动魄的岁月，更记住了在至暗时刻依然守住体面与彼此的勇气。',
    unlockHint: '结束时 信任 ≥ 68、秩序 ≥ 60、资源 ≥ 50 且 恐慌 ≤ 36。',
  },
  {
    id: 'ending_truth_reckoning',
    title: '真相黎明 · 阳光下的清算',
    subtitle: 'DAWN OF RECKONING',
    rank: 'S',
    badgeColor: '#78C2AD',
    category: 'truth',
    verdict: '谎言与暗箱在铁证面前彻底瓦解！你搜集的关键线索照亮了整座城市的每一个阴暗角落。',
    epilogue:
      '从茶水间到议事厅，曾经依靠信息差操纵恐慌的推手纷纷现形。透明不再是一句空洞口号，而是写进群体记忆的免疫防线。',
    unlockHint: '累计收集 ≥ 3 条实证线索（或发起证据当面质询），且结束时 信任 ≥ 58、恐慌 ≤ 46。',
  },
  {
    id: 'ending_iron_stability',
    title: '铁腕稳态 · 沉默的秩序',
    subtitle: 'IRON STABILITY',
    rank: 'A',
    badgeColor: '#5B9BD5',
    category: 'order',
    verdict: '强硬管制将失控的危机硬生生按回轨道，城市幸存了下来，却付出了温情与互信冻结的冷酷代价。',
    epilogue:
      '一切运转精准如钟表：物资没有耗尽，骚乱没有爆发。只是街头不再有人大声争论未来，每个人都在低声计算着沉默的安全边界。',
    unlockHint: '结束时 秩序 ≥ 68 且 信任 ≤ 52（强管制路线）。',
  },
  {
    id: 'ending_people_awakening',
    title: '草根倒逼 · 新契约诞生',
    subtitle: 'GRASSROOTS AWAKENING',
    rank: 'A',
    badgeColor: '#E59D5C',
    category: 'triumph',
    verdict: '旧有权威在集体发声中被改写，高涨的士气与基层团结迫使既得利益者交出了前所未有的公平让步。',
    epilogue:
      '尽管旧秩序一度摇摇欲坠，但普通人在风暴中发现了自己的声音。一个更具活力也更喧嚣的新时代，在街头与工位间正式启幕。',
    unlockHint: '结束时 士气 ≥ 62、信任 ≥ 52 且 秩序 < 62。',
  },
  {
    id: 'ending_fragile_truce',
    title: '脆弱休战 · 带着裂痕前行',
    subtitle: 'FRAGILE TRUCE',
    rank: 'A',
    badgeColor: '#D4A359',
    category: 'order',
    verdict: '最坏的崩盘被惊险避开，各方在精疲力竭中接受了一份并不完美却足以喘息的折中停火协议。',
    epilogue:
      '没有绝对的赢家，也没有彻底的毁灭。危机暂时退潮，但埋在台面下的旧账与分歧，仍在等待下一场风暴的检验。',
    unlockHint: '结束时 秩序 ≥ 48、信任 ≥ 48 且 恐慌 ≤ 56。',
  },
  {
    id: 'ending_pragmatic_survival',
    title: '冷酷存续 · 报表上的胜利',
    subtitle: 'PRAGMATIC SURVIVAL',
    rank: 'B',
    badgeColor: '#8B9EB7',
    category: 'order',
    verdict: '核心资源与生存底盘被牢牢守住，但冷冰冰的效率算计耗尽了人们的归属感与期待。',
    epilogue:
      '从账本上看，这是一次成功的止损；可从人心上看，许多人在签完字的那一刻便已在精神上离开了这里。',
    unlockHint: '结束时 资源 ≥ 56、秩序 ≥ 44 但 士气 < 48。',
  },
  {
    id: 'ending_stalemate_drift',
    title: '暗流僵局 · 推迟的决战',
    subtitle: 'THE DRIFTING STALEMATE',
    rank: 'B',
    badgeColor: '#9D8CD6',
    category: 'tragedy',
    verdict: '各派相互牵制却谁也无法定鼎乾坤，风波在疲惫的消耗战中缓缓沉入水下，矛盾并未真正解决。',
    epilogue:
      '表面上看，生活似乎回到了往常的轨道；但每个亲历者都明白，刚才不过是一次漫长的中场休息。',
    unlockHint: '结束时各项指标处于胶着中游，既未崩盘也未达成共识。',
  },
  {
    id: 'ending_trust_collapse',
    title: '信任冰河 · 原子化的孤岛',
    subtitle: 'WINTER OF DISTRUST',
    rank: 'C',
    badgeColor: '#6C7F99',
    category: 'tragedy',
    verdict: '公信力彻底见底，无人再相信任何官方承诺或盟友誓言，整个共同体退化为互相提防的孤岛。',
    epilogue:
      '即便表面秩序尚未完全瓦解，精神纽带早已碎成齑粉。从今往后，每一句善意都会先被拆解成阴谋的草稿。',
    unlockHint: '结束时 信任 ≤ 30。',
  },
  {
    id: 'ending_resource_crash',
    title: '资源枯竭 · 断电之夜',
    subtitle: 'THE EMPTY VAULT',
    rank: 'C',
    badgeColor: '#C96A4B',
    category: 'tragedy',
    verdict: '持续内耗与恐慌囤积彻底掏空了最后的家底，物质崩溃最终压垮了所有宏大叙事与善意承诺。',
    epilogue:
      '当最后一份储备告罄，理念之争显得如此奢侈。人们在寒意与空仓中，为迟来的理性付出了最惨痛的学费。',
    unlockHint: '结束时 资源 ≤ 26。',
  },
  {
    id: 'ending_rumor_meltdown',
    title: '谣言熔断 · 信息失控奇点',
    subtitle: 'INFODEMIC MELTDOWN',
    rank: 'CHAOS',
    badgeColor: '#E05A47',
    category: 'chaos',
    verdict: '病毒式流言与情绪算法彻底接管了人群心智！真假已不再重要，恐慌本身成了最致命的核爆。',
    epilogue:
      '一条又一条变异的截图与传闻在人群中自我繁殖，理性呼喊被彻底淹没在尖叫与抢兑潮里。这是一场教科书级别的后真相灾难。',
    unlockHint: '结束时 恐慌 ≥ 74 且谣言高度蔓延。',
  },
  {
    id: 'ending_total_anarchy',
    title: '失序狂潮 · 旧世界崩解',
    subtitle: 'TOTAL ANARCHY',
    rank: 'CHAOS',
    badgeColor: '#D93B3B',
    category: 'chaos',
    verdict: '恐慌冲破红线、秩序全面失守！对立彻底失控，所有规则在愤怒的浪潮中分崩离析。',
    epilogue:
      '今夜之后，这里再也没有过去那座熟悉的舞台。废墟之上或许会长出新芽，但没人能忘记崩塌那瞬的震耳欲聋。',
    unlockHint: '结束时 秩序 ≤ 30 且 恐慌 ≥ 68。',
  },
  // ---- Custom Scenario Endings: Palace Tea (深宫毒茶：凤仪宫三日) -----------
  {
    id: 'ending_palace_phoenix_dawn',
    scenarioId: 'palace_tea',
    title: '凤仪昭雪 · 六宫定鼎',
    subtitle: 'DAWN OVER PHOENIX HALL',
    rank: 'S',
    badgeColor: '#F2C96B',
    category: 'truth',
    verdict: '半枚碎翡翠与银针验毒录同时呈上御前！苦肉欺君与三年前冷宫冤案一并清算，凤仪宫重归清明。',
    epilogue:
      '寿宴红灯高悬，六宫再无人敢轻动阴私。人们记住的不是那盏半钱鹤顶砂，而是绝境中步步为营、以真相定乾坤的惊艳手腕。',
    unlockHint: '在《深宫毒茶》终局保持 信任 ≥ 58、恐慌 ≤ 46。',
  },
  {
    id: 'ending_palace_iron_crown',
    scenarioId: 'palace_tea',
    title: '铁腕镇宫 · 凤印无声',
    subtitle: 'THE SILENT CROWN',
    rank: 'A',
    badgeColor: '#D4A359',
    category: 'order',
    verdict: '毒茶风波被雷霆压下，失势者贬入冷宫，寿宴照常歌舞升平——只是红墙深处的沉默比寒夜更冷。',
    epilogue:
      '凤仪宫的灯火依旧辉煌，宫女太监步履愈发谨慎。所有人都明白，深宫里的胜负从不只凭对错，更凭谁先握紧刀柄。',
    unlockHint: '在《深宫毒茶》终局达成 秩序 ≥ 56 且未崩盘。',
  },
  {
    id: 'ending_palace_blood_banquet',
    scenarioId: 'palace_tea',
    title: '毒茶焚宫 · 凤仪倾覆',
    subtitle: 'ASHES OF PHOENIX HALL',
    rank: 'CHAOS',
    badgeColor: '#C94A4A',
    category: 'chaos',
    verdict: '废后流言与血海旧仇在寿宴前夜全面失控！两宫撕破脸皮、慎刑司连夜封门，深宫旧格局轰然崩塌。',
    epilogue:
      '碧螺春碎盏映着残烛，皇后、贵妃与复仇采女谁也没能全身而退。多年后宫中老人提起这一夜，仍只敢压低嗓音叹息。',
    unlockHint: '在《深宫毒茶》终局触发 恐慌 ≥ 64 或 信任 ≤ 34。',
  },
  // ---- Custom Scenario Endings: Celebrity Scandal (顶流塌房 48 小时) --------
  {
    id: 'ending_scandal_pr_miracle',
    scenarioId: 'celebrity_scandal',
    title: '热搜反转 · 教科书封神',
    subtitle: 'THE PR MASTERSTROKE',
    rank: 'S',
    badgeColor: '#4BA39B',
    category: 'triumph',
    verdict: '完税实证砸穿假料、真诚道歉赢回体面，造谣狗仔吃上官司，高奢全球巨幕在 48 小时终点如期点亮！',
    epilogue:
      '这场凌晨爆裂的热搜大战最终被写进全行业公关案例库：流量会退潮，但敢在风暴眼直面真相的人，总能把危局走成翻身仗。',
    unlockHint: '在《顶流塌房 48 小时》终局达成 信任 ≥ 58、恐慌 ≤ 46。',
  },
  {
    id: 'ending_scandal_capital_wash',
    scenarioId: 'celebrity_scandal',
    title: '资本强压 · 热搜换血',
    subtitle: 'CAPITAL OVERRIDE',
    rank: 'A',
    badgeColor: '#5B9BD5',
    category: 'order',
    verdict: '重金公关与对家新瓜硬生生把爆词条压下热搜，商业代言惊险保住，但路人缘与信任已悄然透支。',
    epilogue:
      '巨幕广告照常亮起，热搜榜换上了新的八卦主角。程岚合上电脑轻叹一口气：这一次压住了，可谁也不知道下一颗雷什么时候炸。',
    unlockHint: '在《顶流塌房 48 小时》终局达成 秩序 ≥ 56 且未崩盘。',
  },
  {
    id: 'ending_scandal_total_cancel',
    scenarioId: 'celebrity_scandal',
    title: '热搜熔断 · 顶流彻底塌房',
    subtitle: 'TOTAL CANCELLATION',
    rank: 'CHAOS',
    badgeColor: '#E05A47',
    category: 'chaos',
    verdict: '未剪辑原片曝光、百万大粉头脱粉回踩、高奢光速发函索赔——四千万顶流神话在 48 小时内灰飞烟灭！',
    epilogue:
      '凌晨的公关作战室彻底熄灯，广场上只剩铺天盖地的玩梗与旧账合集。这一场塌房风暴，成了内娱吃瓜史上永不褪色的名场面。',
    unlockHint: '在《顶流塌房 48 小时》终局触发 恐慌 ≥ 64 或 信任 ≤ 34。',
  },

  // ---- Ming Silk Reform Custom Historical Counterfactual Endings ------------
  {
    id: 'ending_ming_grain_for_silk',
    scenarioId: 'ming_silk_reform',
    title: '以粮换桑 · 东南暂安',
    subtitle: 'GRAIN FOR SILK · COUNTERFACTUAL TRIUMPH',
    rank: 'S',
    badgeColor: '#4BA39B',
    category: 'triumph',
    verdict: '分水堤寸土未损，外省平价漕粮解了严州春荒；你以「先借粮、再分年契约改桑」破开硬账本死结，既守住东南民命，又保住了抗倭前线军饷！',
    epilogue:
      '嘉靖四十年春，新安江两岸麦浪青青、桑苗初成，历史上的「毁堤淹田」惨祸竟在你的落子间悄然消弭。胡宗宪得以安心筹措戚家军粮草破倭，海瑞留任淳安推行平赋轻徭，而布政使司里那叠强买民田的空白文契，终成一堆无人敢掀的废纸。',
    unlockHint: '在《改稻为桑》中保住分水堤、补足浙西余粮并走通「以粮换桑」反事实路线。',
  },
  {
    id: 'ending_ming_thunder_memorial',
    scenarioId: 'ming_silk_reform',
    title: '密疏直奏 · 严党震动',
    subtitle: 'THUNDER OVER WEST PARK',
    rank: 'S',
    badgeColor: '#D4A359',
    category: 'truth',
    verdict: '毁堤手谕与沈家二十年分润真账借清流密道直抵西苑与裕王府！郑泌昌、何茂才当场失势，杨金水急忙切割避祸，大明朝堂倒严风云提前掀起！',
    epilogue:
      '司礼监奉旨南下严查浙江亏空，海瑞以正七品知县之身硬生生撬动了盘踞二十年的严党藩臬铁壁。虽因朝堂震荡令东南军饷一时吃紧，但经此一役，江南再无人敢借「改稻为桑」肆意吞并民产，青史记下了嘉靖四十年这声震动西苑的惊雷。',
    unlockHint: '在《改稻为桑》中查获沈家真账或毁堤铁证，并发出直奏密疏撬动严党贪腐大局。',
  },
  {
    id: 'ending_ming_imperial_silk_grace',
    scenarioId: 'ming_silk_reform',
    title: '内廷完差 · 司礼独善',
    subtitle: 'IMPERIAL SILK · CLEAN SEVERANCE',
    rank: 'S',
    badgeColor: '#9B7FD6',
    category: 'secret',
    verdict: '五十万匹西洋丝绸如期装船入宫，郑何外官与皇商替内廷扛下了全部风波骂名；你一招内外切割护住西苑圣明体面，司礼监吕公公替你记下头功，江南织造局滴水不沾、圣眷更隆！',
    epilogue:
      '运河上满载生丝的御用织造官船鸣锣北上，杭州各衙门却已换了一茬焦头烂额的官员。杨金水轻拂蟒袍袖口，望着京城方向微微欠身：外官的账外官自己背，只要西苑圣心安稳、宫里银库满盈，这江南织造局的灯火便永远长明。',
    unlockHint: '在《改稻为桑》中以杨金水等内廷视角凑足丝绸差事、稳住西苑警觉并果断与严党外官内外切割。',
  },
  {
    id: 'ending_ming_scapegoat_peace',
    scenarioId: 'ming_silk_reform',
    title: '替罪切割 · 苦撑残局',
    subtitle: 'THE IMPERIAL SCAPEGOAT',
    rank: 'A',
    badgeColor: '#8B9EB7',
    category: 'order',
    verdict: '五十万匹丝绸与朝廷体面在刀尖上勉强保住，代价却是沈一石与基层官吏被推出来抄家顶罪——杭州衙门恢复了死寂的体面，而真正的病灶深埋地下。',
    epilogue:
      '织造局机杼再度响起，运河上的皇商旗号却换了新姓。胡宗宪望着案头批准拨付的半数军饷长叹一声：上面要体面，下面要活命，这一回总算糊住了窟窿，可嘉靖朝的财政黑洞，迟早还要吞掉更多人。',
    unlockHint: '在《改稻为桑》中选择弃商顶罪或折中维稳，保住丝绸秩序却未根治兼并弊政。',
  },
  {
    id: 'ending_ming_flood_mutiny',
    scenarioId: 'ming_silk_reform',
    title: '堤毁民变 · 东南危殆',
    subtitle: 'DELUGE AND REBELLION',
    rank: 'CHAOS',
    badgeColor: '#E05A47',
    category: 'chaos',
    verdict: '分水堤崩决或欺上报喜彻底点燃严州怒火！淳安建德断炊成灾、乡勇聚众抗官，沿海抗倭军饷断绝，西苑震怒派钦差南下血洗浙江官场！',
    epilogue:
      '暴雨冲垮了新安江大堤，也冲垮了大明东南最后一层体面。齐大柱带着失地乡亲退入深山，海瑞弃官上疏血泪控诉，而严党与织造局互相推诿撕咬之际，沿海倭寇的战船已趁乱逼近台州外海。',
    unlockHint: '在《改稻为桑》中放任毁堤淹田或强行欺上压民，导致余粮枯竭、民变爆发。',
  },
];

// ============================================================================
// SCENARIO-SPECIFIC PLAYABLE MISSIONS (3 Role Objectives + 1 Free Sandbox)
// ============================================================================

interface MissionSpec {
  id: string;
  scenarioId: string;
  title: string;
  roleName: string;
  description: string;
  accentColor: string;
  isSandbox?: boolean;
  conditions: Array<{
    id: string;
    label: string;
    metric: MissionCondition['metric'];
    comparator: '>=' | '<=';
    targetValue: number;
  }>;
}

const SCENARIO_MISSIONS: Record<string, MissionSpec[]> = {
  ming_silk_reform: [
    {
      id: 'mis_ming_grain_for_silk',
      scenarioId: 'ming_silk_reform',
      title: '以粮换桑 · 护东南不乱',
      roleName: '东南柱石',
      description: '截断毁堤淹田阴谋，借邻省平价粮稳住浙西民心与秩序，同时守住抗倭与丝绸底线。',
      accentColor: '#4BA39B',
      conditions: [
        { id: 'c1', label: '官民信任 ≥ 54', metric: 'trust', comparator: '>=', targetValue: 54 },
        { id: 'c2', label: '民变恐慌 ≤ 48', metric: 'panic', comparator: '<=', targetValue: 48 },
        { id: 'c3', label: '关键拍板 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
    {
      id: 'mis_ming_clean_law',
      scenarioId: 'ming_silk_reform',
      title: '铁证上疏 · 撼动严党',
      roleName: '铁骨清流',
      description: '查获分水堤手谕、沈家分润暗账或严府私札等铁证，以实证戳穿浙江官场黑幕。',
      accentColor: '#D4A359',
      conditions: [
        { id: 'c1', label: '掌握铁证线索 ≥ 2', metric: 'clues', comparator: '>=', targetValue: 2 },
        { id: 'c2', label: '关键拍板 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
    {
      id: 'mis_ming_eunuch_silk_grace',
      scenarioId: 'ming_silk_reform',
      title: '内廷完差 · 司礼独善',
      roleName: '织造大珰',
      description: '以江南织造局视角凑足五十万匹丝绸差事、护住西苑体面，并在风暴中精准切割外官绝不沾身。',
      accentColor: '#9B7FD6',
      conditions: [
        { id: 'c1', label: '丝绸与钱粮盘 ≥ 60', metric: 'resources', comparator: '>=', targetValue: 60 },
        { id: 'c2', label: '官场秩序 ≥ 48', metric: 'order', comparator: '>=', targetValue: 48 },
        { id: 'c3', label: '关键拍板 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
  ],
  layoff_eve: [
    {
      id: 'mis_layoff_soft_landing',
      scenarioId: 'layoff_eve',
      title: '体面软着陆',
      roleName: '危机拆弹手',
      description: '化解30%裁员恐慌，在36小时内守住星云团队的信任底线并妥善处理核心抉择。',
      accentColor: '#4BA39B',
      conditions: [
        { id: 'c1', label: '群体信任 ≥ 60', metric: 'trust', comparator: '>=', targetValue: 60 },
        { id: 'c2', label: '全城恐慌 ≤ 38', metric: 'panic', comparator: '<=', targetValue: 38 },
        { id: 'c3', label: '解决危机抉择 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
    {
      id: 'mis_layoff_truth_hunter',
      scenarioId: 'layoff_eve',
      title: '撕开黑幕铁证',
      roleName: '潜行调查记者',
      description: '搜集星云大厦背后的隐藏实证（打印日志、期权审计、猎头佣金），以真相重塑公信力。',
      accentColor: '#8B7FD6',
      conditions: [
        { id: 'c1', label: '收集关键线索 ≥ 3', metric: 'clues', comparator: '>=', targetValue: 3 },
        { id: 'c2', label: '潜行公信力 ≥ 72', metric: 'credibility', comparator: '>=', targetValue: 72 },
        { id: 'c3', label: '群体信任 ≥ 54', metric: 'trust', comparator: '>=', targetValue: 54 },
      ],
    },
    {
      id: 'mis_layoff_board_hawk',
      scenarioId: 'layoff_eve',
      title: '冷峻资本止损',
      roleName: '董事会操盘手',
      description: '顶住舆论压力强力控盘，确保公司现金流资源与组织秩序稳居高位。',
      accentColor: '#D4A359',
      conditions: [
        { id: 'c1', label: '组织秩序 ≥ 68', metric: 'order', comparator: '>=', targetValue: 68 },
        { id: 'c2', label: '现金资源 ≥ 66', metric: 'resources', comparator: '>=', targetValue: 66 },
        { id: 'c3', label: '解决危机抉择 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
  ],
  frost_ring: [
    {
      id: 'mis_frost_dawn_hope',
      scenarioId: 'frost_ring',
      title: '破冰共识 · 一个不落',
      roleName: '穹顶调停官',
      description: '平息C区秘库疑云，在极夜暴风雪中同时守住信任、士气与供氧生机。',
      accentColor: '#4BA39B',
      conditions: [
        { id: 'c1', label: '穹顶信任 ≥ 60', metric: 'trust', comparator: '>=', targetValue: 60 },
        { id: 'c2', label: '群体士气 ≥ 58', metric: 'morale', comparator: '>=', targetValue: 58 },
        { id: 'c3', label: '群体恐慌 ≤ 40', metric: 'panic', comparator: '<=', targetValue: 40 },
      ],
    },
    {
      id: 'mis_frost_iron_vault',
      scenarioId: 'frost_ring',
      title: '铁腕存续法案',
      roleName: '冷酷总督派',
      description: '不惜代价维持绝对秩序与热能资源，确保庇护所挺到破冰车队抵达。',
      accentColor: '#5B9BD5',
      conditions: [
        { id: 'c1', label: '庇护所秩序 ≥ 70', metric: 'order', comparator: '>=', targetValue: 70 },
        { id: 'c2', label: '热能与口粮 ≥ 52', metric: 'resources', comparator: '>=', targetValue: 52 },
        { id: 'c3', label: '解决危机抉择 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
    {
      id: 'mis_frost_truth_seeker',
      scenarioId: 'frost_ring',
      title: '查清C区与黑市真相',
      roleName: '极夜侦察员',
      description: '查明秘库账本、雪原信号弹与黑市滤芯走私链，用实锤驱散极夜阴霾。',
      accentColor: '#8B7FD6',
      conditions: [
        { id: 'c1', label: '收集关键线索 ≥ 3', metric: 'clues', comparator: '>=', targetValue: 3 },
        { id: 'c2', label: '潜行公信力 ≥ 72', metric: 'credibility', comparator: '>=', targetValue: 72 },
        { id: 'c3', label: '群体恐慌 ≤ 44', metric: 'panic', comparator: '<=', targetValue: 44 },
      ],
    },
  ],
  echo_valley: [
    {
      id: 'mis_echo_green_accord',
      scenarioId: 'echo_valley',
      title: '生态与未来双赢',
      roleName: '社区筑桥者',
      description: '击穿阴谋论并促成闭式零排与渔港共管，让回声谷体面走向明天。',
      accentColor: '#4BA39B',
      conditions: [
        { id: 'c1', label: '小镇信任 ≥ 64', metric: 'trust', comparator: '>=', targetValue: 64 },
        { id: 'c2', label: '小镇士气 ≥ 60', metric: 'morale', comparator: '>=', targetValue: 60 },
        { id: 'c3', label: '舆论恐慌 ≤ 36', metric: 'panic', comparator: '<=', targetValue: 36 },
      ],
    },
    {
      id: 'mis_echo_fact_checker',
      scenarioId: 'echo_valley',
      title: '粉碎后真相谣言战',
      roleName: '事实核查先锋',
      description: '挖出AI伪造音频、财团隐藏环评与流量骗局铁证，捍卫真实公共讨论。',
      accentColor: '#8B7FD6',
      conditions: [
        { id: 'c1', label: '收集关键线索 ≥ 3', metric: 'clues', comparator: '>=', targetValue: 3 },
        { id: 'c2', label: '解决危机抉择 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
        { id: 'c3', label: '小镇信任 ≥ 58', metric: 'trust', comparator: '>=', targetValue: 58 },
      ],
    },
    {
      id: 'mis_echo_chaos_director',
      scenarioId: 'echo_valley',
      title: '流量风暴实验',
      roleName: '混沌舆论导演',
      description: '反向沙盒实验：推高舆论对撕与恐慌奇点，亲眼见证后真相如何撕裂一座海港小镇。',
      accentColor: '#E05A47',
      conditions: [
        { id: 'c1', label: '舆论恐慌 ≥ 72', metric: 'panic', comparator: '>=', targetValue: 72 },
        { id: 'c2', label: '信任跌破 ≤ 34', metric: 'trust', comparator: '<=', targetValue: 34 },
        { id: 'c3', label: '解决危机抉择 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
  ],
  changan_grain: [
    {
      id: 'mis_changan_golden_tang',
      scenarioId: 'changan_grain',
      title: '平抑西市 · 盛唐良政',
      roleName: '京兆安民使',
      description: '三日内打破囤粮恐慌、稳住米价与常平仓，令长安百坊重归安宁。',
      accentColor: '#4BA39B',
      conditions: [
        { id: 'c1', label: '官民信任 ≥ 62', metric: 'trust', comparator: '>=', targetValue: 62 },
        { id: 'c2', label: '存粮资源 ≥ 58', metric: 'resources', comparator: '>=', targetValue: 58 },
        { id: 'c3', label: '市井恐慌 ≤ 38', metric: 'panic', comparator: '<=', targetValue: 38 },
      ],
    },
    {
      id: 'mis_changan_censor_blade',
      scenarioId: 'changan_grain',
      title: '微服斩蠹 · 揭穿官商勾结',
      roleName: '微服巡察御史',
      description: '查清洛阳真水文、太仓陈米亏空与钱庄杠杆契，用实证令仓鼠奸商无所遁形。',
      accentColor: '#8B7FD6',
      conditions: [
        { id: 'c1', label: '收集关键线索 ≥ 3', metric: 'clues', comparator: '>=', targetValue: 3 },
        { id: 'c2', label: '公信力 ≥ 72', metric: 'credibility', comparator: '>=', targetValue: 72 },
        { id: 'c3', label: '长安秩序 ≥ 62', metric: 'order', comparator: '>=', targetValue: 62 },
      ],
    },
    {
      id: 'mis_changan_iron_curfew',
      scenarioId: 'changan_grain',
      title: '铁腕镇市 · 法度至上',
      roleName: '金吾强硬派',
      description: '以高压法度迅速恢复西市秩序并牢牢掌控粮仓资源，绝不容许丝毫民变火苗。',
      accentColor: '#D4A359',
      conditions: [
        { id: 'c1', label: '长安秩序 ≥ 72', metric: 'order', comparator: '>=', targetValue: 72 },
        { id: 'c2', label: '存粮资源 ≥ 56', metric: 'resources', comparator: '>=', targetValue: 56 },
        { id: 'c3', label: '解决危机抉择 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
  ],
  chibi_eve: [
    {
      id: 'mis_chibi_fire_triumph',
      scenarioId: 'chibi_eve',
      title: '东风破曹 · 火烧赤壁',
      roleName: '江东主战参谋',
      description: '凝聚孙刘同盟与吴郡粮道，打破北军八十万虚声恐慌，铸就以少胜多的千古大捷。',
      accentColor: '#D15B47',
      conditions: [
        { id: 'c1', label: '三军士气 ≥ 64', metric: 'morale', comparator: '>=', targetValue: 64 },
        { id: 'c2', label: '同盟信任 ≥ 60', metric: 'trust', comparator: '>=', targetValue: 60 },
        { id: 'c3', label: '江东恐慌 ≤ 38', metric: 'panic', comparator: '<=', targetValue: 38 },
      ],
    },
    {
      id: 'mis_chibi_shadow_counterspy',
      scenarioId: 'chibi_eve',
      title: '群英反间 · 暗战破局',
      roleName: '暗线机要参军',
      description: '摸清蔡中密鸽、蒋干盗书、黄盖火船与北军疫病实据，在暗战中滴水不漏扭转乾坤。',
      accentColor: '#4BA39B',
      conditions: [
        { id: 'c1', label: '掌握军情线索 ≥ 3', metric: 'clues', comparator: '>=', targetValue: 3 },
        { id: 'c2', label: '威望公信 ≥ 72', metric: 'credibility', comparator: '>=', targetValue: 72 },
        { id: 'c3', label: '军纪秩序 ≥ 62', metric: 'order', comparator: '>=', targetValue: 62 },
      ],
    },
    {
      id: 'mis_chibi_gentry_stability',
      scenarioId: 'chibi_eve',
      title: '稳境安吴 · 铁壁江防',
      roleName: '吴郡稳境谋士',
      description: '守住前线粮草与军纪秩序，让江东六郡在惊涛骇浪中进退有据、绝不自乱。',
      accentColor: '#D4A359',
      conditions: [
        { id: 'c1', label: '军纪秩序 ≥ 70', metric: 'order', comparator: '>=', targetValue: 70 },
        { id: 'c2', label: '粮草储备 ≥ 58', metric: 'resources', comparator: '>=', targetValue: 58 },
        { id: 'c3', label: '完成关键决断 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
  ],
  palace_tea: [
    {
      id: 'mis_palace_truth_crown',
      scenarioId: 'palace_tea',
      title: '昭雪定宫 · 守住凤印',
      roleName: '中宫护法',
      description: '在三日寿宴前查清毒茶与碎耳坠实证，稳住六宫信任并压下废后恐慌。',
      accentColor: '#D4A359',
      conditions: [
        { id: 'c1', label: '六宫信任 ≥ 58', metric: 'trust', comparator: '>=', targetValue: 58 },
        { id: 'c2', label: '后宫恐慌 ≤ 42', metric: 'panic', comparator: '<=', targetValue: 42 },
        { id: 'c3', label: '关键拍板 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
    {
      id: 'mis_palace_shadow_revenge',
      scenarioId: 'palace_tea',
      title: '深宫执棋 · 借刀翻盘',
      roleName: '复仇棋手',
      description: '暗中掌握耳坠、脉案或旧冤铁证，用精准博弈掀翻旧敌并掌控深宫局势。',
      accentColor: '#4BA39B',
      conditions: [
        { id: 'c1', label: '掌握关键铁证 ≥ 2', metric: 'clues', comparator: '>=', targetValue: 2 },
        { id: 'c2', label: '关键拍板 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
  ],
  celebrity_scandal: [
    {
      id: 'mis_scandal_pr_comeback',
      scenarioId: 'celebrity_scandal',
      title: '48 小时逆风翻盘',
      roleName: '金牌公关操盘手',
      description: '晒清税务谣言并压住舆论海啸，在高奢官宣前让信任回升、热搜降温。',
      accentColor: '#4BA39B',
      conditions: [
        { id: 'c1', label: '舆论信任 ≥ 58', metric: 'trust', comparator: '>=', targetValue: 58 },
        { id: 'c2', label: '热搜危机 ≤ 44', metric: 'panic', comparator: '<=', targetValue: 44 },
        { id: 'c3', label: '关键公关决策 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
    {
      id: 'mis_scandal_truth_hammer',
      scenarioId: 'celebrity_scandal',
      title: '手握实锤 · 讨回公道',
      roleName: '实锤爆料人',
      description: '搜集未剪辑原片与完税/公关黑幕线索，当面戳穿虚假通稿改写热搜终局。',
      accentColor: '#E05A47',
      conditions: [
        { id: 'c1', label: '掌握实锤线索 ≥ 2', metric: 'clues', comparator: '>=', targetValue: 2 },
        { id: 'c2', label: '关键决策 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
  ],
};

function createFreeSandboxMission(scenarioId: string): MissionSpec {
  return {
    id: `mis_${scenarioId}_sandbox`,
    scenarioId,
    title: '自由沙盒推演',
    roleName: '无拘造物主',
    description: '不受胜负指标束缚，自由操控法则滑块、分叉平行世界线、探索所有人物心理与隐藏结局。',
    accentColor: '#D4A359',
    isSandbox: true,
    conditions: [
      { id: 'c_sb_1', label: '体验危机抉择 ≥ 1', metric: 'dilemmas', comparator: '>=', targetValue: 1 },
    ],
  };
}

function createGenericMissions(scenarioId: string): MissionSpec[] {
  return [
    {
      id: `mis_${scenarioId}_accord`,
      scenarioId,
      title: '破晓共识 · 化解危机',
      roleName: '危机调停官',
      description: '在推演周期内稳住信任与秩序，将集体恐慌压制在安全线以下。',
      accentColor: '#4BA39B',
      conditions: [
        { id: 'c1', label: '社会信任 ≥ 60', metric: 'trust', comparator: '>=', targetValue: 60 },
        { id: 'c2', label: '集体恐慌 ≤ 40', metric: 'panic', comparator: '<=', targetValue: 40 },
        { id: 'c3', label: '解决危机抉择 ≥ 2', metric: 'dilemmas', comparator: '>=', targetValue: 2 },
      ],
    },
    {
      id: `mis_${scenarioId}_truth`,
      scenarioId,
      title: '暗访真相 · 证据破局',
      roleName: '匿名调查员',
      description: '搜集至少3条关键线索并当面质询嫌疑角色，用铁证改写世界线。',
      accentColor: '#8B7FD6',
      conditions: [
        { id: 'c1', label: '收集关键线索 ≥ 3', metric: 'clues', comparator: '>=', targetValue: 3 },
        { id: 'c2', label: '潜行公信力 ≥ 72', metric: 'credibility', comparator: '>=', targetValue: 72 },
      ],
    },
    {
      id: `mis_${scenarioId}_order`,
      scenarioId,
      title: '铁腕控盘 · 秩序优先',
      roleName: '强硬执政官',
      description: '保持高秩序与充足资源储备，以铁腕姿态度过动荡周期。',
      accentColor: '#D4A359',
      conditions: [
        { id: 'c1', label: '社会秩序 ≥ 68', metric: 'order', comparator: '>=', targetValue: 68 },
        { id: 'c2', label: '核心资源 ≥ 58', metric: 'resources', comparator: '>=', targetValue: 58 },
      ],
    },
  ];
}

export function buildMissionsForScenario(scenarioId: string): MissionObjective[] {
  const base = SCENARIO_MISSIONS[scenarioId] || createGenericMissions(scenarioId);
  const specs = [...base, createFreeSandboxMission(scenarioId)];
  return specs.map((s) => ({
    id: s.id,
    scenarioId: s.scenarioId,
    title: s.title,
    roleName: s.roleName,
    description: s.description,
    accentColor: s.accentColor,
    isSandbox: s.isSandbox,
    conditions: s.conditions.map((c) => ({
      ...c,
      currentValue: 0,
      satisfied: false,
    })),
    progressPercent: 0,
    status: 'active',
  }));
}

function getMetricValue(world: WorldState, metric: MissionCondition['metric']): number {
  const v = world.environment.vitals;
  switch (metric) {
    case 'order':
      return Math.round(v.order);
    case 'trust':
      return Math.round(v.trust);
    case 'resources':
      return Math.round(v.resources);
    case 'panic':
      return Math.round(v.panic);
    case 'morale':
      return Math.round(v.morale);
    case 'clues':
      return (world.clues || []).length;
    case 'dilemmas':
      return (world.resolvedDilemmas || []).length;
    case 'confrontations':
      return (world.confrontations || []).length;
    case 'credibility':
      return Math.round(world.player.credibility);
  }
}

export function evaluateMissionProgress(world: WorldState, mission: MissionObjective): MissionObjective {
  let totalRatio = 0;
  let satisfiedCount = 0;
  let allSatisfied = true;

  const conditions = mission.conditions.map((c) => {
    const currentValue = getMetricValue(world, c.metric);
    const satisfied = c.comparator === '>=' ? currentValue >= c.targetValue : currentValue <= c.targetValue;
    if (satisfied) {
      satisfiedCount += 1;
    } else {
      allSatisfied = false;
    }

    let ratio = 0;
    if (satisfied) {
      ratio = 1;
    } else if (c.comparator === '>=') {
      // Partial credit capped strictly at 0.45 so failing conditions NEVER inflate progress to 75%+!
      const raw = Math.max(0, Math.min(1, currentValue / Math.max(1, c.targetValue)));
      ratio = raw * 0.45;
    } else {
      // Lower-is-better metric (e.g. panic <= 44 from 100)
      const dist = Math.max(0, currentValue - c.targetValue);
      const raw = Math.max(0, Math.min(1, 1 - dist / Math.max(25, 100 - c.targetValue)));
      ratio = raw * 0.45;
    }
    totalRatio += ratio;
    return { ...c, currentValue, satisfied };
  });

  const completedNow = allSatisfied && (world.environment.tick >= 2 || mission.isSandbox);
  const failedAtEnd =
    !allSatisfied && !mission.isSandbox && world.environment.tick >= world.environment.maxTicks;

  // When mission has ended & failed, show exact satisfied condition ratio (e.g. 1/3 -> 33%, NEVER misleading 75%!)
  const progressPercent = completedNow
    ? 100
    : failedAtEnd
      ? Math.round((satisfiedCount / Math.max(1, conditions.length)) * 100)
      : Math.min(99, Math.round((totalRatio / Math.max(1, conditions.length)) * 100));

  return {
    ...mission,
    conditions,
    progressPercent,
    status: completedNow ? 'completed' : failedAtEnd ? 'failed' : 'active',
  };
}

// ============================================================================
// MULTI-ENDING EVALUATOR
// ============================================================================

export function evaluateWorldEnding(world: WorldState): UnlockedEndingRecord {
  const v = world.environment.vitals;
  const clues = world.clues || [];
  const dilemmas = world.resolvedDilemmas || [];
  const flags = new Set(world.narrativeFlags || []);
  const resolvedChoiceIds = new Set(dilemmas.map((d) => d.choiceId));
  const mission = world.activeMission ? evaluateMissionProgress(world, world.activeMission) : undefined;
  const missionCompleted = Boolean(mission && !mission.isSandbox && mission.status === 'completed');
  const exposedAny = clues.some((c) => c.usedInConfrontation);

  const pickById = (id: string): EndingDefinition =>
    ENDING_CATALOG.find((e) => e.id === id) || ENDING_CATALOG[ENDING_CATALOG.length - 1];

  let chosen: EndingDefinition;

  // Scenario-specific custom endings for quick-starter & flagship historical dramas (respecting decisive narrativeFlags & ledger!)
  if (world.scenarioId === 'ming_silk_reform') {
    const grainDays = world.scenarioLedger?.find((l) => l.id === 'grain_days')?.value ?? 20;
    const silkQuota = world.scenarioLedger?.find((l) => l.id === 'silk_quota')?.value ?? 20;
    const courtAlert = world.scenarioLedger?.find((l) => l.id === 'court_alert')?.value ?? 50;
    const isPlayingYang = world.playerPersona?.mode === 'role' && world.playerPersona.npcId === 'npc_yangjinshui';
    const eunuchSevered =
      flags.has('eunuch_clean_severance') || resolvedChoiceIds.has('ch_ming3_eunuch_severance');
    const reformWon = flags.has('ming_counterfactual_reform') || resolvedChoiceIds.has('ch_ming3_grain_for_silk_memorial');
    const exposedYan = flags.has('ming_expose_yan_faction') || resolvedChoiceIds.has('ch_ming3_expose_yan_memorial');
    const coverupBackfired =
      flags.has('ming_coverup_backfire') || resolvedChoiceIds.has('ch_ming3_fake_prosperity');
    const dikeBreached = flags.has('dike_breached');
    const dikeSaved = flags.has('dike_saved');
    const shenScapegoated = flags.has('shen_scapegoated');

    if (coverupBackfired && !(v.trust >= 66 && v.panic <= 36)) {
      chosen = pickById('ending_ming_flood_mutiny');
    } else if (eunuchSevered && !dikeBreached && silkQuota >= 40 && courtAlert <= 72) {
      chosen = pickById('ending_ming_imperial_silk_grace');
    } else if (isPlayingYang && !dikeBreached && silkQuota >= 45 && courtAlert <= 66 && (shenScapegoated || dikeSaved)) {
      chosen = pickById('ending_ming_imperial_silk_grace');
    } else if (reformWon && !dikeBreached && v.panic < 72 && v.trust >= 42) {
      chosen = pickById('ending_ming_grain_for_silk');
    } else if (exposedYan && v.panic < 78) {
      chosen = pickById('ending_ming_thunder_memorial');
    } else if ((dikeBreached && grainDays <= 14) || v.panic >= 68 || v.trust <= 30 || v.order <= 30) {
      chosen = pickById('ending_ming_flood_mutiny');
    } else if (dikeSaved && grainDays >= 24 && v.trust >= 54 && v.panic <= 48) {
      chosen = pickById('ending_ming_grain_for_silk');
    } else if ((flags.has('shen_ledger_opened') || clues.length >= 2) && v.trust >= 48) {
      chosen = pickById('ending_ming_thunder_memorial');
    } else if (shenScapegoated || v.order >= 46) {
      chosen = pickById('ending_ming_scapegoat_peace');
    } else {
      chosen = pickById('ending_ming_flood_mutiny');
    }
  } else if (world.scenarioId === 'palace_tea') {
    const palaceMasterstroke =
      flags.has('palace_truth_resolved') ||
      flags.has('palace_empress_cleared') ||
      resolvedChoiceIds.has('ch_palace2_full_truth');
    const palaceBurned = flags.has('palace_burned') || resolvedChoiceIds.has('ch_palace2_burn_court');
    const palaceFramedConcubine =
      flags.has('palace_concubine_down') || resolvedChoiceIds.has('ch_palace2_frame_concubine');

    if (palaceBurned && !(v.trust >= 68 && v.panic <= 36)) {
      chosen = pickById('ending_palace_blood_banquet');
    } else if (palaceMasterstroke && v.panic < 76 && v.trust >= 38) {
      chosen = pickById('ending_palace_phoenix_dawn');
    } else if (palaceFramedConcubine && v.panic < 74 && v.order >= 40) {
      chosen = pickById('ending_palace_iron_crown');
    } else if (v.panic >= 64 || v.trust <= 34 || v.order <= 32) {
      chosen = pickById('ending_palace_blood_banquet');
    } else if (v.trust >= 58 && v.panic <= 46) {
      chosen = pickById('ending_palace_phoenix_dawn');
    } else {
      chosen = pickById('ending_palace_iron_crown');
    }
  } else if (world.scenarioId === 'celebrity_scandal') {
    const scandalReconciled =
      flags.has('scandal_reconciled') || resolvedChoiceIds.has('ch_scandal2_live_reconcile');
    const scandalFullExposed =
      flags.has('scandal_full_exposed') || resolvedChoiceIds.has('ch_scandal2_full_expose');
    const scandalCapitalWash =
      flags.has('scandal_capital_wash') || resolvedChoiceIds.has('ch_scandal2_cold_cut');

    if (scandalFullExposed && !(v.trust >= 68 && v.panic <= 36)) {
      chosen = pickById('ending_scandal_total_cancel');
    } else if (scandalReconciled && v.panic < 76 && v.trust >= 36) {
      chosen = pickById('ending_scandal_pr_miracle');
    } else if (scandalCapitalWash && v.panic < 74 && v.trust >= 28) {
      chosen = pickById('ending_scandal_capital_wash');
    } else if (v.panic >= 64 || v.trust <= 34 || v.resources <= 30) {
      chosen = pickById('ending_scandal_total_cancel');
    } else if (
      (v.trust >= 58 && v.panic <= 46) ||
      (flags.has('tax_cleared') && flags.has('scandal_apologized') && v.trust >= 52 && v.panic <= 52)
    ) {
      chosen = pickById('ending_scandal_pr_miracle');
    } else {
      chosen = pickById('ending_scandal_capital_wash');
    }
  }
  // Priority order for classic/custom scenarios: Secret Mastermind -> Extreme Collapse/Chaos -> S-rank Triumphs -> A/B/C
  else if (
    missionCompleted &&
    dilemmas.length >= 2 &&
    clues.length >= 2 &&
    world.player.credibility >= 72 &&
    v.panic <= 45
  ) {
    chosen = pickById('ending_puppet_master');
  } else if (
    (flags.has('layoff_reconciled') || flags.has('chibi_fire_victory')) &&
    v.panic < 64 &&
    v.trust >= 48
  ) {
    chosen = pickById('ending_golden_accord');
  } else if (v.order <= 30 && v.panic >= 68) {
    chosen = pickById('ending_total_anarchy');
  } else if (v.panic >= 74) {
    chosen = pickById('ending_rumor_meltdown');
  } else if (v.resources <= 26) {
    chosen = pickById('ending_resource_crash');
  } else if (v.trust <= 30) {
    chosen = pickById('ending_trust_collapse');
  } else if (v.trust >= 68 && v.order >= 60 && v.resources >= 50 && v.panic <= 36) {
    chosen = pickById('ending_golden_accord');
  } else if ((clues.length >= 3 || exposedAny) && v.trust >= 58 && v.panic <= 46) {
    chosen = pickById('ending_truth_reckoning');
  } else if (v.order >= 68 && v.trust <= 52) {
    chosen = pickById('ending_iron_stability');
  } else if (v.morale >= 62 && v.trust >= 52 && v.order < 62) {
    chosen = pickById('ending_people_awakening');
  } else if (v.order >= 48 && v.trust >= 48 && v.panic <= 56) {
    chosen = pickById('ending_fragile_truce');
  } else if (v.resources >= 56 && v.order >= 44 && v.morale < 48) {
    chosen = pickById('ending_pragmatic_survival');
  } else {
    chosen = pickById('ending_stalemate_drift');
  }

  // Compute transparent 0..1000 gameplay score
  const masterstrokeBonus =
    flags.has('scandal_reconciled') ||
    flags.has('palace_truth_resolved') ||
    flags.has('layoff_reconciled') ||
    flags.has('chibi_fire_victory') ||
    flags.has('ming_counterfactual_reform') ||
    flags.has('ming_expose_yan_faction') ||
    flags.has('eunuch_clean_severance')
      ? 60
      : 0;
  const vitalScore =
    v.order * 1.4 +
    v.trust * 1.8 +
    v.resources * 1.2 +
    v.morale * 1.4 +
    (100 - v.panic) * 1.6;
  const agencyBonus =
    Math.min(120, clues.length * 30) +
    Math.min(100, dilemmas.length * 25) +
    (missionCompleted ? 100 : 0) +
    (exposedAny ? 40 : 0) +
    masterstrokeBonus;
  const score = Math.max(50, Math.min(1000, Math.round(vitalScore * 0.88 + agencyBonus)));

  const activeBranch = world.branches.find((b) => b.id === world.activeBranchId);
  // Keep S-rank scenario counterfactual triumphs consistent with mission completion
  const alignedMissionCompleted =
    missionCompleted ||
    (chosen.rank === 'S' &&
      chosen.scenarioId === world.scenarioId &&
      dilemmas.length >= 2 &&
      (chosen.id === 'ending_ming_imperial_silk_grace' ? v.resources >= 50 : v.trust >= 50));
  if (alignedMissionCompleted && world.activeMission && world.activeMission.status !== 'completed') {
    world.activeMission.status = 'completed';
    world.activeMission.progressPercent = 100;
  }

  return {
    ending: chosen,
    unlockedAtTick: world.environment.tick,
    worldlineLabel: activeBranch?.label || '世界线 α · 原点',
    missionCompleted: alignedMissionCompleted,
    score,
    keyStats: {
      order: Math.round(v.order),
      trust: Math.round(v.trust),
      resources: Math.round(v.resources),
      panic: Math.round(v.panic),
      morale: Math.round(v.morale),
      cluesFound: clues.length,
      dilemmasResolved: dilemmas.length,
    },
    timestamp: new Date().toISOString(),
  };
}
