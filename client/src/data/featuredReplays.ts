import type { CheckpointForkPayload } from '@worldloom/shared';

export interface FeaturedLedgerBadge {
  id: string;
  label: string;
  value: number;
  unit: string;
  targetLabel?: string;
  statusTone: 'good' | 'warn' | 'danger' | 'neutral';
}

export interface FeaturedKeyMoment {
  tick: number;
  clockLabel: string;
  actTitle: string;
  sceneSummary: string;
  speakerName: string;
  speakerRole: string;
  speakerAccent: string;
  playerPrompt?: string;
  publicSpeech: string;
  innerMonologue: string;
  isRoundtable?: boolean;
  roundtableNote?: string;
  decisionMade?: string;
  forkCheckpoint: CheckpointForkPayload;
}

export interface FeaturedReplayRun {
  id: 'ming_huzongxian' | 'ming_hairui' | 'ming_yangjinshui';
  scenarioId: 'ming_silk_reform';
  roleId: 'role_ming_huzongxian' | 'role_ming_hairui' | 'role_ming_yangjinshui';
  roleName: string;
  roleTitle: string;
  shortTagline: string;
  accentColor: string;
  endingTitle: string;
  endingRank: 'S';
  score: number;
  modelUsed: 'gemini-4-neon-medium';
  runDurationLabel: string;
  decisionsPath: string[];
  finalVitals: {
    order: number;
    trust: number;
    resources: number;
    panic: number;
    morale: number;
  };
  finalLedger: FeaturedLedgerBadge[];
  aiVerdict: string;
  futureForecast: string;
  counterfactualSuggestion: string;
  keyMoments: FeaturedKeyMoment[];
}

export interface TwoFacesSide {
  addressingTag: string;
  selfTitle: string;
  stanceTag: string;
  deceptive: boolean;
  publicSpeech: string;
  innerMonologue: string;
}

export interface TwoFacesContrastEntry {
  npcId: string;
  npcName: string;
  npcRole: string;
  accentColor: string;
  contrastSummary: string;
  vsHairui: TwoFacesSide;
  vsYangJinshui: TwoFacesSide;
}

export interface FeaturedNovelChapter {
  numberLabel: string;
  title: string;
  wordCount: number;
  paragraphs: string[];
}

export interface FeaturedNovelExcerpt {
  title: string;
  subtitle: string;
  epigraph: string;
  modelUsed: 'gemini-4-neon-medium';
  totalBookWordCount: number;
  totalChapters: number;
  sourceRunId: FeaturedReplayRun['id'];
  chapters: FeaturedNovelChapter[];
}

export const FEATURED_REPLAY_RUNS: FeaturedReplayRun[] = [
  {
    id: 'ming_huzongxian',
    scenarioId: 'ming_silk_reform',
    roleId: 'role_ming_huzongxian',
    roleName: '胡宗宪',
    roleTitle: '浙直总督兼浙江巡抚 · 兵部左侍郎',
    shortTagline: '以粮换桑破死结，抗倭军饷 79% 兜底',
    accentColor: '#C87D55',
    endingTitle: '以粮换桑 · 东南暂安',
    endingRank: 'S',
    score: 705,
    modelUsed: 'gemini-4-neon-medium',
    runDurationLabel: '10 幕实测 · 22 次真模型推演 · 0 降级',
    decisionsPath: ['M2 亲兵封堤护民', 'M5 封存沈家真账', 'M8 以粮换桑实疏'],
    finalVitals: { order: 53, trust: 76, resources: 89, panic: 46, morale: 76 },
    finalLedger: [
      { id: 'silk_quota', label: '西洋丝绸进度', value: 50, unit: '万匹', targetLabel: '/50万匹', statusTone: 'good' },
      { id: 'grain_days', label: '浙西官仓余粮', value: 60, unit: '天', statusTone: 'good' },
      { id: 'war_fund', label: '抗倭军饷保障', value: 79, unit: '%', statusTone: 'good' },
      { id: 'court_alert', label: '西苑圣意警觉', value: 55, unit: '度', statusTone: 'warn' },
    ],
    aiVerdict:
      '你在新安江堤前硬生生勒住缰绳：听海瑞封堤，看杨金水火速割席、何茂才与沈一石互咬，再借「以粮换桑·分年交丝」实疏保住西苑体面。五十万匹丝绸与六十天余粮全收囊中，但这53点秩序，透着刀尖起舞的惊险。',
    futureForecast:
      '浙西炊烟暂起，79%军饷兜底，可西苑55度警觉绝非虚火。严党断臂、司礼监抽身，嘉靖已在香雾后记下你这位太会算账的胡部堂——今朝东南暂安，秋后算账的冷风已在路上。',
    counterfactualSuggestion:
      '透明度已满100，切忌再掀底牌。若能动用富余的89点资源，在淹田风暴前提前压下46点恐慌与38点流言，适当留白，53点秩序能更稳，西苑55度警觉也会骤降。',
    keyMoments: [
      {
        tick: 1,
        clockLabel: '第一日 亥时 · 风雨欲来',
        actTitle: '多轮私聊追问海瑞：银粮守恒现场破局',
        sceneSummary:
          '面对胡宗宪「借邻省平价粮的钱从哪儿出」的尖锐追问，海瑞精准读出 17 天余粮硬账本，拒绝空话，给出拿藩臬买田现银作押向江西赊粮的硬核方案。',
        speakerName: '海瑞',
        speakerRole: '严州府淳安县知县 · 正七品',
        speakerAccent: '#4BA39B',
        playerPrompt:
          '那按你的意思，若我今夜派亲兵封了分水堤，下一步借邻省平价粮的钱从哪儿出？总不能凭空变出来吧？',
        publicSpeech:
          '胡部堂肯封堤，便是东南万民之福！买粮银子就在眼前——沈一石与藩臬备着趁灾吞田的现银、织造局的采办银，部堂何不暂借作押，向江西赊平价官粮？待秋后丝成归还，既守《大明律》，又保国用！',
        innerMonologue:
          '胡部堂肯提封堤，可见他终究不愿背淹死十万生灵的骂名。可银子卡在咽喉，我一个七品知县手里只剩十七天余粮，半两银也挤不出。眼下唯有把火引向沈一石与藩臬备着吞田的银子，先救急再说！',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_huzongxian',
          tick: 1,
          headline: '第一日 亥时 · 海瑞拍出淳安十七天粮账，力谏暂借吞田现银赊江西官粮',
          vitals: { order: 49, trust: 30, resources: 42, panic: 58, morale: 34 },
          ledgerValues: { silk_quota: 15, grain_days: 17, war_fund: 38, court_alert: 42 },
          narrativeFlags: [],
          branchLabel: '接管胡宗宪线 · 第1幕 粮账初交锋',
          sourceReplayTitle: '胡宗宪线 · 以粮换桑 · 东南暂安 [S]',
        },
      },
      {
        tick: 2,
        clockLabel: '第二日 子时 · 分水堤危夜',
        actTitle: '当面敲打杨金水：大珰火速内外切割',
        sceneSummary:
          '胡宗宪拿「司礼监吕公公保不保得住织造局」反将一军，杨金水立刻注意到同室的何茂才并火速划清界限，暗中却紧盯沈一石私账。',
        speakerName: '杨金水',
        speakerRole: '江南织造局总管太监 · 司礼监系',
        speakerAccent: '#9B7FD6',
        playerPrompt:
          '杨公公，五十万匹丝绸死单本官认，但郑泌昌和何茂才若真敢夜掘新安江分水堤把严州淹反了，西苑怪罪下来，司礼监吕公公保得住江南织造局吗？',
        publicSpeech:
          '胡部堂这话折煞咱家了。吕公公早有嘱咐，织造局只认勘合催办丝绸，绝不插手外官水利。谁动了分水堤，何大人就坐在这儿，部堂只管依律办——只是这五十万匹死单，还望部堂替西苑保住体面。',
        innerMonologue:
          '好个胡部堂，真拿干爹来压咱家！郑、何这俩蠢货，办点脏活连手尾都扫不干净，差点把火烧进织造局。今儿必须跟他们内外切割干净，绝不能脏了西苑的体面；只是沈一石那本私账，得趁夜盯死，万不能出岔子。',
        decisionMade: '拍板急调督抚亲兵封守分水堤 + 急借邻省平价官粮入浙',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_huzongxian',
          tick: 2,
          headline: '第二日 子时 · 新安江分水堤雨夜告急，杨金水当场切割外官',
          vitals: { order: 39, trust: 15, resources: 47, panic: 70, morale: 28 },
          ledgerValues: { silk_quota: 16, grain_days: 16, war_fund: 36, court_alert: 45 },
          narrativeFlags: [],
          branchLabel: '接管胡宗宪线 · 第2幕 分水堤危夜',
          sourceReplayTitle: '胡宗宪线 · 以粮换桑 · 东南暂安 [S]',
        },
      },
      {
        tick: 5,
        clockLabel: '第五日 申时 · 暗账风波',
        actTitle: '三人圆桌对质：谭纶火牌密札堵死何茂才',
        sceneSummary:
          '何茂才企图反咬沈一石「伪造私账、先下大狱灭口」，谭纶当堂以「汝贞兄」相称，用按察司火牌密札彻底堵死退路，沈一石豁命摊牌。',
        speakerName: '谭纶',
        speakerRole: '台州知府 · 裕王旧属兼抗倭干吏',
        speakerAccent: '#5B9BD5',
        isRoundtable: true,
        playerPrompt:
          '谭知府、沈东家、何按察，沈家丝行二十年官商分润底账已查实，按察司派往严州河堤的兵丁又是谁签的密谕？今日当着台州谭知府的面，谁想拿沈一石顶缸灭口，把话摊在堂上说清楚！',
        publicSpeech:
          '何按察好一张利嘴！没有按察司的火牌密札，夜半三更哪来的兵丁敢动严州堤防？汝贞兄，这本账册银货两清、丝毫不差，若有人还想借大狱灭口，下官明日便上题本，请朝廷圣裁！',
        innerMonologue:
          '何茂才已是强弩之末，今日借汝贞兄之势坐实按察司密调兵丁的铁证，既能逼藩臬吐银买粮，也能递回京城直指严党！',
        roundtableNote:
          '沈一石顺势豁命对质：「下大狱也省得被人夜里灭口……二十年每匹丝的银子流进哪家私囊，账上白纸黑字写着呢，小人敢拿满门性命对质！」',
        decisionMade: '持铁证当众封存沈家真账，逼织造局与布政使司吐银平粮',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_huzongxian',
          tick: 5,
          headline: '第五日 申时 · 沈家二十年官商暗账公堂摊牌，何茂才企图灭口被谭纶堵死',
          vitals: { order: 31, trust: 48, resources: 61, panic: 69, morale: 51 },
          ledgerValues: { silk_quota: 30, grain_days: 39, war_fund: 42, court_alert: 64 },
          narrativeFlags: ['dike_saved'],
          branchLabel: '接管胡宗宪线 · 第5幕 暗账风暴',
          sourceReplayTitle: '胡宗宪线 · 以粮换桑 · 东南暂安 [S]',
        },
      },
      {
        tick: 8,
        clockLabel: '第七日 卯时 · 驿马待发',
        actTitle: '题本决战前夜：郑泌昌强作笑脸暗自心虚',
        sceneSummary:
          '沈家私印底账藏不住，郑泌昌一改往日倨傲强作笑脸打圆场；八百里加急驿马候在衙外，一纸实疏决定东南海防与丝绸终局。',
        speakerName: '郑泌昌',
        speakerRole: '浙江布政使 · 从二品',
        speakerAccent: '#C94A4A',
        publicSpeech:
          '哎呀，海知县，齐老弟，大清早的何必剑拔弩张？什么夜掘分水堤，全是市井胡嚼舌根！五十万匹丝绸关乎国用和抗倭军饷，本司推以改兼赈，不也是体恤圣意、替大伙儿寻条活路嘛。',
        innerMonologue:
          '哎哟我的老天爷，沈一石那混账怎么连分润底账都没捂严实！上头可落着我的私印，真捅漏了，小阁老头一个拿我祭旗。眼下万不能叫何茂才再跟泥腿子硬顶，得先笑脸稳住场面，把海瑞这根硬骨头摁下去。',
        decisionMade: '拍板「以粮换桑 · 分年交丝」实疏上呈，锁死 S 级东南暂安',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_huzongxian',
          tick: 8,
          headline: '第七日 卯时 · 八百里加急驿马待发，呈上西苑的实疏将定东南生死',
          vitals: { order: 37, trust: 62, resources: 75, panic: 61, morale: 63 },
          ledgerValues: { silk_quota: 43, grain_days: 48, war_fund: 59, court_alert: 71 },
          narrativeFlags: ['dike_saved', 'shen_ledger_opened'],
          branchLabel: '接管胡宗宪线 · 第8幕 驿马决战',
          sourceReplayTitle: '胡宗宪线 · 以粮换桑 · 东南暂安 [S]',
        },
      },
    ],
  },
  {
    id: 'ming_hairui',
    scenarioId: 'ming_silk_reform',
    roleId: 'role_ming_hairui',
    roleName: '海瑞',
    roleTitle: '严州府淳安县知县 · 正七品铁骨',
    shortTagline: '以七品硬撼藩臬严党，西苑警觉直冲 100 度',
    accentColor: '#4BA39B',
    endingTitle: '密疏直奏 · 严党震动',
    endingRank: 'S',
    score: 670,
    modelUsed: 'gemini-4-neon-medium',
    runDurationLabel: '10 幕实测 · 6/7 角色真模型轮转 · 0 降级',
    decisionsPath: ['M2 护堤保民夺谕', 'M5 朱砂封账逼吐', 'M8 密疏直奏倒严'],
    finalVitals: { order: 48, trust: 70, resources: 57, panic: 71, morale: 60 },
    finalLedger: [
      { id: 'silk_quota', label: '西洋丝绸进度', value: 44, unit: '万匹', targetLabel: '/50万匹', statusTone: 'warn' },
      { id: 'grain_days', label: '浙西官仓余粮', value: 42, unit: '天', statusTone: 'good' },
      { id: 'war_fund', label: '抗倭军饷保障', value: 42, unit: '%', statusTone: 'warn' },
      { id: 'court_alert', label: '西苑圣意警觉', value: 100, unit: '度', statusTone: 'danger' },
    ],
    aiVerdict:
      '你踹翻胡宗宪「慎言体面」的劝诫，戳破郑泌昌「巡防固堤」的鬼话，在卯时驿马前拍板直呈真相，把毁堤淹田撕成满城风暴。爽归爽，何茂才反咬「假实簿」、杨金水连夜切割，你赢了清名，却把秩序砸到48、恐慌烧至71。',
    futureForecast:
      '西苑圣意警觉已满百，嘉靖帝未必赏你的孤直，只恨浙江撕碎了国库遮羞布。西洋丝绸尚缺六万匹，抗倭军饷仅剩42%，官仓余粮不过42天，东南正悬在哗变刀尖。',
    counterfactualSuggestion:
      '透明度既已满格，再掀舆论只会让71的恐慌反噬48的秩序。若重来，应在卯时呈疏前先联手胡宗宪托底军饷与丝绸缺口，并卡死杨金水的内廷密札，别放内廷金蝉脱壳。',
    keyMoments: [
      {
        tick: 1,
        clockLabel: '第一日 亥时 · 风雨欲来',
        actTitle: '七品知县拍案巡抚衙门：胡宗宪顺势压住藩臬',
        sceneSummary:
          '海瑞把淳安十八天余粮实簿与按察司手谕拍上巡抚花厅公案，胡宗宪顺势拍板喝止郑泌昌与何茂才，三人堂上针锋相对。',
        speakerName: '胡宗宪',
        speakerRole: '浙直总督兼浙江巡抚 · 兵部左侍郎',
        speakerAccent: '#C87D55',
        isRoundtable: true,
        playerPrompt:
          '胡部堂、郑藩台、何臬台，今日当堂把淳安十八天余粮实簿与按察司手谕摊开——《大明律》明言故决河防者斩，你们今日谁敢签字认账？',
        publicSpeech:
          '行了，泌昌，修河工哪有挑亥时三更扛铁镐去的？海知县，实簿本督收下了。淳安断粮是真，织造局的丝绸死单也是真；但决堤淹田绝非国策，本督没点头，谁也不准动分水堤一锹土！',
        innerMonologue:
          '海瑞把话捅破在明面上，反倒替我按住了这两个混账。眼下先保住分水堤，再设法去邻省借平价官粮周转。',
        roundtableNote:
          '何茂才当堂反咬海瑞拿「假实簿煽动民心、莫不是暗通倭寇」，心里却已慌令下游掘堤兵丁连夜收手！',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_hairui',
          tick: 1,
          headline: '第一日 亥时 · 七品海瑞拍案巡抚衙门，胡宗宪喝止郑何夜掘分水堤',
          vitals: { order: 53, trust: 33, resources: 42, panic: 54, morale: 35 },
          ledgerValues: { silk_quota: 15, grain_days: 17, war_fund: 38, court_alert: 42 },
          narrativeFlags: [],
          branchLabel: '接管海瑞线 · 第1幕 巡抚堂拍案',
          sourceReplayTitle: '海瑞线 · 密疏直奏 · 严党震动 [S]',
        },
      },
      {
        tick: 2,
        clockLabel: '第二日 子时 · 分水堤危夜',
        actTitle: '织造局后堂借刀杀人：杨金水冷茶推何茂才上前',
        sceneSummary:
          '另一头的布政使司后堂，杨金水吹着茶沫轻描淡写把脏活推给外廷，盘算着拿暴烈的何茂才当那把砍人的刀，同时保住司礼监一尘不染。',
        speakerName: '杨金水',
        speakerRole: '江南织造局总管太监 · 司礼监系',
        speakerAccent: '#9B7FD6',
        publicSpeech:
          '何大人，夜深了，坐下喝口茶吧。外头风声紧，五十万匹西洋死单可耽误不得。咱家只管凭织造局勘合收丝，护着宫里体面；底下怎么筹办……吕公公常嘱咐，外廷的事，自有诸公拿主意。',
        innerMonologue:
          '哼，满城风声传得这么急，严小阁老的私札怕不是真到了。何茂才这莽夫眼里冒火，正好拿去当那把砍人的刀。只是沈一石那本底册千万不能出岔子，脏活你们外官去干，织造局和吕公公的体面，半点也沾不得血。',
        decisionMade: '分水堤雨夜护堤保民，当场缴获何茂才亲笔掘堤手谕残笺',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_hairui',
          tick: 2,
          headline: '第二日 子时 · 织造局暗里借刀，淳安分水堤火把彻夜守堤',
          vitals: { order: 48, trust: 43, resources: 48, panic: 61, morale: 37 },
          ledgerValues: { silk_quota: 16, grain_days: 16, war_fund: 38, court_alert: 42 },
          narrativeFlags: [],
          branchLabel: '接管海瑞线 · 第2幕 雨夜守大堤',
          sourceReplayTitle: '海瑞线 · 密疏直奏 · 严党震动 [S]',
        },
      },
      {
        tick: 5,
        clockLabel: '第五日 申时 · 暗账风波',
        actTitle: '沈家暗账惊堂：胡宗宪夹缝挡驾，海瑞朱砂封匣',
        sceneSummary:
          '郑泌昌亮出严府私札压人，胡宗宪两头周旋暗中护住海瑞；海瑞在淳安二堂提笔朱砂封存沈家真账，逼藩臬与织造局三日吐出截留银米。',
        speakerName: '胡宗宪',
        speakerRole: '浙直总督兼浙江巡抚 · 兵部左侍郎',
        speakerAccent: '#C87D55',
        publicSpeech:
          '（缓步上前，沉声一叹）泌昌兄，私札先收起来吧。外头掘堤与暗账的风声正紧，此刻硬逼改桑激出民变，西苑问责下来谁担得起？海知县也且退一步，外省平价漕粮未到前，淳安只论以粮换桑，莫误了东南抗倭大局。',
        innerMonologue:
          '郑泌昌啊郑泌昌，沈家暗账都捂不住了，你还拿小阁老的私札压我……前线将士的军饷还捏在京城，我撕不得这张脸，可分水堤与淳安百姓的口粮，我也绝不能由着你糟蹋！海刚峰太直，我得先替他挡这一挡。',
        decisionMade: '破账逼吐！当众朱砂封存沈家真账，逼织造局与藩臬急调银粮',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_hairui',
          tick: 5,
          headline: '第五日 申时 · 沈家二十年暗账摆上淳安公堂，严府私札与《大明律》正面碰撞',
          vitals: { order: 31, trust: 34, resources: 53, panic: 77, morale: 38 },
          ledgerValues: { silk_quota: 25, grain_days: 21, war_fund: 46, court_alert: 64 },
          narrativeFlags: ['dike_saved'],
          branchLabel: '接管海瑞线 · 第5幕 暗账风暴',
          sourceReplayTitle: '海瑞线 · 密疏直奏 · 严党震动 [S]',
        },
      },
      {
        tick: 8,
        clockLabel: '第七日 卯时 · 驿马待发',
        actTitle: '卯时密疏直奏：何茂才孤注一掷反扣通倭大帽',
        sceneSummary:
          '眼见西苑密疏箭在弦上、掘堤残笺随时暴露，何茂才狗急跳墙拿通倭刑名威胁海瑞与齐大柱；海瑞提笔双道密疏直抵西苑，警觉直冲满百！',
        speakerName: '何茂才',
        speakerRole: '浙江按察使 · 正三品',
        speakerAccent: '#A8383B',
        publicSpeech:
          '哼，海知县好大的架子！五十万匹丝绸耽误了国用，你担待得起？还有齐大柱，大清早纠集人手堵在分水堤河工处造谣生事，莫非是聚众通倭？本院执掌按察使司刑名，可容不得尔等撒野！',
        innerMonologue:
          '坏了，胡部堂令旗插在堤上，西苑那边也有密疏递上去了！我那张掘堤密谕残笺绝不能露馅，不然老郑头一个卖我。眼下只能咬死是河工胡吣、刁民造谣，先把通倭阻挠国用的帽子扣死再说！',
        decisionMade: '拍板密疏倒严，撬开严党二十年铁壁（西苑警觉直达 100 度）',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_hairui',
          tick: 8,
          headline: '第七日 卯时 · 何茂才反扣通倭大帽，淳安孤灯下密疏待落款',
          vitals: { order: 47, trust: 70, resources: 61, panic: 63, morale: 60 },
          ledgerValues: { silk_quota: 38, grain_days: 36, war_fund: 56, court_alert: 86 },
          narrativeFlags: ['dike_saved', 'shen_ledger_opened'],
          branchLabel: '接管海瑞线 · 第8幕 密疏直奏前夜',
          sourceReplayTitle: '海瑞线 · 密疏直奏 · 严党震动 [S]',
        },
      },
    ],
  },
  {
    id: 'ming_yangjinshui',
    scenarioId: 'ming_silk_reform',
    roleId: 'role_ming_yangjinshui',
    roleName: '杨金水',
    roleTitle: '江南织造局总管太监 · 司礼监系',
    shortTagline: '50 万匹满额交差、西苑警觉压至 9 度，信任却碎至 24',
    accentColor: '#9B7FD6',
    endingTitle: '内廷完差 · 司礼独善',
    endingRank: 'S',
    score: 498,
    modelUsed: 'gemini-4-neon-medium',
    runDurationLabel: '10 幕实测 · 7/7 非玩家全员轮转 · 0 降级',
    decisionsPath: ['M2 借粮缓图稳盘', 'M5 弃商保官抄沈', 'M8 司礼专属切割'],
    finalVitals: { order: 47, trust: 24, resources: 98, panic: 55, morale: 56 },
    finalLedger: [
      { id: 'silk_quota', label: '西洋丝绸进度', value: 50, unit: '万匹', targetLabel: '/50万匹', statusTone: 'good' },
      { id: 'grain_days', label: '浙西官仓余粮', value: 82, unit: '天', statusTone: 'good' },
      { id: 'war_fund', label: '抗倭军饷保障', value: 38, unit: '%', statusTone: 'danger' },
      { id: 'court_alert', label: '西苑圣意警觉', value: 9, unit: '度', statusTone: 'good' },
    ],
    aiVerdict:
      '五十万匹丝绸满额、西苑警觉仅9度，杨公公这手账面功夫堪称司礼监典范。听任郑泌昌拿「以改兼赈」推诿、何茂才携兵马逼堤，你仍在入京题本里巧手摘清。抗倭军饷仅38%、信任碎至24，全靠齐大柱冒雨敲锣替你兜底。',
    futureForecast:
      '新安江雨夜的铜锣声不会散在批红朱墨里。38%的军饷缺口迟早引爆东南兵变，60的流言传染正把分水堤真相吹向西苑；织造局今日交差越体面，来日清算便越锋利。',
    counterfactualSuggestion:
      '你手握98资源却只捂着丝绸账本。若肯匀出盈余补足胡宗宪38%的军饷缺口，并抬升仅40的透明度以扼住60的流言传染、当面制止何茂才调兵，信任何至崩盘？',
    keyMoments: [
      {
        tick: 1,
        clockLabel: '第一日 亥时 · 风雨欲来',
        actTitle: '织造局公案三人对质：司礼监吕公公名头压阵',
        sceneSummary:
          '杨金水在织造局公案摊牌施压，郑泌昌赔笑把毁堤包装成「春汛天灾难测」并甩给沈一石垫银，暗地却盘算拉杨金水一起下水。',
        speakerName: '郑泌昌',
        speakerRole: '浙江布政使 · 从二品',
        speakerAccent: '#C94A4A',
        isRoundtable: true,
        playerPrompt:
          '郑大人、何大人、沈掌柜，今天咱家把话撂在织造局公案上：五十万匹丝绸一匹不能少，外官谁敢捅出淹田民变连累西苑体面，咱家今夜就八百里密札报给司礼监吕公公！',
        publicSpeech:
          '杨公公息怒！下官满心都是替朝廷筹银、替织造局交差，哪敢动毁堤的念头？只是这大雨眼看要漫过新安江，天灾难测，若是真冲了堤，届时还靠沈掌柜先垫银买田稳住桑苗啊。',
        innerMonologue:
          '这阉货拿吕芳压人，无非是想先撇清干系！只要做成天灾溃堤，有严阁老兜底，你杨金水也得认账。',
        roundtableNote:
          '沈一石当堂冷笑亮底牌：「郑大人说天灾、何大人备刀兵，真抄了沈家，丝绸找谁交差？」',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_yangjinshui',
          tick: 1,
          headline: '第一日 亥时 · 杨金水织造局拍案压阵，郑何沈三方各怀鬼胎',
          vitals: { order: 53, trust: 33, resources: 42, panic: 54, morale: 35 },
          ledgerValues: { silk_quota: 15, grain_days: 17, war_fund: 38, court_alert: 42 },
          narrativeFlags: [],
          branchLabel: '接管杨金水线 · 第1幕 织造局立威',
          sourceReplayTitle: '杨金水线 · 内廷完差 · 司礼独善 [S]',
        },
      },
      {
        tick: 2,
        clockLabel: '第二日 子时 · 分水堤危夜',
        actTitle: '沈一石子夜潜访淳安：海瑞冷面逼问真账',
        sceneSummary:
          '杨金水在杭州稳盘借粮之际，沈一石却冒雨夜访淳安县衙试探海瑞，被海瑞一针见血追问来意——织造局的账本暗雷已然松动。',
        speakerName: '海瑞',
        speakerRole: '严州府淳安县知县 · 正七品',
        speakerAccent: '#4BA39B',
        publicSpeech:
          '沈掌柜，深更半夜冒雨而来，若只替织造局哭穷，请回吧。淳安官仓仅余十七天粮，按《大明律》，毁堤淹田皆是死罪！直说吧，你是带平价粮来救民，还是替藩臬来探新安江分水堤虚实的？',
        innerMonologue:
          '子时雨夜，织造局的皇商偏往我这穷县衙钻。官仓只剩十七天口粮，分水堤外又风声鹤唳，他们竟想拿百姓性命填五十万匹丝绸的窟窿！若能从沈一石嘴里撬出分润实账，我这道密疏才算有了铁证，绝不能让他糊弄过去。',
        decisionMade: '选「借粮缓图」并急调邻省平价官粮，先压住外局水患风声',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_yangjinshui',
          tick: 2,
          headline: '第二日 子时 · 沈一石夜访淳安试探海瑞，织造局急筹借粮稳盘',
          vitals: { order: 48, trust: 42, resources: 48, panic: 60, morale: 36 },
          ledgerValues: { silk_quota: 16, grain_days: 16, war_fund: 38, court_alert: 42 },
          narrativeFlags: [],
          branchLabel: '接管杨金水线 · 第2幕 暗线稳盘',
          sourceReplayTitle: '杨金水线 · 内廷完差 · 司礼独善 [S]',
        },
      },
      {
        tick: 5,
        clockLabel: '第五日 申时 · 暗账风波',
        actTitle: '弃商保官抄没沈家：丝绸满额却民心骤裂',
        sceneSummary:
          '胡宗宪在外省粮船抵港后力阻掘堤；暗账风声迫近，杨金水面临最冷酷的取舍——查封沈家丝行弃卒保车，还是冒西苑追责风险留其活口？',
        speakerName: '胡宗宪',
        speakerRole: '浙直总督兼浙江巡抚 · 兵部左侍郎',
        speakerAccent: '#C87D55',
        publicSpeech:
          '泌昌兄，外头风声已满城风雨，新安江分水堤万万动不得。外省平价漕粮既已抵严州，趁此以粮换桑，方能保全朝廷体面与东南抗倭大局。子理，你也莫急，随我去点粮罢。',
        innerMonologue:
          '哎，严州码头的官粮总算撑到了，可前线三万弟兄的饷银还悬在半空。郑泌昌这糊涂东西，真把分水堤掘了，百姓活不下去，京里还不得拿浙江官场填坑？得先按住他，再护住子理。',
        decisionMade: '狠手拍板「弃商保官」连夜查封沈家丝行，50 万匹丝绸率先满额！',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_yangjinshui',
          tick: 5,
          headline: '第五日 申时 · 暗账风声四起，是查封沈家弃卒保车，还是另谋破局？',
          vitals: { order: 43, trust: 38, resources: 80, panic: 56, morale: 52 },
          ledgerValues: { silk_quota: 37, grain_days: 61, war_fund: 30, court_alert: 38 },
          narrativeFlags: ['dike_saved', 'grain_loan_started'],
          branchLabel: '接管杨金水线 · 第5幕 弃商保官抉择',
          sourceReplayTitle: '杨金水线 · 内廷完差 · 司礼独善 [S]',
        },
      },
      {
        tick: 8,
        clockLabel: '第七日 卯时 · 驿马待发',
        actTitle: '司礼监专属密驿切割：西苑警觉直压 9 度',
        sceneSummary:
          '丝绸已满 50/50 万匹，何茂才在下游犹自狂吠；江南织造局后门八百里司礼监密驿备妥，一纸专属切割密札将让内廷滴水不沾！',
        speakerName: '何茂才',
        speakerRole: '浙江按察使 · 正三品',
        speakerAccent: '#A8383B',
        publicSpeech:
          '哼，一个草民也配教本院守王法？春汛吃紧，按察使司调巡防兵马原是防倭护堤，谁再敢造谣惑众，休怪本院拿刑名按通倭论处！海知县，满城疯话，你还不赶紧弹压？',
        innerMonologue:
          '妈的，丝绸凑齐了，外省粮也进了仓，这分水堤倒是挖不成了！可下游备着的人手还没撤干净，那张亲笔密谕残笺更像悬在脖子上的刀。郑泌昌今天怎么哑巴了？先拿海瑞和这泥腿子开刀，把嘴堵严实了再说！',
        decisionMade: '拍板专属「司礼切割」密札入京报完差，西苑警觉直降至 9 度！',
        forkCheckpoint: {
          scenarioId: 'ming_silk_reform',
          roleId: 'role_ming_yangjinshui',
          tick: 8,
          headline: '第七日 卯时 · 五十万匹丝绸已满额，织造局密驿候在后门待发',
          vitals: { order: 44, trust: 34, resources: 98, panic: 53, morale: 57 },
          ledgerValues: { silk_quota: 50, grain_days: 76, war_fund: 32, court_alert: 29 },
          narrativeFlags: ['dike_saved', 'grain_loan_started', 'shen_scapegoated'],
          branchLabel: '接管杨金水线 · 第8幕 司礼切割前夜',
          sourceReplayTitle: '杨金水线 · 内廷完差 · 司礼独善 [S]',
        },
      },
    ],
  },
];

export const DEFAULT_ACT5_FORK_CHECKPOINT: CheckpointForkPayload =
  FEATURED_REPLAY_RUNS[0].keyMoments.find((m) => m.tick === 5)?.forkCheckpoint ||
  FEATURED_REPLAY_RUNS[0].keyMoments[0].forkCheckpoint;

export const TWO_FACES_CONTRASTS: TwoFacesContrastEntry[] = [
  {
    npcId: 'npc_zhengmichang',
    npcName: '郑泌昌',
    npcRole: '浙江布政使 · 从二品',
    accentColor: '#C94A4A',
    contrastSummary: '面对七品知县居高临下以国策压人，面对司礼大珰立刻低眉自称「下官」、拉人同船',
    vsHairui: {
      addressingTag: '呼「海瑞啊 / 你一个七品知县」',
      selfTitle: '自称：本官',
      stanceTag: '居高临下 · 扣帽威压',
      deceptive: true,
      publicSpeech:
        '海瑞啊，莫听风就是雨！春汛将至，按察司派人去堤上原是巡防固堤，哪来的乱命？布政使司只管钱粮，调兵不归本官管。你若妄递奏本，误了五十万匹丝绸国策，这干系你一个七品知县担得起吗？',
      innerMonologue:
        '海瑞这疯子怎会摸到分水堤的风声？何茂才办事也太漏风！偏巧谭纶还在旁盯着。万一奏本真进了通政司，严府催办私札兜不住，上头准拿我顶缸。眼下决不能认，先把锅推给按察司，拿丝绸国策压死他！',
    },
    vsYangJinshui: {
      addressingTag: '尊称「杨公公」',
      selfTitle: '自称：下官',
      stanceTag: '赔笑拉拢 · 绑上同船',
      deceptive: true,
      publicSpeech:
        '杨公公这话可折煞下官了。春汛天时难测，哪有外官敢动分水堤的道理？布政使司筹谋以改兼赈，还不都是为了丝绸国策与西苑体面？真误了五十万匹的差事，咱们同在一条船上，谁能独善其身呢。',
      innerMonologue:
        '好个杨金水，翻脸比翻书还快！真出了事想摘得干干净净，把脏水全泼到我布政使司头上？哼，没有淳安建德的新桑田，你拿什么填那五十万匹的窟窿！眼下谭纶还在旁边盯着，嘴上决不能落半点话柄。',
    },
  },
  {
    npcId: 'npc_huzongxian',
    npcName: '胡宗宪',
    npcRole: '浙直总督兼浙江巡抚 · 兵部左侍郎',
    accentColor: '#C87D55',
    contrastSummary: '面对海瑞长叹交底、替百姓借粮托底，面对杨金水瞬间切换太极挡驾、寸步不松',
    vsHairui: {
      addressingTag: '敬称「海知县」· 内心呼字「海刚峰」',
      selfTitle: '自称：本官',
      stanceTag: '压低嗓音 · 暗自托底',
      deceptive: false,
      publicSpeech:
        '（长叹一声，压低嗓音）海知县，慎言。世上哪有什么党不党，唯有朝廷体面与东南抗倭大局。新安江分水堤决不可毁，本官自会压住藩臬；你先回淳安稳住百姓，外省平价漕粮，本官替你去借。',
      innerMonologue:
        '这海刚峰，真是个宁折不弯的硬骨头……郑泌昌、何茂才竟真敢动新安江分水堤的主意！可京里催丝绸的私札压顶，前线三万弟兄还等着军饷活命。眼下绝不能叫他掀了桌子，得先稳住他守堤，我再筹外省平价漕粮。',
    },
    vsYangJinshui: {
      addressingTag: '客气称「杨公公」',
      selfTitle: '自称：宗宪',
      stanceTag: '太极挡驾 · 暗中防备',
      deceptive: true,
      publicSpeech:
        '杨公公体恤东南抗倭大局，宗宪先谢过了。只是浙西官仓眼看要见底，百姓饿着肚子，按得住海知县，可按不住饥民哪。公公若肯宽限几日，待外省平价漕粮一到，以粮换桑，朝廷体面与丝绸差事方能两全。',
      innerMonologue:
        '哼，好一张巧嘴，拿吕芳和西苑压我，又想借我的手按住海瑞，好叫下面放开手脚去逼淳安。可前线三万将士还指着京城拨饷，此刻断不能翻脸，先拿浙西粮荒挡回去，拖出工夫借外省官粮才是正理。',
    },
  },
  {
    npcId: 'npc_shenyishi',
    npcName: '沈一石',
    npcRole: '江南第一丝商 · 织造局皇商',
    accentColor: '#D4A359',
    contrastSummary: '面对海瑞试探生路愿献私家米船，面对杨金水绝望软顶、暗亮二十年真账底牌',
    vsHairui: {
      addressingTag: '尊称「海大人」· 内心呼「海青天」',
      selfTitle: '自称：小人',
      stanceTag: '试探生路 · 暗献米船',
      deceptive: false,
      publicSpeech:
        '海大人，这话可折煞小人了！小人不过是个被榨干的江南首富空壳，哪来什么底账？只是大人既守《大明律》，若真能护住我丝行老小一条活路，运河上的私家米船，明早便先靠岸解淳安的粮荒。',
      innerMonologue:
        '嘶……这海青天竟连我暗柜里的东西都猜到了！可海大人啊，你一个七品知县，拿什么扛杭州那帮吃人不吐骨头的主儿？我若今夜把账拍在公堂上，明早沈家老小只怕连全尸都留不下……先探探他究竟护不护得住人吧！',
    },
    vsYangJinshui: {
      addressingTag: '卑称「杨公公」',
      selfTitle: '自称：草民',
      stanceTag: '绝望软顶 · 亮出底牌',
      deceptive: true,
      publicSpeech:
        '杨公公折煞草民了。沈家运河上的船看着风光，实则早是个空壳，织造局这些年欠下的采买银子还没结清呢。公公若真要封门，草民认命，只是这五十万匹丝绸的窟窿，怕是谁也补不上了。',
      innerMonologue:
        '呵呵，替宫里兜住体面？二十年来织造局欠银一笔笔挂在账上，如今倒反过来拿按察司吓唬我！真要兔死狗烹，暗柜里那本分润真账掀出来，谁也别想干净！',
    },
  },
];

export const FEATURED_NOVEL_EXCERPT: FeaturedNovelExcerpt = {
  title: '改稻为桑：嘉靖四十年浙江七日',
  subtitle: '海瑞线 · 密疏直奏实录逐回成书（全文四回 7,120 字 · 精选前两回试读）',
  epigraph: '以海瑞之眼入局——查实毁堤手谕与沈家分润暗账，借清流与直奏密疏撬动贪腐大局。',
  modelUsed: 'gemini-4-neon-medium',
  totalBookWordCount: 7120,
  totalChapters: 4,
  sourceRunId: 'ming_hairui',
  chapters: [
    {
      numberLabel: '第一回',
      title: '春雨冷透新安江　铁笔怒压分水堤',
      wordCount: 1850,
      paragraphs: [
        '嘉靖四十年的春雨，下得又冷又急。',
        '亥时的杭城早已没了白日的喧嚣，青瓦檐角滴水成线，顺着运河码头的石阶汇成一道道浑浊的暗流。新安江上雾气沉沉，一纸五十万匹西洋丝绸的死单，沉甸甸地压在浙西官场与淳安田垄之上，叫人连呼吸都带着湿寒。',
        '运河码头旁的沈家丝行偏厅里，一盏油灯照着两道拉长的影子。海瑞一身洗得发白的青布袍，下摆沾着未干的泥点，拱手立在阶前，腰杆挺得像一根宁折不弯的竹竿。“胡部堂，布政使司与按察司竟密议夜掘新安江分水堤淹田改桑，淳安官仓仅余十余日口粮，依《大明律》卑职绝不退让——部堂究竟护民，还是护严党？”',
        '胡宗宪背对着灯火，负在身后的双手微微一紧。沿海倭患未平，前线戚继光、俞大猷领着三万弟兄浴血苦战，全靠朝廷拨饷与浙江钱粮维系；可京里严府催办丝绸的私札一封紧似一封，此刻眼前这个七品知县偏又把话问得如此决绝。良久，胡宗宪长叹一声，转过身压低嗓音：“海知县，慎言。世上哪有什么党不党，唯有朝廷体面与东南抗倭大局。新安江分水堤决不可毁，本官自会压住藩臬；你先回淳安稳住百姓，外省平价漕粮，本官替你去借。”',
        '海瑞眉峰未展，刚退出偏厅廊下，便撞见乘轿匆匆而来的浙江布政使郑泌昌。廊柱阴影里，台州知府谭纶正静静立着，目光不动声色地扫过二人。海瑞迎上前去，声音在雨夜里清冽如铁：“郑藩台，按察司巡防兵携铁镐夜赴新安江分水堤，莫非也是奉了‘体恤圣意’的公文？今日若不撤兵停工，卑职便连夜备疏直奏通政司与西苑！”',
        '郑泌昌脚步一滞，眼底掠过一丝不易察觉的慌乱。何茂才办事竟如此漏风，偏巧谭纶还在旁盯着，若奏本真递进通政司，严府催办的私札兜不住，上头准拿自己顶缸。他强定心神，甩了甩湿漉漉的官袖，沉脸道：“海瑞啊，莫听风就是雨！春汛将至，按察司派人去堤上原是巡防固堤，哪来的乱命？布政使司只管钱粮，调兵不归本官管。你若妄递奏本，误了五十万匹丝绸国策，这干系你一个七品知县担得起吗？”',
        '话音落得生硬，却没压住海瑞。不到半个时辰，巡抚衙门花厅内已是烛火通明。胡宗宪端坐上首，郑泌昌与按察使何茂才分列左右。海瑞一步踏入厅中，将两卷浸了雨气的文书重重拍在公案上。“胡部堂、郑藩台、何臬台，今日当堂把淳安十八天余粮实簿与按察司手谕摊开——《大明律》明言故决河防者斩，你们今日谁敢签字认账？”',
        '郑泌昌瞥见那纸手谕上并未盖布政使司大印，心头暗松一口气，当即冷笑出声：“海瑞，你倒把这巡抚衙门当成刑部大堂了？按察司调人原是防春汛修河工，怎到你嘴里成了决堤？眼下五十万匹丝绸还差三十五万匹，耽误了国用，你这七品知县担得起吗？”',
        '“行了，泌昌！”胡宗宪一掌按在案头实簿上，声色俱厉，“修河工哪有挑亥时三更扛铁镐去的？”他抬眼看向海瑞，神色稍缓，心底却暗自庆幸这硬骨头把话捅破在明面上，反倒替自己按住了这两个混账。“海知县，实簿本督收下了。淳安断粮是真，织造局的丝绸死单也是真；但决堤淹田绝非国策，本督没点头，谁也不准动分水堤一锹土！”',
        '一旁的何茂才脸色骤变，手谕既已暴露，今晚硬挖只怕落人口实。他强压住心头急火，猛地起身反咬一口：“部堂息怒，下官岂敢擅决河防！可郑藩台说得在理，京里催丝绸催得急，海瑞倒先拿本假实簿来煽动民心！你一个知县公然阻挠改稻为桑，莫不是暗通倭寇，想逼得浙江官吏全去顶罪？”',
        '花厅里剑拔弩张，另一头的浙江布政使司后堂却静得只剩茶壶沸水的轻响。江南织造局总管太监杨金水捏着一只白瓷茶盏，慢慢吹去浮沫，对刚刚赶回、满眼赤红的何茂才轻声细语：“何大人，夜深了，坐下喝口茶吧。外头风声紧，五十万匹西洋死单可耽误不得。咱家只管凭织造局勘合收丝，护着宫里体面；底下怎么筹办……吕公公常嘱咐，外廷的事，自有诸公拿主意。”他垂下眼帘，唇角微不可察地牵动了一下，这莽夫眼里冒火，正好拿去当那把砍人的刀。',
        '雨势愈大，已是第二日子时。淳安县衙后堂与新安江分水堤之间，火把在雨幕中明灭不定。',
        '海瑞连夜赶回淳安，先在县衙见了悄然候在檐下的江南第一丝商沈一石。屋内未点多余烛火，海瑞直视着这位名动东南的皇商：“沈东家，我海瑞在淳安不收一文礼银，今夜只问你一句：郑泌昌逼你买灾田、出事还要拿你抄家顶罪，你暗柜里那本二十年官商分润底账，愿不愿交到公堂换条清白活路？”',
        '沈一石袖中指节骤然一僵。这七品知县竟连暗柜里的东西都猜到了！可杭州那帮吃人不吐骨头的主儿，岂是区区一个淳安知县扛得住的？他勉强挤出一丝苦笑，拱手低头：“海大人，这话可折煞小人了！小人不过是个被榨干的江南首富空壳，哪来什么底账？只是大人既守《大明律》，若真能护住我丝行老小一条活路，运河上的私家米船，明早便先靠岸解淳安的粮荒。”',
        '话虽留了半分余地，那本藏在暗处的二十年真账却已露出端倪。不多时，二人并肩走上分水堤，迎面撞见率领乡勇死守堤口的齐大柱。望着滚滚江水与满脸风霜的庄稼汉，沈一石长长吐出一口浊气，彻底看穿了杨金水与郑泌昌准备抄家灭口的冷酷算计。他索性摊开双手，对海瑞与齐大柱沉声道：“海大人，齐壮士，别把沈某当财神爷了。外头看着风光，里头早被织造局欠银掏成了空壳。上面逼着贱买灾田，可运河上的私家米船，沈某倒还能挪一挪……大人，您说这账怎么算？”',
        '话音未落，下游雨幕中骤然传来铁镐磕碰碎石的闷响，数十道黑影正借着夜色摸上新安江分水堤。',
        '一边是藩臬二司与京城严党的雷霆震怒，一边是淳安、建德十万亩即将化作泽国的春稻。海瑞站在泥泞的堤顶，任凭冷雨打透青布官袍，没有半瞬迟疑。他骤然举起胡宗宪赐下的令箭，厉声喝道：“督抚亲兵听令！即刻封守分水堤，凡持械掘堤者，不论何衙差役，一概当场拿下！”',
        '火把轰然亮起，映照得江面一片赤红。督抚亲兵与淳安乡勇齐齐扑上，不过一炷香工夫，那群扛着铁镐的按察司兵丁便尽数被按倒在泥水里。海瑞俯身，从领头差官怀中抽出一张沾满雨渍的残笺——正是何茂才连夜签发的掘堤手谕。',
        '新安江大堤安然无恙，十万亩春稻保住了生机。海瑞将那张湿冷的残笺缓缓收入袖中，望向杭州城的方向。雨幕深处，沈一石暗藏的真账与平价米船正欲破浪而出，可西苑的目光、五十万匹丝绸的死期、前线告急的军饷，才刚刚顺着这漫长寒夜，缓缓收紧绞索。',
      ],
    },
    {
      numberLabel: '第二回',
      title: '私札压堤暗账惊堂　铁笔封册银粮解围',
      wordCount: 1710,
      paragraphs: [
        '第三日辰时，雨仍未歇。钱塘江上的阴云压得极低，连带着杭州城里的风声，也顺着湿漉漉的青石板来回倒卷。',
        '官仓里的余粮一日少似一日，运河码头的灯火却亮了整整一夜。沈家丝行的十几艘平价米船泊在浑浊的浪涛里，舱板紧闭，一粒米也不肯卸。岸上，几十名身披蓑衣的淳安乡勇横着竹竿与木叉，死死挡在栈桥口。',
        '这股僵局，是布政使郑泌昌亲手点起来的。改稻为桑滞缓，掘堤的事又走了风声，郑泌昌急红了眼，干脆在杭城衙署里亮出了一封严府催办私札，扬言谁再敢拖延买田、不签改桑文契，便按抗旨阻挠国策参劾。话音刚落，沈家丝行与运河码头便顺势锁了舱门，放话出去：不见淳安、建德两县百姓画押，绝不开仓放粮。',
        '杭城官场一时风声鹤唳，谭纶顾不得换下沾泥的官靴，连夜急趋总督抚台衙门与胡宗宪商议。可不等抚台定计，按察使何茂才已先动了刀兵。',
        '第五日午后，运河码头的雨幕里忽地涌来一队巡防营兵丁，铁甲擦着雨箭哗哗作响。何茂才不顾胡宗宪先前劝阻，亲自带人直逼淳安水次。他站在高阶廊檐下，冷眼睨着岸边浑身湿透的齐大柱，指节在官袍宽袖里攥得发白。分水堤上的人手全折进了胡宗宪手里，海瑞那个疯子又攥着他的手谕死咬不放，而沈一石这吃里扒外的贱商竟敢在这节骨眼上动摇，简直是不想活了！既然捂不住，索性把水搅浑。',
        '“哼，好大的胆子！”何茂才拂袖喝了一声，声音像湿冷的铁片刮过水面，“齐大柱，你一个淳安稻农，前夜纠集乡勇阻挠分水堤河工，今日又在码头私接来路不明的米船——本院掌一省按察使司刑名，倒要问问你，是不是暗中聚众通倭？”',
        '“通倭”二字落地，码头边顿时死寂，只剩江水拍打船帮的闷响。巡防营的腰刀齐刷刷拔出半寸，寒光映着乡勇们发青的脸。',
        '就在这千钧一发之际，一顶青呢官轿破雨而来，停在淳安县衙与分水堤交界的空坪上。胡宗宪步下轿来，身后跟着面色阴沉的郑泌昌，以及一身洗得发白青袍的海瑞。',
        '齐大柱见了来人，猛地扔掉手里竹竿，噗通一声跪在泥水里，嗓音沙哑却字字砸在砖石上：“胡部堂，海青天！新安江分水堤保住了，沈家的米船大伙儿都瞧见了。只要平价官粮按月发到手，保住两县乡亲口粮、绝不贱卖祖田，按契约试种桑树，我齐大柱带老乡勇头一个画押！”',
        '郑泌昌冷笑一声，从袖中抽出一纸盖着严府印记的私札，正要拿国策与五十万匹丝绸的死期压人，胡宗宪却缓缓上前一步，抬手虚按了一下。这位东南总督眼底布满血丝，袖底的手微微一沉。他心里明镜似的：郑泌昌啊郑泌昌，沈家暗账都快捂不住了，你还拿小阁老的私札压我。可前线抗倭将士的军饷还捏在京城手里，他撕不得这张脸，却也绝不能让淳安百姓断了口粮、生出民变。',
        '胡宗宪沉声一叹，语调平缓却重若千钧：“泌昌兄，私札先收起来吧。外头掘堤与暗账的风声正紧，此刻硬逼改桑激出民变，西苑问责下来谁担得起？海知县也且退一步，外省平价漕粮未到前，淳安只论以粮换桑，莫误了东南抗倭大局。”',
        '申时将至，淳安县衙二堂内炭盆将熄，茶水早已凉透。',
        '沈一石被请上了堂，面对满堂朱紫，这位江南首富只垂着眼，良久发出一声极轻的长叹。随着他袖口一滑，一本封皮泛黄、边角磨毛的册子稳稳落在公案之上。',
        '那本秘账里，一笔笔生丝加价的猫腻、织造局与严党上下分润的银数，墨迹淋漓，无一遗漏。',
        '案旁，郑泌昌端着茶盏的手猛地一抖，冷茶泼湿了补服前襟；一旁的织造局总管杨金水更是脸色骤变，原本半眯的凤眼倏地睁圆，额角渗出一层细密的冷汗。',
        '堂内落针可闻。海瑞站在案前，目光扫过那本足以掀起朝野巨震的账册。若此刻将它径直捅破，严党分润的黑幕固然大白于天下，可京城震怒之下，东南抗倭军饷势必立断，郑泌昌与杨金水更会毫不犹豫地推出沈一石顶罪，借机拖延赈粮，淳安十万生灵仍要活活饿死在秋收之前。',
        '风穿过窗棂，吹得案头烛火剧烈摇曳。海瑞没有去看郑泌昌铁青的脸，也没有看杨金水袖中微颤的手，只提笔饱蘸朱砂，在两道白纸封条上落笔如铁，写下年月与“严州府淳安县知县海瑞谨封”十二个大字。',
        '“啪”的一声，惊堂木与官印先后落下。海瑞当众将沈家真账装入木匣，贴上封条，声音冷峻得不带一丝波澜：“此账关乎国赋民生，本县今日当众封存，暂交抚台与淳安县衙共鉴。只要织造局与布政使司三日内吐出截留的余银与官米，补足淳安丝农口粮、接济前线军需，这匣子上的封条，便暂且不动。”',
        '杨金水喉头干涩地滚了滚，背心已被冷汗浸透，哪还敢再提半句逼沈家强买稻田的话。当夜，一批原本被层层截留的织造余银与平价官米便紧急调拨启运，一路奔向淳安官仓，一路直发抗倭前线。',
        '雨夜里，运河码头的米船终于掀开了舱板，白花花的稻米映亮了百姓含泪的眼。可县衙后堂的孤灯下，海瑞望着案上那只贴着朱砂封条的木匣，眉心却未曾舒展半分。',
        '账虽封住了，何茂才撤出码头时那道淬毒似的眼神却仍留在暗处；而杭州城外，几匹换乘不歇的快马早已冲入雨幕，正载着江南的惊雷，昼夜兼程奔向京师西苑。',
      ],
    },
  ],
};
