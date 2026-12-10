export interface TrajectoryPreview {
  title: string;
  tag: string;
  color: string;
  desc: string;
}

export interface QuickReplyChip {
  label: string;
  tone: 'probe' | 'pressure' | 'ally';
  template: string;
}

export interface DefaultRoleOption {
  id: string;
  mode: 'role' | 'god';
  npcId?: string;
  roleName: string;
  title: string;
  oneLiner: string;
  goalSummary: string;
  accentColor: string;
}

export interface WorldviewPillars {
  setting: string;
  spark: string;
  stakes: string;
}

export interface ScenarioGuide {
  id: string;
  hookOneLiner: string;
  conflictParties: string;
  howItUnfolds: string;
  trajectories: TrajectoryPreview[];
  firstMoveTip: string;
  worldviewPillars?: WorldviewPillars;
  actHints?: string[];
  quickReplies?: QuickReplyChip[];
  defaultRoles?: DefaultRoleOption[];
}

export const SCENARIO_GUIDES: Record<string, ScenarioGuide> = {
  ming_silk_reform: {
    id: 'ming_silk_reform',
    hookOneLiner: '嘉靖四十年春，五十万匹西洋丝绸死单压顶，藩臬密谋夜掘新安江分水堤——七日之内，用真银真粮守住大明东南。',
    conflictParties: '扛着抗倭军饷的浙直总督胡宗宪 vs 强推改稻为桑的杨金水与郑何藩臬 vs 死守《大明律》的淳安知县海瑞，沈一石与淳安百姓夹缝求生。',
    howItUnfolds: '八位核心人物横跨巡抚衙门、布政使司、织造局、淳安分水堤与沈家丝行；每一幕都在改写丝绸、余粮、军饷与西苑警觉四条硬账本。',
    trajectories: [
      {
        title: '以粮换桑 · 东南暂安',
        tag: '反事实破局',
        color: '#4BA39B',
        desc: '截住毁堤密令、借邻省平价官粮平抑浙西粮荒，既稳百姓口粮又不误五十万匹丝绸与抗倭大局。',
      },
      {
        title: '密疏直奏 · 严党震动',
        tag: '清流掀桌',
        color: '#D4A359',
        desc: '查获分水堤手谕与沈家二八分润暗账，经裕王与清流通政司直呈西苑，掀开浙江官商贪腐黑幕。',
      },
      {
        title: '堤毁民变 · 东南危殆',
        tag: '史实滑坡',
        color: '#E05A47',
        desc: '放任夜掘分水堤或强压拔稻，严州断炊激起民变、抗倭后院起火，各方互相推诿拿知县与皇商顶罪。',
      },
    ],
    firstMoveTip: '先找台州知府「谭纶」或淳安知县「海瑞」核实新安江分水堤夜半异动，再盘问「沈一石」查清低价买田背后谁拿大头！',
    worldviewPillars: {
      setting: '嘉靖四十年（1561年）春，大明国库亏空、东南抗倭欠饷如山。五十万匹西洋丝绸死单悬于浙江头顶，七日之内定东南安危。',
      spark: '浙西春荒无粮，布政使郑泌昌、按察使何茂才密谋夜掘新安江分水堤「以改兼赈」贱买民田；淳安七品知县海瑞死守堤坝寸步不让。',
      stakes: '银粮守恒、君父不可议、明代题本揭帖与司礼监双轨制衡——谁都无法凭空变出粮食，每一步退让或掀桌都牵动四条硬账本。',
    },
    actHints: [
      '先找「谭纶」或「海瑞」摸清新安江分水堤动静，再找「沈一石」探明丝绸欠口与分润暗账，莫在没摸清底牌前打草惊蛇。',
      '新安江分水堤随时可能决口！试试切到「🔥 多人对质」把胡宗宪、杨金水、郑泌昌或海瑞拉到同堂，把「银粮真账」摊在公案上。',
      '中盘盯紧上方「📜 制度硬账本」：若浙西官仓余粮跌破警戒线，务必借邻省平价粮或出招护堤，否则严州立时断炊生变。',
      '终局题本上呈西苑前两幕定乾坤：走「以粮换桑」稳住东南，还是凭铁证密疏直撼严党，果断落子定大明反事实结局！',
    ],
    quickReplies: [
      {
        label: '核对银粮真账',
        tone: 'probe',
        template: '{name}，五十万匹丝绸与浙西春荒口粮都是硬账，你把心里那本真账亮出来吧。',
      },
      {
        label: '以东南大局结盟',
        tone: 'ally',
        template: '{name}，倭寇还在沿海虎视眈眈，若浙江内乱谁都保不住乌纱，不如联手稳住粮价与河堤。',
      },
      {
        label: '亮律法与密札施压',
        tone: 'pressure',
        template: '{name}，新安江分水堤若出半分差池，题本与揭帖直达通政司和西苑，这干系你担得起吗？',
      },
    ],
    defaultRoles: [
      {
        id: 'role_ming_huzongxian',
        mode: 'role',
        npcId: 'npc_huzongxian',
        roleName: '胡宗宪',
        title: '浙直总督兼浙江巡抚 · 兵部左侍郎',
        oneLiner: '东南抗倭欠饷如山，严党与织造局又拿五十万匹丝绸死单逼宫——你既不能毁堤逼反百姓，又不能断了前线军饷。',
        goalSummary: '截住毁堤密令、借邻省平价粮稳住浙西，以粮换桑保东南不乱',
        accentColor: '#C87D55',
      },
      {
        id: 'role_ming_hairui',
        mode: 'role',
        npcId: 'npc_hairui',
        roleName: '海瑞',
        title: '严州府淳安县知县 · 正七品铁骨',
        oneLiner: '一介七品知县孤身直面藩臬大员与织造太监：手捧《大明律》与百姓口粮账，宁丢乌纱绝不许官府淹田兼并。',
        goalSummary: '查实毁堤手谕与沈家分润暗账，借清流与直奏密疏撬动贪腐大局',
        accentColor: '#4BA39B',
      },
      {
        id: 'role_ming_yangjinshui',
        mode: 'role',
        npcId: 'npc_yangjinshui',
        roleName: '杨金水',
        title: '江南织造局总管太监 · 司礼监系',
        oneLiner: '替宫里盯着五十万匹西洋丝绸死单与西苑体面——外官想借淹田发财你不管，但绝不许任何人把脏水泼进司礼监！',
        goalSummary: '凑齐五十万匹丝绸完差并稳住西苑警觉，关键时刻内外切割保局',
        accentColor: '#9B7FD6',
      },
      {
        id: 'role_ming_god',
        mode: 'god',
        roleName: '历史导演',
        title: '上帝视角 · 执掌嘉靖四十年风云',
        oneLiner: '俯瞰内廷司礼监、严党藩臬、抗倭督抚、清流知县与淳安百姓的硬账本博弈，亲手验证大明历史反事实。',
        goalSummary: '拨动丝绸、余粮、军饷与西苑警觉，推演截然不同的大明东南终局',
        accentColor: '#D4A359',
      },
    ],
  },

  palace_tea: {
    id: 'palace_tea',
    hookOneLiner: '皇后寿宴前夜，敬给萧贵妃的碧螺春里查出半钱鹤顶砂，小宫女袖中抖落半枚碎耳坠——三日定生死。',
    conflictParties: '中宫皇后沈昭华 vs 借题发难的萧贵妃 vs 暗中换药复仇的林采女，太医与苏公公待价而沽。',
    howItUnfolds: '六人困在凤仪宫、御药房与冷宫之间互相试探、密谈交易、反咬嫁祸；每一幕都会甩出新证物与新流言。',
    trajectories: [
      {
        title: '碎玉昭雪 · 凤印稳坐',
        tag: '翻盘路线',
        color: '#4BA39B',
        desc: '拼齐碎耳坠与太医脉案，拆穿苦肉计并保住小桃，把真凶钉死在御前。',
      },
      {
        title: '借刀除敌 · 后宫易主',
        tag: '权谋路线',
        color: '#D4A359',
        desc: '顺水推舟借毒茶反咬宿敌，拉拢苏公公递话御前，一夜改写六宫位分。',
      },
      {
        title: '流言焚宫 · 两败俱伤',
        tag: '玉石俱焚',
        color: '#E05A47',
        desc: '毒案闹到皇帝震怒，真假供词齐飞，涉事众人接连被打入冷宫。',
      },
    ],
    firstMoveTip: '先找「周济川」套出毒量真相，或直接敲打抖个不停的「小桃」，一语就能撬动整座凤仪宫！',
    worldviewPillars: {
      setting: '中宫寿宴前夜，凤仪宫四门落锁。六人困在同一局生死棋里，三日之内必有人倒在御前。',
      spark: '敬给萧令仪的碧螺春查出半钱鹤顶砂，端茶宫女小桃袖中滚落半枚碎耳坠，人人皆有嫌疑。',
      stakes: '周济川攥着御药房誊录簿，苏连海候着往御前递话；真证物、假供词与帝心向背皆可做局。',
    },
    actHints: [
      '先找周济川问清毒量真伪，或直接敲打慌神的小桃——谁先松口，谁背后的人就先露破绽。',
      '试试拉沈昭华、萧令仪或林晚晴当面对质，把「碎耳坠」抛到桌面上看谁先变脸。',
      '中盘风暴将起，盯紧御前大总管苏连海的站队——他递给皇帝的那句话能一锤定音。',
      '终局前两幕决定生死：自证昭雪、借刀易主，还是拉宿敌共赴冷宫，果断亮出最后底牌。',
    ],
    quickReplies: [
      {
        label: '试探口风',
        tone: 'probe',
        template: '{name}，昨夜御药房到底动过谁的茶盏，你心里真没数？',
      },
      {
        label: '暗中结盟',
        tone: 'ally',
        template: '{name}，眼下各扫门前雪只会被人逐个吞了，不如我们联手。',
      },
      {
        label: '直接施压',
        tone: 'pressure',
        template: '{name}，别装糊涂了，我手里已有把柄，现在说实话还能保命。',
      },
    ],
    defaultRoles: [
      {
        id: 'role_palace_newcomer',
        mode: 'role',
        npcId: 'npc_newcomer',
        roleName: '林晚晴',
        title: '复仇秀女 · 林采女',
        oneLiner: '茶是你亲手换的，只为替当年冤死的姐姐讨回血债。',
        goalSummary: '藏住碎耳坠痕迹，让皇后与贵妃自相残杀。',
        accentColor: '#4BA39B',
      },
      {
        id: 'role_palace_empress',
        mode: 'role',
        npcId: 'npc_empress',
        roleName: '沈昭华',
        title: '中宫皇后',
        oneLiner: '毒不是你下的，但若不先发制人，废后诏书明早就会落下来。',
        goalSummary: '查清御药房内鬼，守住凤印或顺势扳倒萧贵妃。',
        accentColor: '#D4A359',
      },
      {
        id: 'role_palace_god',
        mode: 'god',
        roleName: '幕后导演',
        title: '上帝视角 · 搅动深宫',
        oneLiner: '不站任何阵营，随时放风、打剧情牌、亲手看六人斗到翻天。',
        goalSummary: '随心左右凤仪宫风向，解锁隐藏深宫大结局。',
        accentColor: '#C94A4A',
      },
    ],
  },

  celebrity_scandal: {
    id: 'celebrity_scandal',
    hookOneLiner: '凌晨 00:15，四千万顶流顾言被甩出 18 秒“深夜密会＋阴阳合同”录音，距高奢官宣只剩 48 小时！',
    conflictParties: '铁血经纪人程岚连夜公关灭火 vs 手握完整录屏的前女友林初夏 vs 坐等开价的狗仔老K，粉头与金主虎视眈眈。',
    howItUnfolds: '八幕热搜攻防里，撤热搜、买黑料、粉丝回踩与金主解约环环相扣，一句话就能让热搜词条彻底反转。',
    trajectories: [
      {
        title: '体面止损 · 绝地反转',
        tag: '公关奇迹',
        color: '#4BA39B',
        desc: '趁下集实锤落地前公开致歉并补齐账目，用真诚按住品牌解约与大粉回踩。',
      },
      {
        title: '全网实锤 · 彻底塌房',
        tag: '爆雷路线',
        color: '#E05A47',
        desc: '强行捂嘴反咬前女友，激怒林初夏与老K连放完整录屏，百万粉头当场倒戈。',
      },
      {
        title: '暗箱封口 · 利益分赃',
        tag: '暗黑博弈',
        color: '#D4A359',
        desc: '高价买断狗仔下集大料并拿助理顶锅，表面保住高奢代言，暗里埋下更大定时炸弹。',
      },
    ],
    firstMoveTip: '先找狗仔「王克」探底价，或直接和前女友「林初夏」正面谈判——热搜每晚一幕都在涨价！',
    worldviewPillars: {
      setting: '凌晨热搜榜首瞬间爆紫，四千万粉顶流工作室警铃大作——距高奢全球官宣仅剩 48 小时。',
      spark: '18 秒「深夜密会＋阴阳合同」匿名录音空降第一，真假未辩却已把金主与百万粉圈拖入火海。',
      stakes: '林初夏握着未剪辑录屏，王克坐等加价放续集，陆明轩悬着解约函，大粉头周糖随时倒戈。',
    },
    actHints: [
      '先找狗仔王克探明他手里还压着什么续集，再逼顾言把真实底线交干净，别替他蒙眼背锅。',
      '切到「多人对质」把顾言、林初夏和陆明轩拉进同一间房，逼三方把真条件摊上台面。',
      '热搜反扑期盯紧粉头周糖与金主陆明轩的耐心——强行捂嘴只会连环爆雷，关键拍板要果断止损。',
      '最后两幕定输赢：趁终局前锁定体面致歉、反杀狗仔，或亲手撕开黑幕，看谁笑到热搜散场。',
    ],
    quickReplies: [
      {
        label: '套真料',
        tone: 'probe',
        template: '{name}，那段 18 秒录音背后还有没放出来的原件吧？给我交个底。',
      },
      {
        label: '开价谈条件',
        tone: 'ally',
        template: '{name}，热搜这把火谁都讨不到好，开个实在价码，咱们把这事翻篇。',
      },
      {
        label: '直接摊牌',
        tone: 'pressure',
        template: '{name}，别跟我打公关太极了，再不给准话，下一波实锤直接挂热搜。',
      },
    ],
    defaultRoles: [
      {
        id: 'role_scandal_agent',
        mode: 'role',
        npcId: 'npc_agent',
        roleName: '程岚',
        title: '铁血公关操盘手 · 经纪人',
        oneLiner: '48 小时内不把热搜压下去，违约金能让整个工作室一夜清零。',
        goalSummary: '稳住高奢品牌与大粉头，封住狗仔与前女友的嘴。',
        accentColor: '#E05A47',
      },
      {
        id: 'role_scandal_ex',
        mode: 'role',
        npcId: 'npc_ex',
        roleName: '林初夏',
        title: '手握实锤前女友',
        oneLiner: '你手里握着未剪辑完整录屏，不要封口费，只要他当着全网说一句真话。',
        goalSummary: '戳破公关洗白套路，把真相送上热搜第一。',
        accentColor: '#4BA39B',
      },
      {
        id: 'role_scandal_god',
        mode: 'god',
        roleName: '吃瓜总导演',
        title: '上帝视角 · 热搜操盘',
        oneLiner: '站在热搜榜外拱火或救场，看娱乐圈 48 小时如何天翻地覆。',
        goalSummary: '自由投喂猛料与剧情牌，导演最炸裂的热搜结局。',
        accentColor: '#D4A359',
      },
    ],
  },

  chibi_eve: {
    id: 'chibi_eve',
    hookOneLiner: '建安十三年深秋，曹操陈兵江北，柴桑议事厅战降难决——真正的暗战已在水寨与驿馆打响。',
    conflictParties: '主战将帅（孙权、周瑜、黄盖）vs 主降元老（张昭、陆绩）vs 客卿奇谋（鲁肃、诸葛亮、庞统）与曹营暗桩。',
    howItUnfolds: '吴郡粮船迟疑、蒋干夜访反间、蔡中暗鸽与黄盖备船交织推进；一步走错，历史就会彻底偏离火烧赤壁。',
    trajectories: [
      {
        title: '东风破曹 · 火烧赤壁',
        tag: '历史正轨',
        color: '#D15B47',
        desc: '稳住吴郡粮船、借蒋干蔡中反间北岸、送庞统献连环，借东南大风定三分天下。',
      },
      {
        title: '反间泄密 · 江东请降',
        tag: '异史分叉',
        color: '#8B7FD6',
        desc: '苦肉计提前败露、孙刘反目，张昭率群臣请降令天下提前归曹。',
      },
      {
        title: '江东背盟 · 孤守江南',
        tag: '暗黑史线',
        color: '#D4A359',
        desc: '周瑜提前扣留诸葛亮独掌战局，虽险守一时，却陷入两面受敌的漫长消耗。',
      },
    ],
    firstMoveTip: '先找「周瑜」或「诸葛亮」试探彼此底牌，再对「孙权」递出一句关键建言，撬动赤壁走向！',
    worldviewPillars: {
      setting: '建安十三年深秋，曹操挟荆州之威陈兵江北，柴桑战降未决，三日将定天下是否提前归曹。',
      spark: '曹军劝降檄文送抵江东，元老张昭率士族力主请降，周瑜与诸葛亮各怀奇谋却彼此提防。',
      stakes: '吴郡粮船迟疑未发、蒋干夜访反间、蔡中暗通北岸、黄盖苦肉待发——走漏一分风声满盘皆输。',
    },
    actHints: [
      '先去江东驿馆或大寨找周瑜、诸葛亮探清底牌，顺手摸清鲁肃与张昭在孙权面前的分量。',
      '盯紧过江说客蒋干与伪降细作蔡中——把周瑜与黄盖拉到一处碰头，谨防苦肉反间计泄密。',
      '中盘吴郡粮船与孙刘互信齐亮红灯，主动约陆绩与士族当面议事，别让猜忌提前拆散联军。',
      '决战临近，核实庞统连环计与江风军情，亲手点燃赤壁东风，或改写江东归属开启异史。',
    ],
    quickReplies: [
      {
        label: '探听虚实',
        tone: 'probe',
        template: '{name}，江北曹军号称八十万，你今日在厅上说的究竟几分是真？',
      },
      {
        label: '密谋联手',
        tone: 'ally',
        template: '{name}，此刻战降未决，若你我暗中通气，大事未必不能反败为胜。',
      },
      {
        label: '当面逼宫',
        tone: 'pressure',
        template: '{name}，军情如火，别再左右推诿，你今日究竟站战还是站降？',
      },
    ],
    defaultRoles: [
      {
        id: 'role_zhouyu',
        mode: 'role',
        npcId: 'npc_zhouyu',
        roleName: '周瑜',
        title: '江东大都督',
        oneLiner: '既要压住朝堂降派，又要借刀用诸葛亮、设反间火烧北岸。',
        goalSummary: '力主抗曹、守住苦肉计机密，亲手点燃赤壁东风。',
        accentColor: '#E08E45',
      },
      {
        id: 'role_zhugeliang',
        mode: 'role',
        npcId: 'npc_zhugeliang',
        roleName: '诸葛亮',
        title: '左将军军师 · 卧龙',
        oneLiner: '孤身过江舌战群儒，稍有不慎便会成为江东换和的筹码。',
        goalSummary: '促成孙刘铁盟，防备周瑜忌惮，借江东之火破曹。',
        accentColor: '#56B3A8',
      },
      {
        id: 'role_god',
        mode: 'god',
        roleName: '幕后导演',
        title: '上帝视角 · 改写三国',
        oneLiner: '置身建安十三年的长江风浪之上，亲手推演赤壁的无数种可能。',
        goalSummary: '自由调遣风向与锦囊，见证正史或异史分叉。',
        accentColor: '#D4A359',
      },
    ],
  },

  changan_grain: {
    id: 'changan_grain',
    hookOneLiner: '贞观晚秋长安西市，驿卒传出“漕运受阻”风声，豪商沈万贯连夜扫货抬价，米价半日翻倍！',
    conflictParties: '京兆府尹裴清晏暗设反杀局 vs 囤米豪商沈万贯 vs 心虚贪墨的孙仓曹，说书人与御史各怀鬼胎。',
    howItUnfolds: '抢粮挤兑、米商加杠杆、常平仓开阖环环相扣；放粮救市还是铁腕限价，一念之间决定西市稳乱。',
    trajectories: [
      {
        title: '太仓开闸 · 诱敌平市',
        tag: '荒政典范',
        color: '#4BA39B',
        desc: '核实水文捷报、联手粮商开仓平粜并拿下仓鼠小吏，西市米价一夜回稳。',
      },
      {
        title: '强令限价 · 黑市民变',
        tag: '政策反噬',
        color: '#E05A47',
        desc: '一纸死限价令逼得米铺集体闭门，百工铁匠击鼓包围西市。',
      },
      {
        title: '御史亮牌 · 官商洗牌',
        tag: '铁腕肃贪',
        color: '#D4A359',
        desc: '查实常平仓陈米换新密账当面拿人，震慑奸商重塑京兆公信力。',
      },
    ],
    firstMoveTip: '先找「裴清晏」或「林素衣」摸清真粮库存，别轻易信醉月茶肆里半真半假的传言！',
    worldviewPillars: {
      setting: '贞观晚秋长安西市，百工云集、钱庄密布。三日粮荒风波，牵动京兆百万人家烟火。',
      spark: '南门驿卒陈快马传出“漕运受阻”风声，豪商沈万贯连夜扫货抬价，西市米价半日翻倍。',
      stakes: '常平仓虎符在裴清晏掌中，孙仓曹藏着陈米密账，林素衣硬扛挤兑，铁匠赵大锤随时带人围市。',
    },
    actHints: [
      '先找驿卒陈快马或青禾东家林素衣核对真水文与真库存，别被醉月茶肆柳三寸的段子带偏。',
      '追查孙仓曹的常平仓密账，或拉裴清晏、沈万贯与御史狄铁面当面对质，戳破囤粮高杠杆虚火。',
      '中盘百工坊恐慌飙升，决定开仓平粜还是铁腕限价——一纸死令逼闭米铺只会引爆黑市民变。',
      '终局前联手西域商队阿史那·铁勒与御史合围奸商，砸穿囤米盘，重塑长安西市公信力。',
    ],
    quickReplies: [
      {
        label: '打听底牌',
        tone: 'probe',
        template: '{name}，西市米价半日翻倍，这波风声到底是谁先放出来的？',
      },
      {
        label: '商议联手',
        tone: 'ally',
        template: '{name}，囤米这盘棋一旦失控谁都得陪葬，不如你我合伙稳住市面。',
      },
      {
        label: '亮牌施压',
        tone: 'pressure',
        template: '{name}，常平仓的底账快捂不住了，现在开口还能留条退路。',
      },
    ],
    defaultRoles: [
      {
        id: 'role_magistrate',
        mode: 'role',
        npcId: 'npc_magistrate',
        roleName: '裴清晏',
        title: '京兆府尹',
        oneLiner: '既要平抑西市粮价，又得揪出常平仓里通商的硕鼠。',
        goalSummary: '稳住百姓预期，设局砸穿豪商囤粮盘。',
        accentColor: '#4BA39B',
      },
      {
        id: 'role_good_merchant',
        mode: 'role',
        npcId: 'npc_good_merchant',
        roleName: '林素衣',
        title: '青禾粮庄女东家',
        oneLiner: '同行都在借机发国难财，你守着良心平价售粮，随时可能被挤兑破产。',
        goalSummary: '联手官府与商队撑过挤兑，掀翻沈万贯的垄断。',
        accentColor: '#76B59C',
      },
      {
        id: 'role_god',
        mode: 'god',
        roleName: '幕后导演',
        title: '上帝视角 · 盛唐粮战',
        oneLiner: '俯瞰贞观西市十二众生相，看一纸政令如何引爆金融蝴蝶效应。',
        goalSummary: '自由投放荒政或谣言，对比不同经济结局。',
        accentColor: '#D4A359',
      },
    ],
  },

  layoff_eve: {
    id: 'layoff_eve',
    hookOneLiner: '百亿 AI 独角兽茶水间惊现“30%瘦身名单”残页，距期权行权只剩最后 36 小时！',
    conflictParties: '战略 VP 沈致远想强推裁员 vs 握着机房密钥的架构师陆燃 vs 夹缝中的 HRBP 苏婉，猎头与记者蹲守大堂。',
    howItUnfolds: '机房、茶水间与总裁办暗流涌动，流言不断裂变；是体面谈判软着陆，还是代码锁死冲上热搜？',
    trajectories: [
      {
        title: '理性软着陆 · 体面新契约',
        tag: '和解路线',
        color: '#4BA39B',
        desc: '逼高管公开真实方案与 N+3 期权保障，化干戈为玉帛。',
      },
      {
        title: '机房兵变 · 热搜爆雷',
        tag: '失控路线',
        color: '#E05A47',
        desc: '放任猜忌或爆料给记者，引爆全员停工、集群宕机与全网热搜。',
      },
      {
        title: '暗中分化 · 猎头掏空',
        tag: '高压博弈',
        color: '#D4A359',
        desc: '高压封口保住表面秩序，核心研发却连夜被竞品打包挖走。',
      },
    ],
    firstMoveTip: '先找「苏婉」探听真名单下落，或直接和「陆燃」交底，决定这 36 小时的胜负手！',
    worldviewPillars: {
      setting: '估值百亿的 AI 独角兽距期权行权只剩最后 36 小时，整座星云大厦在诡异沉默中暗流沸腾。',
      spark: '茶水间公用打印机惊现半页“30% 组织瘦身名单”，高管避而不谈，内网与脉脉瞬间炸锅。',
      stakes: '陆燃握着生产机房最高密钥，苏婉锁着真名单，陈野号召停工，猎头顾明轩与记者江晚照蹲守大堂。',
    },
    actHints: [
      '先找 HRBP 苏婉摸清真名单下落，再去研发工位稳住陆燃与 CTO 林深，别让流言提前引爆停工。',
      '把沈致远、陆燃和苏婉拉到一起多人摊牌，逼高管把补偿方案与行权底线明明白白摆上桌。',
      '中盘猎头顾明轩与记者江晚照开始收网——透明协商软着陆，还是留证掀桌，关键时刻切忌犹豫。',
      '行权窗口临近，守住许默的机房安全线与研发人心，亲手拍板体面新契约或全网热搜爆雷。',
    ],
    quickReplies: [
      {
        label: '套话摸底',
        tone: 'probe',
        template: '{name}，茶水间那份 30% 名单到底是真的还是高层放烟雾弹？',
      },
      {
        label: '私下结盟',
        tone: 'ally',
        template: '{name}，各自单打独斗只能任人宰割，咱们把消息互通，先保住核心人。',
      },
      {
        label: '直接摊牌',
        tone: 'pressure',
        template: '{name}，距离行权只剩 36 小时，别拿话术糊弄我，给句实在话。',
      },
    ],
    defaultRoles: [
      {
        id: 'role_tech_lead',
        mode: 'role',
        npcId: 'npc_tech_lead',
        roleName: '陆燃',
        title: '首席基础架构师',
        oneLiner: '你手握生产机房最高密钥，兄弟们的期权和尊严全压在你一念之间。',
        goalSummary: '查清裁员黑幕，为团队争取体面方案或掀翻牌桌。',
        accentColor: '#4BA39B',
      },
      {
        id: 'role_hrbp',
        mode: 'role',
        npcId: 'npc_hrbp',
        roleName: '苏婉',
        title: '高级 HRBP',
        oneLiner: '保险柜里锁着真正名单，高管催你动手，同事把你当救命稻草。',
        goalSummary: '在夹缝中促成透明协商，避免公司与员工玉石俱焚。',
        accentColor: '#D98C6C',
      },
      {
        id: 'role_god',
        mode: 'god',
        roleName: '幕后导演',
        title: '上帝视角 · 职场风暴',
        oneLiner: '暗中拨弄流言、猎头与爆料节奏，围观 36 小时裁员大戏。',
        goalSummary: '随心测试透明协商 vs 强硬封口的平行结局。',
        accentColor: '#D4A359',
      },
    ],
  },

  frost_ring: {
    id: 'frost_ring',
    hookOneLiner: '零下 60℃ 极夜封锁庇护所 72 小时，供氧跌破 68%，矿工撞破了议会私藏的 C 区秘密粮库！',
    conflictParties: '铁腕总督秦寒山藏粮防延期 vs 怒火冲天的工团领袖雷震 vs 护着儿童氧气的白芷医师，黑市与先知趁乱煽火。',
    howItUnfolds: '每过一幕供氧与信心都在下跌，公开秘库赌人心还是铁腕戒严稳秩序，将决定全舱生死。',
    trajectories: [
      {
        title: '阳光启封 · 共渡极夜',
        tag: '互助奇迹',
        color: '#4BA39B',
        desc: '三方公开清点秘库、组建破冰队架通电波，全舱熬到破冰车队抵达。',
      },
      {
        title: '铁腕宵禁 · 沉默存续',
        tag: '高压稳态',
        color: '#D4A359',
        desc: '治安队强封食堂与反应堆保住库存，却彻底冻死了人心。',
      },
      {
        title: '矿工暴动 · 穹顶失序',
        tag: '生存崩盘',
        color: '#E05A47',
        desc: '滤芯失窃谣言叠加暴风雪，工团强冲 C 区导致反应堆停机。',
      },
    ],
    firstMoveTip: '先找「白芷」稳住伤员与民心，或直接找「秦寒山」摊牌 C 区钥匙去向！',
    worldviewPillars: {
      setting: '零下 60℃ 极夜风暴封锁地表 72 小时，地下穹顶供氧跌破 68%，距破冰车队抵达还有三天。',
      spark: '维修工撞破议会私藏的 C 区秘密粮库，受冻挨饿的底层矿工瞬间炸锅，信任防线全面撕裂。',
      stakes: '秦寒山紧锁秘库防风暴延期，雷震握着反应堆热源，白芷死守病房供氧，黑市阿九趁乱抬价。',
    },
    actHints: [
      '先找总工陈工或医师白芷摸清供氧与滤芯家底，再去议会大厅逼问总督秦寒山为何隐瞒秘库。',
      '把秦寒山、雷震与白芷拉上同一张谈判桌——让矿工亲眼看见真实账本，才能按住强冲 C 区的怒火。',
      '中盘严寒叠加布道者莫沉的恐慌传言，借广播员夏岚公开实情，盯防黑市阿九倒卖氧气滤芯。',
      '极夜最后关头，协调斥候陆远行与工团保住反应堆热源，带全舱熬到破冰车队信号接通。',
    ],
    quickReplies: [
      {
        label: '探听内情',
        tone: 'probe',
        template: '{name}，C 区秘库到底还藏了多少口粮和滤芯，你老实说吧。',
      },
      {
        label: '联手保命',
        tone: 'ally',
        template: '{name}，极夜还有 72 小时，再内耗全舱都得冻死，我们搭把手稳住局面。',
      },
      {
        label: '当面质问',
        tone: 'pressure',
        template: '{name}，外面的人快撑不住了，你还要瞒到反应堆停机才肯开口吗？',
      },
    ],
    defaultRoles: [
      {
        id: 'role_doctor',
        mode: 'role',
        npcId: 'npc_doctor',
        roleName: '白芷',
        title: '首席医师',
        oneLiner: '病房氧气只够撑一夜，你必须把总督和矿工拉回同一张谈判桌。',
        goalSummary: '保住儿童病房供氧，推动公开分配熬过极夜。',
        accentColor: '#4BA39B',
      },
      {
        id: 'role_miner_boss',
        mode: 'role',
        npcId: 'npc_miner_boss',
        roleName: '雷震',
        title: '反应堆工团领袖',
        oneLiner: '兄弟们在底层拼命保热，上面的人却藏着满仓口粮——这口气咽得下吗？',
        goalSummary: '砸开特权黑箱，但别让反应堆在暴动中熄火。',
        accentColor: '#E05A47',
      },
      {
        id: 'role_god',
        mode: 'god',
        roleName: '幕后导演',
        title: '上帝视角 · 极夜考题',
        oneLiner: '冷眼俯瞰零下 60℃ 的人性实验，看秩序与信任谁先崩塌。',
        goalSummary: '操控暴风雪与关键危机，解锁极夜多重结局。',
        accentColor: '#D4A359',
      },
    ],
  },

  echo_valley: {
    id: 'echo_valley',
    hookOneLiner: '海湾小镇公投前 48 小时：卖掉老渔港建 AI 超算？一段真假难辨的“排污录音”瞬间引爆全镇对撕！',
    conflictParties: '急缺财政的镇长温明哲 vs 死守渔港的海伯 vs 资本说客维克多，调查记者林知微硬刚流量播客阿K。',
    howItUnfolds: '谣言在广场与直播间病毒式裂变，核查真相还是借势带节奏，将彻底改写全镇投票。',
    trajectories: [
      {
        title: '渔港共管 · 生态红利',
        tag: '双赢破局',
        color: '#4BA39B',
        desc: '拆穿假录音并逼财团签署零排分红协议，保住大海也迎来新机。',
      },
      {
        title: '流量狂欢 · 谣言撕裂',
        tag: '舆论熔断',
        color: '#E05A47',
        desc: '换脸视频与阴谋论刷屏广场，邻里反目、听证会彻底失控。',
      },
      {
        title: '资本撤离 · 脆弱僵局',
        tag: '僵持结局',
        color: '#D4A359',
        desc: '各方互不相让拖走投资，渔港保住了却陷入漫长衰退。',
      },
    ],
    firstMoveTip: '先找「林知微」核对录音破绽，或直接敲打流量播客「阿K」看谁先露马脚！',
    worldviewPillars: {
      setting: '海湾小镇距全民公投仅剩 48 小时：卖掉百年老渔港换 AI 超算财政，还是死守三代人的海？',
      spark: '一段模糊“财团排污录音”与“工会偷税帖”同时刷屏广场，真假未辩，邻里已撕成水火两派。',
      stakes: '镇长温明哲急需救命财政，海伯誓死护港，维克多手握撤资权，调查记者林知微硬刚播客阿K。',
    },
    actHints: [
      '先去灯塔咖啡馆或报社找林知微、苏博士核对录音破绽，分清哪条猛料是资本或播客剪辑出来的。',
      '拉海伯、温明哲与财团副总裁维克多三方当面对质，把零排承诺与渔港分红白纸黑字拍在桌上。',
      '中盘播客阿K借剪辑谣言把听证会搅成骂战，果断公开核查实证，阻止流量把全镇彻底撕裂。',
      '公投落槌前稳住小镇秩序与摇摆选民，促成渔港共管双赢，或直面资本撤离后的现实考验。',
    ],
    quickReplies: [
      {
        label: '追问真相',
        tone: 'probe',
        template: '{name}，那段排污录音到底谁剪的？你手里是不是有原始记录？',
      },
      {
        label: '拉拢合作',
        tone: 'ally',
        template: '{name}，小镇不能被流量撕成两半，咱们先把事实摆清再谈公投。',
      },
      {
        label: '正面硬刚',
        tone: 'pressure',
        template: '{name}，公投就剩 48 小时，别再带节奏了，敢不敢当众对质？',
      },
    ],
    defaultRoles: [
      {
        id: 'role_journalist',
        mode: 'role',
        npcId: 'npc_journalist',
        roleName: '林知微',
        title: '回声日报调查记者',
        oneLiner: '假录音半小时刷屏全镇，你只剩 48 小时把真相拍在所有人脸上。',
        goalSummary: '搜集实证拆穿阴谋论，阻止小镇被流量吞噬。',
        accentColor: '#8B7FD6',
      },
      {
        id: 'role_mayor',
        mode: 'role',
        npcId: 'npc_mayor',
        roleName: '温明哲',
        title: '回声谷镇长',
        oneLiner: '一边是快发不出工资的镇财政，一边是半生老友死守的老渔港。',
        goalSummary: '稳住公投秩序，逼财团让步达成生态共赢。',
        accentColor: '#5B9BD5',
      },
      {
        id: 'role_god',
        mode: 'god',
        roleName: '幕后导演',
        title: '上帝视角 · 舆论风暴',
        oneLiner: '拨动真相核查与流量传播的旋钮，亲眼看谣言如何改写公投。',
        goalSummary: '自由试验辟谣与拱火，对照小镇平行命运。',
        accentColor: '#D4A359',
      },
    ],
  },
};

export function getScenarioGuide(scenarioId: string, worldTitle: string, premise?: string): ScenarioGuide {
  if (SCENARIO_GUIDES[scenarioId]) {
    return SCENARIO_GUIDES[scenarioId];
  }
  return {
    id: scenarioId,
    hookOneLiner: premise || `你亲手锻造的剧本《${worldTitle}》已开场，各方势力正在等待第一颗火星！`,
    conflictParties: '系统已根据你的种子自动生成多方阵营、隐藏秘密与人物恩怨。',
    howItUnfolds: '角色会带着各自私心在地图里移动、密谈、传谣并爆发当面对峙，每一幕都将由你改写走向。',
    trajectories: [
      {
        title: '透明协商 · 共识破局',
        tag: '和解结局',
        color: '#4BA39B',
        desc: '查清真相、拉拢关键盟友，在危机失控前促成新平衡。',
      },
      {
        title: '流言海啸 · 信任崩塌',
        tag: '失控结局',
        color: '#E05A47',
        desc: '放任谣言发酵或抛出猛料炸弹，看猜忌引爆连锁雪崩。',
      },
      {
        title: '平行对照 · 命运分叉',
        tag: '多世界线',
        color: '#D4A359',
        desc: '在关键节点分裂平行世界线，把两个相反选择的结局并排对照。',
      },
    ],
    firstMoveTip: '先找任意角色聊一句，或直接按下方「推进第 1 幕」看变故如何发生！',
    worldviewPillars: {
      setting: `你亲手锻造的原创舞台《${worldTitle}》已亮灯，多方势力正带着各自算盘进场落座。`,
      spark: premise
        ? premise.length > 56
          ? `${premise.slice(0, 55)}…`
          : premise
        : `第一道裂痕已在《${worldTitle}》中悄然炸开，表面平静撑不过今晚。`,
      stakes: '每人心里都藏着未说出口的私心与软肋——拉拢盟友、撕开谎言，局势就会朝你的方向倾倒。',
    },
    actHints: [
      '先点选 1–2 位关键角色私聊套话，摸清谁在隐瞒真相、谁能被你拉入同一阵营。',
      '切到「多人对质」把互相猜忌的对手拉进同一间房，看现场化学反应如何瞬间炸开。',
      '遇上关键危机抉择或搜到铁证时果断亮牌——你的每一次拍板都会滚出后续连锁变故。',
      '终局将近，按住失控指标或顺势推向你最想看的震撼结局，完结后还能一键复盘与分叉对照。',
    ],
    quickReplies: [
      {
        label: '试探口风',
        tone: 'probe',
        template: '{name}，眼下这摊局背后真正起意的人是谁，你给我透个底。',
      },
      {
        label: '拉拢结盟',
        tone: 'ally',
        template: '{name}，光靠单打独斗谁都撑不过今晚，不如我们暂时联手。',
      },
      {
        label: '直接施压',
        tone: 'pressure',
        template: '{name}，别再兜圈子了，现在把实话说出来，对我们都好。',
      },
    ],
    defaultRoles: [
      {
        id: 'role_god',
        mode: 'god',
        roleName: '幕后导演',
        title: '上帝视角 · 执掌剧本',
        oneLiner: '随时找人对话、放风出招，亲手把你的原创世界推向高潮。',
        goalSummary: '随心导演剧情走向，解锁专属大结局。',
        accentColor: '#D4A359',
      },
    ],
  };
}
