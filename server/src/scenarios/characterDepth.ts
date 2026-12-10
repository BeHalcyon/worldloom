import type { NpcBond, WorldState } from '@worldloom/shared';

export interface CharacterDepthProfile {
  personalStory: string;
  vulnerability: string;
  bonds: NpcBond[];
}

export const SCENARIO_PLAYER_ROLES: Record<string, string> = {
  ming_silk_reform: '浙江察院密访书吏',
  palace_tea: '凤仪宫密探女官',
  celebrity_scandal: '公关危机操盘顾问',
  layoff_eve: '外聘风控顾问',
  frost_ring: '穹顶巡检员',
  echo_valley: '返乡特约记者',
  changan_grain: '长安过客书生',
  chibi_eve: '江东记室参军',
};

/**
 * Handcrafted human backstories, soft spots, and named dramatic webs for all 60 characters
 * across all 5 scenarios (including the new historical Red Cliffs scenario).
 */
export const CHARACTER_DEPTH_MAP: Record<string, CharacterDepthProfile> = {
  // ===== 1. 裁员前夜：星云大厦 36 小时 (12人) =====
  npc_vp: {
    personalStory: '十年前在上一家独角兽亲眼见过老板心软不肯裁员、最后全员欠薪破产。自那以后，他把一切人情都锁进了现金流表格里。',
    vulnerability: '最怕别人说他“只懂算账不懂造物”，也害怕如果这轮融资崩掉，自己十年攒下的职业声望一夜归零。',
    bonds: [
      { targetId: 'npc_cto', relationTag: '裂痕搭档', sentiment: 'complex', story: '创业初期曾睡在同一间地下室写商业计划书，如今却在“救估值”和“保研发”上彻底分道扬镳。' },
      { targetId: 'npc_hrbp', relationTag: '单线执行人', sentiment: 'complex', story: '把最脏的约谈名单交给苏婉去扛，却并不知道她暗中留了后手。' },
      { targetId: 'npc_pr_dir', relationTag: '灭火同盟', sentiment: 'ally', story: '只有唐镜敢在关起门后直指他方案里的公关定时炸弹。' },
    ],
  },
  npc_cto: {
    personalStory: '三年前亲手招进来的十几个核心工程师，如今还把“林哥”挂在嘴边。昨晚在办公室独自抽完半包烟，草拟了高管自降四成薪水的折中方案。',
    vulnerability: '最受不了手下兄弟在离职面谈里红着眼眶问他：“林哥，你事先是不是早就知道？”',
    bonds: [
      { targetId: 'npc_vp', relationTag: '理念反目', sentiment: 'rival', story: '嘴上还叫沈致远一声老搭档，心里却已经做好了在董事会上摊牌的准备。' },
      { targetId: 'npc_tech_lead', relationTag: '过命师徒', sentiment: 'ally', story: '陆燃的推理引擎架构有一半是两人通宵在白板上画出来的，他绝不肯拿陆燃的期权祭天。' },
      { targetId: 'npc_intern', relationTag: '惜才前辈', sentiment: 'ally', story: '在周报里见过林小满写得极干净的评测脚本，心里早就默许要留她转正。' },
    ],
  },
  npc_tech_lead: {
    personalStory: '连熬八个月把推理延迟压低了六成，连妻子产检都错过了两次。离期权归属只差十一天，茶水间却飘出一页把他标红的裁员草稿。',
    vulnerability: '嘴上满不在乎地说“大不了换家厂”，其实最怕对不起家里等他兑现期权还房贷的妻子。',
    bonds: [
      { targetId: 'npc_cto', relationTag: '亦师亦友', sentiment: 'ally', story: '全楼里他只还信林深一个人，只要林深点头兜底，他愿意把集群稳到最后一刻。' },
      { targetId: 'npc_union_fe', relationTag: '天台战友', sentiment: 'ally', story: '两人在天台吹风聊过三次，彼此都明白单枪匹马进玻璃房只会任人拿捏。' },
      { targetId: 'npc_headhunter', relationTag: '危险诱惑', sentiment: 'complex', story: '顾明轩递来的双倍薪资包就躺在微信里，他还没点接受，但手指已经悬在屏幕上了。' },
    ],
  },
  npc_hrbp: {
    personalStory: '进星云四年，亲手办过全楼一半人的入职和婚礼贺礼。如今桌上压着那份加密约谈名单，名字里还有上个月刚请她喝喜酒的老同事。',
    vulnerability: '夹在老板的考核和旧同事的眼神之间夜夜失眠，最怕有人当众骂她是“资本的冷血传话筒”。',
    bonds: [
      { targetId: 'npc_vp', relationTag: '上下级博弈', sentiment: 'complex', story: '不敢当面顶撞沈致远，只能借法务仲裁风险悄悄替员工多抠出一档补偿。' },
      { targetId: 'npc_dba', relationTag: '无声默契', sentiment: 'ally', story: '许默今早路过玻璃房时多看了她一眼，她心里隐约知道后台导出记录瞒不住这个老实人。' },
      { targetId: 'npc_intern', relationTag: '不忍相告', sentiment: 'ally', story: '每次看见林小满抱着电脑小跑过去，她都狠不下心把名字写进缩减栏里。' },
    ],
  },
  npc_gossip_pm: {
    personalStory: '做边缘业务线两年，项目始终不温不火，早习惯了靠茶水间的耳目灵通刷存在感。今天一早顺手从打印机里抽出的那张纸，让她第一次觉得手心发烫。',
    vulnerability: '表面爱凑热闹，其实比谁都慌——边缘线一旦开刀，她自己就是第一批上名单的人。',
    bonds: [
      { targetId: 'npc_union_fe', relationTag: '一拍即合', sentiment: 'ally', story: '她负责打听三楼的蛛丝马迹，陈屿负责把零散风声写进匿名互助文档。' },
      { targetId: 'npc_reporter', relationTag: '匿名线人', sentiment: 'complex', story: '大堂里江晚照请她喝过两杯拿铁，她一边怕泄密担责，一边又管不住想爆料的嘴。' },
      { targetId: 'npc_pr_dir', relationTag: '猫鼠游戏', sentiment: 'rival', story: '唐镜的眼神一扫过来，她就下意识把手机屏幕扣在桌面上。' },
    ],
  },
  npc_union_fe: {
    personalStory: '两年前在上一家大厂被 HR 软磨硬泡劝退，只拿了最低赔偿，憋了一肚子闷气。这次看见打印机残页，他半小时就搭起了全员匿名互助文档。',
    vulnerability: '骨子里重义气，但也怕闹到最后真把公司整垮，连累那些只想安稳拿补偿的普通同事。',
    bonds: [
      { targetId: 'npc_tech_lead', relationTag: '攻守同盟', sentiment: 'ally', story: '只要陆燃把核心运维筹码攥紧，高管就不敢轻举妄动。' },
      { targetId: 'npc_vp', relationTag: '正面死敌', sentiment: 'rival', story: '他最看不得沈致远在全员信里把裁员包装成“向社会输送人才”。' },
      { targetId: 'npc_intern', relationTag: '护短大哥', sentiment: 'ally', story: '把校招生权益和劳动法条款特地置顶在文档第一页，就是怕小满这种新人吃闷亏。' },
    ],
  },
  npc_dba: {
    personalStory: '话极少，常年守在机房和审计终端前。今早四点十七分那条反常的 HR 批量导出日志弹出来时，他盯着屏幕坐了二十分钟，最后还是把日志截屏拷进了加密 U 盘。',
    vulnerability: '极度遵守职业保密规范，怕一旦泄密吃官司；可真让他装作没看见，良心又过不去。',
    bonds: [
      { targetId: 'npc_tech_lead', relationTag: '机房老搭档', sentiment: 'ally', story: '两人一起扛过三次深夜线上故障，他手里这份日志只敢先给陆燃看一眼。' },
      { targetId: 'npc_hrbp', relationTag: '暗中体谅', sentiment: 'complex', story: '知道导出账号背后是顶层授意，并不想连累平时待人和气的苏婉。' },
      { targetId: 'npc_vp', relationTag: '无声对抗', sentiment: 'rival', story: '越是顶层急着删痕迹，他越把备份锁得严严实实。' },
    ],
  },
  npc_intern: {
    personalStory: '刚从外地来这座城市，攒了半年奖学金才付清公司旁边隔断间的押一付三。明天就是转正答辩，昨晚还在工位上改到凌晨两点。',
    vulnerability: '别人输掉的是半年年终奖，她如果转正黄了，连秋招补录窗口和下个月房租都会一起塌掉。',
    bonds: [
      { targetId: 'npc_cto', relationTag: '仰望的导师', sentiment: 'ally', story: '林深曾在代码评审里夸过她的实验严谨，那是她这半年撑下去的最大底气。' },
      { targetId: 'npc_union_fe', relationTag: '暖心前辈', sentiment: 'ally', story: '陈屿在茶水间塞给她一盒热牛奶，小声叮嘱她别被 HR 几句话吓得自己签离职。' },
      { targetId: 'npc_algo_eng', relationTag: '冷淡同组', sentiment: 'complex', story: '想问韩景川借点答辩建议，对方却只顾着低头回猎头消息，让她心里发凉。' },
    ],
  },
  npc_algo_eng: {
    personalStory: '履历漂亮、论文拿得出手，从来不信“公司是家”那套温情话术。手头已经握着两家大厂的口头录用意向，正在冷静盘算什么时候抽身最体面。',
    vulnerability: '看似刀枪不入，其实也很在意自己的名声——不想落个“趁公司出事背后捅刀”的话柄。',
    bonds: [
      { targetId: 'npc_headhunter', relationTag: '私下议价', sentiment: 'complex', story: '和顾明轩在大堂咖啡吧密谈过两次，彼此心照不宣，全按真金白银谈条件。' },
      { targetId: 'npc_tech_lead', relationTag: '路线分歧', sentiment: 'complex', story: '敬重陆燃的手艺，但觉得跟资本硬碰硬实在不划算。' },
      { targetId: 'npc_cto', relationTag: '旧日知遇', sentiment: 'complex', story: '林深当年亲手把他招进星云，这份知遇之恩是他还没立刻递辞呈的唯一理由。' },
    ],
  },
  npc_headhunter: {
    personalStory: '在科技圈摸爬滚打十年，最懂什么时候人心最松动。听说星云出了裁员风声，他一早就拎着两杯精品手冲坐在了一楼咖啡吧，像嗅到血腥味的鲨鱼。',
    vulnerability: '最怕自己的小动作被公关部抓现行——一旦坐实故意散布“CTO 出走”谣言，他在圈里的口碑就砸了。',
    bonds: [
      { targetId: 'npc_algo_eng', relationTag: '头号猎物', sentiment: 'ally', story: '只要把韩景川和陆燃打包挖去竞品，这一单的佣金就够他今年提前收工。' },
      { targetId: 'npc_pr_dir', relationTag: '死对头', sentiment: 'rival', story: '唐镜已经让保安盯紧了他，只要抓到他造谣的实据就能直接把他请出大门。' },
      { targetId: 'npc_reporter', relationTag: '互相递刀', sentiment: 'complex', story: '乐得看江晚照把星云的负面捅大，楼里越乱，他开出的薪资包就越香。' },
    ],
  },
  npc_reporter: {
    personalStory: '入行七年，写过太多资本造神的通稿，早看腻了发布会上的精致 PPT。今天在大堂坐了两小时，她只想要一份双信源交叉印证的真东西。',
    vulnerability: '极度爱惜自己的职业羽毛——宁可晚发两小时丢掉首发，也绝不愿因为一条假料被公关反告造谣。',
    bonds: [
      { targetId: 'npc_pr_dir', relationTag: '棋逢对手', sentiment: 'rival', story: '两人交手过三次，唐镜每次都能精准掐住她的发稿软肋，但这一次她嗅到了更大的裂缝。' },
      { targetId: 'npc_gossip_pm', relationTag: '一线信源', sentiment: 'ally', story: '周可可手里的打印机残页是线索起点，她还需要第二份后台铁证来锁死稿件。' },
      { targetId: 'npc_union_fe', relationTag: '价值共鸣', sentiment: 'ally', story: '她真心欣赏陈屿站出来替普通员工算清补偿账的骨气。' },
    ],
  },
  npc_pr_dir: {
    personalStory: '替三家互联网巨头扛过暴雷夜，早就练出一副波澜不惊的表情。可看着今天手机里不断刷新的匿名帖，她也明白：如果顶层不肯让利，再漂亮的公关稿也堵不住悠悠众口。',
    vulnerability: '最怕老板刚答应给她授权安抚员工，转头又背着她下狠手，把她的信誉一起烧成灰。',
    bonds: [
      { targetId: 'npc_vp', relationTag: '直言谏臣', sentiment: 'ally', story: '反复劝沈致远拿出真诚的 N+2 过渡方案，否则热搜一爆，融资照样黄。' },
      { targetId: 'npc_reporter', relationTag: '攻防博弈', sentiment: 'rival', story: '只要在今晚八点前稳住楼内员工，江晚照就凑不齐发稿的双信源。' },
      { targetId: 'npc_headhunter', relationTag: '重点盯防', sentiment: 'rival', story: '已经查到“CTO 套现离场”的鬼话就是从顾明轩的微信群里放出来的。' },
    ],
  },

  // ===== 2. 霜环七号：极夜庇护所 (12人) =====
  npc_governor: {
    personalStory: '三年前带队撤入地下穹顶时，曾因心软多放了半个月口粮，结果差点在寒潮尾声全员饿死。从那以后，他甘愿背着冷血暴君的骂名，也要把七天保底火种死死锁在 C 区。',
    vulnerability: '夜深人静时也会盯着墙上冻死者的名录发呆——他最怕的不是被推翻，而是自己死守的火种最后真成了多余的笑话。',
    bonds: [
      { targetId: 'npc_miner_boss', relationTag: '硬骨头宿敌', sentiment: 'rival', story: '敬重老雷在炉膛边卖命十二年的硬气，却绝不能容忍矿工冲开 C 区把保底口粮一抢而空。' },
      { targetId: 'npc_sec_cap', relationTag: '倚重防线', sentiment: 'complex', story: '把 C 区铁门交给霍刚守着，却没留意霍刚的亲妹妹正躺在缺滤芯的医疗站里。' },
      { targetId: 'npc_doctor', relationTag: '道德拉扯', sentiment: 'complex', story: '白芷每次冲进议事厅替病床上的孩子要滤芯，都是他最难开口拒绝的时刻。' },
    ],
  },
  npc_doctor: {
    personalStory: '连续值班三十个小时，白大褂袖口还沾着冰霜和碘伏味。看着监护仪上血氧一点点往下掉的孩子，她心里只有一个念头：如果活下去要靠丢下弱者，这穹顶守住了又有什么意思。',
    vulnerability: '极度疲惫，一旦病床上任何一个孩子因为缺滤芯出事，她那根一直绷着的理智弦就会彻底断掉。',
    bonds: [
      { targetId: 'npc_mother', relationTag: '生死托付', sentiment: 'ally', story: '林素心的八岁女儿就在她三号病床上，她发过誓一定陪孩子熬到破冰车队进门。' },
      { targetId: 'npc_sec_cap', relationTag: '暗中同盟', sentiment: 'ally', story: '霍刚的妹妹也是她的病人，这位铁面队长私下里不知替她挡过多少难缠的巡查。' },
      { targetId: 'npc_governor', relationTag: '温柔抗争', sentiment: 'complex', story: '懂得秦寒山肩上的重担，但绝不肯在救命滤芯这件事上让步半寸。' },
    ],
  },
  npc_miner_boss: {
    personalStory: '在六十度炉膛边铲霜十二年，浑身上下都是烫疤和冻疮。昨天修管道路过 C 区门缝，亲眼瞥见成箱罐头和崭新滤芯，回来再看弟兄们碗里的稀汤，火气一下子撞上了脑门。',
    vulnerability: '粗豪重情义，最听不得弟兄骂他“拿了议会好处变软骨头”，也最怕冲动闹大了真把反应堆砸出事。',
    bonds: [
      { targetId: 'npc_governor', relationTag: '铁腕对峙', sentiment: 'rival', story: '不怕秦寒山枪毙自己，就怕议会拿战时保密当遮羞布，背地里搞特权吃独食。' },
      { targetId: 'npc_reactor_eng', relationTag: '老友劝架', sentiment: 'ally', story: '全穹顶只有陈工敢当面拍着他胸口吼“先把扳手放下，再闹主阀真炸了”。' },
      { targetId: 'npc_young_miner', relationTag: '护犊子', sentiment: 'ally', story: '阿拓血气方刚总想往铁门前冲，他嘴上骂这小子愣头青，心里生怕孩子吃治安队的枪子。' },
    ],
  },
  npc_reactor_eng: {
    personalStory: '守了这座地热反应堆八年，对每一根蒸汽管道的脾气比对自己老婆还熟。别人都在广场上吵谁对谁错，他只盯着气压表上快要爆红的结霜刻度直冒冷汗。',
    vulnerability: '技术人的执拗——谁吵架他都不管，但谁敢拿供氧主阀当谈判筹码，他就跟谁拼命。',
    bonds: [
      { targetId: 'npc_miner_boss', relationTag: '炉膛过命交情', sentiment: 'ally', story: '老雷是他最好的班组长，也是眼下最可能一怒之下把维修计划搅黄的人。' },
      { targetId: 'npc_scout', relationTag: '实干默契', sentiment: 'ally', story: '全穹顶最信得过陆远行，因为两人都只认实测读数，不信嘴皮子画饼。' },
      { targetId: 'npc_preacher', relationTag: '深恶痛绝', sentiment: 'rival', story: '最恨莫沉借末日鬼话蛊惑工人停工，那等于亲手拧死全舱人的氧气管。' },
    ],
  },
  npc_sec_cap: {
    personalStory: '旧军校出身，信奉“乱起来死得比冻死还快”，所以咬牙替总督守着 C 区铁门。可每次交班走过医疗站玻璃窗，看见亲妹妹戴着发黄的旧氧气面罩，他的手就会微微发抖。',
    vulnerability: '妹妹就是他的死穴。如果真查出 C 区藏的是高官私货而非救命火种，他会第一个调转枪口。',
    bonds: [
      { targetId: 'npc_doctor', relationTag: '欠人情', sentiment: 'ally', story: '白芷省下自己的配额给妹妹换过药，这份恩情他记在骨子里。' },
      { targetId: 'npc_governor', relationTag: '忠诚裂痕', sentiment: 'complex', story: '服从总督的铁腕命令，但心里越来越需要一个能说服自己的真相。' },
      { targetId: 'npc_smuggler', relationTag: '宿怨盯梢', sentiment: 'rival', story: '早知道阿九在水培舱暗管里倒腾滤芯发灾难财，只差人赃并获。' },
    ],
  },
  npc_smuggler: {
    personalStory: '灾难前在码头混江湖，进了穹顶也没改掉留后路的本事。水培槽底下的三组滤芯和止痛药，是他准备用来换顶级防寒服和出舱门票的救命本钱。',
    vulnerability: '嘴上满口生意经，其实最怕独自冻死在通道里，所以拼了命想攒够能买活命的硬通货。',
    bonds: [
      { targetId: 'npc_sec_cap', relationTag: '猫捉老鼠', sentiment: 'rival', story: '听见霍刚的靴子声就立刻收起笑脸装菜农，生怕暗管老窝被端。' },
      { targetId: 'npc_clerk', relationTag: '暗通款曲', sentiment: 'complex', story: '偶尔从周文渊嘴里买点库存风声，两人各取所需，谁也不信谁。' },
      { targetId: 'npc_mother', relationTag: '良心刺痛', sentiment: 'complex', story: '林素心昨天拿结婚戒指来求他换滤芯，连他这种老油条都罕见地犹豫了半晌。' },
    ],
  },
  npc_preacher: {
    personalStory: '三年前那场暴雪吞掉了他的妻儿，而当时议会为了保主干道提前封死了外环气闸。从那天起，他不再相信任何官方承诺，只信冰原会把所有伪善者一并吞没。',
    vulnerability: '看似冷酷煽动末日，内心其实一直困在三年前气闸关闭的那一声闷响里走不出来。',
    bonds: [
      { targetId: 'npc_governor', relationTag: '血海旧恨', sentiment: 'rival', story: '把当年封锁外环的旧账全算在秦寒山头上，誓要当众撕下总督的威信。' },
      { targetId: 'npc_anchor', relationTag: '舆论死敌', sentiment: 'rival', story: '只要夏岚还在广播里播报救援希望，他的末日布道就永远拿不下全舱人心。' },
      { targetId: 'npc_young_miner', relationTag: '精准蛊惑', sentiment: 'complex', story: '一眼看穿阿拓满腔怒火无处发泄，故意用只言片语往年轻人心里浇油。' },
    ],
  },
  npc_anchor: {
    personalStory: '声音温润坚定，是全穹顶几千人每晚入睡前唯一的安慰。可耳机里那段 38.4 兆赫的断续杂音，让她握着话筒的手心全是汗：说实话怕引发恐慌，撒谎又对不起大家的信任。',
    vulnerability: '最怕自己的声音变成议会哄骗众人的麻醉剂，一旦穿帮，全舱连最后一点希望都会碎掉。',
    bonds: [
      { targetId: 'npc_scout', relationTag: '生死频道', sentiment: 'ally', story: '陆远行每次冒死出舱，耳机里唯一连着的就是她的播音台。' },
      { targetId: 'npc_doctor', relationTag: '守望相助', sentiment: 'ally', story: '两人常在深夜换班时分享半杯热水，互相撑着不让自己先垮掉。' },
      { targetId: 'npc_preacher', relationTag: '争夺人心', sentiment: 'rival', story: '绝不能把麦克风让给莫沉的绝望呓语。' },
    ],
  },
  npc_scout: {
    personalStory: '极地科考老兵，话少腿硬。今早零下六十度出舱检修天线时，亲眼在东南雪原上看见一束极弱的橙色照明弹——那是破冰车队还在往前拱的铁证。',
    vulnerability: '手指早就冻得关节变形，却最烦屋里一群不出门的人把外面兄弟拼命换来的生机吵没了。',
    bonds: [
      { targetId: 'npc_anchor', relationTag: '唯一倾诉对象', sentiment: 'ally', story: '别人面前惜字如金，唯独肯在夏岚面前把雪原上看见的那束光细细讲清楚。' },
      { targetId: 'npc_reactor_eng', relationTag: '默契老哥们', sentiment: 'ally', story: '出舱要用的高能锂电池，只有陈工肯二话不说从检修室里批给他。' },
      { targetId: 'npc_preacher', relationTag: '深恶痛绝', sentiment: 'rival', story: '听见莫沉胡说地表早已无人生还，差点在气闸门口一拳挥上去。' },
    ],
  },
  npc_mother: {
    personalStory: '灾难前只是个普通小学美术老师，丈夫在建穹顶时出了事故，如今八岁的女儿躺在医疗站里。她兜里一直揣着女儿画的蜡笔太阳，那是她每天挺直腰杆的理由。',
    vulnerability: '什么大局、宪章她都不懂，只要谁能让女儿呼吸顺畅地活过明天，她就替谁说话；谁断了医院的氧，她就敢跟谁拼命。',
    bonds: [
      { targetId: 'npc_doctor', relationTag: '救命恩人', sentiment: 'ally', story: '白芷医师彻夜守着她女儿，全水培舱的居民都听她的号召护着医疗站。' },
      { targetId: 'npc_miner_boss', relationTag: '朴素共情', sentiment: 'ally', story: '老雷常把工团分到的热汤匀半碗给她送去医院，这份实在比十篇议会演说都管用。' },
      { targetId: 'npc_governor', relationTag: '满腹怨怼', sentiment: 'rival', story: '想不明白既然 C 区有新滤芯，为什么非要眼睁睁看着病床上的孩子硬扛。' },
    ],
  },
  npc_clerk: {
    personalStory: '干了十五年档案与库房审计，深谙乱世保命之道：永远留一份谁也不知道的副账。贴身内袋里那本 C 区真实物资清册，既是他的催命符，也是他的免死金牌。',
    vulnerability: '极其怕死也极怕背黑锅，风向往哪边吹，他心里的小算盘就往哪边拨。',
    bonds: [
      { targetId: 'npc_governor', relationTag: '战战兢兢', sentiment: 'complex', story: '表面对秦寒山唯唯诺诺，背地里早已算好如果议会倒台怎么交出账本换条活路。' },
      { targetId: 'npc_smuggler', relationTag: '隐秘交易', sentiment: 'complex', story: '曾借阿九的渠道给自己家换过几盒降压药，留下了一个不敢声张的把柄。' },
      { targetId: 'npc_miner_boss', relationTag: '心惊胆战', sentiment: 'rival', story: '每次看见老雷拎着扳手经过大厅，他后背都会渗出一层冷汗。' },
    ],
  },
  npc_young_miner: {
    personalStory: '二十二岁，父母走得早，在工团里把雷震当亲哥看。天天钻最窄最冷的结冰管道，手上冻得全是口子，一听说议会关起门吃牛肉罐头，血一下子就冲上了头顶。',
    vulnerability: '太想在老雷和工友面前证明自己是个敢打敢冲的硬汉，很容易被几句激将法推到最前面当枪使。',
    bonds: [
      { targetId: 'npc_miner_boss', relationTag: '唯命是从', sentiment: 'ally', story: '老雷一声令下他敢去撞铁门，也只有老雷能一巴掌把他从冲动边缘拍醒。' },
      { targetId: 'npc_preacher', relationTag: '暗受蛊惑', sentiment: 'complex', story: '被莫沉几句戳心的末世话搅得夜里睡不着，总觉得再忍下去大家都会活活冻死。' },
      { targetId: 'npc_sec_cap', relationTag: '针锋相对', sentiment: 'rival', story: '在 C 区走廊被霍刚拦过两次，憋着一口气要找回场子。' },
    ],
  },

  // ===== 3. 回声谷：选前谣言风暴 (12人) =====
  npc_mayor: {
    personalStory: '土生土长的回声谷人，五年前回来接手镇长时满腔抱负，却眼睁睁看着年轻人都去大城市打工，连中学实验室的预算都快发不出来。引进财团不是贪慕虚荣，是他眼下唯一看得到的救命稻草。',
    vulnerability: '最怕乡亲们指着他脊梁骨骂他“拿老渔港换回扣”，哪怕他个人账户干干净净。',
    bonds: [
      { targetId: 'npc_guild_chief', relationTag: '半生老友成对手', sentiment: 'complex', story: '小时候坐过海伯的渔船出海，如今两人在公投广场上却成了针锋相对的两面旗帜。' },
      { targetId: 'npc_lobbyist', relationTag: '如履薄冰的合作', sentiment: 'complex', story: '需要维克多的投资来填镇财政窟窿，却暗自提防这个西装客在环保条款里藏猫腻。' },
      { targetId: 'npc_principal', relationTag: '争取背书', sentiment: 'ally', story: '只要郑校长肯在公投前点个头，全镇一半摇摆家长就会站在他这边。' },
    ],
  },
  npc_guild_chief: {
    personalStory: '跑了四十年海，听浪声就能知道明天起不起风。他心里其实比谁都清楚老渔港正在慢慢变老，可财团展厅里那种居高临下的傲慢，让他咽不下这口气。',
    vulnerability: '嘴硬心软——只要对方真正给渔民留出平等共管的席位和尊严，他并不是不能坐下来谈。',
    bonds: [
      { targetId: 'npc_mayor', relationTag: '恨铁不成钢', sentiment: 'complex', story: '觉得温明哲为了政绩把祖宗留下的海湾卖太贱了，可心里又念着他爹当年在镇上的旧情。' },
      { targetId: 'npc_fisherman', relationTag: '护着晚辈', sentiment: 'ally', story: '阿海背着八十万船贷急红了眼，他得既替年轻人硬撑腰，又拉住别让他干蠢事。' },
      { targetId: 'npc_cafe_owner', relationTag: '老茶友', sentiment: 'ally', story: '全镇只有沈青禾递过来的一杯热茶，能让他把皱了半天的眉头松开几分。' },
    ],
  },
  npc_lobbyist: {
    personalStory: '在十座沿海小城推进过大型基建项目，早摸透了如何用就业数字打动摇摆选民。文件夹最底下压着的那页“局部温升 2℃”环评附页，是他这次最不想让人翻到的隐患。',
    vulnerability: '预算卡得死，总部绝不批额外的两千万闭式冷却改造款；一旦环评瑕疵被坐实，他整年的晋升就泡汤了。',
    bonds: [
      { targetId: 'npc_journalist', relationTag: '头号眼中钉', sentiment: 'rival', story: '林知微问的每一个问题都像手术刀，正好切在他最想含糊带过的环评页上。' },
      { targetId: 'npc_scientist', relationTag: '技术隐患', sentiment: 'rival', story: '苏博士手里的洋流模型比公关稿难缠十倍，他最怕这位女科学家公开发声。' },
      { targetId: 'npc_entrepreneur', relationTag: '顺水推舟', sentiment: 'ally', story: '陆承宇这种返乡创业青年是他最好的本地形象代言人。' },
    ],
  },
  npc_journalist: {
    personalStory: '曾在大都市做深度调查记者，因为不肯撤稿辞职回到家乡办起小小的《回声日报》。那段 18 秒“水源污染”录音她一拉频谱就看出剪辑断层，可财团的环评同样藏了鬼。',
    vulnerability: '同时拆穿两边意味着两头挨骂——支持派骂她替资本洗地，反对派骂她挑事拆台。',
    bonds: [
      { targetId: 'npc_podcaster', relationTag: '理念死敌', sentiment: 'rival', story: '痛恨阿K为了打赏流量把小镇邻里撕得你死我活，誓要扒掉那段假音频的皮。' },
      { targetId: 'npc_blogger', relationTag: '良心接应', sentiment: 'ally', story: '看出小葵每次举着镜头时眼神里的不安，一直在等这个女孩鼓起勇气交出母带。' },
      { targetId: 'npc_scientist', relationTag: '硬核搭档', sentiment: 'ally', story: '苏博士提供实测洋流数据，她负责把复杂真相写得让全镇老人都能看懂。' },
    ],
  },
  npc_podcaster: {
    personalStory: '三年前回镇上折腾自媒体一直不温不火，直到这场公投把直播间冲上三千人在线。他其实压根不在乎港口归谁，只在乎两派吵得越凶，后台打赏和带货抽成涨得越快。',
    vulnerability: '最怕关麦后那句“镇民真好骗”的原始录音流出去——那会让他一夜之间在全镇社死。',
    bonds: [
      { targetId: 'npc_blogger', relationTag: '塑料师徒', sentiment: 'complex', story: '拿实习工资使唤小葵通宵剪片，压根没察觉这个平时听话的大学生已经起了反心。' },
      { targetId: 'npc_journalist', relationTag: '针锋相对', sentiment: 'rival', story: '在直播间里反复阴阳林知微“拿了大财团的钱”，借机抢走所有关注度。' },
      { targetId: 'npc_sheriff', relationTag: '暗自心虚', sentiment: 'rival', story: '老高正在查半夜塞进电台的匿名 U 盘，让他每次路过警亭都绕着走。' },
    ],
  },
  npc_cafe_owner: {
    personalStory: '在灯塔街开了十五年咖啡馆，看着镇上两代人谈恋爱、吵架、和好。墙上贴满老渔港的照片，吧台永远给吵累了的人留着热茶——她只想公投结束后，街坊们还能笑着打招呼。',
    vulnerability: '最受不了看着昨天还互相借扳手的邻居，今天因为一条短视频就在广场上红眼对骂。',
    bonds: [
      { targetId: 'npc_guild_chief', relationTag: '老街坊', sentiment: 'ally', story: '海伯每次在码头憋了一肚子火，都会来她这儿喝杯黑咖啡顺顺气。' },
      { targetId: 'npc_sheriff', relationTag: '默契调解', sentiment: 'ally', story: '老高在外面压住火气，她把吵架的人拉进店里坐下喝茶，两人不知劝和过多少回。' },
      { targetId: 'npc_podcaster', relationTag: '不喜其人', sentiment: 'rival', story: '明确立过规矩：店里欢迎阿K喝咖啡，但不许架着直播镜头消费老街坊。' },
    ],
  },
  npc_entrepreneur: {
    personalStory: '在深圳拼了六年，带着全部积蓄回乡想把老码头改造成海湾科技艺术区。在他眼里，回声谷再不接住这波产业升级，十年后就真只剩空巢老人和生锈的铁船了。',
    vulnerability: '全部身家都押在了文旅配套合同上，如果周六公投流产，他不仅赔光积蓄，还得灰溜溜回大城市打工。',
    bonds: [
      { targetId: 'npc_lobbyist', relationTag: '利益同盟', sentiment: 'ally', story: '指望星耀财团落地后把海岸文旅运营权交给他来做。' },
      { targetId: 'npc_fisherman', relationTag: '发小隔阂', sentiment: 'complex', story: '和阿海是穿开裆裤长大的发小，如今一个谈产业升级、一个愁船贷月供，聊不到三句就崩。' },
      { targetId: 'npc_mayor', relationTag: '同路人', sentiment: 'ally', story: '真心觉得温镇长是全镇少数眼光看到十年后的人。' },
    ],
  },
  npc_fisherman: {
    personalStory: '前年咬牙向银行贷了八十万换了条新铁壳渔船，每个月十五号手机一响心跳就漏半拍。听人说冷却水会把鱼群赶跑，他整夜睡不着，只想讨个白纸黑字的生计兜底。',
    vulnerability: '并不是天生爱闹事，只是被八十万船贷压得喘不过气，生怕成了时代升级里没人管的代价。',
    bonds: [
      { targetId: 'npc_guild_chief', relationTag: '主心骨', sentiment: 'ally', story: '海伯是他最信得过的长辈，只要海伯点头，他才肯把横在码头的船开走。' },
      { targetId: 'npc_entrepreneur', relationTag: '渐行渐远', sentiment: 'complex', story: '气发小陆承宇在城里待久了，回来只会拿 PPT 画大饼，忘了海边人的苦。' },
      { targetId: 'npc_lobbyist', relationTag: '满腔戒备', sentiment: 'rival', story: '看维克多那张永远带着微笑的脸就来气，觉得对方压根没把渔民死活当回事。' },
    ],
  },
  npc_principal: {
    personalStory: '在回声中学教了三十年物理，全镇一半年轻人都是他的学生。学校那间破旧实验室确实急需财团承诺的经费，但海湾的饮水安全同样关系到孩子们的未来。',
    vulnerability: '知道自己在镇上极有分量，生怕草率表态误导了信任他的几百户家长。',
    bonds: [
      { targetId: 'npc_scientist', relationTag: '学术互信', sentiment: 'ally', story: '苏博士是他最信任的科学顾问，只要她确认闭式冷却可行，他立刻敢站出来定调。' },
      { targetId: 'npc_mayor', relationTag: '审慎支持', sentiment: 'complex', story: '理解温明哲的难处，但坚持必须先把环保铁条款写进正式合同。' },
      { targetId: 'npc_podcaster', relationTag: '摇头叹息', sentiment: 'rival', story: '痛心曾经教过的学生阿K，如今却靠煽动恐慌赚流量钱。' },
    ],
  },
  npc_sheriff: {
    personalStory: '在小镇当了二十年警长，谁家狗叫、谁家吵架他一听就知道。这次公投把平日和睦的街坊撕成两半，他不站任何一派，只死死盯住别出流血事件，顺带追查那个匿名 U 盘的来路。',
    vulnerability: '嘴上凶巴巴地喊“谁动手先过我这关”，其实最怕明天真要亲手给看着长大的镇上后生戴手铐。',
    bonds: [
      { targetId: 'npc_cafe_owner', relationTag: '老搭档', sentiment: 'ally', story: '遇到僵局就找沈青禾帮忙把两派人请进咖啡馆喝杯热茶消火。' },
      { targetId: 'npc_journalist', relationTag: '暗中配合', sentiment: 'ally', story: '虽不方便公开表态，但乐见林知微用实锤把幕后造谣的黑手揪出来。' },
      { targetId: 'npc_podcaster', relationTag: '重点盯防', sentiment: 'rival', story: '已经查到电台后巷监控拍下的模糊身影，正顺藤摸瓜。' },
    ],
  },
  npc_scientist: {
    personalStory: '海洋环境工程师，常年泡在监测站里测温盐曲线。她一眼看破反对派那套“鱼群三年绝迹”是纯瞎编，也同样鄙视财团为了省两千万工程款而隐瞒局部升温数据的精明。',
    vulnerability: '最烦两边同时歪曲科学数据给自己站台——只要把“闭式零排冷却”推上台面，技术上明明有双赢解。',
    bonds: [
      { targetId: 'npc_journalist', relationTag: '求真盟友', sentiment: 'ally', story: '把原始洋流温升模型全盘托付给林知微，盼着真相能盖过口水战。' },
      { targetId: 'npc_principal', relationTag: '理性知音', sentiment: 'ally', story: '只有郑校长肯静下心把她三十页的实测曲线一页页看完。' },
      { targetId: 'npc_lobbyist', relationTag: '拆穿伪装', sentiment: 'rival', story: '维克多最怕她走进听证会，因为她一张嘴就能戳破那份删改过的环评摘要。' },
    ],
  },
  npc_blogger: {
    personalStory: '放暑假回乡帮阿K剪短视频赚点学费，起初觉得只是好玩。直到昨晚在街角撞见从小疼她的邻居阿姨吓得整夜不敢喝自来水，看着硬盘里阿K关麦大笑的母带，她彻底坐不住了。',
    vulnerability: '只是个还没毕业的大学生，既怕交出母带被阿K报复扣钱，又实在受不了每天照镜子觉得自己是帮凶。',
    bonds: [
      { targetId: 'npc_podcaster', relationTag: '幻灭决裂', sentiment: 'rival', story: '曾把阿K当行业前辈崇拜，如今只觉得那副笑脸令人作呕。' },
      { targetId: 'npc_journalist', relationTag: '暗中求助', sentiment: 'ally', story: '悄悄记下了林知微编辑部的门牌号，正找机会把未剪辑母带送过去。' },
      { targetId: 'npc_cafe_owner', relationTag: '倾诉树洞', sentiment: 'ally', story: '在咖啡馆偷偷哭过一场，沈青禾轻轻拍着她肩膀说：“做让你明早睡得着觉的决定。”' },
    ],
  },

  // ===== 4. 长安米市：三日风波 (12人) =====
  npc_magistrate: {
    personalStory: '出身河东清流世家，年轻时曾在河南道亲历大旱，见惯了官府慌张下死限价令反倒逼出黑市的惨剧。此刻案上放着常平仓虎符，他故意忍住半日不动，是要等囤粮巨贾自己把银子全押进去。',
    vulnerability: '棋下得越险，越怕火候差了半刻——万一百工坊百姓撑不住先闹出抢米民变，哪怕斗赢了米商，他这顶乌纱也保不住。',
    bonds: [
      { targetId: 'npc_merchant_lord', relationTag: '官商死局', sentiment: 'rival', story: '表面与沈万贯拱手寒暄，心里早算准了要借这回秋雨拔掉西市这颗尾大不掉的毒瘤。' },
      { targetId: 'npc_good_merchant', relationTag: '暗通声气', sentiment: 'ally', story: '极赏识林素衣的商道风骨，暗中递过话：只要青禾咬牙撑住两日，京兆府定保她字号百年无忧。' },
      { targetId: 'npc_censor', relationTag: '彼此试探', sentiment: 'complex', story: '知道狄铁面微服在城里查常平仓旧账，既盼他拔除仓鼠，又怕他性子太急打草惊蛇。' },
    ],
  },
  npc_merchant_lord: {
    personalStory: '少年时在荒年逃难差点饿死在破庙，发誓这辈子绝不再把命交到别人手里。如今坐拥西市六成私仓，又从钱算盘处高息拆借三万贯押仓，这回赌赢了便富可敌国，赌输了便是万劫不复。',
    vulnerability: '看似笑眯眯稳坐钓鱼台，实则每过一个时辰都在背巨额利息，最怕常平官仓真有足粮突然开闸。',
    bonds: [
      { targetId: 'npc_good_merchant', relationTag: '同行死敌', sentiment: 'rival', story: '最恨林素衣坏了西市一起涨价的默契，明里暗里断她脚夫、散她缺货谣言。' },
      { targetId: 'npc_moneylender', relationTag: '危险债主', sentiment: 'complex', story: '靠钱算盘的三万贯银票撬动全坊米仓，心里却清楚这老狐狸随时会抽梯子。' },
      { targetId: 'npc_granary_clerk', relationTag: '暗线共犯', sentiment: 'complex', story: '手里握着孙仓曹当年以陈米换新米的密账字据，笃定官仓根本开不出足粮。' },
    ],
  },
  npc_good_merchant: {
    personalStory: '父亲临终前握着她的手，指着“青禾”牌匾嘱咐“米斗称的是良心”。如今同行联手抬价、还断了她的城内货源，账上存粮只够卖两日，她仍把原价限购的木牌稳稳挂在门前。',
    vulnerability: '强撑着端庄镇定，夜里对着见底的米囤也会眼眶发酸——若南门外胡商车队谈不拢，三代老字号就真要断在她手里。',
    bonds: [
      { targetId: 'npc_weaver', relationTag: '寒冬旧情', sentiment: 'ally', story: '前年寒冬曾赊给赵大锤三斗米救他病重的老母，铁匠记恩至今，扬言谁敢砸青禾招牌先过他铁锤。' },
      { targetId: 'npc_caravan', relationTag: '丝路旧识', sentiment: 'ally', story: '亡父生前救过阿史那商队落难的驼夫，这份旧情是她此刻请动两百车陇右麦粉的唯一底牌。' },
      { targetId: 'npc_merchant_lord', relationTag: '誓不妥协', sentiment: 'rival', story: '沈万贯三次派人开高价要吞并青禾铺面，都被她连人带契书轰出了门。' },
    ],
  },
  npc_storyteller: {
    personalStory: '科举三试不第，干脆在醉月茶肆摆起惊堂木，练就一张赛过十万兵的利嘴。嘴上笑称“谁给茶钱帮谁唱”，骨子里却总忍不住替里弄里吃不上饭的苦人多说半句公道话。',
    vulnerability: '爱听满堂喝彩，有时为了段子够精彩忍不住添油加醋，事后看到百姓真吓得去抢米，心里又隐隐不安。',
    bonds: [
      { targetId: 'npc_scholar', relationTag: '忘年文友', sentiment: 'ally', story: '极佩服顾长风挥毫贴榜的书生意气，常把太学生的新檄文编成顺口溜唱遍百坊。' },
      { targetId: 'npc_weaver', relationTag: '茶肆老熟客', sentiment: 'ally', story: '赵大锤每回打完铁来听书，他总偷偷让伙计多添半壶浓茶。' },
      { targetId: 'npc_moneylender', relationTag: '银钱往来', sentiment: 'complex', story: '收过钱算盘几两茶资放出“官仓空虚”的风声，事后却觉得这笔钱拿着烫手。' },
    ],
  },
  npc_weaver: {
    personalStory: '百工坊最实在的打铁汉子，家里老母卧病、三个娃正长身体。今早拎着半月汗水换来的铜钱去西市，竟然只换回三升掺砂糙米，回去看见老婆往锅里多兑了两瓢清水，心里的火再也按不住。',
    vulnerability: '是个讲情义的直肠子，最怕被人忽悠去干打砸抢的糊涂事连累街坊，但也绝忍不了眼睁睁看着全家挨饿。',
    bonds: [
      { targetId: 'npc_good_merchant', relationTag: '死心塌地护着', sentiment: 'ally', story: '全西市只认林掌柜一个实在人，谁敢去青禾门前起哄，他第一个拎锤站在门口。' },
      { targetId: 'npc_merchant_lord', relationTag: '切齿之恨', sentiment: 'rival', story: '恨不得把沈万贯门前那块一天翻三回的米价木牌劈成柴火烧。' },
      { targetId: 'npc_widow', relationTag: '热心街坊', sentiment: 'ally', story: '见温大娘急得直掉眼泪，一边劝她别把娶亲钱全送给奸商，一边暗下决心要替百工坊讨个说法。' },
    ],
  },
  npc_moneylender: {
    personalStory: '在西市拨了三十年算盘，见过太多发财梦一夜变成抄家诏。借给沈万贯三万贯时，他早把对方的粮铺房契押在了暗柜里——不管米价涨还是跌，只要抽身够快，赢家永远是钱庄。',
    vulnerability: '一生算计从不失手，唯独怕遇到狄铁面这种不讲人情、连钱庄暗账都敢一锅端走的铁面御史。',
    bonds: [
      { targetId: 'npc_merchant_lord', relationTag: '笑面债主', sentiment: 'complex', story: '酒桌上称兄道弟，账本上却算着哪天突然逼债能把沈家私仓一口吞下。' },
      { targetId: 'npc_granary_clerk', relationTag: '暗中套话', sentiment: 'complex', story: '孙仓曹欠着他一笔赌债，正靠这软肋随时打听常平仓到底还能撑几天。' },
      { targetId: 'npc_censor', relationTag: '避之不及', sentiment: 'rival', story: '一听说御史台的人在鼓楼露了面，连夜让人把两本黑账转进了地窖。' },
    ],
  },
  npc_granary_clerk: {
    personalStory: '守了八年常平仓，前两年被沈万贯拉去喝了几顿花酒，鬼迷心窍拿三成新米换了陈粮填仓。本想等秋粮一到神不知鬼不觉补上，哪料突然闹出全城米慌，随时要开仓验粮，吓得夜里直哆嗦。',
    vulnerability: '心里早崩了一半，只要有人把密账摆在他眼前，或者承诺保他家人一命，他立刻会咬出幕后主谋。',
    bonds: [
      { targetId: 'npc_merchant_lord', relationTag: '被攥死穴', sentiment: 'complex', story: '恨透了沈万贯当年拖自己下水，如今却只能祈祷这奸商撑住局面别拉自己陪葬。' },
      { targetId: 'npc_censor', relationTag: '闻风丧胆', sentiment: 'rival', story: '听见“狄铁面”三个字腿肚子就发软，做梦都怕尚方令牌砸在自己案前。' },
      { targetId: 'npc_magistrate', relationTag: '百般搪塞', sentiment: 'rival', story: '每天绞尽脑汁编造清点文书的借口，只求多拖裴府尹两天。' },
    ],
  },
  npc_censor: {
    personalStory: '出身寒门，靠一身硬骨头做到巡察御史，平生最恨官商勾结发灾财。一身旧青衫在鼓楼和茶肆暗访了三天，已经把孙仓曹私换陈米、沈万贯勾结钱庄的脉络摸了七八成。',
    vulnerability: '眼里揉不得半粒沙子，有时过于疾恶如仇，不耐烦同僚的迂回谋划，容易提前撕破脸。',
    bonds: [
      { targetId: 'npc_granary_clerk', relationTag: '锁定硕鼠', sentiment: 'rival', story: '就差一份实打实的私账铁证，就能当街摘了孙仓曹的乌纱。' },
      { targetId: 'npc_scholar', relationTag: '暗自欣赏', sentiment: 'ally', story: '读完顾长风贴在鼓楼的《斥囤米十问》，破天荒在茶肆多留了半刻。' },
      { targetId: 'npc_magistrate', relationTag: '暗中较劲', sentiment: 'complex', story: '虽敬裴清晏有手段，却总嫌这位京兆府尹按兵不动太过圆滑。' },
    ],
  },
  npc_caravan: {
    personalStory: '常年往返陇右与长安的西域大商，豪爽仗义也精于算账。两百车麦粉刚停在明德门外，城里各路牙人已经把门槛踏破，他正端着葡萄酒慢悠悠看谁更有诚意、更有眼光。',
    vulnerability: '重信义、讲脸面——最瞧不上趁火打劫的奸商，但绝不会做亏掉驼队兄弟血汗钱的买卖。',
    bonds: [
      { targetId: 'npc_good_merchant', relationTag: '旧恩相报', sentiment: 'ally', story: '念着林素衣亡父当年雪夜救过自己驼夫的旧情，心里早就偏向先帮青禾一把。' },
      { targetId: 'npc_messenger', relationTag: '一路同行', sentiment: 'ally', story: '进城前在驿道上分给陈快马一壶清水，早从驿卒口里听清了漕船通航的实话。' },
      { targetId: 'npc_merchant_lord', relationTag: '冷眼提防', sentiment: 'complex', story: '沈万贯开价极高，但他闻得出那银子里带着一股趁火打劫的腥味。' },
    ],
  },
  npc_messenger: {
    personalStory: '急递铺跑了六年长差的老驿卒，这回从洛阳一路换马疾驰回长安，怀里揣着水部司加急实文：下游堤坝只小决了一口，漕船后日便到。刚进南门就有人塞给他一袋沉甸甸的碎银，求他“歇半天再报”。',
    vulnerability: '家里穷、老娘常年抓药，看见那袋碎银确实心跳快了一拍，可一想到全城老少都在挨饿，咬咬牙还是攥紧了官文往府衙奔。',
    bonds: [
      { targetId: 'npc_magistrate', relationTag: '急递托命', sentiment: 'ally', story: '只盼赶紧把水文真报亲手交到裴府尹案前，好让全城定下心来。' },
      { targetId: 'npc_merchant_lord', relationTag: '惊怒戒备', sentiment: 'rival', story: '一眼认出南门外塞银子拦路的家丁腰间挂着沈家米行的铜牌。' },
      { targetId: 'npc_caravan', relationTag: '途中善缘', sentiment: 'ally', story: '多亏阿史那·铁勒在南门外替他挡开几个形迹可疑的泼皮，才没耽误行程。' },
    ],
  },
  npc_widow: {
    personalStory: '守寡十二年，靠百工坊里一针一线拉扯大独生子，好不容易攒下两吊铜钱准备年底说亲。听茶肆说米价要涨到五百文，急得手脚冰凉，生怕明早连稀粥都熬不起。',
    vulnerability: '最经不起左邻右舍一喊“没米了”，只要看见别人排队抢购，理智立刻被慌乱吞掉。',
    bonds: [
      { targetId: 'npc_good_merchant', relationTag: '全心信赖', sentiment: 'ally', story: '林素衣总把干净新米优先留给里弄里的老人孤寡，她逢人就夸青禾是个菩萨字号。' },
      { targetId: 'npc_weaver', relationTag: '热心近邻', sentiment: 'ally', story: '屋顶漏雨、挑水劈柴全靠赵大锤顺手照应，她说什么都愿意听铁匠一句劝。' },
      { targetId: 'npc_storyteller', relationTag: '听风便是雨', sentiment: 'complex', story: '听柳三寸在茶肆一拍惊堂木说“官仓空了”，回来整宿没合眼。' },
    ],
  },
  npc_scholar: {
    personalStory: '国子监寒窗苦读的青年太学生，满脑子范仲淹、魏征式的直谏风骨。今晨气不过西市奸商哄抬米价，在鼓楼通衢铺纸挥毫写下《斥囤米十问》，引来百余路人围观叫好。',
    vulnerability: '一腔书生热血，既真为百姓不平，心底也藏着几分“一战扬名清流”的少年心气，容易被人当成点火的旗帜。',
    bonds: [
      { targetId: 'npc_censor', relationTag: '心中楷模', sentiment: 'ally', story: '听说狄铁面也在暗访，恨不得把自己听来的西市黑幕全抄录下来呈给御史大人。' },
      { targetId: 'npc_storyteller', relationTag: '一唱一和', sentiment: 'ally', story: '他写文，柳三寸说书，文雅与市井一合流，半天就把西市搅得满城风雨。' },
      { targetId: 'npc_merchant_lord', relationTag: '笔诛口伐', sentiment: 'rival', story: '在檄文里点名痛斥沈家米行“趁灾吮血”，早已把大米商得罪了个彻底。' },
    ],
  },

  // ===== 5. 赤壁前夜：建安十三年江东三日 (12人 · 真实历史推演) =====
  npc_sunquan: {
    personalStory: '二十七岁坐镇江东，案头还放着亡兄孙策临终托付的印绶。曹操八十万大军压境的檄文摆在眼前，满朝元老劝降，他嘴上问计群臣，袖子里却早已按住佩剑——归降或许还能做个富贵侯爷，可他不甘心把兄长用命打下的基业拱手送人。',
    vulnerability: '既要倚重周瑜统领全军抗曹，又隐隐忌惮兵权全系一人之手；最怕打输了江东覆灭，又怕打赢了刘备坐收渔利。',
    bonds: [
      { targetId: 'npc_zhouyu', relationTag: '托付江山亦暗防', sentiment: 'complex', story: '当年兄长临终嘱他“外事不决问周瑜”，可帝王心术让他既把兵符交出去，又时刻盯着水寨动向。' },
      { targetId: 'npc_zhangzhao', relationTag: '敬重却难从', sentiment: 'complex', story: '“内事不决问张昭”，老臣一番保境安民的话字字恳切，却恰恰戳中他最不愿低头的傲骨。' },
      { targetId: 'npc_lusu', relationTag: '最贴心腹', sentiment: 'ally', story: '只有鲁肃在无人处轻轻一句“众人皆可降曹，唯将军不可”，说进了他的心坎。' },
    ],
  },
  npc_zhouyu: {
    personalStory: '三十四岁的大都督，自鄱阳湖急驰回柴桑，一眼便看穿曹军所谓八十万不过虚张声势、北方士卒不习水战且军中已起疫病。帐里正与黄盖密谋苦肉火攻，帐外却先撞上了不请自来的诸葛亮与旧友蒋干。',
    vulnerability: '心高气傲、极度敏锐——明知此刻必须联刘抗曹，却偏偏看穿诸葛亮绝非池中之物，恨不得一战定江东、顺手断了刘备的羽翼。',
    bonds: [
      { targetId: 'npc_zhugeliang', relationTag: '惺惺相惜亦生杀心', sentiment: 'complex', story: '三言两语便知对方深不可测，联手烧曹是眼前必须，可心里那根防备的刺一刻未拔。' },
      { targetId: 'npc_huanggai', relationTag: '生死密约', sentiment: 'ally', story: '只有他和黄盖知道“苦肉诈降”的真局，只要走漏半点风声，老将和全军都要葬身江底。' },
      { targetId: 'npc_xiaoqiao', relationTag: '唯一软肋', sentiment: 'ally', story: '营里传出曹操要锁二乔于铜雀台的流言，平日雅量高致的周郎也罕见地动了真怒。' },
    ],
  },
  npc_zhangzhao: {
    personalStory: '辅佐孙氏两代的老臣，身后站着半个江东的世家大族。他并非贪生怕死的软骨头，只是亲眼见过中原十室九空的惨状，不忍江东百姓和百年士族家业全押在一场胜算渺茫的豪赌上。',
    vulnerability: '最听不得年轻武将骂他“卖主求荣”——他一生求的是稳字当头，赌不起满门覆灭。',
    bonds: [
      { targetId: 'npc_sunquan', relationTag: '苦口老臣', sentiment: 'complex', story: '看着孙权一步步长大，拼了老命在朝堂上劝阻主公冒险开战。' },
      { targetId: 'npc_zhouyu', relationTag: '文武分歧', sentiment: 'rival', story: '觉得周瑜血气太盛，拿江东六郡的身家性命去博一场千古奇功实在太险。' },
      { targetId: 'npc_luji', relationTag: '士族同心', sentiment: 'ally', story: '吴郡陆氏等大族的粮船调度，全看着他这个长史在柴桑厅上的风向。' },
    ],
  },
  npc_lusu: {
    personalStory: '江东出了名的老好人，家财散尽结交豪杰，表面憨厚宽和，其实胸中自有大局。他比谁都清楚：江东单打独斗绝抗不住曹操，非得拉住刘备、稳住周瑜和诸葛亮不先内讧，这一仗才有一线生机。',
    vulnerability: '夹在周瑜的杀机和诸葛亮的机锋中间两头陪笑脸，最怕哪边突然翻脸把孙刘联盟直接拆散。',
    bonds: [
      { targetId: 'npc_zhugeliang', relationTag: '知音相护', sentiment: 'ally', story: '亲自带诸葛亮过江，处处替孔明在周瑜面前打圆场，生怕这位奇才折在江东。' },
      { targetId: 'npc_zhouyu', relationTag: '生死挚友', sentiment: 'ally', story: '当年指囷相赠结下的交情，全军只有他敢私下直劝周瑜莫因小隙误了大局。' },
      { targetId: 'npc_sunquan', relationTag: '密室心腹', sentiment: 'ally', story: '一言点醒孙权“唯将军不可降曹”，替江东定下了主战的根子。' },
    ],
  },
  npc_zhugeliang: {
    personalStory: '二十八岁孤身过江，身后是刚在长坂坡败退、栖身夏口的刘备残军。手里没有一兵一卒，全靠三寸不烂之舌和算尽天时的眼力，在柴桑群儒之间步步借势，非要替刘备借来江东这场东风大火。',
    vulnerability: '身处虎狼之地，身旁处处是周瑜的眼线——稍有不慎，还没等到曹军渡江，自己就会先死在江东暗箭之下。',
    bonds: [
      { targetId: 'npc_zhouyu', relationTag: '智计双雄', sentiment: 'complex', story: '故意轻描淡写提一句《铜雀台赋》便激起周郎战意，两人句句客气、步步暗藏锋芒。' },
      { targetId: 'npc_lusu', relationTag: '可托之友', sentiment: 'ally', story: '深知子敬忠厚识大局，过江以来许多暗险全赖鲁肃悄悄提点。' },
      { targetId: 'npc_zhangzhao', relationTag: '舌战对手', sentiment: 'rival', story: '在柴桑厅上三言两语怼得主降群儒哑口无言，彻底结下了梁子。' },
    ],
  },
  npc_huanggai: {
    personalStory: '追随孙坚、孙策、孙权三代的老将，满身刀疤。看出曹军战船密布却怕风浪，主动向周瑜献上“苦肉诈降火攻”之计——哪怕背着当众挨军棍的屈辱，只要能一把火烧穿曹营，这条老命值了。',
    vulnerability: '最怕营中细作把“假降”的实情泄给曹操，那样非但火船全毁，自己也落个遗臭万年的降将骂名。',
    bonds: [
      { targetId: 'npc_zhouyu', relationTag: '默契演戏', sentiment: 'ally', story: '帐中当众顶撞大都督甚至甘受杖责，全是两人演给曹营细作看的生死大戏。' },
      { targetId: 'npc_caizhong', relationTag: '借刀传信', sentiment: 'rival', story: '早看穿蔡中是假降细作，故意在他眼皮底下大骂周瑜、密写降书，就等这细作上钩报信。' },
      { targetId: 'npc_ganning', relationTag: '老少悍将', sentiment: 'ally', story: '欣赏甘宁敢打敢冲的血性，暗中叮嘱这小子开战时替自己火船压阵。' },
    ],
  },
  npc_ganning: {
    personalStory: '昔日长江上的锦帆贼，投奔江东后一直遭本土士族白眼轻视。如今大敌当前，他摩拳擦掌憋着一口恶气：只要能抢下水战头功、烧穿曹营水寨，看朝堂上那帮摇扇子的酸儒还敢不敢小瞧他。',
    vulnerability: '脾气一点就炸，最恨士族老臣在背后嚼他出身草莽的舌根，容易在争执中误了军机。',
    bonds: [
      { targetId: 'npc_zhangzhao', relationTag: '水火不容', sentiment: 'rival', story: '听见张昭劝降就想拍案拔刀，觉得这群守着庄园的老爷压根不懂刀口舔血的尊严。' },
      { targetId: 'npc_huanggai', relationTag: '敬重老将', sentiment: 'ally', story: '见黄老将军在军帐里受辱差点冲进去拦棍，心里替老将憋了一肚子不平。' },
      { targetId: 'npc_caizhong', relationTag: '虎视眈眈', sentiment: 'rival', story: '水上跑了半辈子，一眼就觉得蔡中这帮荆州降兵半夜鬼鬼祟祟不对劲。' },
    ],
  },
  npc_jianggan: {
    personalStory: '自诩名士辩才，与周瑜曾是同窗旧友。在曹操面前夸下海口“凭三寸舌必说动公瑾来降”，兴冲冲乘一叶扁舟过江，却不知自己刚上岸就被周瑜算进了反间除掉蔡瑁张允的死局里。',
    vulnerability: '极好面子又自以为聪明，越是怕在曹操面前丢脸，越容易对“无意间偷看到的密信”深信不疑。',
    bonds: [
      { targetId: 'npc_zhouyu', relationTag: '昔日同窗', sentiment: 'complex', story: '以为凭旧情能劝服公瑾，席间舞剑痛饮时还暗喜自己占了上风，殊不知已成棋子。' },
      { targetId: 'npc_pangtong', relationTag: '偶遇奇人', sentiment: 'complex', story: '在江边驿馆听人说起凤雏庞统藏身江东，心里动了把这位奇才引荐给曹操的念头。' },
      { targetId: 'npc_lusu', relationTag: '客套试探', sentiment: 'complex', story: '试图从老实人鲁肃嘴里套出东吴军心虚实，却反被带进了迷魂阵。' },
    ],
  },
  npc_caizhong: {
    personalStory: '荆州水军大将蔡瑁的族弟，奉曹操密令诈降东吴刺探军情。夜里睡在水寨边上，眼睛死死盯着江东粮船调动与将领矛盾，一有动静就用暗鸽传回北岸。',
    vulnerability: '身在敌营步步惊心，既怕身份败露被斩首祭旗，又怕空手回去被疑心极重的曹操问罪。',
    bonds: [
      { targetId: 'npc_huanggai', relationTag: '盯紧目标', sentiment: 'complex', story: '亲眼见到黄盖顶撞周瑜挨了军棍，激动得以为摸到了江东内讧的头号大功。' },
      { targetId: 'npc_ganning', relationTag: '心惊肉跳', sentiment: 'rival', story: '甘宁那双水贼出身的毒眼每次扫过来，他都觉得自己袖里的密信藏不住。' },
      { targetId: 'npc_zhouyu', relationTag: '暗中周旋', sentiment: 'rival', story: '自以为骗过了年轻的大都督，却不知自己连呼吸都在周瑜的算计里。' },
    ],
  },
  npc_pangtong: {
    personalStory: '人称“凤雏”，相貌奇古却胸藏兵机。避乱来到江东却不受孙权待见，整日在江畔茶棚独酌冷眼看戏——直到周瑜与鲁肃私下造访，他袖中那道让曹军战船首尾相连的“连环计”才隐隐欲动。',
    vulnerability: '平生最恨被人以貌取人、敷衍冷落；谁真心折节敬他才学，他便肯替谁献出惊天奇谋。',
    bonds: [
      { targetId: 'npc_zhugeliang', relationTag: '卧龙凤雏', sentiment: 'ally', story: '两人不必多言，江边相视一笑便知彼此心里都在等那一阵东南大风。' },
      { targetId: 'npc_zhouyu', relationTag: '暗授奇计', sentiment: 'ally', story: '唯有周瑜看出他袖中乾坤，两人密谈半宿，定下了连环锁战船的毒计。' },
      { targetId: 'npc_jianggan', relationTag: '顺水入曹', sentiment: 'complex', story: '正愁找不到体面去北岸见曹操的引路人，蒋干这个热心名士恰好送上门来。' },
    ],
  },
  npc_xiaoqiao: {
    personalStory: '出身皖城名门乔家，嫁与周瑜十载琴瑟和鸣。外头都在传曹操写赋要将姐妹锁进铜雀台，后宅里不少江东士族女眷早吓得收拾金银准备逃难，她却在别院里沉静听风，暗中替夫君稳住后方人心。',
    vulnerability: '面上端庄从容，独处时却总怕这场以少击多的大战真出了闪失，再也等不到周郎凯旋的战船。',
    bonds: [
      { targetId: 'npc_zhouyu', relationTag: '知心眷侣', sentiment: 'ally', story: '比任何人都懂夫君那份孤傲背后的重压，绝不愿自己成为拖累前线军心的把柄。' },
      { targetId: 'npc_luji', relationTag: '世家旧谊', sentiment: 'ally', story: '借名门交情暗中劝说吴郡陆氏等大族家眷莫先自乱，稳住江东后院。' },
      { targetId: 'npc_zhangzhao', relationTag: '礼敬分歧', sentiment: 'complex', story: '敬重张长史是江东长辈，却不认同他用恐惧去压垮主公和夫君的锐气。' },
    ],
  },
  npc_luji: {
    personalStory: '吴郡四姓陆氏的青年才俊，六岁怀橘遗亲早已名满江南。如今吴郡大族手里握着前线三成粮草与运输船队，家族长辈都在观望战局——他既想保住百年家族不毁于兵燹，又不甘心跪在北方铁蹄下苟活。',
    vulnerability: '肩上压着全族几百口人的存亡，只要前线显出半点稳胜的底气，他便敢力排族议全力押粮助战。',
    bonds: [
      { targetId: 'npc_zhangzhao', relationTag: '族议顾虑', sentiment: 'complex', story: '张昭代表老一代士族的谨慎，他却隐隐觉得投降之后江东大族也未必能保住体面。' },
      { targetId: 'npc_zhugeliang', relationTag: '文辩折服', sentiment: 'complex', story: '在柴桑厅上曾出言诘难诸葛亮，反被对方一番大义说得心里隐隐松动。' },
      { targetId: 'npc_xiaoqiao', relationTag: '世家通气', sentiment: 'ally', story: '从别院得知前线并非盲目赴死而是早有奇谋，开始暗中筹措运往前线的粮船。' },
    ],
  },

  // ===== 6. 深宫毒茶：凤仪宫三日 (6人 · 快节奏高张力宫斗) =====
  npc_empress: {
    personalStory: '入主凤仪宫七载，曾眼看着膝下皇子夭折后圣宠渐渐偏向萧氏，她把一切委屈都压在了端庄凤冠之下。今晚这盏鹤顶砂不是她放的，可贵妃敢拿半盏茶逼宫，她便决意叫对方尝尝中宫的手段。',
    vulnerability: '最怕皇帝本就厌倦她的端庄隐忍，只需一个“善妒下毒”的由头便顺势废后。',
    bonds: [
      { targetId: 'npc_concubine', relationTag: '七年死敌', sentiment: 'rival', story: '两人明面姐妹相称，私下为圣宠与凤印明争暗斗了整整七年。' },
      { targetId: 'npc_maid', relationTag: '心腹宫女', sentiment: 'ally', story: '小桃自小在凤仪宫长大，绝无胆子背主，此刻被推出来顶罪令她又急又怜。' },
      { targetId: 'npc_eunuch', relationTag: '揣摩圣意', sentiment: 'complex', story: '深知苏公公手里攥着皇帝今晚第一道口风，必须赶在贵妃前稳住他。' },
    ],
  },
  npc_concubine: {
    personalStory: '父兄手握边关重兵，入宫五年独得帝心，唯独缺一顶正宫凤冠。今晚端起碧螺春时舌尖一麻便知有鬼，她没半分惊慌，反手掀翻茶盏捂住心口——老天送上门的废后由头，岂能白白放过？',
    vulnerability: '若被太医和御前当众拆穿“毒量根本不致命、纯属故意装病欺君”，皇帝最忌讳后宫戏弄圣心。',
    bonds: [
      { targetId: 'npc_empress', relationTag: '凤印宿敌', sentiment: 'rival', story: '恨极了皇后总摆出那副宽厚大度的模样，今晚定要撕碎她的体面。' },
      { targetId: 'npc_physician', relationTag: '重金笼络', sentiment: 'complex', story: '私下送过两匣东珠给周太医，只求他把“微毒腹痛”写成“剧毒险丧命”。' },
      { targetId: 'npc_newcomer', relationTag: '轻蔑旧怨', sentiment: 'rival', story: '三年前亲手把林家姐姐罚跪雪地致死，早已忘了那个不起眼的新晋采女就是故人之妹。' },
    ],
  },
  npc_newcomer: {
    personalStory: '三年前亲姐姐因冲撞萧贵妃被罚跪冷宫一夜而亡，彼时皇后却袖手旁观息事宁人。她隐姓埋名苦熬三年选秀入宫，亲手将半钱不致命却足以掀翻六宫的鹤顶砂滑进了那盏碧螺春里。',
    vulnerability: '换药时被小桃慌乱扯落了半枚翡翠耳坠——那是姐姐留给她的唯一遗物，一旦核对耳洞与旧册便会瞬间暴露。',
    bonds: [
      { targetId: 'npc_concubine', relationTag: '杀姐仇人', sentiment: 'rival', story: '每回向萧贵妃行礼低头时，袖子里的指甲都会掐进掌心。' },
      { targetId: 'npc_maid', relationTag: '心怀愧疚亦防备', sentiment: 'complex', story: '本不想连累无辜小宫女，可偏偏小桃手里攥着能要她命的半枚耳坠。' },
      { targetId: 'npc_physician', relationTag: '旧日微恩', sentiment: 'complex', story: '周太医当年曾偷偷替垂死的姐姐煎过一碗姜汤，她赌这位老太医不会轻易出卖自己。' },
    ],
  },
  npc_physician: {
    personalStory: '在御药房熬白了鬓角，见过太多说真话反掉脑袋的同僚。今晚一闻茶渣就看出两点蹊跷：一是毒量极轻根本死不了人，二是药末里掺了御药房西柜才有的陈年松烟味——但他把这两句话都死死吞回了肚里。',
    vulnerability: '一生爱惜老命和家族体面，既怕得罪宠妃被穿小鞋，又怕帮着做假脉案日后被皇帝连根抄家。',
    bonds: [
      { targetId: 'npc_eunuch', relationTag: '宫中老交情', sentiment: 'ally', story: '两人共事二十年，常在御花园互换一句真口风，彼此都明白怎么保脑袋。' },
      { targetId: 'npc_concubine', relationTag: '烫手重礼', sentiment: 'complex', story: '收了贵妃两匣东珠不敢退也不敢用，只盼风头快些过去。' },
      { targetId: 'npc_newcomer', relationTag: '隐约生疑', sentiment: 'complex', story: '隐约记得三年前冷宫那位林姓姑娘也有一双翡翠耳坠，心里早已起了疑影。' },
    ],
  },
  npc_eunuch: {
    personalStory: '十二岁净身入宫，从扫雪小太监一步步熬成御前大总管，全靠一双能读懂天子眉梢喜怒的眼睛。今晚刚把奏报压下半个时辰，只盼六宫赶紧自己露出水落石出的头绪，免得闹到龙颜大怒。',
    vulnerability: '最怕案子查成糊涂账或者牵扯御药房失察，那样第一个挨板子掉脑袋的就是他这个大总管。',
    bonds: [
      { targetId: 'npc_physician', relationTag: '暗中通气', sentiment: 'ally', story: '全宫里只有周太医敢跟他透半句实话，两人一起扛过好几桩宫闱旧事。' },
      { targetId: 'npc_empress', relationTag: '敬畏中宫', sentiment: 'complex', story: '佩服皇后持家稳重，却不敢在圣宠未明时公然偏袒凤仪宫。' },
      { targetId: 'npc_concubine', relationTag: '笑脸应付', sentiment: 'complex', story: '贵妃脾气烈、父兄手握兵权，明面上万万得罪不起。' },
    ],
  },
  npc_maid: {
    personalStory: '家里遭旱灾被卖进宫，亏得皇后娘娘念她手脚麻利留在凤仪宫当差。今晚端茶经过御花园暗廊时被人迎面撞翻托盘，慌乱间竟从那人耳畔扯下半枚冰凉的碎翡翠——可还没等喊出声，自己就先被押进了冷宫。',
    vulnerability: '极度怕死也极怕酷刑屈打成招，只要有人稍微恐吓就会崩溃，可一旦给足护命承诺便愿豁出性命作证。',
    bonds: [
      { targetId: 'npc_empress', relationTag: '念恩护主', sentiment: 'ally', story: '皇后曾赏过她治老母咳嗽的银两，宁死也不肯乱咬娘娘一口。' },
      { targetId: 'npc_concubine', relationTag: '惊恐畏惧', sentiment: 'rival', story: '贵妃派人放话要拿她严刑逼供，听见萧字就浑身发颤。' },
      { targetId: 'npc_newcomer', relationTag: '暗廊惊疑', sentiment: 'complex', story: '越想越觉得暗廊里那个带着苦药味的纤细背影，像极了平素极少出声的林采女。' },
    ],
  },

  // ===== 7. 顶流塌房 48 小时：热搜公关战 (6人 · 高张力现代舆论战) =====
  npc_star: {
    personalStory: '选秀断层出道三年，从地下室练习生一路红成四千万粉顶流，最怕一夜回到原点。两年前走红前夜狠心甩了陪他吃苦的林初夏，还默许团队发通稿抹黑对方“私生纠缠”，如今旧账终于在官宣前找上门。',
    vulnerability: '极度害怕高奢解约赔违约金，更怕粉丝看见他当年私下吐槽粉丝“韭菜好割”的真实聊天记录。',
    bonds: [
      { targetId: 'npc_agent', relationTag: '又靠又怕', sentiment: 'complex', story: '所有危机都指望程姐兜底，却连自己最致命的那段旧聊天记录都没敢告诉她。' },
      { targetId: 'npc_ex', relationTag: '亏欠旧爱', sentiment: 'rival', story: '心里清楚当年对不起她，可一想到公开道歉会毁掉人设就死活开不了口。' },
      { targetId: 'npc_fanlead', relationTag: '核心血包', sentiment: 'ally', story: '靠糖糖带着百万粉丝熬夜控评才稳住半壁江山，一旦骗崩她就会遭反噬。' },
    ],
  },
  npc_agent: {
    personalStory: '在娱乐圈摸爬滚打十二年，亲手按灭过七场足以毁掉艺人的黑热搜。这回高奢全球官宣签着天价对赌协议，她冷着脸一边盯法务发函、一边逼顾言老实交代到底还有多少没爆的雷。',
    vulnerability: '最恨艺人对自己藏着掖着——万一前脚刚发完“绝无此事”律师函，后脚被前女友甩出实锤打脸，她十二年口碑也会跟着陪葬。',
    bonds: [
      { targetId: 'npc_star', relationTag: '利益捆绑', sentiment: 'complex', story: '一手把顾言捧上顶流，既要替他擦屁股，又随时保留切割止损的冷酷退路。' },
      { targetId: 'npc_brand', relationTag: '金主博弈', sentiment: 'complex', story: '和陆总谈了半年才敲定高奢合作，此刻必须在 24 小时内给他一个交代。' },
      { targetId: 'npc_paparazzi', relationTag: '宿怨老对手', sentiment: 'rival', story: '跟老K交手过三回，清楚这家伙不见兔子不撒鹰，放 18 秒录音只是为了抬价。' },
    ],
  },
  npc_ex: {
    personalStory: '两年前顾言刚爆红，她被工作室匿名买通稿打成“妄想症私生饭”，手机每天收到上千条私信辱骂。她默默攒齐了原始转账、未剪辑录屏和当年医院诊断书，不是为了要钱，只是想堂堂正正走出阴影。',
    vulnerability: '极度反感狗仔王克拿她的痛处去敲诈封口费——如果被王克擅自剪辑歪曲，反倒会让水军借机把她说成敲诈勒索。',
    bonds: [
      { targetId: 'npc_star', relationTag: '旧爱成仇', sentiment: 'rival', story: '曾经替他熬夜剪视频、省饭钱买琴，换来的却是一句冷冰冰的“别影响我飞升”。' },
      { targetId: 'npc_paparazzi', relationTag: '危险借力', sentiment: 'complex', story: '明白老K只认钱不认公道，既想借他的渠道破圈，又死死防着他私下卖料。' },
      { targetId: 'npc_fanlead', relationTag: '被网暴旧伤', sentiment: 'rival', story: '当年带头冲进她评论区骂她“疯女人”的正是糖糖的大粉矩阵。' },
    ],
  },
  npc_paparazzi: {
    personalStory: '干了十年娱记，从蹲地下车库拍生图做到百万粉丝爆料号。他压根不关心谁对谁错，只知道顶流高奢官宣前 48 小时是全年度溢价最高的窗口——18 秒拼接音频只是敲门砖。',
    vulnerability: '把根本没坐实的“阴阳合同”硬剪进录音里已经踩到诽谤红线，一旦真被工作室拿到原音频证据起诉，他也得吃官司。',
    bonds: [
      { targetId: 'npc_agent', relationTag: '老牌冤家', sentiment: 'rival', story: '嘴上互相骂得狠，其实彼此手机号都在对方置顶联系人里随时谈价。' },
      { targetId: 'npc_ex', relationTag: '筹码来源', sentiment: 'complex', story: '垂涎她手机里那段未剪辑实锤，却嫌这姑娘太死板不肯配合演戏赚钱。' },
      { targetId: 'npc_star', relationTag: '头号猎物', sentiment: 'rival', story: '盯了顾言足足半年，终于逮着官宣前夜这一波泼天富贵。' },
    ],
  },
  npc_fanlead: {
    personalStory: '从顾言还是糊咖那年就开始熬夜做数据，自掏腰包买过十几万杂志和周边。她比谁都熟悉工作室甩锅的套路，此刻红着眼睛一边在热搜广场反黑，一边死盯着热搜每一条新锤。',
    vulnerability: '所有热情都建立在“哥哥私下真的珍惜粉丝”这个执念上——一旦顾言私下吐槽粉丝的实锤曝光，爱有多深回踩就有多狠。',
    bonds: [
      { targetId: 'npc_star', relationTag: '爱恨一线', sentiment: 'complex', story: '三年真心喂出来的顶流，是她最骄傲的养成，也是最经不起背叛的执念。' },
      { targetId: 'npc_agent', relationTag: '嫌隙合作', sentiment: 'complex', story: '帮工作室组织反黑，却一直不满程姐把粉丝当免费冲锋工具。' },
      { targetId: 'npc_paparazzi', relationTag: '不共戴天', sentiment: 'rival', story: '恨透了老K每逢重要官宣前就出来咬人吸血的肮脏吃相。' },
    ],
  },
  npc_brand: {
    personalStory: '力排巴黎总部众议才签下顾言作为首位亚太区年轻代言人，明天就是全城巨幕广告上刊日。桌上一边放着全球物料投放清单，一边放着八位数解约索赔函，他只给程岚留了最后 24 小时。',
    vulnerability: '若盲目解约后明天反转成清白，他要背负赔光千万前期宣发费的锅；可若硬保塌房艺人，他的亚太总监位置就得当场换人。',
    bonds: [
      { targetId: 'npc_agent', relationTag: '最后通牒', sentiment: 'complex', story: '看重程岚的公关手腕，所以才肯多给 24 小时观察期而非立刻发解约声明。' },
      { targetId: 'npc_star', relationTag: '风险资产', sentiment: 'complex', story: '不在乎顶流私下人品，只在乎税务和公众形象别炸毁百年奢侈品牌调性。' },
      { targetId: 'npc_ex', relationTag: '关键变量', sentiment: 'complex', story: '已经派助理去核实这位前女友手里到底有没有涉及违法的真东西。' },
    ],
  },
};

/**
 * Hydrates personalStory, vulnerability, named bonds, and grounded player role name
 * onto any WorldState (both freshly created worlds and previously saved disk worlds).
 */
export function hydrateCharacterDepth(world: WorldState): void {
  const roleName = SCENARIO_PLAYER_ROLES[world.scenarioId];
  if (roleName && (!world.player.name || world.player.name === '潜行观察者')) {
    world.player.name = roleName;
  }

  const nameById = new Map(world.npcs.map((n) => [n.id, n.name]));
  for (const npc of world.npcs) {
    // Also clean legacy anachronistic name in old Chang'an saves
    if (npc.id === 'npc_caravan' && npc.name.includes('安禄山')) {
      npc.name = '阿史那·铁勒';
      nameById.set(npc.id, npc.name);
    }

    const depth = CHARACTER_DEPTH_MAP[npc.id];
    if (depth) {
      if (!npc.personalStory) npc.personalStory = depth.personalStory;
      if (!npc.vulnerability) npc.vulnerability = depth.vulnerability;
      const isInitialBondHydration = !npc.bonds || npc.bonds.length === 0;
      if (isInitialBondHydration) {
        npc.bonds = depth.bonds
          .filter((b) => nameById.has(b.targetId))
          .map((b) => ({ ...b, targetName: nameById.get(b.targetId) }));
        // Populate baseline relationship scores on initial hydration only (never clobber explicit runtime changes)
        for (const b of npc.bonds) {
          if (npc.relationships[b.targetId] === undefined) {
            npc.relationships[b.targetId] =
              b.sentiment === 'ally' ? 42 : b.sentiment === 'rival' ? -45 : -8;
          }
        }
      }
    }
  }
}
