import type { ClueItem, CrisisDilemma, WorldState } from '@worldloom/shared';

export interface DilemmaBlueprint extends CrisisDilemma {
  /** Earliest tick when this dilemma may trigger */
  minTick: number;
  /** Optional dynamic condition that elevates priority when met */
  triggerCondition?: (world: WorldState) => boolean;
}

export interface ClueBlueprint extends Omit<ClueItem, 'discoveredAtTick' | 'usedInConfrontation'> {
  scenarioId: string;
  /** Optional hint keywords that unlock this clue during player dialogue */
  keywords: string[];
}

// ============================================================================
// DISCOVERABLE CLUES & EVIDENCE DOSSIER BY SCENARIO
// ============================================================================

export const SCENARIO_CLUES: ClueBlueprint[] = [
  // ---- Layoff Eve (星云大厦) ------------------------------------------------
  {
    id: 'clue_layoff_printer_log',
    scenarioId: 'layoff_eve',
    title: '茶水间打印机任务日志',
    summary: '打印时间戳为 08:17，提交账号隶属顶层总裁办秘书组，文档原名为《Q3_人力重整_22pct_终版.pdf》而非网传的30%。',
    sourceNpcId: 'npc_gossip_pm',
    sourceNpcName: '周可可',
    targetNpcId: 'npc_vp',
    zoneId: 'coffee_bar',
    reliability: 'verified',
    keywords: ['打印', '名单', '30%', '草稿', '总裁办'],
  },
  {
    id: 'clue_layoff_audit_export',
    scenarioId: 'layoff_eve',
    title: 'HR系统批量导出审计截图',
    summary: '安全工程师许默保留的日志显示：今早 07:42 有人批量导出了286名研发人员的期权归属倒计时表，且刻意筛选了“距行权<15天”字段。',
    sourceNpcId: 'npc_dba',
    sourceNpcName: '许默',
    targetNpcId: 'npc_vp',
    zoneId: 'server_room',
    reliability: 'smoking_gun',
    keywords: ['日志', '期权', '权限', '导出', '后台', '审计'],
  },
  {
    id: 'clue_layoff_cto_counterplan',
    scenarioId: 'layoff_eve',
    title: 'CTO 的高管降薪保研草案',
    summary: '林深昨晚连夜发给董事会的加密备忘录：提议高管整体降薪40%并砍掉非核心外包，以保住全部一线核心研发团队。',
    sourceNpcId: 'npc_cto',
    sourceNpcName: '林深',
    targetNpcId: 'npc_tech_lead',
    zoneId: 'exec_lounge',
    reliability: 'verified',
    keywords: ['CTO', '林深', '降薪', '出走', '投资人'],
  },
  {
    id: 'clue_layoff_headhunter_bounty',
    scenarioId: 'layoff_eve',
    title: '猎头竞品定向挖角佣金单',
    summary: '顾明轩遗落在咖啡吧的加密日程表暴露：他故意散布“CTO套现离场”谣言，只为制造恐慌趁低价打包挖走星云推理集群骨干。',
    sourceNpcId: 'npc_pr_dir',
    sourceNpcName: '唐镜',
    targetNpcId: 'npc_headhunter',
    zoneId: 'lobby_press',
    reliability: 'smoking_gun',
    keywords: ['猎头', '挖角', '顾明轩', '谣言', '竞品'],
  },
  {
    id: 'clue_layoff_hrbp_list',
    scenarioId: 'layoff_eve',
    title: '苏婉锁在抽屉里的N+2争取笺',
    summary: 'HRBP苏婉在谈话室密记：她已悄悄向法务核实了“卡期权裁员”的仲裁败诉风险，试图借此逼沈致远提高补偿标准。',
    sourceNpcId: 'npc_hrbp',
    sourceNpcName: '苏婉',
    targetNpcId: 'npc_hrbp',
    zoneId: 'hr_glassbox',
    reliability: 'verified',
    keywords: ['补偿', 'N+2', '约谈', '名单', '仲裁'],
  },
  {
    id: 'clue_layoff_root_key',
    scenarioId: 'layoff_eve',
    title: '生产集群运维交接隐患备忘',
    summary: '天台拾获的架构笔记证实：如果周五强行冻结陆燃团队权限，推理集群将在72小时内因证书自动轮换失败而全线宕机。',
    sourceNpcId: 'npc_tech_lead',
    sourceNpcName: '陆燃',
    targetNpcId: 'npc_vp',
    zoneId: 'smoking_balcony',
    reliability: 'smoking_gun',
    keywords: ['集群', '宕机', '代码', '密钥', '陆燃'],
  },

  // ---- FrostRing-7 (霜环七号) ----------------------------------------------
  {
    id: 'clue_frost_vault_manifest',
    scenarioId: 'frost_ring',
    title: 'C区秘库真实物资清册',
    summary: '书记官周文渊的备份账本证实：C区并非高官享乐库，而是秦寒山预留的“救援延迟7日保底火种”——含200箱压缩口粮与14组医用高效滤芯。',
    sourceNpcId: 'npc_clerk',
    sourceNpcName: '周文渊',
    targetNpcId: 'npc_governor',
    zoneId: 'council_chamber',
    reliability: 'smoking_gun',
    keywords: ['C区', '账本', '口粮', '滤芯', '秘库'],
  },
  {
    id: 'clue_frost_flare_photo',
    scenarioId: 'frost_ring',
    title: '地表东南方破冰车信号弹记录',
    summary: '侦察员陆远行头盔记录仪拍到了零下60度雪原东南方向40公里处的橙色信号弹，直接戳穿“救援全军覆没”的末日谣言。',
    sourceNpcId: 'npc_scout',
    sourceNpcName: '陆远行',
    targetNpcId: 'npc_preacher',
    zoneId: 'airlock_gate',
    reliability: 'smoking_gun',
    keywords: ['救援', '车队', '信号', '电台', '地表'],
  },
  {
    id: 'clue_frost_blackmarket_duct',
    scenarioId: 'frost_ring',
    title: '黑市通风管走私路径图',
    summary: '水培温室暗格查获的扳手与滤芯包装证明：黑鼠阿九正用C区废弃通风管倒卖偷来的医疗站止痛药与备用氧气滤芯。',
    sourceNpcId: 'npc_doctor',
    sourceNpcName: '白芷',
    targetNpcId: 'npc_smuggler',
    zoneId: 'hydro_dome',
    reliability: 'smoking_gun',
    keywords: ['黑市', '滤芯', '通风管', '药品', '阿九'],
  },
  {
    id: 'clue_frost_guard_sister',
    scenarioId: 'frost_ring',
    title: '医疗站重症吸氧床位名单',
    summary: '白芷医师的病历表显示，治安队长霍刚的亲妹妹与林素心的女儿同在重症缺氧观察室，若24小时内不换滤芯后果不堪设想。',
    sourceNpcId: 'npc_mother',
    sourceNpcName: '林素心',
    targetNpcId: 'npc_sec_cap',
    zoneId: 'med_clinic',
    reliability: 'verified',
    keywords: ['妹妹', '医疗', '孩子', '吸氧', '霍刚'],
  },
  {
    id: 'clue_frost_valve_pressure',
    scenarioId: 'frost_ring',
    title: '供氧塔结晶压力临界报告',
    summary: '陈工测算：只要再撑36小时且不发生停堆抗议，除霜班组就能将供氧效率从68%修复至86%。',
    sourceNpcId: 'npc_reactor_eng',
    sourceNpcName: '陈工',
    targetNpcId: 'npc_miner_boss',
    zoneId: 'reactor_core',
    reliability: 'verified',
    keywords: ['反应堆', '供氧', '压力', '停堆', '结冰'],
  },

  // ---- Echo Valley (回声谷) ------------------------------------------------
  {
    id: 'clue_echo_audio_splice',
    scenarioId: 'echo_valley',
    title: '排污录音 AI 合成频谱鉴定报告',
    summary: '《回声日报》频谱比对证实：网传18秒“鱼群绝迹”录音存在明显的4.2kHz神经声码器拼接痕迹，系伪造引流素材。',
    sourceNpcId: 'npc_journalist',
    sourceNpcName: '林知微',
    targetNpcId: 'npc_podcaster',
    zoneId: 'newsroom',
    reliability: 'smoking_gun',
    keywords: ['录音', '频谱', 'AI', '伪造', '排污'],
  },
  {
    id: 'clue_echo_thermal_report',
    scenarioId: 'echo_valley',
    title: '财团隐瞒的2℃海水升温内部环评',
    summary: '苏博士从财团展厅技术白皮书附录中发现：若使用廉价开式冷却，港湾表层水温将升高2℃，改用闭式零排系统仅需财团多掏两千万。',
    sourceNpcId: 'npc_scientist',
    sourceNpcName: '苏博士',
    targetNpcId: 'npc_lobbyist',
    zoneId: 'tech_pavilion',
    reliability: 'smoking_gun',
    keywords: ['环评', '升温', '闭式', '冷却', '海水'],
  },
  {
    id: 'clue_echo_podcast_raw',
    scenarioId: 'echo_valley',
    title: '阿K 嘲笑听众的未剪辑后台音频',
    summary: '剪辑师小葵留存的原始录屏中，阿K亲口说：“管他港口卖不卖，只要镇民互相骂街，我今晚直播打赏就能破十万！”',
    sourceNpcId: 'npc_blogger',
    sourceNpcName: '小葵',
    targetNpcId: 'npc_podcaster',
    zoneId: 'podcast_loft',
    reliability: 'smoking_gun',
    keywords: ['阿K', '打赏', '剪辑', '素材', '阴谋论'],
  },
  {
    id: 'clue_echo_mayor_fund',
    scenarioId: 'echo_valley',
    title: '镇长拟定的30%渔民转型兜底条款',
    summary: '市政厅草案证实镇长并未收受土地回扣，反而一直在与财团谈判将30%土地收益永久划入渔民转型与中学教育基金。',
    sourceNpcId: 'npc_mayor',
    sourceNpcName: '温明哲',
    targetNpcId: 'npc_guild_chief',
    zoneId: 'town_hall',
    reliability: 'verified',
    keywords: ['回扣', '基金', '渔民', '财政', '镇长'],
  },
  {
    id: 'clue_echo_guild_bottomline',
    scenarioId: 'echo_valley',
    title: '海伯在灯塔咖啡馆写下的共管底线',
    summary: '咖啡馆主理人许念透露：老船长陈守义并非死硬守旧，只要写入“闭式零排+渔港共管席位+渔船贴息”，他愿意坐下来谈。',
    sourceNpcId: 'npc_cafe_owner',
    sourceNpcName: '许念',
    targetNpcId: 'npc_mayor',
    zoneId: 'harbor_cafe',
    reliability: 'verified',
    keywords: ['海伯', '共管', '渔港', '咖啡馆', '和解'],
  },

  // ---- Chang'an Grain (长安米市) -------------------------------------------
  {
    id: 'clue_changan_canal_dispatch',
    scenarioId: 'changan_grain',
    title: '洛阳急递铺真迹水文官文',
    summary: '驿卒陈快马拼死护回的加盖朱印公文证实：江南漕船仅因暴雨滞留两日，目前已全线通航，后日午时即可抵长安！',
    sourceNpcId: 'npc_messenger',
    sourceNpcName: '陈快马',
    targetNpcId: 'npc_merchant_lord',
    zoneId: 'south_gate',
    reliability: 'smoking_gun',
    keywords: ['漕船', '水文', '文书', '驿站', '断粮'],
  },
  {
    id: 'clue_changan_granary_ledger',
    scenarioId: 'changan_grain',
    title: '常平仓陈米换新米密账',
    summary: '微服御史狄铁面查获的密账显示：孙仓曹过去三年私下将官仓三成新米挪借给沈万贯高价倒卖，换入陈米充数。',
    sourceNpcId: 'npc_censor',
    sourceNpcName: '狄铁面',
    targetNpcId: 'npc_granary_clerk',
    zoneId: 'imperial_granary',
    reliability: 'smoking_gun',
    keywords: ['官仓', '亏空', '陈米', '孙仓曹', '密账'],
  },
  {
    id: 'clue_changan_leverage_note',
    scenarioId: 'changan_grain',
    title: '西市钱庄三万贯高息拆借契',
    summary: '醉月茶肆打听到的票号底细：沈万贯以全部六成粮铺作抵押向钱算盘借了三万贯高利贷扫粮，只要米价回落三成他立刻爆仓破产！',
    sourceNpcId: 'npc_storyteller',
    sourceNpcName: '柳三寸',
    targetNpcId: 'npc_merchant_lord',
    zoneId: 'teahouse',
    reliability: 'smoking_gun',
    keywords: ['钱庄', '借贷', '杠杆', '沈万贯', '爆仓'],
  },
  {
    id: 'clue_changan_caravan_deal',
    scenarioId: 'changan_grain',
    title: '关中商队两百车麦粉平粜意向',
    summary: '青禾粮庄林素衣已与阿史那商队初步议定：若京兆府豁免入城商税，两百车陇右新麦明日一早即可直入西市平价开卖。',
    sourceNpcId: 'npc_good_merchant',
    sourceNpcName: '林素衣',
    targetNpcId: 'npc_magistrate',
    zoneId: 'grain_market',
    reliability: 'verified',
    keywords: ['商队', '麦粉', '免税', '青禾', '平价'],
  },
  {
    id: 'clue_changan_artisan_petition',
    scenarioId: 'changan_grain',
    title: '百工坊三百工匠联名血书',
    summary: '铁匠赵大锤与太学生顾长风已拟好联名请愿书，若明日日落前仍不见官米或平价麦粉，全坊将击响鼓楼大鼓包围米行。',
    sourceNpcId: 'npc_scholar',
    sourceNpcName: '顾长风',
    targetNpcId: 'npc_magistrate',
    zoneId: 'drum_plaza',
    reliability: 'verified',
    keywords: ['工匠', '请愿', '鼓楼', '民变', '米价'],
  },

  // ---- Red Cliffs Eve (建安十三年江东三日) -----------------------------------
  {
    id: 'clue_chibi_caizhong_pigeon',
    scenarioId: 'chibi_eve',
    title: '渡口截获的蔡中北岸暗鸽密卷',
    summary: '甘宁巡夜时在渡口烽燧截下一支竹筒密信，字迹出自伪降将领蔡中，信中正催北岸核实黄盖诈降虚实与火船暗港坐标。',
    sourceNpcId: 'npc_ganning',
    sourceNpcName: '甘宁',
    targetNpcId: 'npc_caizhong',
    zoneId: 'beacon_ferry',
    reliability: 'smoking_gun',
    keywords: ['细作', '蔡中', '密鸽', '降兵', '泄密'],
  },
  {
    id: 'clue_chibi_fake_letter',
    scenarioId: 'chibi_eve',
    title: '大都督案头故意遗落的蔡瑁密书',
    summary: '账房录事发现周瑜书案上那封“蔡瑁张允暗通江东”的帛书墨迹未干，显然是专为过江劝降的旧友蒋干设下的反间死局。',
    sourceNpcId: 'npc_lusu',
    sourceNpcName: '鲁肃',
    targetNpcId: 'npc_jianggan',
    zoneId: 'river_guesthouse',
    reliability: 'verified',
    keywords: ['蒋干', '反间', '蔡瑁', '密信', '盗书'],
  },
  {
    id: 'clue_chibi_huanggai_oath',
    scenarioId: 'chibi_eve',
    title: '南岸暗港二十艘鱼油火船清单',
    summary: '芦苇暗港的军需簿记着：老将黄盖亲手督造了二十艘满载干柴、鱼油与硫磺的蒙冲斗舰，帐中顶撞挨棍全是一场生死苦肉戏。',
    sourceNpcId: 'npc_huanggai',
    sourceNpcName: '黄盖',
    targetNpcId: 'npc_zhouyu',
    zoneId: 'hidden_cove',
    reliability: 'smoking_gun',
    keywords: ['黄盖', '苦肉', '火船', '诈降', '硫磺'],
  },
  {
    id: 'clue_chibi_cao_plague',
    scenarioId: 'chibi_eve',
    title: '北岸曹军军中疫病实勘密报',
    summary: '渡口细作带回的江北实情证实：曹操所谓八十万大军实则仅二十余万，且北方士卒不习水土、战船晕浪，军中疾疫已悄然蔓延。',
    sourceNpcId: 'npc_zhugeliang',
    sourceNpcName: '诸葛亮',
    targetNpcId: 'npc_zhangzhao',
    zoneId: 'chaisang_hall',
    reliability: 'verified',
    keywords: ['八十万', '疫病', '水土', '北岸', '虚实'],
  },
  {
    id: 'clue_chibi_gentry_fleet',
    scenarioId: 'chibi_eve',
    title: '吴郡四姓暂扣粮船的密议名帖',
    summary: '吴郡别院的私笺写明：只要柴桑朝堂给不出破曹实策，陆氏等大族便先扣留三成前线粮船以观风向。',
    sourceNpcId: 'npc_luji',
    sourceNpcName: '陆绩',
    targetNpcId: 'npc_zhangzhao',
    zoneId: 'gentry_courtyard',
    reliability: 'verified',
    keywords: ['士族', '粮船', '陆绩', '吴郡', '张昭'],
  },

  // ---- Palace Tea (深宫毒茶：凤仪宫三日) ------------------------------------
  {
    id: 'clue_palace_broken_earring',
    scenarioId: 'palace_tea',
    title: '小桃袖中藏匿的半枚碎翡翠耳坠',
    summary: '冷宫偏院搜出的半枚翡翠耳坠刻着林氏旧纹，边缘还沾着御药房西柜独有的陈年松烟味——正是昨夜暗廊换药真凶遗落之物。',
    sourceNpcId: 'npc_maid',
    sourceNpcName: '小桃',
    targetNpcId: 'npc_newcomer',
    zoneId: 'zone_cold_palace',
    reliability: 'smoking_gun',
    keywords: ['耳坠', '翡翠', '小桃', '暗廊', '冷宫'],
  },
  {
    id: 'clue_palace_mild_dose_record',
    scenarioId: 'palace_tea',
    title: '御药房银针验毒真录',
    summary: '周济川压在案底的真实脉案写明：茶中半钱鹤顶砂剂量极轻只致腹痛绝不致命，且萧贵妃根本未曾咽下，当场晕倒实为苦肉演戏。',
    sourceNpcId: 'npc_physician',
    sourceNpcName: '周济川',
    targetNpcId: 'npc_concubine',
    zoneId: 'zone_medicine',
    reliability: 'smoking_gun',
    keywords: ['脉案', '毒量', '太医', '苦肉', '银针', '东珠'],
  },
  {
    id: 'clue_palace_cold_court_grudge',
    scenarioId: 'palace_tea',
    title: '三年前冷宫雪夜旧案誊录',
    summary: '御花园旧宫人供述：三年前林采女的亲姐姐因冲撞萧贵妃被罚跪雪地致死，彼时凤仪宫却息事宁人未曾追责，种下今日毒茶杀机。',
    sourceNpcId: 'npc_eunuch',
    sourceNpcName: '苏连海',
    targetNpcId: 'npc_newcomer',
    zoneId: 'zone_garden',
    reliability: 'verified',
    keywords: ['姐姐', '三年前', '旧案', '林晚晴', '复仇'],
  },

  // ---- Celebrity Scandal (顶流塌房 48 小时：热搜公关战) ---------------------
  {
    id: 'clue_scandal_tax_receipts',
    scenarioId: 'celebrity_scandal',
    title: '完整完税证明与 18 秒音频剪辑断层',
    summary: '审计与音频频谱证实：所谓“阴阳合同”系狗仔王克恶意拼接两段不同年份对话，顾言税务合规，真正致命的另有旧情实锤。',
    sourceNpcId: 'npc_brand',
    sourceNpcName: '陆明轩',
    targetNpcId: 'npc_paparazzi',
    zoneId: 'zone_brand_hq',
    reliability: 'smoking_gun',
    keywords: ['税单', '阴阳合同', '剪辑', '频谱', '造假'],
  },
  {
    id: 'clue_scandal_raw_chatlog',
    scenarioId: 'celebrity_scandal',
    title: '林初夏保存的未剪辑原始聊天录屏',
    summary: '两年前完整录屏清楚记录：顾言走红前夜要求团队发通稿抹黑前女友为“私生饭”，并私下戏称熬夜打投的大粉“韭菜最好糊弄”。',
    sourceNpcId: 'npc_ex',
    sourceNpcName: '林初夏',
    targetNpcId: 'npc_star',
    zoneId: 'zone_paparazzi',
    reliability: 'smoking_gun',
    keywords: ['录屏', '聊天记录', '网暴', '韭菜', '前女友'],
  },
  {
    id: 'clue_scandal_rival_blackmail',
    scenarioId: 'celebrity_scandal',
    title: '公关作战室撤热搜＋甩锅助理预案',
    summary: '白板会议纪要曝光程岚准备花八位数买断狗仔或让无辜助理顶锅，一旦外泄将彻底引爆路人与大粉头周糖的反噬。',
    sourceNpcId: 'npc_fanlead',
    sourceNpcName: '周糖',
    targetNpcId: 'npc_agent',
    zoneId: 'zone_warroom',
    reliability: 'verified',
    keywords: ['撤热搜', '助理', '顶锅', '水军', '封口费'],
  },

  // ---- Ming Silk Reform (改稻为桑：嘉靖四十年浙江七日) -----------------------
  {
    id: 'clue_ming_dike_order',
    scenarioId: 'ming_silk_reform',
    title: '按察使司夜掘分水堤手谕残笺',
    summary: '新安江堤口查获的半纸密札盖有按察司暗印，写明借春汛夜挖淳安分水堤，再由官商趁灾半价收买民田推行「以改兼赈」。',
    sourceNpcId: 'npc_qidazhu',
    sourceNpcName: '齐大柱',
    targetNpcId: 'npc_hemaocai',
    zoneId: 'zone_chunan_dike',
    reliability: 'smoking_gun',
    keywords: ['分水堤', '毁堤', '淹田', '河工', '手谕', '火药', '何茂才'],
  },
  {
    id: 'clue_ming_shen_ledger',
    scenarioId: 'ming_silk_reform',
    title: '沈家丝行二十年官商分润真账',
    summary: '沈一石暗柜底册逐笔载明：江南织造局采买生丝虚报三成、布政使司与京城严府抽成四成，所谓江南首富早被掏成空壳。',
    sourceNpcId: 'npc_shenyishi',
    sourceNpcName: '沈一石',
    targetNpcId: 'npc_yangjinshui',
    zoneId: 'zone_shen_warehouse',
    reliability: 'smoking_gun',
    keywords: ['沈一石', '账本', '暗账', '分润', '丝行', '织造局', '亏空', '五十万匹'],
  },
  {
    id: 'clue_ming_grain_shortage',
    scenarioId: 'ming_silk_reform',
    title: '严州官仓实存与贱买民田文契',
    summary: '海瑞亲勘的淳安建德粮簿证实：两县常平仓余粮仅敷十八日，布政使司却已私印三千份「每亩五两」的灾后强买田契。',
    sourceNpcId: 'npc_hairui',
    sourceNpcName: '海瑞',
    targetNpcId: 'npc_zhengmichang',
    zoneId: 'zone_chunan_dike',
    reliability: 'verified',
    keywords: ['余粮', '官仓', '田契', '买田', '兼并', '淳安', '口粮', '郑泌昌'],
  },
  {
    id: 'clue_ming_court_letter',
    scenarioId: 'ming_silk_reform',
    title: '严世蕃催办五十万匹丝绸密札',
    summary: '布政使司夹壁密信显露：严府严令浙江不计代价完成丝绸死单，并暗示若胡宗宪掣肘，便以「抗倭虚糜军饷」参劾并架空抚院。',
    sourceNpcId: 'npc_tanlun',
    sourceNpcName: '谭纶',
    targetNpcId: 'npc_zhengmichang',
    zoneId: 'zone_provincial_office',
    reliability: 'smoking_gun',
    keywords: ['严世蕃', '密札', '题本', '军饷', '严党', '内阁', '架空'],
  },
];

// ============================================================================
// BRANCHING CRISIS DILEMMAS BY SCENARIO (Frostpunk / Suzerain / Disco Elysium)
// ============================================================================

export const SCENARIO_DILEMMAS: DilemmaBlueprint[] = [
  // ======================== 1. LAYOFF EVE (5 Dilemmas) =======================
  {
    id: 'dil_layoff_1_printer_storm',
    scenarioId: 'layoff_eve',
    minTick: 3,
    title: '茶水间“30%名单”发酵：高管静默还是全员摊牌？',
    subtitle: 'CRISIS DILEMMA · 01',
    urgency: 'high',
    speakerNpcId: 'npc_hrbp',
    speakerName: '苏婉',
    speakerRole: '高级HRBP',
    zoneId: 'hr_glassbox',
    story:
      '不到三小时，那半页打印机残页已经被拍成高清图传遍了每一个技术群。研发工位大厅里没人再敲代码，所有人都在盯着顶层总裁办的电梯。苏婉攥着真正的名单文件夹推开会议室门，声音发紧：“沈总要求封锁消息直到周五下班，可脉脉热榜已经在倒计时了——再不表态，今晚核心团队就会散！”',
    quote: '“要么现在就把真相和补偿标准亮在阳光下，要么就得准备好迎接一场彻底失控的公关海啸。”',
    choices: [
      {
        id: 'ch_layoff1_transparent',
        label: '召开全员紧急答疑会，承认瘦身但承诺 N+3 透明补偿',
        stanceTag: '公开透明',
        description: '打破高管沉默，提前公开真实瘦身比例（18%）并保证已满半年期权按比例折现，代价是现金流骤减且触怒强硬董事。',
        riskHint: '信任 +14 · 恐慌 -12 · 士气 +10 / 资源 -12 · 高管压力上升',
        immediateEffects: {
          vitals: { trust: 14, panic: -12, morale: 10, resources: -12, order: 4 },
          ruleDelta: { informationTransparency: 18, rumorVirality: -14 },
          npcMoodShift: [
            { npcId: 'npc_hrbp', mood: 'hopeful', stress: -14, trust: 12 },
            { npcId: 'npc_vp', mood: 'angry', anger: 15, stress: 10 },
            { npcId: 'npc_cto', mood: 'hopeful', hope: 14, trust: 10 },
          ],
          relationshipDelta: [
            { fromNpcId: 'npc_cto', toNpcId: 'npc_vp', delta: -12 },
            { fromNpcId: 'npc_tech_lead', toNpcId: 'npc_cto', delta: 12 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_layoff_hrbp_list')!,
          outcomeHeadline: '【全员摊牌】星云管理层提前公布透明补偿底线，工位区紧绷神经初现松动',
          outcomeNarrative: '坦诚虽然令账面现金流瞬间承压，却硬生生掐灭了“卡期权血洗30%”的最毒流言。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：董事会质询补偿成本超支',
          description: '强硬派投资人来电质问高额N+3方案吞噬了三个月跑道资金，要求立刻证明研发交付效率。',
          vitals: { resources: -6, trust: 5 },
          headline: '【董事施压】慷慨补偿换来人心稳定，但资本方开始盯紧现金流红线',
        },
      },
      {
        id: 'ch_layoff1_deny',
        label: '发布严正辟谣信，启动IT水印溯源追查泄密者',
        stanceTag: '铁腕维稳',
        description: '将残页定性为“废弃的早期压力测试草稿”，同时由安全部门排查打印日志震慑内网传播。',
        riskHint: '秩序 +12 · 资源 +4 / 信任 -14 · 恐慌 +10 · 谣言反噬',
        immediateEffects: {
          vitals: { order: 12, resources: 4, trust: -14, panic: 10, morale: -10 },
          ruleDelta: { orderEnforcement: 16, informationTransparency: -14 },
          npcMoodShift: [
            { npcId: 'npc_vp', mood: 'scheming', stress: -8 },
            { npcId: 'npc_union_fe', mood: 'angry', anger: 18, trust: -15 },
            { npcId: 'npc_gossip_pm', mood: 'panicked', fear: 20 },
          ],
          spawnRumor: {
            title: 'IT正在查聊天记录抓内鬼',
            content: '高层非但不解释裁员，反而开始查全员打印机与内网聊天水印，人人自危！',
            truthfulness: 75,
            virality: 88,
            emotionalCharge: 'anger',
          },
          outcomeHeadline: '【强硬辟谣】总裁办定性残页为伪造并启动泄密溯源，内网匿名区瞬间炸锅',
          outcomeNarrative: '高压追查短暂压住了公开议论，但私聊群里的愤怒与不信任像干柴一样被彻底点着。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：核心骨干私下接通猎头热线',
          description: '溯源查内鬼令多位资深工程师寒心，中庭咖啡吧与大堂里的猎头预约排到了深夜。',
          vitals: { trust: -8, resources: -6, panic: 7 },
          headline: '【信任反噬】查内鬼令老员工心寒，多位技术骨干被目击与猎头密谈',
        },
      },
      {
        id: 'ch_layoff1_secret_buyout',
        label: '私下定向稳住核心架构师，对外继续冷处理',
        stanceTag: '分化拉拢',
        description: '给陆燃、韩景川等前10%王牌密发留任奖金承诺，换取生产集群安全，而对普通员工保持沉默。',
        riskHint: '资源 -5 · 秩序 +6 / 信任 -8 · 基层工团愤怒暴涨（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { order: 6, resources: -5, trust: -8, panic: 6, morale: -6 },
          npcMoodShift: [
            { npcId: 'npc_algo_eng', mood: 'calm', hope: 14, fear: -12 },
            { npcId: 'npc_union_fe', mood: 'angry', anger: 16 },
            { npcId: 'npc_intern', mood: 'panicked', fear: 18 },
          ],
          relationshipDelta: [
            { fromNpcId: 'npc_union_fe', toNpcId: 'npc_tech_lead', delta: -18 },
            { fromNpcId: 'npc_vp', toNpcId: 'npc_algo_eng', delta: 20 },
          ],
          outcomeHeadline: '【秘密分化】核心大牛获密信安抚，基层与实习生则陷入更深的被弃焦虑',
          outcomeNarrative: '管理层暂时按住了核心集群的风险，却在大厦内部撕开了一道刺眼的阶层裂口。',
        },
        delayedRipple: {
          delayTicks: 4,
          title: '余波：“少数人有留任奖”消息走漏',
          description: '分化安抚的截图还是传到了天台吸烟角，基层自救联盟的怒火转向了整个高层。',
          vitals: { order: -9, morale: -8, panic: 8 },
          headline: '【分化败露】秘密留任奖金曝光，基层自救联盟酝酿联合抵制',
        },
      },
    ],
  },
  {
    id: 'dil_layoff_2_server_leverage',
    scenarioId: 'layoff_eve',
    minTick: 8,
    triggerCondition: (w) => w.environment.vitals.panic >= 52 || w.environment.vitals.trust <= 46,
    title: '核心机房对峙：陆燃手握生产集群密钥',
    subtitle: 'CRISIS DILEMMA · 02',
    urgency: 'critical',
    speakerNpcId: 'npc_tech_lead',
    speakerName: '陆燃',
    speakerRole: '首席基础架构师',
    zoneId: 'server_room',
    story:
      '核心机房低温风扇呼啸。陆燃把工牌拍在机柜上，身后站着脸色铁青的数据库工程师许默：“距离我们这批老员工的期权行权只剩11天。如果今天下午没有书面加速归属承诺，我们就按合规流程休年假——明天早高峰百万QPS流量进来，谁爱值班谁去值班。”',
    quote: '“八个月通宵扛集群的时候叫我们合伙人，临行权十一天叫我们冗余成本？”',
    choices: [
      {
        id: 'ch_layoff2_vest_promise',
        label: '由CTO林深担保，签署“核心研发期权不受裁员影响”协议',
        stanceTag: '兑现契约',
        description: '正面回应技术团队尊严，立刻拆解机房停摆雷区，但将大幅抬高公司财务兑付成本。',
        riskHint: '信任 +16 · 士气 +14 · 恐慌 -14 / 资源 -14',
        immediateEffects: {
          vitals: { trust: 16, morale: 14, panic: -14, resources: -14, order: 8 },
          npcMoodShift: [
            { npcId: 'npc_tech_lead', mood: 'hopeful', anger: -24, trust: 22, stress: -18 },
            { npcId: 'npc_dba', mood: 'calm', fear: -18, trust: 16 },
            { npcId: 'npc_cto', mood: 'hopeful', hope: 16 },
          ],
          relationshipDelta: [
            { fromNpcId: 'npc_tech_lead', toNpcId: 'npc_cto', delta: 18 },
            { fromNpcId: 'npc_tech_lead', toNpcId: 'npc_vp', delta: 10 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_layoff_cto_counterplan')!,
          outcomeHeadline: '【契约守诺】林深现场签字保障研发期权归属，核心机房危机化险为夷',
          outcomeNarrative: '陆燃重新戴回工牌坐回控制台，整个研发大厅爆发出罕见的掌声。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：产品与运营线要求同等待遇',
          description: '研发获签期权保障后，其他部门开始集体要求签署同等书面承诺，管理层谈判压力陡增。',
          vitals: { resources: -5, morale: 6 },
        },
      },
      {
        id: 'ch_layoff2_revoke_access',
        label: '强硬吊销陆燃机房门禁，紧急调派外包接管',
        stanceTag: '强行接管',
        description: '绝不向“技术挟持”低头，立刻由安保收回权限并冻结账号，冒着线上大面积故障的风险立威。',
        riskHint: '秩序 +8 / 信任 -18 · 恐慌 +16 · 资源 -10 · 极高宕机风险',
        immediateEffects: {
          vitals: { order: 8, trust: -18, panic: 16, resources: -10, morale: -16 },
          ruleDelta: { orderEnforcement: 18 },
          npcMoodShift: [
            { npcId: 'npc_tech_lead', mood: 'angry', anger: 28, trust: -30 },
            { npcId: 'npc_dba', mood: 'panicked', fear: 24, anger: 18 },
            { npcId: 'npc_headhunter', mood: 'hopeful', hope: 22 },
          ],
          outcomeHeadline: '【机房夺权】陆燃权限被当场冻结，全大厦研发团队陷入哗然！',
          outcomeNarrative: '保安送走首席架构师的画面被拍成短视频，短短十分钟冲上科技圈头条。',
        },
        delayedRipple: {
          delayTicks: 2,
          title: '余波：推理集群证书轮换失败引发502雪崩！',
          description: '正如陆燃警告，无人知晓的底层定时任务在午后触发异常，大客户API全线报错。',
          vitals: { resources: -14, order: -12, panic: 14 },
          headline: '【系统雪崩】接管后核心推理集群大面积宕机，大客户索赔电话打爆前台',
        },
      },
      {
        id: 'ch_layoff2_expose_audit',
        label: '亮出《审计导出铁证》倒逼总裁办与技术派坐回谈判桌',
        stanceTag: '证据破局',
        description: '利用已掌握的后台异常导出证据迫使沈致远放弃卡期权算盘，促成高管降薪+研发留任的折中协议！',
        riskHint: '信任 +18 · 秩序 +12 · 恐慌 -16 · 公信力 +10（需线索：审计截图 或 消耗 2 命运点）',
        fateCost: 2,
        requiredClueId: 'clue_layoff_audit_export',
        immediateEffects: {
          vitals: { trust: 18, order: 12, panic: -16, morale: 14, resources: -4 },
          ruleDelta: { informationTransparency: 20 },
          credibilityDelta: 10,
          npcMoodShift: [
            { npcId: 'npc_vp', mood: 'anxious', fear: 18, stress: 16 },
            { npcId: 'npc_tech_lead', mood: 'determined', anger: -20, trust: 20 },
          ],
          outcomeHeadline: '【铁证和解】后台筛选证据迫使高管让步，总裁办与研发签下体面共生协议',
          outcomeNarrative: '铁证面前无人再敢耍花招，沈致远被迫接受林深的高管降薪换留任方案。',
        },
      },
    ],
  },
  {
    id: 'dil_layoff_3_media_ambush',
    scenarioId: 'layoff_eve',
    minTick: 13,
    title: '大堂媒体狙击：江晚照的十万+爆文只差按下发布键',
    subtitle: 'CRISIS DILEMMA · 03',
    urgency: 'critical',
    speakerNpcId: 'npc_reporter',
    speakerName: '江晚照',
    speakerRole: '知名科技自媒体主笔',
    zoneId: 'lobby_press',
    story:
      '星云大厦一楼玻璃大堂外飘着霓虹细雨。公关总监唐镜脸色煞白地拦在旋转门前——知名自媒体主笔江晚照正举着手机，草稿箱里躺着《百亿AI神话崩塌前夜：星云血裁与期权骗局》。“我有两位内部线人录音，十五分钟内没官方独家回应，我就直接全网推送！”',
    quote: '“要么给我一句配得上头条的真话，要么今晚八点热搜第一见。”',
    choices: [
      {
        id: 'ch_layoff3_open_interview',
        label: '接受江晚照公开直播专访，坦承转型阵痛并公开承诺底线',
        stanceTag: '险中求胜',
        description: '化被动为主动，让媒体直接监督公司履行公平补偿与研发保护，彻底抢占叙事制高点。',
        riskHint: '信任 +14 · 恐慌 -10 · 透明度 +16 / 短期估值波动（资源 -8）',
        immediateEffects: {
          vitals: { trust: 14, panic: -10, morale: 10, resources: -8, order: 6 },
          ruleDelta: { informationTransparency: 16, rumorVirality: -16 },
          npcMoodShift: [
            { npcId: 'npc_reporter', mood: 'calm', anger: -12, trust: 18 },
            { npcId: 'npc_pr_dir', mood: 'hopeful', stress: -18 },
          ],
          outcomeHeadline: '【逆风专访】星云罕见开放媒体直击转型细节，舆论风向由声讨转向理性观望',
          outcomeNarrative: '江晚照改写了标题——《直面寒冬的独角兽：星云大厦透明改革实录》。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：口碑反转吸引新战投接触',
          description: '体面处理危机的报道赢得行业尊重，一家重视长期主义的机构主动发来融资意向。',
          vitals: { resources: 10, morale: 8, trust: 6 },
        },
      },
      {
        id: 'ch_layoff3_legal_threat',
        label: '发送律师函警告并动用公关撤稿施压',
        stanceTag: '强力控评',
        description: '以“侵犯商业秘密与诽谤”威胁江晚照删稿，并紧急联络平台公关压制热搜。',
        riskHint: '秩序 +6 / 信任 -16 · 恐慌 +12 · 极易引发全网“史翠珊效应”大爆发',
        immediateEffects: {
          vitals: { order: 6, trust: -16, panic: 12, morale: -12 },
          ruleDelta: { rumorVirality: 16, informationTransparency: -14 },
          npcMoodShift: [
            { npcId: 'npc_reporter', mood: 'angry', anger: 26 },
            { npcId: 'npc_pr_dir', mood: 'anxious', stress: 18 },
          ],
          outcomeHeadline: '【律师函反噬】星云强硬发函威慑媒体，截图反被全网二次疯转！',
          outcomeNarrative: '封口失败演变成全网群嘲，连大堂外的路人都在刷“星云大厦今晚谁走人”。',
        },
        delayedRipple: {
          delayTicks: 2,
          title: '余波：多家官媒跟进评论职场契约精神',
          description: '公关危机全面破圈，客户续约团队电话被打爆。',
          vitals: { resources: -10, trust: -10, panic: 10 },
        },
      },
      {
        id: 'ch_layoff3_redirect_headhunter',
        label: '向江晚照抛出“竞品雇猎头恶意造谣挖角”的独家反杀料',
        stanceTag: '移花接木',
        description: '把舆论炮火精准引向在咖啡吧造谣搅局的顶级猎头顾明轩与幕后竞品，转移公众视线。',
        riskHint: '恐慌 -8 · 秩序 +10 · 信任 +6 / 猎头派彻底反目（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { order: 10, panic: -8, trust: 6, resources: 4 },
          npcMoodShift: [
            { npcId: 'npc_headhunter', mood: 'panicked', fear: 28, anger: 24 },
            { npcId: 'npc_reporter', mood: 'determined', hope: 16 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_layoff_headhunter_bounty')!,
          outcomeHeadline: '【舆论反杀】爆文转向起底“恶意造谣猎头产业链”，星云内部短暂一致对外',
          outcomeNarrative: '顾明轩被大堂安保礼貌请出大楼，员工们的怒火暂时被外部黑手分流。',
        },
      },
    ],
  },
  {
    id: 'dil_layoff_4_final_friday',
    scenarioId: 'layoff_eve',
    minTick: 18,
    title: '周五黎明终极投票：重组新章还是彻底分裂？',
    subtitle: 'CRISIS DILEMMA · FINALE',
    urgency: 'critical',
    speakerNpcId: 'npc_cto',
    speakerName: '林深',
    speakerRole: '联合创始人兼CTO',
    zoneId: 'exec_lounge',
    story:
      '距离周五下午六点最终截止线只剩最后几个小时。总裁办长桌两侧坐着沈致远、林深、陆燃与员工代表陈野。窗外城市渐亮，所有人的眼睛都通红。桌上摆着三份截然不同的终极方案——这一签，将决定星云科技在史书里的结局。',
    quote: '“三十六小时的暗战该收官了。我们要保住估值报表，还是要保住这群造梦的人？”',
    choices: [
      {
        id: 'ch_layoff4_shared_sacrifice',
        label: '签署《全员共克时艰宪章》：高管降薪40% + 零暴力裁员 + 透明期权池',
        stanceTag: '破晓共识',
        description: '用管理层的真金白银换取全员空前凝聚，彻底粉碎谣言与内耗，代价是短期储备金大幅收缩。',
        riskHint: '信任 +20 · 士气 +20 · 恐慌 -18 · 秩序 +12 / 资源 -12',
        immediateEffects: {
          vitals: { trust: 20, morale: 20, panic: -18, order: 12, resources: -12 },
          ruleDelta: { informationTransparency: 20, rumorVirality: -20 },
          narrativeFlags: ['layoff_reconciled'],
          outcomeHeadline: '【破晓宪章】星云高管宣布集体降薪保研发，大厦熬过最漫长的36小时！',
          outcomeNarrative: '天亮时，工位大厅没有出现一只搬家纸箱，反而亮起了新的版本发布倒计时。',
        },
      },
      {
        id: 'ch_layoff4_surgical_cut',
        label: '执行冷峻精准瘦身：果断裁撤20%边缘线，全额守住盈利跑道',
        stanceTag: '资本效率',
        description: '按沈致远的冷酷财务模型一刀切到位，立刻把现金流与秩序拉回安全线，但不可逆地损伤温度与信任。',
        riskHint: '资源 +18 · 秩序 +14 / 信任 -12 · 士气 -12 · 恐慌 +6',
        immediateEffects: {
          vitals: { resources: 18, order: 14, trust: -12, morale: -12, panic: 6 },
          ruleDelta: { resourceScarcity: -16, orderEnforcement: 14 },
          outcomeHeadline: '【冰冷瘦身】星云完成20%精准裁撤保住现金流，资本市场拍手称快而工位寂静无声',
          outcomeNarrative: '估值保住了，但曾经灯火通明的创业理想主义，在这一天悄然落幕。',
        },
      },
      {
        id: 'ch_layoff4_spinoff_bet',
        label: '豪赌业务分拆：让研发派带核心开源项目独立孵化，彻底打破旧格局',
        stanceTag: '破局豪赌',
        description: '允许林深与陆燃带队拆分新实体，保留母公司股权联动——充满不确定性却可能诞生传奇。',
        riskHint: '士气 +16 · 信任 +10 / 秩序 -10 · 资源 -8 · 高波动结局',
        fateCost: 1,
        immediateEffects: {
          vitals: { morale: 16, trust: 10, order: -10, resources: -8, panic: -6 },
          outcomeHeadline: '【裂变新生】星云宣布分拆核心AI实验室独立运营，一场危机意外催生新物种！',
          outcomeNarrative: '旧秩序轰然解体的同时，新的技术火种在大厦天台点燃。',
        },
      },
    ],
  },

  // ======================== 2. FROSTRING-7 (4 Dilemmas) ======================
  {
    id: 'dil_frost_1_vault_c',
    scenarioId: 'frost_ring',
    minTick: 3,
    title: 'C区铁门告急：工团抡起扳手要求当场开仓！',
    subtitle: 'CRISIS DILEMMA · 01',
    urgency: 'critical',
    speakerNpcId: 'npc_miner_boss',
    speakerName: '雷震',
    speakerRole: '反应堆工团领袖',
    zoneId: 'sector_c',
    story:
      'C区密闭仓库外的走廊挤满了举着矿灯的工人。雷震提着沾满霜雪的铁扳手，与治安队长霍刚的防暴盾牌只隔三步。白芷医师在人群边缘焦急呐喊——医疗站的儿童病房今晚急需高效滤芯，而总督秦寒山死守着“应对救援延误7天”的保底底线。',
    quote: '“里面明明锁着新滤芯和牛肉罐头！让卖命的人喝冰汤，今天不开门谁也别想走！”',
    choices: [
      {
        id: 'ch_frost1_open_committee',
        label: '成立三方监督委员会，公开清点并先拨一半物资救急救病',
        stanceTag: '公开共治',
        description: '把秦寒山的“保底预案”坦诚摆在居民面前，由医护、矿工与议会共同掌管剩余一半火种。',
        riskHint: '信任 +16 · 恐慌 -14 · 士气 +12 / 资源 -10（提前消耗储备）',
        immediateEffects: {
          vitals: { trust: 16, panic: -14, morale: 12, resources: -10, order: 6 },
          ruleDelta: { informationTransparency: 20, resourceScarcity: -10 },
          npcMoodShift: [
            { npcId: 'npc_miner_boss', mood: 'calm', anger: -22, trust: 18 },
            { npcId: 'npc_doctor', mood: 'hopeful', hope: 18, stress: -14 },
            { npcId: 'npc_governor', mood: 'anxious', stress: 10 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_frost_vault_manifest')!,
          outcomeHeadline: '【阳光开仓】C区秘库接受三方联合清点，医疗站滤芯第一时间送达！',
          outcomeNarrative: '当居民亲眼看见“保底7日预案”并非高官私享，剑拔弩张的怒火瞬间化作了沉重的默契。',
        },
        delayedRipple: {
          delayTicks: 4,
          title: '余波：严寒加剧导致提前动用的储备见底',
          description: '暴风雪比预期更猛，大家开始庆幸至少保住了人心与团结，但不得不压缩热汤份量。',
          vitals: { resources: -8, trust: 6 },
        },
      },
      {
        id: 'ch_frost1_force_hold',
        label: '支持总督武力守门，以应急条例强行驱散聚集矿工',
        stanceTag: '铁腕秩序',
        description: '保住100%战略储备以防救援延迟，但治安队与矿工的正面冲突将彻底撕裂庇护所。',
        riskHint: '秩序 +14 · 资源 +8 / 信任 -18 · 恐慌 +14 · 士气 -16',
        immediateEffects: {
          vitals: { order: 14, resources: 8, trust: -18, panic: 14, morale: -16 },
          ruleDelta: { orderEnforcement: 20, informationTransparency: -14 },
          npcMoodShift: [
            { npcId: 'npc_miner_boss', mood: 'angry', anger: 26 },
            { npcId: 'npc_sec_cap', mood: 'anxious', stress: 22 },
            { npcId: 'npc_young_miner', mood: 'angry', anger: 28 },
          ],
          outcomeHeadline: '【铁门戒严】治安队鸣枪示警驱散C区人群，穹顶陷入冰冷死寂',
          outcomeNarrative: '秘库保住了，可雷震临走前那句“今晚反应堆自己看着办”让所有人心底发寒。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：年轻矿工暗中放慢反应堆除霜节奏',
          description: '消极怠工在管道区悄然蔓延，供氧压强开始出现危险波动。',
          vitals: { resources: -10, order: -8, panic: 10 },
        },
      },
      {
        id: 'ch_frost1_med_only',
        label: '只放行白芷医师取走医疗滤芯，口粮仍锁封但公布完整账册',
        stanceTag: '精准折中',
        description: '先救人道底线安抚霍刚与林素心，同时用透明账本争取矿工48小时耐心。',
        riskHint: '信任 +10 · 秩序 +8 · 恐慌 -8 / 资源 -4（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { trust: 10, order: 8, panic: -8, resources: -4, morale: 6 },
          ruleDelta: { informationTransparency: 12 },
          npcMoodShift: [
            { npcId: 'npc_sec_cap', mood: 'hopeful', trust: 16, stress: -12 },
            { npcId: 'npc_mother', mood: 'hopeful', fear: -18 },
          ],
          outcomeHeadline: '【生命优先】C区特批医疗滤芯出库并张贴全舱账册，对峙暂告缓和',
          outcomeNarrative: '霍刚亲手把滤芯递给白芷时红了眼眶，人群缓缓让出一条通道。',
        },
      },
    ],
  },
  {
    id: 'dil_frost_2_radio_truth',
    scenarioId: 'frost_ring',
    minTick: 8,
    title: '广播塔杂音：是否如实播报微弱的救援信号？',
    subtitle: 'CRISIS DILEMMA · 02',
    urgency: 'high',
    speakerNpcId: 'npc_anchor',
    speakerName: '夏岚',
    speakerRole: '全舱广播员',
    zoneId: 'airlock_gate',
    story:
      '全舱广播站里电流嘶嘶作响。夏岚摘下耳机，指尖微微颤抖：“我们截获了破冰救援队的一段残缺电波——他们还活着，但被暴风雪困在冰脊外，可能要推迟至少18小时才能抵达。灰袍先知莫沉正在食堂宣称‘外界早已死绝’。我要播实话，还是播一个让所有人安心的‘美化版倒计时’？”',
    quote: '“说真话可能让人崩溃，可一旦被拆穿撒谎，这座穹顶最后一点希望就会彻底熄灭。”',
    choices: [
      {
        id: 'ch_frost2_broadcast_raw',
        label: '直接向全舱公放原始电波录音，号召全员咬牙多撑18小时',
        stanceTag: '残酷真相',
        description: '让每个人亲耳听见救援车队还活着的声音，同时坦承必须多扛18小时并动员志愿除霜队。',
        riskHint: '信任 +16 · 士气 +14 · 恐慌 -12 / 短期能耗上升（资源 -6）',
        immediateEffects: {
          vitals: { trust: 16, morale: 14, panic: -12, resources: -6, order: 6 },
          ruleDelta: { informationTransparency: 18, rumorVirality: -18 },
          npcMoodShift: [
            { npcId: 'npc_preacher', mood: 'anxious', fear: 18 },
            { npcId: 'npc_scout', mood: 'hopeful', hope: 20 },
            { npcId: 'npc_anchor', mood: 'determined', stress: -16 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_frost_flare_photo')!,
          outcomeHeadline: '【破冰回响】广播站公放救援队原始电波，末日谣言在真实杂音前不攻自破！',
          outcomeNarrative: '沙哑的无线电人声穿过每一条冰冷走廊，食堂里好几位居民瞬间抱头痛哭。',
        },
      },
      {
        id: 'ch_frost2_white_lie',
        label: '隐瞒延迟实情，由总督宣布“车队正准时逼近”以维稳',
        stanceTag: '善意谎言',
        description: '避免居民因延误陷入绝望，用高昂的官方捷报短暂提振秩序，但埋下穿帮的定时炸弹。',
        riskHint: '秩序 +10 · 恐慌 -10（短期） / 3刻后恐慌与信任大反噬！',
        immediateEffects: {
          vitals: { order: 10, panic: -10, morale: 8, trust: -4 },
          ruleDelta: { informationTransparency: -16 },
          outcomeHeadline: '【官方捷报】广播宣称救援车队按期抵近，居民欢呼却暗藏隐忧',
          outcomeNarrative: '人群暂时散去，唯有夏岚盯着暗淡的信号示波器一夜未眠。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：约定时间过去仍无车队，民众怒斥官府撒谎！',
          description: '气闸外依旧只有呼啸风雪，莫沉趁机高呼“我早就说过他们在骗人”，信任雪崩！',
          vitals: { trust: -18, panic: 18, order: -12, morale: -14 },
          headline: '【谎言穿帮】救援逾期未至引发剧烈愤怒，全舱公信力跌入冰点',
        },
      },
      {
        id: 'ch_frost2_relay_mission',
        label: '批准陆远行冒死二次出舱架设中继天线，直连破冰车队！',
        stanceTag: '孤勇破局',
        description: '拨出最珍贵的防寒电池与高热口粮支援雪原侦察员，博取彻底提速救援的奇迹。',
        riskHint: '士气 +18 · 信任 +12 · 恐慌 -16 / 资源 -12（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { morale: 18, trust: 12, panic: -16, resources: -12, order: 8 },
          npcMoodShift: [{ npcId: 'npc_scout', mood: 'determined', hope: 22 }],
          outcomeHeadline: '【雪原孤勇】侦察员陆远行背负中继天线跃入零下60度极夜！',
          outcomeNarrative: '全穹顶居民隔着厚重的气闸观测窗默默送行，那一刻所有阵营成见仿佛都融化了。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：中继天线架设成功，救援队锁定精准航向！',
          description: '陆远行冻伤归来，却带回了破冰车队提速12小时的精准定位信号！',
          vitals: { morale: 16, panic: -14, trust: 10 },
          headline: '【奇迹捷报】中继信号贯通极夜，破冰先锋车队已肉眼可见！',
        },
      },
    ],
  },
  {
    id: 'dil_frost_3_overdrive_reactor',
    scenarioId: 'frost_ring',
    minTick: 14,
    title: '反应堆过载抉择：牺牲水培温室还是强行超频供氧？',
    subtitle: 'CRISIS DILEMMA · 03',
    urgency: 'critical',
    speakerNpcId: 'npc_reactor_eng',
    speakerName: '陈工',
    speakerRole: '供氧与反应堆总工',
    zoneId: 'reactor_core',
    story:
      '零下80度的暴风雪把主供氧塔外墙冻得咯吱作响。陈工满脸煤灰冲进指挥室：“热能回路扛不住全舱同时供暖了！二选一：要么切断水培温室供暖保住医疗站和居住舱，要么把反应堆推上120%危险超频扛过今晚！”',
    quote: '“热力学不听政治演讲。三十秒内拍板，否则主阀门一起冻裂！”',
    choices: [
      {
        id: 'ch_frost3_cut_hydro',
        label: '忍痛切断水培温室供暖，集中热能保住生命线',
        stanceTag: '理性断臂',
        description: '确保反应堆零爆炸风险与医疗站温暖，但绿色温室一夜冻毁，黑市与居民陷入长期物资恐慌。',
        riskHint: '秩序 +10 · 恐慌 -6 / 资源 -14 · 士气 -10',
        immediateEffects: {
          vitals: { order: 10, panic: -6, resources: -14, morale: -10, trust: 4 },
          npcMoodShift: [
            { npcId: 'npc_reactor_eng', mood: 'calm', stress: -14 },
            { npcId: 'npc_mother', mood: 'anxious', fear: 14 },
          ],
          outcomeHeadline: '【断臂求生】水培温室一夜冰封，热能全部回流医疗站与居住区',
          outcomeNarrative: '霜花爬满最后一排绿叶蔬菜，但主供氧塔的指针终于稳稳停在了安全绿区。',
        },
      },
      {
        id: 'ch_frost3_overdrive',
        label: '命令反应堆120%超频运行，矿工工团轮班人工除霜！',
        stanceTag: '燃尽孤注',
        description: '一个舱都不放弃！用一线工程师的血肉之躯与高昂斗志硬扛极夜巅峰。',
        riskHint: '资源 +12 · 士气 +16 · 信任 +10 / 恐慌 +8 · 过载损耗余波',
        immediateEffects: {
          vitals: { resources: 12, morale: 16, trust: 10, panic: 8, order: 4 },
          npcMoodShift: [
            { npcId: 'npc_miner_boss', mood: 'determined', hope: 16, stress: 14 },
            { npcId: 'npc_reactor_eng', mood: 'determined', stress: 20 },
          ],
          outcomeHeadline: '【百二超频】反应堆嘶鸣如巨龙，全舱自发轮班铲冰守住每一寸温暖！',
          outcomeNarrative: '滚烫蒸汽与漫天风雪交锋，极夜中人们记住的不再是猜忌，而是彼此递出的热茶。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：辅助蒸汽阀疲劳泄漏，急需紧急抢修',
          description: '超频留下了高额维修代价，但全舱团结度空前高涨。',
          vitals: { resources: -8, morale: 6 },
        },
      },
      {
        id: 'ch_frost3_raid_smuggler',
        label: '突袭水培区地下黑市，缴获阿九囤积的非法热能电池与滤芯！',
        stanceTag: '雷霆肃贪',
        description: '利用黑市走私线索一举查抄发国难财的地下储备，既救温室又稳供氧！',
        riskHint: '资源 +16 · 信任 +12 · 秩序 +12 · 恐慌 -12（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { resources: 16, trust: 12, order: 12, panic: -12, morale: 12 },
          npcMoodShift: [{ npcId: 'npc_smuggler', mood: 'panicked', fear: 32, anger: 20 }],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_frost_blackmarket_duct')!,
          outcomeHeadline: '【雷霆抄库】黑市暗仓被当场端掉，十余组高效滤芯重回全舱公库！',
          outcomeNarrative: '黑鼠阿九被当众押过食堂广场，居民的焦虑瞬间转为扬眉吐气的欢呼。',
        },
      },
    ],
  },
  {
    id: 'dil_frost_4_dawn_charter',
    scenarioId: 'frost_ring',
    minTick: 19,
    title: '破冰前夜：穹顶未来属于谁的秩序？',
    subtitle: 'CRISIS DILEMMA · FINALE',
    urgency: 'critical',
    speakerNpcId: 'npc_governor',
    speakerName: '秦寒山',
    speakerRole: '穹顶总督',
    zoneId: 'council_chamber',
    story:
      '破冰车队的引擎低鸣已隐约透过冰层传来。但在气闸打开前，议会大厅里的权力清算提前到来：秦寒山手握总督印章，雷震代表矿工要求废除战时独裁，白芷希望确立永久公民议会。你如何为霜环七号的极夜画下句点？',
    quote: '“活下来只是上半场。我们带着怎样的规则走出这扇气闸，才决定人类配不配拥有黎明。”',
    choices: [
      {
        id: 'ch_frost4_civic_assembly',
        label: '颁布《霜环公民宪章》：解除戒严，设立医护、矿工与议会共治席位',
        stanceTag: '黎明共治',
        description: '以制度和解收尾，把72小时血火考验凝结为全舱共享的民主与尊严。',
        riskHint: '信任 +20 · 士气 +18 · 恐慌 -16 · 秩序 +10',
        immediateEffects: {
          vitals: { trust: 20, morale: 18, panic: -16, order: 10 },
          ruleDelta: { informationTransparency: 20, orderEnforcement: -12 },
          outcomeHeadline: '【极夜破晓】《霜环公民宪章》获全舱欢呼通过，庇护所迎来真正黎明！',
          outcomeNarrative: '秦寒山缓缓放下戒严令印章，与雷震和白芷一同走向正在开启的一号气闸。',
        },
      },
      {
        id: 'ch_frost4_iron_command',
        label: '维持战时总督令直至彻底接管，绝不容许任何动摇秩序的杂音',
        stanceTag: '铁血存续',
        description: '彻底确立强权秩序，保障物资零损耗交接，但将自由与互信永远锁在冰层之下。',
        riskHint: '秩序 +22 · 资源 +14 / 信任 -14 · 士气 -12',
        immediateEffects: {
          vitals: { order: 22, resources: 14, trust: -14, morale: -12, panic: -6 },
          ruleDelta: { orderEnforcement: 22 },
          outcomeHeadline: '【铁壁霜环】总督以铁腕完成救援交接，庇护所幸存却再无昔日温情',
          outcomeNarrative: '秩序战胜了寒冬，只是没人再愿意直视总督冰冷的眼睛。',
        },
      },
      {
        id: 'ch_frost4_miners_takeover',
        label: '支持工团和平接管配给权，清算一切特权与暗箱账目',
        stanceTag: '工团新序',
        description: '由一线劳动者掌握庇护所话语权，极大振奋草根士气，但旧管理层崩溃引发短期震荡。',
        riskHint: '士气 +20 · 信任 +10 / 秩序 -14 · 资源 -6',
        immediateEffects: {
          vitals: { morale: 20, trust: 10, order: -14, resources: -6, panic: -4 },
          outcomeHeadline: '【工团掌灯】反应堆工团接管配给大厅，旧议会特权时代正式落幕',
          outcomeNarrative: '热汤不再分三六九等，穹顶迎来了喧嚣而炽热的新生。',
        },
      },
    ],
  },

  // ======================== 3. ECHO VALLEY (4 Dilemmas) ======================
  {
    id: 'dil_echo_1_tape_viral',
    scenarioId: 'echo_valley',
    minTick: 3,
    title: '“排污录音”刷爆全镇：立刻下架禁言还是公开频谱听证？',
    subtitle: 'CRISIS DILEMMA · 01',
    urgency: 'high',
    speakerNpcId: 'npc_journalist',
    speakerName: '林知微',
    speakerRole: '回声日报调查记者',
    zoneId: 'newsroom',
    story:
      '距离全民公投仅剩36小时，阿K在阁楼播客投放的18秒“鱼群绝迹录音”播放量突破五万。渔民们围在老码头群情激愤，财团律师要求镇政府立刻封杀播客账号，而调查记者林知微刚拿到可疑的AI频谱初检结果。',
    quote: '“捂住阿K的嘴只会把他变成烈士；唯有在广场大屏上逐帧拆解真相，才能唤醒被算法绑架的邻居。”',
    choices: [
      {
        id: 'ch_echo1_public_forensics',
        label: '在钟楼广场大屏直播独立频谱鉴定 + 同时质询财团真实环评！',
        stanceTag: '双线求真',
        description: '既揭穿阿K的AI拼接假录音，也当众逼财团摊开2℃升温风险——两头都得罪，但赢得真正公信力！',
        riskHint: '信任 +18 · 恐慌 -14 · 透明度 +22 / 短期财团不满（资源 -6）',
        immediateEffects: {
          vitals: { trust: 18, panic: -14, morale: 12, resources: -6, order: 8 },
          ruleDelta: { informationTransparency: 22, rumorVirality: -20 },
          npcMoodShift: [
            { npcId: 'npc_podcaster', mood: 'panicked', fear: 20, anger: 18 },
            { npcId: 'npc_journalist', mood: 'hopeful', hope: 18 },
            { npcId: 'npc_principal', mood: 'hopeful', trust: 16 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_echo_audio_splice')!,
          outcomeHeadline: '【阳光鉴伪】广场直播拆穿AI合成录音并追问环评，回声谷理性声音强势回归！',
          outcomeNarrative: '围观镇民第一次放下情绪标语，认真盯着大屏幕上的科学曲线。',
        },
      },
      {
        id: 'ch_echo1_ban_podcast',
        label: '顺从财团法务要求，由治安官查封阿K播客直播间',
        stanceTag: '强力封口',
        description: '迅速切断最猛烈的谣言扩音器，但立刻坐实“官商勾结打压真相”的阴谋论想象。',
        riskHint: '秩序 +8 · 资源 +6 / 信任 -18 · 恐慌 +14 · 地下流言失控',
        immediateEffects: {
          vitals: { order: 8, resources: 6, trust: -18, panic: 14, morale: -12 },
          ruleDelta: { orderEnforcement: 18, informationTransparency: -16 },
          spawnRumor: {
            title: '市政厅查封电台掩盖排污真相',
            content: '阿K刚曝出排污录音就被拔了网线，说明财团真的买通了市政厅！',
            truthfulness: 15,
            virality: 92,
            emotionalCharge: 'scandal',
          },
          outcomeHeadline: '【封麦风波】播客电台被断网查封，阴谋论反而在小镇私群疯狂病毒式裂变',
          outcomeNarrative: '阿K在广场台阶上举着大喇叭高呼“他们怕了”，反而收割了双倍同情票。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：摇摆选民倒向反对派',
          description: '连原本中立的郑明德校长都对粗暴封号表示强烈失望。',
          vitals: { trust: -10, morale: -8 },
        },
      },
      {
        id: 'ch_echo1_cafe_roundtable',
        label: '借灯塔咖啡馆召开“无镜头镇民圆桌夜话”，请海伯与镇长同桌',
        stanceTag: '社区共情',
        description: '绕开流量战场，让渔民、青年创业者与学者在温热咖啡香气中把真实恐惧摆上台面。',
        riskHint: '信任 +14 · 士气 +14 · 恐慌 -10（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { trust: 14, morale: 14, panic: -10, order: 6 },
          npcMoodShift: [
            { npcId: 'npc_guild_chief', mood: 'calm', anger: -16, trust: 14 },
            { npcId: 'npc_mayor', mood: 'hopeful', stress: -14 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_echo_guild_bottomline')!,
          outcomeHeadline: '【灯塔夜话】无摄像头圆桌打破对立坚冰，渔民与改革派首次互换真实底线',
          outcomeNarrative: '没有了直播弹幕的拱火，老船长和镇长终于想起他们曾一起在码头钓过鱼。',
        },
      },
    ],
  },
  {
    id: 'dil_echo_2_cooling_tech',
    scenarioId: 'echo_valley',
    minTick: 9,
    title: '两千万的良心差价：逼财团改用闭式零排系统？',
    subtitle: 'CRISIS DILEMMA · 02',
    urgency: 'critical',
    speakerNpcId: 'npc_scientist',
    speakerName: '苏博士',
    speakerRole: '海洋生态学者',
    zoneId: 'tech_pavilion',
    story:
      '海洋学者苏博士把一叠海湾洋流模型拍在展厅玻璃桌上：“技术上根本不是你死我活！只要超算中心采用闭式循环冷却，海湾温升为零、鱼群安然无恙——但维克多嫌多花两千万成本，正威胁说加条款就立刻撤资转投隔壁海湾！”',
    quote: '“你们是在谈一笔地产交易，还是在决定这片海湾未来一百年的呼吸？”',
    choices: [
      {
        id: 'ch_echo2_force_closed_loop',
        label: '强硬将“闭式零排 + 20%算力税直补渔民”写入公投绑定条款！',
        stanceTag: '生态红利',
        description: '以全镇联合立场硬刚资本最后通牒，要么体面共赢，要么请财团另谋高就。',
        riskHint: '信任 +18 · 士气 +16 · 恐慌 -12 / 短期投资博弈风险（资源 -6，3刻后见分晓）',
        immediateEffects: {
          vitals: { trust: 18, morale: 16, panic: -12, resources: -6, order: 8 },
          npcMoodShift: [
            { npcId: 'npc_lobbyist', mood: 'anxious', stress: 22 },
            { npcId: 'npc_scientist', mood: 'hopeful', hope: 20 },
            { npcId: 'npc_fisherman', mood: 'hopeful', anger: -22, fear: -18 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_echo_thermal_report')!,
          outcomeHeadline: '【绿色红线】回声谷强硬写入闭式零排与算力分红条款，财团连夜紧急评估！',
          outcomeNarrative: '全镇第一次在同一个诉求上站成一排，维克多收起了居高临下的微笑。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：财团总部最终妥协签字！',
          description: '深水低电价港址无可替代，星耀财团咬牙同意追加两千万闭式冷却预算，小镇赢得满堂彩！',
          vitals: { resources: 18, morale: 14, trust: 10 },
          headline: '【历史双赢】星耀财团签署闭式零排与渔港共管补充协议！',
        },
      },
      {
        id: 'ch_echo2_accept_cheap',
        label: '为留住百亿投资妥协让步，接受廉价开式冷却换取立刻拨款',
        stanceTag: '资本优先',
        description: '立刻拿回丰厚的财政注资与青年就业岗位，但彻底激怒渔港守护联盟与生态学者。',
        riskHint: '资源 +20 / 信任 -16 · 恐慌 +12 · 渔港封锁抗议风险',
        immediateEffects: {
          vitals: { resources: 20, trust: -16, panic: 12, order: -10, morale: -8 },
          npcMoodShift: [
            { npcId: 'npc_guild_chief', mood: 'angry', anger: 26 },
            { npcId: 'npc_fisherman', mood: 'angry', anger: 28 },
            { npcId: 'npc_entrepreneur', mood: 'hopeful', hope: 16 },
          ],
          outcomeHeadline: '【投资落袋】市政厅放弃闭式冷却红线换取财团首期拨款，老渔港汽笛长鸣抗议！',
          outcomeNarrative: '展厅里香槟开启的同时，十几艘渔船在海湾拉起了刺眼的抗议横幅。',
        },
      },
      {
        id: 'ch_echo2_reject_consortium',
        label: '公开拒绝财团傲慢要挟，转型生态渔旅与独立海洋科研港',
        stanceTag: '守土自立',
        description: '保住纯净海湾与乡土尊严，让渔民欢欣鼓舞，但小镇财政赤字与青年外流警报立刻拉响。',
        riskHint: '信任 +12 · 恐慌 -10 / 资源 -16 · 创业青年心灰意冷',
        immediateEffects: {
          vitals: { trust: 12, panic: -10, resources: -16, morale: 6, order: 6 },
          npcMoodShift: [
            { npcId: 'npc_entrepreneur', mood: 'anxious', hope: -22 },
            { npcId: 'npc_guild_chief', mood: 'hopeful', hope: 20 },
          ],
          outcomeHeadline: '【守望老港】回声谷对财团说不，誓守百年海湾原貌但财政压力骤增',
          outcomeNarrative: '海鸥照旧盘旋在老码头上空，只是中学实验室的新电脑又得再等三年。',
        },
      },
    ],
  },
  {
    id: 'dil_echo_3_deepfake_night',
    scenarioId: 'echo_valley',
    minTick: 15,
    title: '选前午夜深伪风暴：疑似镇长收礼视频空降全镇微信群',
    subtitle: 'CRISIS DILEMMA · 03',
    urgency: 'critical',
    speakerNpcId: 'npc_blogger',
    speakerName: '小葵',
    speakerRole: '播客剪辑师',
    zoneId: 'podcast_loft',
    story:
      '公投前夜十一点，一段十秒偷拍视频在全镇几百个群里炸开——画面里酷似镇长温明哲的人在展厅后门收下一个黑色礼盒。剪辑师小葵气喘吁吁跑来敲门，手里攥着一只U盘：“这是假的！我手头还有阿K嘲笑乡亲‘真好骗’的未剪辑原片——但曝光它会彻底毁掉我唯一的饭碗！”',
    quote: '“如果不今晚戳穿，明天清晨大家就会揣着满腔怨恨把票投进票箱。”',
    choices: [
      {
        id: 'ch_echo3_protect_whistleblower',
        label: '保护小葵并联合回声日报连夜放出原片，彻底粉碎谣言产业链！',
        stanceTag: '护证反击',
        description: '为勇敢的年轻人提供社区庇护，把阿K操纵情绪收割打赏的丑恶嘴脸公之于众。',
        riskHint: '信任 +20 · 恐慌 -18 · 秩序 +12 · 谣言率暴跌',
        immediateEffects: {
          vitals: { trust: 20, panic: -18, order: 12, morale: 16 },
          ruleDelta: { rumorVirality: -28, informationTransparency: 20 },
          npcMoodShift: [
            { npcId: 'npc_podcaster', mood: 'panicked', fear: 30, trust: -25 },
            { npcId: 'npc_blogger', mood: 'hopeful', fear: -16, hope: 22 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_echo_podcast_raw')!,
          outcomeHeadline: '【午夜反转】剪辑师反水曝光流量骗局，深伪视频阴谋在投票前彻底破产！',
          outcomeNarrative: '阿K的直播间在三分钟内被愤怒的镇民冲垮，小镇的空气第一次清澈得像海风。',
        },
      },
      {
        id: 'ch_echo3_silent_audit',
        label: '把U盘秘密交给治安官老高依法调查，不在选前掀起新的舆论狂潮',
        stanceTag: '程序正义',
        description: '坚持法治程序避免私刑挂人，稳住秩序但深伪谣言仍会在清晨带偏部分选民。',
        riskHint: '秩序 +14 · 信任 +6 / 恐慌 +6（辟谣慢半拍）',
        immediateEffects: {
          vitals: { order: 14, trust: 6, panic: 6 },
          outcomeHeadline: '【警方立案】治安官连夜立案侦查深伪视频源头，呼吁镇民冷静投票',
          outcomeNarrative: '程序无可挑剔，只是谣言跑得总是比警方的调查公告快上两步。',
        },
      },
      {
        id: 'ch_echo3_let_chaos_burn',
        label: '按兵不动放任流量互咬，坐看旧秩序在公投中崩盘重洗',
        stanceTag: '暗流旁观',
        description: '不介入媒体混战，任由愤怒与恐惧在选前夜发酵至极致。',
        riskHint: '恐慌 +18 · 信任 -16 · 秩序 -14（混沌路线加速）',
        immediateEffects: {
          vitals: { panic: 18, trust: -16, order: -14, morale: -12 },
          ruleDelta: { rumorVirality: 20 },
          outcomeHeadline: '【舆论失控】选前午夜深伪视频无人辟谣，回声谷在撕裂与谩骂中迎来投票日',
          outcomeNarrative: '邻居们拉黑了彼此的微信，海湾上空弥漫着比台风更压抑的戾气。',
        },
      },
    ],
  },
  {
    id: 'dil_echo_4_referendum_ballot',
    scenarioId: 'echo_valley',
    minTick: 19,
    title: '公投开箱时刻：摇摆选民屏息等待郑明德校长的最后一锤定音',
    subtitle: 'CRISIS DILEMMA · FINALE',
    urgency: 'critical',
    speakerNpcId: 'npc_principal',
    speakerName: '郑明德',
    speakerRole: '回声中学校长',
    zoneId: 'town_square',
    story:
      '钟楼广场晨钟敲响，全镇居民排起长队走向投票箱。最后20%摇摆选民将目光投向德高望重的郑明德校长。镇长温明哲、老船长陈守义与创业青年宋致新并肩站在钟楼台阶下，等待这份将写进小镇下一个百年的公开联合声明。',
    quote: '“投票箱只能统计赞成与反对，唯有我们亲手签下的共同承诺，才能缝合撕裂的乡情。”',
    choices: [
      {
        id: 'ch_echo4_hybrid_charter',
        label: '宣读《回声湾百年共生宪章》：闭式零排 + 渔民分红 + 中学海洋科创基金',
        stanceTag: '黄金共识',
        description: '把生态底线、乡土生计与青年未来同时写进不可撤销的社区契约，赢得压倒性高票通过！',
        riskHint: '信任 +18 · 士气 +18 · 秩序 +12 · 恐慌 -16',
        immediateEffects: {
          vitals: { trust: 18, morale: 18, order: 12, panic: -16, resources: 8 },
          ruleDelta: { informationTransparency: 18, rumorVirality: -18 },
          outcomeHeadline: '【共生公投】《回声湾百年宪章》高票通过，老渔港与新算力在晨光中握手言和！',
          outcomeNarrative: '海风吹散了连日的阴云，钟楼广场爆发出经久不息的掌声。',
        },
      },
      {
        id: 'ch_echo4_pure_tech',
        label: '背书财团全面开发蓝图，以经济增长与就业机会压倒怀旧派',
        stanceTag: '资本跃迁',
        description: '小镇财政瞬间翻身、青年返乡热潮涌现，但老码头渔民世代的怨愤将长期留存。',
        riskHint: '资源 +18 · 秩序 +10 / 信任 -12 · 渔港派心碎',
        immediateEffects: {
          vitals: { resources: 18, order: 10, trust: -12, morale: -6, panic: 4 },
          outcomeHeadline: '【算力时代】开发方案涉险过关，推土机与抗议渔船同时映在海湾水面',
          outcomeNarrative: '金钱与新建筑很快会拔地而起，只是灯塔咖啡馆里再也聚不齐昔日的老街坊。',
        },
      },
      {
        id: 'ch_echo4_freeze_vote',
        label: '呼吁暂缓公投90天成立独立听证会，先修补邻里裂痕再谈开发',
        stanceTag: '审慎休战',
        description: '按下情绪狂飙的暂停键，让真相与对话有时间沉淀，代价是财团威胁撤资。',
        riskHint: '恐慌 -14 · 信任 +10 · 秩序 +8 / 资源 -12',
        immediateEffects: {
          vitals: { panic: -14, trust: 10, order: 8, resources: -12, morale: 6 },
          outcomeHeadline: '【冷静休战】回声谷决定推迟公投展开独立环保听证，小镇暂避彻底撕裂',
          outcomeNarrative: '海湾恢复了久违的宁静，未来的答案留给了更清醒的明天。',
        },
      },
    ],
  },

  // ======================== 4. CHANG'AN GRAIN (4 Dilemmas) ===================
  {
    id: 'dil_changan_1_south_gate_bribe',
    scenarioId: 'changan_grain',
    minTick: 3,
    title: '明德南门密报：有人重金拦截洛阳急递水文公文！',
    subtitle: 'CRISIS DILEMMA · 01',
    urgency: 'high',
    speakerNpcId: 'npc_messenger',
    speakerName: '陈快马',
    speakerRole: '南门急递铺驿卒',
    zoneId: 'south_gate',
    story:
      '秋雨淅沥。驿卒陈快马牵着口吐白沫的驿马跌撞奔进驿棚，压低嗓子禀报：“洛阳下游大水不过滞留漕船两日，眼下已通航！可刚进南门就有沈万贯的管事塞给我五十两雪花银，让我称病把官文压到明晚再报！”',
    quote: '“一纸水文，早报半日全城米价立跌，晚报半日百工坊便要闹出人命！”',
    choices: [
      {
        id: 'ch_changan1_proclaim_immediately',
        label: '立刻鸣锣张贴洛阳真迹水文于鼓楼通衢，当众击碎断粮谣言！',
        stanceTag: '明讯安民',
        description: '不玩权谋拖延，第一时间用朝廷朱印水文稳定百姓预期，顺手重挫沈万贯做多米价的嚣张气焰。',
        riskHint: '信任 +16 · 恐慌 -16 · 秩序 +10 / 失去诱敌深入抄底奸商的机会',
        immediateEffects: {
          vitals: { trust: 16, panic: -16, order: 10, morale: 12 },
          ruleDelta: { informationTransparency: 22, rumorVirality: -18 },
          npcMoodShift: [
            { npcId: 'npc_merchant_lord', mood: 'anxious', fear: 20, anger: 16 },
            { npcId: 'npc_widow', mood: 'hopeful', fear: -24 },
            { npcId: 'npc_messenger', mood: 'hopeful', stress: -18 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_changan_canal_dispatch')!,
          outcomeHeadline: '【朱印明讯】洛阳通航捷报高悬鼓楼，西市疯涨米价应声急刹！',
          outcomeNarrative: '温大娘攥着铜钱长舒一口气，围在米行门口抢购的长龙瞬间散去一半。',
        },
      },
      {
        id: 'ch_changan1_trap_merchant',
        label: '采纳裴府尹奇谋：按兵不动半日，诱使沈万贯加满杠杆扫货再一举闷杀！',
        stanceTag: '请君入瓮',
        description: '纵容水患风声再飞一会儿，诱使投机巨贾借空钱庄银两吃进全城高价米，随后开仓令其倾家荡产！',
        riskHint: '短期恐慌 +12 · 信任 -8 / 3刻后财粮暴涨 +18 · 奸商爆仓！',
        fateCost: 1,
        immediateEffects: {
          vitals: { panic: 12, trust: -8, order: -4 },
          npcMoodShift: [
            { npcId: 'npc_magistrate', mood: 'scheming', hope: 14 },
            { npcId: 'npc_merchant_lord', mood: 'hopeful', hope: 18 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_changan_leverage_note')!,
          outcomeHeadline: '【府衙按兵】京兆府迟迟未发水文公告，沈万贯得意加码扫空散户存粮',
          outcomeNarrative: '茶肆里骂声四起，唯有裴清晏对着案头棋盘微微一笑：“鱼已咬钩。”',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：水文公告与官米齐发，沈万贯杠杆爆仓破产！',
          description: '钱算盘连夜抽贷，沈家六成私仓被迫低价抛售充市，长安米市库存暴增且大快人心！',
          vitals: { resources: 20, trust: 16, panic: -18, morale: 16, order: 12 },
          headline: '【绝杀奸商】漕船通航兼平价放粮，囤米巨贾沈万贯一夜爆仓！',
        },
      },
      {
        id: 'ch_changan1_secret_deal_caravan',
        label: '密令免税放行关中商队两百车麦粉，与青禾粮庄联手暗度陈仓砸盘',
        stanceTag: '以商制商',
        description: '不靠官府强令，借市场真货供应悄无声息压垮炒作预期。',
        riskHint: '资源 +16 · 信任 +10 · 恐慌 -10 · 稳健无副作用',
        immediateEffects: {
          vitals: { resources: 16, trust: 10, panic: -10, morale: 10 },
          ruleDelta: { resourceScarcity: -16 },
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_changan_caravan_deal')!,
          outcomeHeadline: '【商队破局】两百车陇右新麦免税入西市，平价面粉瞬间稳住街坊烟火气',
          outcomeNarrative: '林素衣与阿史那首领击掌为盟，西市米行的垄断铁幕被硬生生撕开大口。',
        },
      },
    ],
  },
  {
    id: 'dil_changan_2_granary_rot',
    scenarioId: 'changan_grain',
    minTick: 9,
    title: '太仓验封惊变：常平仓竟有三成陈米亏空！',
    subtitle: 'CRISIS DILEMMA · 02',
    urgency: 'critical',
    speakerNpcId: 'npc_censor',
    speakerName: '狄铁面',
    speakerRole: '微服巡察御史',
    zoneId: 'imperial_granary',
    story:
      '火把照亮太仓深处。御史狄铁面一脚踢开伪装米袋，满地发霉陈谷哗啦倾泻——管粮主簿孙仓曹瘫软在地，抖如筛糠：“饶命！沈万贯说只要撑过三天就还新米……”仓外鼓楼已是人声鼎沸，百姓正翘首期盼官仓开闸。',
    quote: '“捂盖子能保官府一时颜面，却会让蠹虫啃空大唐根基；当街公审又恐百姓惊觉仓虚引发抢购！”',
    choices: [
      {
        id: 'ch_changan2_public_trial',
        label: '当街锁拿孙仓曹、抄没沈万贯私仓新米抵补官仓，全城公审！',
        stanceTag: '雷霆除蠹',
        description: '痛下杀手刮骨疗毒，用查抄囤积奸商的新米填回常平仓当场平粜，震慑满城！',
        riskHint: '信任 +20 · 秩序 +16 · 士气 +18 · 资源 +12 / 豪商派彻底震动',
        fateCost: 1,
        immediateEffects: {
          vitals: { trust: 20, order: 16, morale: 18, resources: 12, panic: -14 },
          ruleDelta: { informationTransparency: 18 },
          npcMoodShift: [
            { npcId: 'npc_granary_clerk', mood: 'panicked', fear: 35 },
            { npcId: 'npc_censor', mood: 'hopeful', hope: 22 },
            { npcId: 'npc_weaver', mood: 'hopeful', anger: -24, hope: 22 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_changan_granary_ledger')!,
          outcomeHeadline: '【青天斩蠹】御史当街拿办贪吏并抄没囤米私仓，鼓楼百姓欢声震天！',
          outcomeNarrative: '一袋袋从沈家私仓起出的雪白新米当街平价售出，长安城重见朗朗乾坤。',
        },
      },
      {
        id: 'ch_changan2_quiet_fix',
        label: '秘而不宣，先发剩余七成好米稳住坊市，密责孙仓曹戴罪追赃',
        stanceTag: '稳局保面',
        description: '避免“官仓亏空”坐实吓坏百姓，优先把现有好米放出去压价，案情留待风波后再办。',
        riskHint: '秩序 +10 · 恐慌 -8 · 资源 +6 / 狄铁面愤懑 · 秘密走漏隐患',
        immediateEffects: {
          vitals: { order: 10, panic: -8, resources: 6, trust: -4 },
          npcMoodShift: [
            { npcId: 'npc_censor', mood: 'angry', anger: 22, trust: -16 },
          ],
          outcomeHeadline: '【仓门悄开】太仓择优放出七成新米平粜，亏空丑闻被暂时压在朱墙之内',
          outcomeNarrative: '米价勉强回落，但狄铁面拂袖离去前留下一句：“今日纵鼠，他日必噬国本。”',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：茶肆说书人编段子暗讽“常平仓里有陈糠”',
          description: '纸终究包不住火，市井小民虽有米买却对官府清廉大打折扣。',
          vitals: { trust: -10, panic: 8 },
        },
      },
      {
        id: 'ch_changan2_price_cap_force',
        label: '暂不开仓，改颁铁令强迫全城米铺按原价敞开卖粮，违者封店！',
        stanceTag: '严刑限价',
        description: '试图用一纸严令替代真粮供应，短期看似强硬，实则违背市井供需铁律。',
        riskHint: '秩序 +6 / 资源 -16 · 恐慌 +16 · 黑市疯涨',
        immediateEffects: {
          vitals: { order: 6, resources: -16, panic: 16, trust: -14, morale: -12 },
          ruleDelta: { orderEnforcement: 22, resourceScarcity: 18 },
          outcomeHeadline: '【死限价令】官府强压牌价反致米行集体熄灯闭户，暗巷黑市米价翻三倍！',
          outcomeNarrative: '官差守着空荡荡的米店，老百姓拿着铜钱却连一升糙米都买不到。',
        },
      },
    ],
  },
  {
    id: 'dil_changan_4_teahouse_narrative',
    scenarioId: 'changan_grain',
    minTick: 13,
    title: '醉月茶肆暗战：柳三寸惊堂木一拍，今晚唱哪出戏？',
    subtitle: 'CRISIS DILEMMA · 03',
    urgency: 'high',
    speakerNpcId: 'npc_storyteller',
    speakerName: '柳三寸',
    speakerRole: '醉月茶肆金字说书人',
    zoneId: 'teahouse',
    story:
      '秋夜细雨，醉月茶肆二楼座无虚席。说书人柳三寸捏着折扇笑眯眯迎上来：“钱庄掌柜刚塞了一百贯，让我今晚编一段‘官军将征民粮’的惊悚新书；可百工坊的穷街坊们都在台下等着听真话。只要我惊堂木一落，半个时辰就能定今夜长安百坊的心气——您说，今晚该唱哪出？”',
    quote: '“米价涨跌一半在粮仓，一半在百姓茶碗里的耳朵！”',
    choices: [
      {
        id: 'ch_changan4_truth_ballad',
        label: '请柳三寸编排《漕船已通 · 奸商囤米现形记》，用评书戳穿钱庄套利局！',
        stanceTag: '市井辟谣',
        description: '以长安人最爱听的市井评书击碎恐慌心理，把炮火精准引向恶意加杠杆的囤粮商帮！',
        riskHint: '信任 +14 · 恐慌 -14 · 士气 +12 · 谣言率大降',
        immediateEffects: {
          vitals: { trust: 14, panic: -14, morale: 12, order: 6 },
          ruleDelta: { rumorVirality: -20, informationTransparency: 14 },
          npcMoodShift: [
            { npcId: 'npc_moneylender', mood: 'anxious', fear: 20 },
            { npcId: 'npc_storyteller', mood: 'hopeful', hope: 18 },
            { npcId: 'npc_widow', mood: 'calm', fear: -18 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_changan_artisan_petition')!,
          outcomeHeadline: '【茶肆妙书】柳三寸一段《漕船捷报》笑翻西市，满城抢米恐慌不攻自破！',
          outcomeNarrative: '听书的百工街坊哈哈大笑，转头便把囤积高价米的商号骂得不敢露头。',
        },
      },
      {
        id: 'ch_changan4_seal_teahouse',
        label: '令差役以“妖言惑众”查封醉月茶肆，严禁坊间议论米价',
        stanceTag: '禁言封口',
        description: '强硬切断最喧嚣的舆情集散地，却令茶客四散在暗巷里传出更离谱的恐慌版本。',
        riskHint: '秩序 +10 / 信任 -14 · 恐慌 +12 · 地下谣言反扑',
        immediateEffects: {
          vitals: { order: 10, trust: -14, panic: 12, morale: -10 },
          ruleDelta: { orderEnforcement: 16, informationTransparency: -14 },
          spawnRumor: {
            title: '京兆府封茶肆掩盖粮荒真相',
            content: '连说书的都被抓了，说明城里真要断粮了，快去抢最后一袋糙米！',
            truthfulness: 18,
            virality: 90,
            emotionalCharge: 'fear',
          },
          outcomeHeadline: '【封肆止谣】醉月茶肆贴上封条，市井暗巷却瞬间涌起十倍恐慌流言！',
          outcomeNarrative: '惊堂木声停了，抢购的脚步声却响彻了百工坊整夜。',
        },
      },
      {
        id: 'ch_changan4_turn_moneylender',
        label: '借茶肆约谈钱算盘，透露官仓将开逼钱庄提前抽贷反手做空沈万贯！',
        stanceTag: '连横借刀',
        description: '利用金融人逐利本性借力打力，令豪商内部瞬间瓦解崩盘！',
        riskHint: '资源 +14 · 秩序 +10 · 恐慌 -10（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { resources: 14, order: 10, panic: -10, trust: 8 },
          npcMoodShift: [
            { npcId: 'npc_merchant_lord', mood: 'panicked', fear: 28, stress: 26 },
            { npcId: 'npc_moneylender', mood: 'scheming', hope: 16 },
          ],
          relationshipDelta: [{ fromNpcId: 'npc_moneylender', toNpcId: 'npc_merchant_lord', delta: -65 }],
          outcomeHeadline: '【商帮反水】西市钱庄连夜向沈万贯催债抽贷，囤米同盟一夜土崩瓦解！',
          outcomeNarrative: '钱算盘拨动算珠微微一笑，第二天清晨沈家米铺便被迫挂出了跳水甩卖牌。',
        },
      },
    ],
  },
  {
    id: 'dil_changan_3_drum_plaza',
    scenarioId: 'changan_grain',
    minTick: 18,
    title: '暮鼓震天：百工坊三百工匠聚集鼓楼击鼓请愿！',
    subtitle: 'CRISIS DILEMMA · FINALE',
    urgency: 'critical',
    speakerNpcId: 'npc_weaver',
    speakerName: '赵大锤',
    speakerRole: '百工坊铁匠头领',
    zoneId: 'drum_plaza',
    story:
      '暮色降临，百盏灯笼把鼓楼通衢照得通红。铁匠赵大锤高举沾满炉灰的手臂，身旁太学生顾长风朗声诵读《斥囤米十问》，三百名手工业工匠与街坊把西市路口围得水泄不通。风波已到最终决战时刻——长安的这一夜，将以什么名义载入史册？',
    quote: '“长安一百零八坊是我们一锤一斧建起来的！今夜不给个明白章程，谁也别想散场！”',
    choices: [
      {
        id: 'ch_changan3_open_market_accord',
        label: '府尹亲登鼓楼立《西市明价共约》：设每日官市平价榜与商民共议席',
        stanceTag: '盛唐新政',
        description: '以制度公开终结囤积恐慌，让官府公信、良心商道与百姓生计达成历史性和解。',
        riskHint: '信任 +20 · 士气 +18 · 秩序 +14 · 恐慌 -18',
        immediateEffects: {
          vitals: { trust: 20, morale: 18, order: 14, panic: -18, resources: 6 },
          ruleDelta: { informationTransparency: 22, rumorVirality: -20 },
          outcomeHeadline: '【盛唐佳话】《西市明价共约》悬于鼓楼，三日米市风波化作千古良政！',
          outcomeNarrative: '灯火长街重归喧腾笑语，柳三寸一拍惊堂木，将今夜编成了流传百年的长安新段子。',
        },
      },
      {
        id: 'ch_changan3_curfew_guards',
        label: '调动金吾卫宵禁清场，铁腕镇压鼓楼聚集并宵禁三日',
        stanceTag: '宵禁铁腕',
        description: '用绝对武力把骚动强行按回寂静，秩序瞬间恢复如铁，但长安繁华夜市黯然失色。',
        riskHint: '秩序 +22 / 信任 -18 · 士气 -16 · 恐慌 +8',
        immediateEffects: {
          vitals: { order: 22, trust: -18, morale: -16, panic: 8 },
          ruleDelta: { orderEnforcement: 24 },
          outcomeHeadline: '【铁骑宵禁】金吾卫封锁西市灯火尽熄，民变被强行按灭却寒了百姓心',
          outcomeNarrative: '长街空无一人，只剩秋雨敲打着紧闭的门板。',
        },
      },
      {
        id: 'ch_changan3_subsidy_feast',
        label: '借青禾粮庄与官仓联手在鼓楼施粥平粜三日，彻底抚平恐慌',
        stanceTag: '仁政安民',
        description: '大出血耗费库存换取立竿见影的民心归附与温暖收尾。',
        riskHint: '士气 +20 · 信任 +16 · 恐慌 -20 / 资源 -14',
        immediateEffects: {
          vitals: { morale: 20, trust: 16, panic: -20, resources: -14, order: 10 },
          outcomeHeadline: '【鼓楼平粜】热粥米香漫过秋雨夜色，长安西市在温情中重归安宁',
          outcomeNarrative: '赵大锤放下铁锤帮温大娘扛起平价新米，灯火照亮了每一张松弛下来的脸庞。',
        },
      },
    ],
  },

  // ======================== 5. RED CLIFFS EVE (3 Historical Dilemmas) ========
  {
    id: 'dil_chibi_1_council_sword',
    scenarioId: 'chibi_eve',
    minTick: 3,
    title: '柴桑堂上战降撕裂：拔剑砍案，还是先稳士族？',
    subtitle: 'HISTORICAL DILEMMA · 01',
    urgency: 'critical',
    speakerNpcId: 'npc_sunquan',
    speakerName: '孙权',
    speakerRole: '江东之主',
    zoneId: 'chaisang_hall',
    story:
      '曹操那封“治水军八十万众，方与将军会猎于吴”的檄文就摊在案前。长史张昭率十余名吴郡老臣伏地请降，言辞恳切；大都督周瑜冷笑拆穿北军虚实，诸葛亮在一旁轻摇羽扇静看东吴决断。二十七岁的孙权手按剑柄，整个江东的命运悬在一念之间。',
    quote: '“众人皆可降曹，独孙仲谋无路可退——只是若这一仗输了，父兄江山便真成焦土。”',
    choices: [
      {
        id: 'ch_chibi1_draw_sword',
        label: '拔剑砍断奏案一角，立拜周瑜为大都督誓师抗曹',
        stanceTag: '背水主战',
        description: '一剑定调击碎投降幻想，全军士气骤升，但部分吴郡士族暗生怨望、粮草筹措吃紧。',
        riskHint: '士气 +18 · 秩序 +12 · 恐慌 -10 / 资源 -10 · 士族观望',
        immediateEffects: {
          vitals: { morale: 18, order: 12, panic: -10, resources: -10, trust: 6 },
          ruleDelta: { orderEnforcement: 12 },
          outcomeHeadline: '【柴桑断案】孙权拔剑斩案定国策，江东三军齐声请战！',
          outcomeNarrative: '铁剑斩木之声震动全堂，张昭默然退班，周瑜拱手接过兵符。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：吴郡士族暗中放缓粮船调度',
          description: '部分主降豪族不满未获安抚，运往前线的两批补给船故意拖延了半日。',
          vitals: { resources: -8, trust: -4 },
        },
      },
      {
        id: 'ch_chibi1_ally_gentry',
        label: '公布北军疫病实情，先向吴郡大族立下战后保境减赋之约',
        stanceTag: '合纵稳后方',
        description: '以实情破除八十万虚声，同时给陆绩与张昭一个体面台阶，换取士族粮船全力助战。',
        riskHint: '信任 +16 · 资源 +12 · 恐慌 -12 / 节奏稍缓',
        immediateEffects: {
          vitals: { trust: 16, resources: 12, panic: -12, morale: 10, order: 8 },
          ruleDelta: { informationTransparency: 18, rumorVirality: -14 },
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_chibi_cao_plague')!,
          outcomeHeadline: '【合纵定心】北军虚实公之于堂，吴郡陆氏愿开族仓助战！',
          outcomeNarrative: '张昭长叹一声不再阻挠，陆绩当堂立誓三日内将吴郡粮船尽数发往水寨。',
        },
      },
      {
        id: 'ch_chibi1_delay_envoy',
        label: '暂缓决断，派密使过江向曹操虚与委蛇试探条件',
        stanceTag: '拖延观望',
        description: '试图争取喘息时间，却让水军将领心寒、刘备使者生疑，军心陷入剧烈动摇。',
        riskHint: '恐慌 +14 · 信任 -14 · 士气 -16',
        immediateEffects: {
          vitals: { panic: 14, trust: -14, morale: -16, order: -8 },
          ruleDelta: { rumorVirality: 16 },
          outcomeHeadline: '【柴桑迟疑】和战未决流言满城，水寨诸将愤懑难平！',
          outcomeNarrative: '甘宁当场摔杯而去，诸葛亮轻叹一声悄然命人备好回夏口的快船。',
        },
      },
    ],
  },
  {
    id: 'dil_chibi_2_jianggan_spy',
    scenarioId: 'chibi_eve',
    minTick: 8,
    title: '群英会夜宴：将计就计反间，还是直接拿办蒋干与蔡中？',
    subtitle: 'HISTORICAL DILEMMA · 02',
    urgency: 'high',
    speakerNpcId: 'npc_zhouyu',
    speakerName: '周瑜',
    speakerRole: '江东大都督',
    zoneId: 'navy_camp',
    story:
      '江东驿馆灯火通明。周瑜的旧友蒋干兴冲冲过江探风，与此同时，甘宁在水寨外围摸到了伪降将领蔡中半夜放鸽的踪迹。两个北岸耳目都在眼皮底下——是痛快拔刀清剿，还是设一局惊心动魄的反间连环计？',
    quote: '“兵不厌诈。杀了细作只少两双眼睛，用好细作却能替我们废掉曹操半支水师。”',
    choices: [
      {
        id: 'ch_chibi2_counterspy',
        label: '放蒋干盗走假密信、留蔡中传回黄盖“真怨”，双线反间！',
        stanceTag: '连环反间',
        description: '刀尖起舞的高风险奇谋：一旦骗过曹操，北岸水军自断臂膀；但营内知情者稀少，短期易引发误会。',
        riskHint: '士气 +14 · 信任 +10 · 后续触发重磅奇袭红利（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { morale: 14, trust: 10, order: 8, panic: -8 },
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_chibi_fake_letter')!,
          outcomeHeadline: '【群英反间】蒋干连夜盗书北返，周郎举杯笑看大江夜雾',
          outcomeNarrative: '次日北岸果然传出曹操大怒斩将的惊讯，江东水寨欢声雷动。',
        },
        delayedRipple: {
          delayTicks: 3,
          title: '余波：曹操尽信黄盖诈降，铁索战船毫无防备',
          description: '蔡中带回的假情报与蒋干盗书相互印证，北军水师彻底落入江东布局。',
          vitals: { morale: 14, panic: -12, trust: 10 },
        },
      },
      {
        id: 'ch_chibi2_arrest_spies',
        label: '当众拿下蔡中、礼送蒋干出境，铁腕肃清军中内奸',
        stanceTag: '肃清军纪',
        description: '最稳妥地保住火船暗港机密与军中秩序，但错失借刀废掉曹营水军都督的良机。',
        riskHint: '秩序 +16 · 恐慌 -10 · 信任 +8',
        immediateEffects: {
          vitals: { order: 16, panic: -10, trust: 8, morale: 4 },
          ruleDelta: { orderEnforcement: 14, rumorVirality: -14 },
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_chibi_caizhong_pigeon')!,
          outcomeHeadline: '【水寨肃奸】蔡中人赃并获伏法，蒋干狼狈渡江逃归北岸',
          outcomeNarrative: '全军防线滴水不漏，但北岸曹军水师仍严阵以待。',
        },
      },
      {
        id: 'ch_chibi2_secret_pangtong',
        label: '借蒋干之手顺水送庞统过江，暗献铁索连舟之计',
        stanceTag: '凤雏连环',
        description: '放长线钓大鱼，促成历史上最致命的“连环船”局势，为终局火攻铺平道路。',
        riskHint: '士气 +16 · 资源 +8 · 信任 +12',
        immediateEffects: {
          vitals: { morale: 16, resources: 8, trust: 12, panic: -10 },
          outcomeHeadline: '【凤雏渡江】蒋干喜得奇才引荐北岸，曹军战船渐次铁索相连！',
          outcomeNarrative: '南岸暗港里的诸葛亮与庞统隔江相望，只等那一阵决定天下格局的东南风。',
        },
      },
    ],
  },
  {
    id: 'dil_chibi_3_huanggai_fireship',
    scenarioId: 'chibi_eve',
    minTick: 14,
    title: '赤壁决战夜：东风将起，火攻奇袭还是稳守江防？',
    subtitle: 'HISTORICAL DILEMMA · FINALE',
    urgency: 'critical',
    speakerNpcId: 'npc_huanggai',
    speakerName: '黄盖',
    speakerRole: '三朝老将',
    zoneId: 'hidden_cove',
    story:
      '第三日入夜，芦苇暗港里二十艘蒙冲斗舰已浸透鱼油干柴，老将黄盖披甲立于船头，背上杖伤尚渗血迹。江面旗幡忽然微微向西北翻卷——东南风起来了！这一刻，是孤注一掷点亮赤壁漫天火海，还是收兵固守大江？',
    quote: '“老夫追随孙氏三代，今晚借这一阵东风，烧他个三分天下！”',
    choices: [
      {
        id: 'ch_chibi3_fire_attack',
        label: '令黄盖率火船顺风直冲曹营，孙刘水陆并进一战定乾坤！',
        stanceTag: '火烧赤壁',
        description: '借东南大风与连环战船之势孤注一掷，若成便铸就千古以少胜多之奇功！',
        riskHint: '士气 +22 · 信任 +18 · 秩序 +14 · 恐慌 -22',
        immediateEffects: {
          vitals: { morale: 22, trust: 18, order: 14, panic: -22, resources: 6 },
          ruleDelta: { rumorVirality: -20, informationTransparency: 16 },
          narrativeFlags: ['chibi_fire_victory'],
          outcomeHeadline: '【火烧赤壁】东南风起烈焰映红半壁长江，曹军连环大寨顷刻倾覆！',
          outcomeNarrative: '火龙顺江奔涌，北军战船首尾相牵无处可逃，江东六郡安如磐石，三分天下之势自此而定。',
        },
      },
      {
        id: 'ch_chibi3_defensive_line',
        label: '暂缓冒险出击，依托长江天险与吴郡粮道持久对峙',
        stanceTag: '稳守江防',
        description: '保住主力水师与粮草无虞，拖垮远道而来的北军，却也放走了彻底重创曹操的千载良机。',
        riskHint: '秩序 +18 · 资源 +14 · 恐慌 -10 / 士气 +4',
        immediateEffects: {
          vitals: { order: 18, resources: 14, panic: -10, morale: 4, trust: 8 },
          outcomeHeadline: '【大江对峙】东吴稳扎水寨寸步不退，北军久耗疫重只得徐徐北撤',
          outcomeNarrative: '江东得以保全，但曹操主力未伤元气，天下格局走向另一条未知史轨。',
        },
      },
      {
        id: 'ch_chibi3_purge_ally',
        label: '借战局混乱抢先扣押诸葛亮、独吞战果，令东吴一家独大',
        stanceTag: '背盟独霸',
        description: '短期收拢江东全部权柄，但孙刘联盟彻底碎裂，荆州旧部反戈令后方暗流汹涌。',
        riskHint: '秩序 +12 / 信任 -20 · 恐慌 +14 · 士气 -10',
        immediateEffects: {
          vitals: { order: 12, trust: -20, panic: 14, morale: -10 },
          outcomeHeadline: '【江东背盟】孙刘裂痕当夜爆发，大战虽胜却埋下荆襄喋血之祸！',
          outcomeNarrative: '鲁肃长叹不止，孔明早乘备船脱身夏口，江东从此陷入两面受敌的孤局。',
        },
      },
    ],
  },

  // ======================== 6. PALACE TEA (2 Crisp 8-Tick Dilemmas) ==========
  {
    id: 'dil_palace_1_physician_pen',
    scenarioId: 'palace_tea',
    minTick: 2,
    title: '太医不敢落笔：这张验毒脉案怎么写？',
    subtitle: 'PALACE DILEMMA · 01',
    urgency: 'critical',
    speakerNpcId: 'npc_physician',
    speakerName: '周济川',
    speakerRole: '御药房首座太医',
    zoneId: 'zone_medicine',
    story:
      '烛火摇曳的御药房内，周济川把验毒银针和那两匣东珠一并推到案边，声音压得极低：“茶里的鹤顶砂其实只够让人腹痛、绝不致命，可萧贵妃已经派人守在门外逼老臣写‘剧毒险丧命’；而端茶的小桃正在冷宫发抖。今晚这道脉案一落笔，明早六宫就得变天！”',
    quote: '“写实话，得罪宠冠六宫的萧贵妃；写假话，凤仪宫明早便要翻天——你怎么拍板？”',
    choices: [
      {
        id: 'ch_palace1_truth_record',
        label: '令周济川如实呈报“微毒不致命”，当众拆穿贵妃苦肉计',
        stanceTag: '直笔拆穿',
        description: '立刻保住凤仪宫与无辜小宫女，大幅稳住人心，但萧贵妃必将狗急跳墙大闹御前。',
        riskHint: '信任 +16 · 恐慌 -14 · 秩序 +10 / 萧贵妃彻底撕破脸',
        immediateEffects: {
          vitals: { trust: 16, panic: -14, order: 10, morale: 10 },
          ruleDelta: { informationTransparency: 18, rumorVirality: -14 },
          npcMoodShift: [
            { npcId: 'npc_concubine', mood: 'angry', anger: 26, fear: 14 },
            { npcId: 'npc_empress', mood: 'hopeful', stress: -16, trust: 16 },
            { npcId: 'npc_physician', mood: 'calm', fear: -12 },
          ],
          relationshipDelta: [
            { fromNpcId: 'npc_empress', toNpcId: 'npc_physician', delta: 18 },
            { fromNpcId: 'npc_concubine', toNpcId: 'npc_physician', delta: -24 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_palace_mild_dose_record')!,
          narrativeFlags: ['palace_poison_exposed'],
          outcomeHeadline: '【银针昭雪】真实脉案呈送御前，萧贵妃演苦肉计逼宫当场吃瘪！',
          outcomeNarrative: '周济川一纸实录压住流言，可真正换药的幕后黑手仍在暗处冷眼旁观。',
        },
        delayedRipple: {
          delayTicks: 2,
          title: '余波：贵妃怒斥御药房受贿，逼查西柜失窃',
          description: '吃瘪的萧令仪反手把火烧向御药房西柜，反而意外逼近了当年换药留下的松烟线索！',
          vitals: { panic: 6, trust: 6 },
          headline: '【暗流逼近】贵妃反咬御药房失察，西柜松烟药香线索浮出水面！',
        },
      },
      {
        id: 'ch_palace1_blame_maid',
        label: '暂缓揭穿苦肉计，先把端茶宫女小桃押入慎刑司替罪封口',
        stanceTag: '弃卒稳局',
        description: '迅速给寿宴前夜一个体面交代，短时压住御前风波，但真相被掩盖后暗潮更凶。',
        riskHint: '秩序 +14 · 恐慌 -6 / 信任 -16 · 小桃绝望反扑',
        immediateEffects: {
          vitals: { order: 14, panic: -6, trust: -16, morale: -12 },
          ruleDelta: { orderEnforcement: 18, informationTransparency: -14 },
          npcMoodShift: [
            { npcId: 'npc_maid', mood: 'panicked', fear: 26, anger: 20 },
            { npcId: 'npc_eunuch', mood: 'calm', stress: -14 },
            { npcId: 'npc_newcomer', mood: 'scheming', hope: 16 },
          ],
          outcomeHeadline: '【替罪封口】小桃被押赴偏院严审，凤仪宫暂时平静却人人自危',
          outcomeNarrative: '宫门落锁暂时堵住了悠悠众口，可袖里那半枚碎耳坠随时可能引爆更大风浪。',
        },
        delayedRipple: {
          delayTicks: 2,
          title: '余波：冷宫传出小桃喊冤与碎耳坠风声',
          description: '绝境中的小桃哭喊着抖出暗廊撞人细节，六宫流言瞬间二次炸锅！',
          vitals: { panic: 14, trust: -10, order: -8 },
          headline: '【冤声四起】冷宫传出真凶碎耳坠密闻，六宫上下皆疑另有黑手！',
        },
      },
      {
        id: 'ch_palace1_secret_probe',
        label: '压住脉案半日不发，借松烟药味暗查真正换药人',
        stanceTag: '顺藤摸瓜',
        description: '不动声色放长线钓大鱼，既不替贵妃背书也不惊动真凶，暗中锁定耳坠与旧案线索。',
        riskHint: '信任 +10 · 秩序 +8 · 获赠关键线索（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { trust: 10, order: 8, panic: -8, morale: 6 },
          credibilityDelta: 8,
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_palace_broken_earring')!,
          outcomeHeadline: '【暗线收网】脉案秘而不发，冷宫半枚碎翡翠耳坠落入掌控！',
          outcomeNarrative: '真凶以为逃过一劫，殊不知半枚带着松烟味的碎耳坠已悄悄指明去向。',
        },
      },
    ],
  },
  {
    id: 'dil_palace_2_banquet_verdict',
    scenarioId: 'palace_tea',
    minTick: 5,
    title: '寿宴将启终极对质：真凶现形还是借刀换天？',
    subtitle: 'PALACE DILEMMA · FINALE',
    urgency: 'critical',
    speakerNpcId: 'npc_eunuch',
    speakerName: '苏连海',
    speakerRole: '御前大总管·苏公公',
    zoneId: 'zone_phoenix_hall',
    story:
      '皇后寿宴鼓乐已备，凤仪宫正殿烛火通明。苏连海捧着御前空白奏折立在丹陛之下：萧贵妃盯着凤印势在必得，皇后冷笑攥着贵妃欺君把柄，林采女藏在阶下垂首不语，而小桃手里那半枚碎翡翠正握着全案生死。天子驾到之前，今夜由谁落马？',
    quote: '“鼓点一响皇上便要驾临——是要真相昭雪、借刀废妃，还是彻底掀翻整座后宫？”',
    choices: [
      {
        id: 'ch_palace2_full_truth',
        label: '当殿亮出耳坠与三年前旧冤，既定换药真凶亦揭穿贵妃欺君',
        stanceTag: '双案并清',
        description: '不包庇任何一方：揭穿林晚晴换药复仇之因，也当殿戳破萧贵妃装病逼宫与三年前虐杀旧账，令六宫心服口服！',
        riskHint: '信任 +20 · 秩序 +16 · 恐慌 -20 · 士气 +16',
        immediateEffects: {
          vitals: { trust: 20, order: 16, panic: -20, morale: 16, resources: 6 },
          ruleDelta: { informationTransparency: 24, rumorVirality: -20 },
          credibilityDelta: 10,
          npcMoodShift: [
            { npcId: 'npc_empress', mood: 'calm', stress: -28, fear: -24, anger: -18, trust: 22, hope: 22 },
            { npcId: 'npc_maid', mood: 'hopeful', fear: -32, stress: -28, hope: 24 },
            { npcId: 'npc_physician', mood: 'calm', fear: -24, stress: -24, trust: 18 },
            { npcId: 'npc_eunuch', mood: 'calm', stress: -22, trust: 16 },
            { npcId: 'npc_concubine', mood: 'anxious', anger: -16, stress: -12 },
          ],
          relationshipDelta: [
            { fromNpcId: 'npc_empress', toNpcId: 'npc_maid', delta: 24 },
            { fromNpcId: 'npc_empress', toNpcId: 'npc_physician', delta: 22 },
            { fromNpcId: 'npc_empress', toNpcId: 'npc_eunuch', delta: 18 },
          ],
          narrativeFlags: ['palace_empress_cleared', 'palace_truth_resolved'],
          outcomeHeadline: '【凤仪明断】毒茶真相与三年前冷宫冤案同日昭雪，六宫肃然震服！',
          outcomeNarrative: '萧贵妃欺君夺印梦碎，林家旧冤终于见天，凤仪宫灯火重归清明。',
        },
      },
      {
        id: 'ch_palace2_frame_concubine',
        label: '顺水推舟借毒茶反咬萧贵妃自导自演，一举拔除宠妃势力',
        stanceTag: '借刀除敌',
        description: '替林晚晴悄悄抹去耳坠痕迹，把一切罪名精准扣回演戏的萧贵妃身上，冷酷狠辣却稳固权力。',
        riskHint: '秩序 +18 · 资源 +10 / 信任 -10 · 暗藏血色心结',
        immediateEffects: {
          vitals: { order: 18, resources: 10, trust: -10, panic: -8, morale: 4 },
          ruleDelta: { orderEnforcement: 16 },
          npcMoodShift: [
            { npcId: 'npc_empress', mood: 'determined', stress: -22, fear: -20 },
            { npcId: 'npc_concubine', mood: 'panicked', anger: -12, stress: -10 },
          ],
          narrativeFlags: ['palace_empress_cleared', 'palace_concubine_down'],
          outcomeHeadline: '【借刀倾妃】萧贵妃自食苦肉恶果被打入冷宫，凤仪宫权柄空前稳固！',
          outcomeNarrative: '宿敌倒台，深宫再无人敢挑衅中宫，唯有林晚晴在廊下回眸一笑深不可测。',
        },
      },
      {
        id: 'ch_palace2_burn_court',
        label: '借废后流言彻底掀桌，令两宫当殿撕破脸血洗六宫格局',
        stanceTag: '掀翻棋盘',
        description: '放弃所有体面调停，任由复仇与野心在寿宴当夜彻底爆发，改写整个深宫旧秩序！',
        riskHint: '恐慌 +22 · 秩序 -18 · 信任 -18 · 直通混沌风暴结局',
        immediateEffects: {
          vitals: { panic: 22, order: -18, trust: -18, morale: -12 },
          ruleDelta: { rumorVirality: 22 },
          narrativeFlags: ['palace_burned'],
          outcomeHeadline: '【寿宴大乱】毒茶旧怨当殿全面爆发，凤仪宫寿宴沦为后宫倾覆之夜！',
          outcomeNarrative: '玉盏碎裂一地，皇后与贵妃双双卷入风波，谁也没有笑着走出今夜的凤仪宫。',
        },
      },
    ],
  },

  // ======================== 7. CELEBRITY SCANDAL (2 Crisp 8-Tick Dilemmas) ===
  {
    id: 'dil_scandal_1_midnight_pr',
    scenarioId: 'celebrity_scandal',
    minTick: 2,
    title: '凌晨两点的公关生死线：撤热搜反咬，还是亮税单道歉？',
    subtitle: 'PR CRISIS DILEMMA · 01',
    urgency: 'critical',
    speakerNpcId: 'npc_agent',
    speakerName: '程岚',
    speakerRole: '金牌经纪人·程姐',
    zoneId: 'zone_warroom',
    story:
      '凌晨两点，公关作战室的电话快被打爆。热搜第一阅读量已经破五亿，高奢品牌总监陆明轩刚发来最后通牒，而狗仔老K 在茶室等着八位数报价，前女友林初夏则死攥着完整未剪辑聊天录屏。程岚把三份拟好的公关通稿拍在桌上：“再拖一小时，明天早高峰全网就定性塌房了——现在选哪条路？”',
    quote: '“要么花大钱压热搜甩锅对家，要么把完整税单摊开、逼顾言低头认错——选吧！”',
    choices: [
      {
        id: 'ch_scandal1_honest_pivot',
        label: '立刻晒完整完税证明拆穿假料，同时向林初夏诚恳公开道歉',
        stanceTag: '真诚破局',
        description: '一刀切开“税务造假”与“感情过错”，直接废掉狗仔手里的筹码，挽回路人盘与大粉头信任。',
        riskHint: '信任 +18 · 恐慌 -16 · 士气 +12 / 短期形象震荡（资源 -6）',
        immediateEffects: {
          vitals: { trust: 18, panic: -16, morale: 12, order: 10, resources: -6 },
          ruleDelta: { informationTransparency: 22, rumorVirality: -16 },
          npcMoodShift: [
            { npcId: 'npc_ex', mood: 'calm', anger: -24, trust: 18 },
            { npcId: 'npc_brand', mood: 'hopeful', trust: 18, stress: -16 },
            { npcId: 'npc_paparazzi', mood: 'angry', hope: -22 },
          ],
          relationshipDelta: [
            { fromNpcId: 'npc_ex', toNpcId: 'npc_star', delta: 20 },
            { fromNpcId: 'npc_brand', toNpcId: 'npc_agent', delta: 16 },
          ],
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_scandal_tax_receipts')!,
          narrativeFlags: ['tax_cleared', 'scandal_apologized'],
          outcomeHeadline: '【真诚止血】完整完税证明＋公开致歉登顶热搜，舆论风向奇迹反转！',
          outcomeNarrative: '狗仔拼出来的假合同当场翻车，林初夏也收回了放原片的倒计时。',
        },
        delayedRipple: {
          delayTicks: 2,
          title: '余波：品牌方评估“诚恳担责”路人好感反升',
          description: '危机应对被各大公关号列为年度范本，品牌总监陆明轩罕见松口保留了官宣排期。',
          vitals: { trust: 8, resources: 8, panic: -6 },
          headline: '【口碑回暖】真诚道歉意外赢得路人好感，高奢官宣重现一线生机！',
        },
      },
      {
        id: 'ch_scandal1_suppress_and_smear',
        label: '豪掷公关费强撤热搜，发律师函反咬前女友恶意敲诈',
        stanceTag: '铁血控盘',
        description: '用资本硬压词条并把锅甩给“素人敲诈＋狗仔炒作”，短期压住热度但彻底激怒握有实锤的林初夏！',
        riskHint: '秩序 +12 · 恐慌 -4 / 资源 -12 · 信任 -18 · 极高反噬打脸风险',
        immediateEffects: {
          vitals: { order: 12, resources: -12, trust: -18, panic: 8, morale: -10 },
          ruleDelta: { orderEnforcement: 20, informationTransparency: -16 },
          npcMoodShift: [
            { npcId: 'npc_ex', mood: 'angry', anger: 30, trust: -26 },
            { npcId: 'npc_fanlead', mood: 'anxious', stress: 14 },
            { npcId: 'npc_agent', mood: 'determined', stress: -8 },
          ],
          spawnRumor: {
            title: '工作室撤热搜反咬前女友，疑似还有更大实锤',
            content: '热搜词条离奇消失反激发全网逆反，吃瓜群众全跑去狗仔茶室蹲下集原片！',
            truthfulness: 84,
            virality: 92,
            emotionalCharge: 'anger',
          },
          narrativeFlags: ['scandal_suppressed_smear'],
          outcomeHeadline: '【强撤热搜】律师函与水军齐飞，热搜短暂降榜却彻底激怒林初夏！',
          outcomeNarrative: '强硬公关保住了前半夜体面，却把林初夏手里的未剪辑原片彻底推上了膛。',
        },
        delayedRipple: {
          delayTicks: 2,
          title: '余波：全网吐槽“律师函废纸”，前女友预告实名放原片！',
          description: '撤热搜引发史翠珊效应，热搜广场清一色刷屏催更“下集实锤”。',
          vitals: { panic: 14, trust: -12, order: -10 },
          headline: '【史翠珊反噬】撤热搜反把热度拱破十亿，实名反杀进入倒计时！',
        },
      },
      {
        id: 'ch_scandal1_buy_paparazzi',
        label: '私下派人去狗仔茶室密谈买断，并暗中摸清原片底细',
        stanceTag: '私下议价',
        description: '稳住贪财的老K、套出林初夏手机里的真实致命点，为下一步反杀攒足情报筹码。',
        riskHint: '秩序 +8 · 信任 +6 · 获赠致命实锤线索（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { order: 8, trust: 6, panic: -8, resources: -6 },
          credibilityDelta: 8,
          grantClue: SCENARIO_CLUES.find((c) => c.id === 'clue_scandal_raw_chatlog')!,
          narrativeFlags: ['paparazzi_bought'],
          outcomeHeadline: '【茶室暗交易】老K 暂缓放料，前女友手机里的致命录屏底细落入视野',
          outcomeNarrative: '花钱买来了宝贵的 12 小时喘息，但所有人都清楚这颗雷还没真正拆掉。',
        },
      },
    ],
  },
  {
    id: 'dil_scandal_2_final_48h',
    scenarioId: 'celebrity_scandal',
    minTick: 5,
    title: '高奢官宣前最后倒计时：直播反转封神，还是全网彻底塌房？',
    subtitle: 'PR CRISIS DILEMMA · FINALE',
    urgency: 'critical',
    speakerNpcId: 'npc_brand',
    speakerName: '陆明轩',
    speakerRole: '高奢品牌总监·陆总',
    zoneId: 'zone_brand_hq',
    story:
      '距离高奢全球官宣只剩最后几小时。陆明轩把解约函和巨幕广告启动令并排摆在会议室桌上；热搜广场上百万大粉头周糖屏息等待最后定调；林初夏与狗仔老K 的发布键都已悬在屏幕上。这一步，将决定 48 小时公关战的终极结局！',
    quote: '“全城巨幕广告已经上电——你是交出一场漂亮反转，还是看着热搜彻底埋葬他？”',
    choices: [
      {
        id: 'ch_scandal2_live_reconcile',
        label: '促成顾言与林初夏体面和解＋公开公益赔付，起诉狗仔造谣收官',
        stanceTag: '教科书翻盘',
        description: '正面承担旧情过错换取林初夏谅解，同时拿完税铁证把造假狗仔老K 告到底，保住高奢代言与粉丝真心！',
        riskHint: '信任 +22 · 秩序 +16 · 恐慌 -22 · 士气 +18',
        immediateEffects: {
          vitals: { trust: 22, order: 16, panic: -22, morale: 18, resources: 10 },
          ruleDelta: { informationTransparency: 24, rumorVirality: -22 },
          credibilityDelta: 10,
          npcMoodShift: [
            { npcId: 'npc_star', mood: 'hopeful', fear: -32, stress: -30, anger: -18, trust: 22, hope: 26 },
            { npcId: 'npc_ex', mood: 'calm', anger: -36, stress: -28, fear: -18, trust: 28, hope: 20 },
            { npcId: 'npc_brand', mood: 'hopeful', stress: -26, anger: -18, trust: 26, hope: 22 },
            { npcId: 'npc_fanlead', mood: 'hopeful', stress: -24, fear: -22, anger: -20, trust: 24, hope: 24 },
            { npcId: 'npc_paparazzi', mood: 'anxious', anger: -12, hope: -30, stress: -14 },
          ],
          relationshipDelta: [
            { fromNpcId: 'npc_ex', toNpcId: 'npc_star', delta: 50 },
            { fromNpcId: 'npc_star', toNpcId: 'npc_ex', delta: 45 },
            { fromNpcId: 'npc_brand', toNpcId: 'npc_star', delta: 30 },
            { fromNpcId: 'npc_brand', toNpcId: 'npc_agent', delta: 24 },
            { fromNpcId: 'npc_fanlead', toNpcId: 'npc_star', delta: 28 },
          ],
          narrativeFlags: ['scandal_reconciled', 'paparazzi_sued', 'tax_cleared'],
          outcomeHeadline: '【公关封神】顶流担责和解＋铁证起诉造谣狗仔，48 小时奇迹翻盘！',
          outcomeNarrative: '林初夏公开发文接受道歉，高奢巨幕如期点亮，老K 因恶意剪辑诽谤收到法院传票。',
        },
      },
      {
        id: 'ch_scandal2_cold_cut',
        label: '冷酷资本止损：买断词条强推新戏转移焦点，任由粉圈洗牌',
        stanceTag: '资本硬压',
        description: '死守商业合同与核心秩序，用海量营销通稿强行洗地翻篇，保住商业盘却永久透支路人缘。',
        riskHint: '秩序 +16 · 资源 +14 / 信任 -12 · 士气 -10',
        immediateEffects: {
          vitals: { order: 16, resources: 14, trust: -12, morale: -10, panic: -6 },
          ruleDelta: { orderEnforcement: 18 },
          narrativeFlags: ['scandal_capital_wash'],
          outcomeHeadline: '【资本翻篇】热搜一夜换血，高奢如期上刊却留下一地冷嘲热讽',
          outcomeNarrative: '报表和代言都保住了，但所有吃瓜网友心里都记住了那副冰冷的公关嘴脸。',
        },
      },
      {
        id: 'ch_scandal2_full_expose',
        label: '彻底放开全部未剪辑真料！让大粉回踩与品牌解约同时炸穿热搜',
        stanceTag: '全网核爆',
        description: '拒绝任何公关粉饰，把私下嘲讽粉丝与抹黑旧爱的完整录屏推上榜首，见证顶流彻底塌房！',
        riskHint: '恐慌 +24 · 信任 -20 · 资源 -20 · 直通史诗级塌房结局',
        immediateEffects: {
          vitals: { panic: 24, trust: -20, resources: -20, order: -18, morale: -16 },
          ruleDelta: { rumorVirality: 24 },
          narrativeFlags: ['scandal_full_exposed'],
          outcomeHeadline: '【彻底塌房】完整原录屏引爆热搜熔断，高奢光速解约、百万粉圈一夜反水！',
          outcomeNarrative: '四千万顶流神话在凌晨崩成废墟，这一夜成了内娱史上最轰动的 48 小时。',
        },
      },
    ],
  },

  // ---- Ming Silk Reform (改稻为桑：嘉靖四十年浙江七日) -----------------------
  {
    id: 'dil_ming_1_dike_order',
    scenarioId: 'ming_silk_reform',
    minTick: 2,
    title: '新安江分水堤危夜：截令护堤，还是默许淹田？',
    subtitle: 'JIAJING 1561 · ACT I · THE FLOODGATE PLOT',
    urgency: 'critical',
    speakerNpcId: 'npc_tanlun',
    speakerName: '谭纶',
    speakerRole: '台州知府 · 裕王旧属兼抗倭干吏',
    zoneId: 'zone_chunan_dike',
    story:
      '夜雨倾盆，新安江春汛水涨三尺。谭纶浑身湿透奔入大堂急报：郑泌昌与何茂才借口「泄洪保杭」，已密派按察司巡防兵携铁镐奔赴淳安分水堤——一旦趁夜掘开大堤，淳安建德十万亩稻田立成泽国，百姓绝粮后只能半价卖地改桑！海瑞正带着齐大柱和几十名乡勇冒雨堵在堤口，再晚半个时辰就要见血了！',
    quote: '“分水堤下是数十万生灵的活命田！若真叫他们毁了堤，东南民变一起，沿海倭寇立时趁虚而入——眼下必须立刻决断！”',
    choices: [
      {
        id: 'ch_ming1_save_dike',
        label: '急调督抚亲兵连夜封守分水堤，当场扣下掘堤兵丁与手谕',
        stanceTag: '护堤保民',
        description: '正面截断毁堤淹田毒计并缴获按察司手谕铁证，稳住淳安民心，但丝绸进度暂缓且将彻底激怒藩臬与严党。',
        riskHint: '余粮 +8天 · 信任 +14 · 秩序 +10 · 恐慌 -12 / 丝绸 -2万匹 · 圣意警觉 +6',
        immediateEffects: {
          vitals: { trust: 14, order: 10, panic: -12, morale: 12 },
          ruleDelta: { informationTransparency: 14, rumorVirality: -10 },
          ledgerDelta: { grain_days: 8, silk_quota: -2, court_alert: 6 },
          npcMoodShift: [
            { npcId: 'npc_hairui', mood: 'hopeful', hope: 16, trust: 14, anger: -10 },
            { npcId: 'npc_qidazhu', mood: 'hopeful', hope: 18, anger: -18, trust: 16 },
            { npcId: 'npc_hemaocai', mood: 'panicked', fear: 20, anger: 18, stress: 18 },
            { npcId: 'npc_zhengmichang', mood: 'anxious', fear: 14, stress: 16 },
          ],
          relationshipDelta: [
            { fromNpcId: 'npc_huzongxian', toNpcId: 'npc_hairui', delta: 24 },
            { fromNpcId: 'npc_huzongxian', toNpcId: 'npc_hemaocai', delta: -32 },
          ],
          grantClue: {
            id: 'clue_ming_dike_order',
            title: '按察使司夜掘分水堤手谕残笺',
            summary: '亲兵在淳安分水堤口当场缴获按察使何茂才签发的密谕残笺，铁证如山，彻底戳穿「自然春汛溃堤」的弥天大谎。',
            sourceNpcId: 'npc_qidazhu',
            sourceNpcName: '齐大柱',
            targetNpcId: 'npc_hemaocai',
            zoneId: 'zone_chunan_dike',
            reliability: 'smoking_gun',
          },
          narrativeFlags: ['dike_saved'],
          outcomeHeadline: '【分水堤惊险保住】亲兵连夜封堤扣下掘堤兵丁，毁堤淹田毒计当场流产！',
          outcomeNarrative: '新安江大堤安然无恙，淳安建德十万亩春稻保住生机，何茂才手谕残笺落入掌中！',
        },
      },
      {
        id: 'ch_ming1_borrow_grain',
        label: '一面文书羁绊按察司停工，一面火速发勘合向江西与南直隶借平价粮',
        stanceTag: '借粮缓图',
        description: '以明代督抚体制程序拖住郑、何二人，同时打通外省粮道先解春荒，用实打实的平价粮换取百姓自愿分批改桑。',
        riskHint: '余粮 +14天 · 丝绸 +4万匹 · 信任 +10 · 资源 +10 / 抗倭军饷 -6%',
        immediateEffects: {
          vitals: { trust: 10, resources: 10, morale: 10, panic: -8, order: 6 },
          ruleDelta: { resourceScarcity: -16, informationTransparency: 8 },
          ledgerDelta: { grain_days: 14, silk_quota: 4, war_fund: -6, court_alert: -2 },
          npcMoodShift: [
            { npcId: 'npc_huzongxian', mood: 'determined', hope: 12, stress: -10 },
            { npcId: 'npc_tanlun', mood: 'hopeful', hope: 14, trust: 12 },
            { npcId: 'npc_qidazhu', mood: 'calm', anger: -12, hope: 12 },
          ],
          narrativeFlags: ['dike_saved', 'grain_loan_started'],
          outcomeHeadline: '【借粮破冰】浙直勘合星夜发往江西、南直隶，河堤暂安、首船平价漕粮启运！',
          outcomeNarrative: '严州春荒出现转机，淳安乡亲见官府真肯先借平价粮，纷纷愿坐下来商议分年改桑。',
        },
        delayedRipple: {
          delayTicks: 2,
          title: '外省平价粮抵严州码头',
          description: '三万石平价稻谷运抵淳安建德，米价应声回落，织户自愿签下首批三成改桑契书！',
          vitals: { trust: 8, morale: 8, panic: -6 },
          ledgerDelta: { grain_days: 10, silk_quota: 6 },
          headline: '【以粮换桑初见成效】三万石外省平价粮进仓，严州两县民心大安！',
        },
      },
      {
        id: 'ch_ming1_allow_breach',
        label: '默许藩臬趁夜掘堤泄洪，「以改兼赈」强推五十万匹丝绸死单',
        stanceTag: '毁堤淹田',
        description: '顺从严党与织造局催逼，放任大堤决口制造水灾，借官商低价兼并良田火速赶工丝绸，但将引爆惊天民怨与政局震荡！',
        riskHint: '丝绸 +14万匹 · 资源 +6 / 余粮 -11天 · 信任 -22 · 恐慌 +22 · 圣意警觉 +14',
        immediateEffects: {
          vitals: { resources: 6, trust: -22, order: -10, panic: 22, morale: -18 },
          ruleDelta: { resourceScarcity: 18, rumorVirality: 22, informationTransparency: -14 },
          ledgerDelta: { silk_quota: 14, grain_days: -11, court_alert: 14, war_fund: -4 },
          npcMoodShift: [
            { npcId: 'npc_hairui', mood: 'angry', anger: 26, trust: -24, stress: 18 },
            { npcId: 'npc_qidazhu', mood: 'angry', anger: 30, fear: 18, trust: -28 },
            { npcId: 'npc_zhengmichang', mood: 'scheming', hope: 14 },
            { npcId: 'npc_yangjinshui', mood: 'anxious', stress: 12, fear: 10 },
          ],
          spawnRumor: {
            title: '淳安建德十万亩良田一夜成泽国，百姓哭号指认官府掘堤',
            content: '新安江分水堤夜半崩决，灾民遍野！齐大柱举着残镐冲进县衙，海瑞当堂立誓查到底！',
            truthfulness: 96,
            virality: 95,
            emotionalCharge: 'anger',
          },
          narrativeFlags: ['dike_breached'],
          outcomeHeadline: '【惊天惨剧】新安江分水堤夜半决口！淳安建德良田尽淹，民怨冲天！',
          outcomeNarrative: '浑浊江水吞没数十村庄，布政使司买田文契却在灾后次日摆上街头，海瑞拍案震怒！',
        },
      },
    ],
  },
  {
    id: 'dil_ming_2_shen_ledger',
    scenarioId: 'ming_silk_reform',
    minTick: 5,
    title: '沈一石血泪暗账：掀翻分润黑幕，还是推皇商顶罪？',
    subtitle: 'JIAJING 1561 · ACT II · THE SILK HOUSE LEDGER',
    urgency: 'critical',
    speakerNpcId: 'npc_shenyishi',
    speakerName: '沈一石',
    speakerRole: '江南第一丝商 · 织造局皇商',
    zoneId: 'zone_shen_warehouse',
    story:
      '运河码头孤灯如豆，沈一石面色灰白地捧出一只漆木暗匣：里头装着二十年来江南织造局采买虚报、布政使司与京城严府层层抽成的每一笔铁账！如今五十万匹丝绸死期将近，郑泌昌与杨金水已暗中递话，要他自承「奸商哄抬囤田」抄家顶罪以保官场体面。沈一石盯着你的眼睛，问自己还有没有活路。',
    quote: '“官府用我时，我是江南首富；填不上窟窿时，我连条狗都不如。这本真账就在案上——大人是拿我项上人头交差，还是借它逼那些人吐出吞下去的银粮？”',
    choices: [
      {
        id: 'ch_ming2_open_ledger',
        label: '当众封存沈家真账！以此逼织造局与布政使司吐出截留银粮补贴丝农',
        stanceTag: '破账逼吐',
        description: '手握二十年分润铁证施压杨金水与郑泌昌，逼内廷与藩臬吐出侵吞的银两填补抗倭军饷与平价口粮，打破银粮死结！（持有《沈家丝行真账》可免费触发）',
        riskHint: '余粮 +12天 · 丝绸 +10万匹 · 军饷 +14% · 信任 +16 / 圣意警觉 +10',
        requiredClueId: 'clue_ming_shen_ledger',
        fateCost: 1,
        immediateEffects: {
          vitals: { trust: 16, resources: 14, morale: 12, panic: -10, order: 4 },
          ruleDelta: { informationTransparency: 22, resourceScarcity: -14 },
          ledgerDelta: { grain_days: 12, silk_quota: 10, war_fund: 14, court_alert: 10 },
          npcMoodShift: [
            { npcId: 'npc_shenyishi', mood: 'hopeful', fear: -22, hope: 22, trust: 20 },
            { npcId: 'npc_yangjinshui', mood: 'panicked', fear: 24, stress: 22 },
            { npcId: 'npc_zhengmichang', mood: 'panicked', fear: 26, stress: 24 },
            { npcId: 'npc_hairui', mood: 'determined', hope: 16, trust: 14 },
          ],
          relationshipDelta: [
            { fromNpcId: 'npc_shenyishi', toNpcId: 'npc_hairui', delta: 36 },
            { fromNpcId: 'npc_yangjinshui', toNpcId: 'npc_zhengmichang', delta: -34 },
          ],
          grantClue: {
            id: 'clue_ming_shen_ledger',
            title: '沈家丝行二十年官商分润真账',
            summary: '封存入档的官商分润底册成为悬在织造局与严党头上的利剑，迫使各方吐出截留银粮。',
            sourceNpcId: 'npc_shenyishi',
            sourceNpcName: '沈一石',
            targetNpcId: 'npc_yangjinshui',
            zoneId: 'zone_shen_warehouse',
            reliability: 'smoking_gun',
          },
          narrativeFlags: ['shen_ledger_opened'],
          outcomeHeadline: '【暗账惊杭】沈家二十年分润铁账公之于众，藩臬与织造局被迫吐银平粮！',
          outcomeNarrative: '杨金水冷汗涔涔不敢再逼沈家买田，一批被截留的织造余银与官米紧急拨往淳安与抗倭前线！',
        },
      },
      {
        id: 'ch_ming2_grain_deal',
        label: '暗保沈一石出面开仓放粮，换取官民共签「分年以粮换桑」保结',
        stanceTag: '保商赈民',
        description: '暂不引爆内廷惊雷，让沈一石动用私家米船平价救济严州百姓，由胡宗宪与海瑞联名作保向织造局争取丝绸分批交割。',
        riskHint: '余粮 +16天 · 丝绸 +8万匹 · 信任 +12 · 士气 +12 / 军饷 -4%',
        immediateEffects: {
          vitals: { trust: 12, morale: 12, resources: 8, panic: -10, order: 8 },
          ruleDelta: { resourceScarcity: -12, rumorVirality: -10 },
          ledgerDelta: { grain_days: 16, silk_quota: 8, war_fund: -4, court_alert: -4 },
          npcMoodShift: [
            { npcId: 'npc_shenyishi', mood: 'calm', fear: -16, hope: 16, trust: 18 },
            { npcId: 'npc_qidazhu', mood: 'hopeful', hope: 14, anger: -14 },
            { npcId: 'npc_huzongxian', mood: 'calm', stress: -12, hope: 10 },
          ],
          narrativeFlags: ['shen_saved_grain_deal'],
          outcomeHeadline: '【运河义粮】沈家米船连夜开赴淳安平价济民，浙江丝农自愿签契改桑！',
          outcomeNarrative: '沈一石保住性命与家声，严州百姓得米安心，五十万匹丝绸进度终于走出死胡同。',
        },
      },
      {
        id: 'ch_ming2_scapegoat_shen',
        label: '查封沈家丝行抄没家产，推皇商顶罪以保全官场与内廷体面',
        stanceTag: '弃商保官',
        description: '循明代官场惯例牺牲代持皇商：抄没沈家库存勉强补上丝绸与军饷窟窿，稳住西苑圣意警觉，但沈一石绝望焚账、清流与百姓心寒。',
        riskHint: '丝绸 +12万匹 · 军饷 +8% · 圣意警觉 -12 · 秩序 +10 / 信任 -16 · 余粮 -6天',
        immediateEffects: {
          vitals: { order: 10, resources: 10, trust: -16, morale: -14, panic: 10 },
          ruleDelta: { orderEnforcement: 16, informationTransparency: -16 },
          ledgerDelta: { silk_quota: 12, war_fund: 8, court_alert: -12, grain_days: -6 },
          npcMoodShift: [
            { npcId: 'npc_shenyishi', mood: 'panicked', fear: 30, hope: -35, anger: 24 },
            { npcId: 'npc_hairui', mood: 'angry', anger: 20, trust: -16 },
            { npcId: 'npc_yangjinshui', mood: 'calm', fear: -14, stress: -12 },
            { npcId: 'npc_zhengmichang', mood: 'calm', fear: -12 },
          ],
          narrativeFlags: ['shen_scapegoated'],
          outcomeHeadline: '【皇商顶罪】官兵连夜查封沈家丝行，沈一石长笑焚契、半城商贾人人自危！',
          outcomeNarrative: '官场体面与丝绸账面暂时糊住，但失去米船接济的淳安灾情更紧，海瑞怒斥官府卸磨杀驴。',
        },
      },
    ],
  },
  {
    id: 'dil_ming_3_imperial_memorial',
    scenarioId: 'ming_silk_reform',
    minTick: 8,
    title: '入京题本与密疏决战：呈上西苑的是哪一份真相？',
    subtitle: 'JIAJING 1561 · ACT III · MEMORIAL TO WEST PARK',
    urgency: 'critical',
    speakerNpcId: 'npc_huzongxian',
    speakerName: '胡宗宪',
    speakerRole: '浙直总督兼浙江巡抚 · 兵部左侍郎',
    zoneId: 'zone_governor_yamen',
    story:
      '第七日黎明，八百里加急驿马已在巡抚衙门外备鞍。公案上并排放着三份直达京城的文书：郑泌昌与何茂才拟好送内阁严党票拟的「浙省大丰、改桑告竣」报喜题本；海瑞与谭纶联手起草、直刺严党兼并与分润黑幕的直奏密疏；以及胡宗宪彻夜修改的「先借外粮、分年以粮换桑、兼保抗倭军饷」折中实疏。这一纸发往京城，便定大明东南数年气运！',
    quote: '“一封题本上去，内阁要票拟，司礼监要批红，西苑要圣明体面，浙江百姓要活命——今日落笔，你选哪一条大明活路？”',
    choices: [
      {
        id: 'ch_ming3_grain_for_silk_memorial',
        label: '力主「以粮换桑 · 分年交丝」实疏上呈，保住西苑体面、抗倭军饷与浙江民命',
        stanceTag: '以粮换桑',
        description: '以浙直总督实账奏明外省借粮与自愿契约，既不让严党毁堤兼并，又不惊破西苑体面与沿海抗倭粮饷——走出教科书级历史反事实破局！',
        riskHint: '丝绸 +14万匹 · 余粮 +14天 · 军饷 +18% · 圣意警觉 -14 · 直通 S 级反事实结局',
        immediateEffects: {
          vitals: { trust: 18, order: 14, resources: 12, morale: 16, panic: -18 },
          ruleDelta: { informationTransparency: 18, resourceScarcity: -16, rumorVirality: -16 },
          ledgerDelta: { silk_quota: 14, grain_days: 14, war_fund: 18, court_alert: -14 },
          npcMoodShift: [
            { npcId: 'npc_huzongxian', mood: 'hopeful', stress: -24, hope: 22, trust: 18 },
            { npcId: 'npc_hairui', mood: 'calm', anger: -16, hope: 16, trust: 16 },
            { npcId: 'npc_tanlun', mood: 'hopeful', hope: 18, trust: 16 },
            { npcId: 'npc_qidazhu', mood: 'hopeful', anger: -22, hope: 22 },
          ],
          relationshipDelta: [
            { fromNpcId: 'npc_huzongxian', toNpcId: 'npc_hairui', delta: 30 },
            { fromNpcId: 'npc_huzongxian', toNpcId: 'npc_tanlun', delta: 24 },
          ],
          narrativeFlags: ['ming_counterfactual_reform'],
          outcomeHeadline: '【东南转圜】「以粮换桑」实疏获准批红！外省平价粮稳住浙西，抗倭军饷不绝！',
          outcomeNarrative: '嘉靖四十年春未生毁堤惨祸，严党兼并算盘落空，浙江在分年缓改中稳住丝绸与海防大局！',
        },
      },
      {
        id: 'ch_ming3_expose_yan_memorial',
        label: '发出联名直奏密疏！借谭纶清流与司礼监双道揭穿严党藩臬与织造局黑账',
        stanceTag: '密疏倒严',
        description: '绕开内阁严嵩票拟阻挠，把毁堤手谕与沈家真账直捅裕王府与西苑！郑泌昌、何茂才当场落马、杨金水自保脱身，但抗倭军饷将面临严党疯狂反扑！',
        riskHint: '信任 +16 · 士气 +14 · 余粮 +8天 / 圣意警觉 +18 · 军饷 -10% · 直通 S 级清流雷霆结局',
        immediateEffects: {
          vitals: { trust: 16, morale: 14, panic: 6, order: -4 },
          ruleDelta: { informationTransparency: 26, orderEnforcement: -6 },
          ledgerDelta: { court_alert: 18, grain_days: 8, war_fund: -10, silk_quota: 4 },
          npcMoodShift: [
            { npcId: 'npc_hairui', mood: 'determined', hope: 24, anger: -10, trust: 20 },
            { npcId: 'npc_tanlun', mood: 'determined', hope: 20 },
            { npcId: 'npc_zhengmichang', mood: 'panicked', fear: 34, stress: 30 },
            { npcId: 'npc_hemaocai', mood: 'panicked', fear: 36, stress: 32 },
            { npcId: 'npc_yangjinshui', mood: 'panicked', fear: 30, stress: 28 },
          ],
          narrativeFlags: ['ming_expose_yan_faction'],
          outcomeHeadline: '【密疏惊天】直奏密疏绕开内阁直抵西苑与裕王府！浙江严党藩臬震动失措！',
          outcomeNarrative: '司礼监连夜奉旨严查浙江账目，郑泌昌、何茂才面如死灰，大明朝堂倒严风云由此拉开序幕！',
        },
      },
      {
        id: 'ch_ming3_fake_prosperity',
        label: '联署「浙省大丰」报喜题本，弹压淳安乡勇、严办带头抗命者交差',
        stanceTag: '欺上压民',
        description: '粉饰太平向严党交差并下令缉拿齐大柱与顶撞上官的基层县吏——谎言压不住断炊怒火，严州民变与沿海海防危局一触即发！',
        riskHint: '丝绸 +8万匹 / 余粮 -14天 · 军饷 -14% · 信任 -26 · 恐慌 +26 · 直通崩盘结局',
        immediateEffects: {
          vitals: { panic: 26, trust: -26, order: -18, morale: -22, resources: -10 },
          ruleDelta: { rumorVirality: 24, informationTransparency: -22, orderEnforcement: 14 },
          ledgerDelta: { silk_quota: 8, grain_days: -14, war_fund: -14, court_alert: 22 },
          npcMoodShift: [
            { npcId: 'npc_qidazhu', mood: 'angry', anger: 32, trust: -30 },
            { npcId: 'npc_hairui', mood: 'angry', anger: 28, trust: -26 },
            { npcId: 'npc_huzongxian', mood: 'panicked', stress: 24, hope: -24 },
          ],
          narrativeFlags: ['ming_coverup_backfire'],
          outcomeHeadline: '【官逼民反】报喜题本掩不住严州断炊怒火！淳安民变爆发、东南海防告急！',
          outcomeNarrative: '强拿齐大柱激起两县乡勇哗变，谎报丰收的消息反被清流截获呈上西苑，浙江大局全面失控！',
        },
      },
    ],
  },
];

// ============================================================================
// DYNAMIC DILEMMA & CLUE PICKERS (Supports Built-in + Forged Custom Worlds!)
// ============================================================================

export function getCluesForScenario(world: WorldState): ClueBlueprint[] {
  const builtin = SCENARIO_CLUES.filter((c) => c.scenarioId === world.scenarioId);
  if (builtin.length > 0) return builtin;

  // Dynamic clues synthesized for custom WorldForge worlds
  return world.npcs.slice(0, 5).map((npc, idx) => {
    const targetNpc = world.npcs[(idx + 1) % world.npcs.length];
    return {
      id: `clue_forged_${world.scenarioId}_${idx}`,
      scenarioId: world.scenarioId,
      title: `${npc.name}掌握的关键内幕笔记`,
      summary: `来自${npc.role} ${npc.name} 的一线实证：揭露了围绕“${npc.beliefs[0]?.statement || world.title}”背后未公开的筹码与${targetNpc?.name || '对立阵营'}的隐秘动向。`,
      sourceNpcId: npc.id,
      sourceNpcName: npc.name,
      targetNpcId: targetNpc?.id,
      zoneId: npc.zoneId,
      reliability: idx % 2 === 0 ? 'smoking_gun' : 'verified',
      keywords: [npc.name, npc.role, '真相', '证据', '内幕'],
    };
  });
}

function buildForgedDilemma(world: WorldState, sequenceIndex: number): CrisisDilemma {
  const speaker = world.npcs[sequenceIndex % world.npcs.length] || world.npcs[0];
  const rival = world.npcs[(sequenceIndex + 2) % world.npcs.length] || world.npcs[1] || speaker;
  const zone = world.zones.find((z) => z.id === speaker?.zoneId) || world.zones[0];
  const v = world.environment.vitals;

  return {
    id: `dil_forged_${world.scenarioId}_${sequenceIndex}`,
    scenarioId: world.scenarioId,
    title:
      sequenceIndex === 0
        ? `局势骤变：${speaker.name} 在${zone.name}抛出最后通牒`
        : sequenceIndex === 1
          ? `信任临界：${speaker.name} 与 ${rival.name} 公开摊牌`
          : `终局十字路口：${world.title}的最终抉择`,
    subtitle: `CRISIS DILEMMA · 0${sequenceIndex + 1}`,
    urgency: v.panic >= 60 ? 'critical' : 'high',
    speakerNpcId: speaker.id,
    speakerName: speaker.name,
    speakerRole: speaker.role,
    zoneId: zone.id,
    story: `当前全城恐慌值已达 ${Math.round(v.panic)}、信任度 ${Math.round(v.trust)}。${speaker.name}（${speaker.role}）在【${zone.name}】紧急要求决策层立刻表态：围绕“${world.environment.headline}”，各方耐性已逼近极限，若继续犹豫，${rival.name}所在派系势必采取过激行动！`,
    quote: `“事已至此，给句痛快话——是要公开透明共担代价，还是动用铁腕强压到底？”`,
    triggeredAtTick: world.environment.tick,
    choices: [
      {
        id: `ch_forged_${sequenceIndex}_open`,
        label: '全面公开核心信息，邀各方代表公开协商折中方案',
        stanceTag: '公开透明',
        description: '主动摊牌化解猜忌，极大修复群体信任与士气，但将付出实质性的资源让利代价。',
        riskHint: '信任 +16 · 恐慌 -14 · 士气 +10 / 资源 -10',
        immediateEffects: {
          vitals: { trust: 16, panic: -14, morale: 10, resources: -10, order: 6 },
          ruleDelta: { informationTransparency: 18, rumorVirality: -14 },
          outcomeHeadline: `【公开斡旋】${speaker.name}推动透明协商，【${zone.name}】紧张氛围显著降温`,
          outcomeNarrative: '坦诚对话令剑拔弩张的阵营重新坐回同一张谈判桌。',
        },
      },
      {
        id: `ch_forged_${sequenceIndex}_iron`,
        label: '启动强硬管制令，迅速稳住核心秩序与资源盘',
        stanceTag: '铁腕秩序',
        description: '以高压执行迅速遏制失序蔓延并守住资源，但会激起深层逆反与信任下滑。',
        riskHint: '秩序 +16 · 资源 +8 / 信任 -14 · 恐慌 +10',
        immediateEffects: {
          vitals: { order: 16, resources: 8, trust: -14, panic: 10, morale: -10 },
          ruleDelta: { orderEnforcement: 18, informationTransparency: -12 },
          outcomeHeadline: `【铁腕压局】强硬管制迅速接管【${zone.name}】，表面归于平静但暗流更涌`,
          outcomeNarrative: '秩序暂时保住，而私底下的不满正在加速集结。',
        },
      },
      {
        id: `ch_forged_${sequenceIndex}_broker`,
        label: '暗中向关键人物许诺筹码，促成台面下的精密交易',
        stanceTag: '纵横捭阖',
        description: '平衡各方核心利益避免正面冲突，稳妥推进但消耗战术命运点。',
        riskHint: '信任 +8 · 秩序 +8 · 恐慌 -8（消耗 1 命运点）',
        fateCost: 1,
        immediateEffects: {
          vitals: { trust: 8, order: 8, panic: -8, morale: 6 },
          outcomeHeadline: `【暗线妥协】关键人物在【${zone.name}】达成默契，风暴暂被按入水面之下`,
          outcomeNarrative: '一笔体面的幕后交换暂时换来了喘息空间。',
        },
      },
    ],
  };
}

function personalizeDilemmaForRole(world: WorldState, dilemma: CrisisDilemma): CrisisDilemma {
  if (world.playerPersona?.mode !== 'role') {
    return dilemma;
  }
  const roleId = world.playerPersona.npcId;

  // Scenario-wide role-personalized framing for Ming Silk Reform (胡宗宪 / 海瑞 / 杨金水 have totally distinct agendas!)
  if (world.scenarioId === 'ming_silk_reform') {
    if (roleId === 'npc_hairui') {
      if (dilemma.id === 'dil_ming_1_dike_order') {
        return {
          ...dilemma,
          story:
            '夜雨倾盆，新安江春汛水涨三尺。你（海瑞）身着青布官袍站在淳安分水堤口，身后是齐大柱与几十名冒雨护堤的乡勇，对面则是按察司押着铁镐赶来的巡防兵丁。谭纶急派密使传话：郑泌昌与何茂才借「泄洪保杭」之名图谋淹田贱买，此刻你孤身面对正三品臬台兵马，进退皆系十万生灵！',
          quote: '“我海瑞区区七品乌纱随时可摘——今日是按《大明律》死堵堤口拿人取证，还是连夜密信督抚借外省平价粮破局？”',
        };
      }
      if (dilemma.id === 'dil_ming_2_shen_ledger') {
        return {
          ...dilemma,
          story:
            '运河码头孤灯如豆，沈一石面色灰白地将一只漆木暗匣推到你（海瑞）面前：全浙江官场里，他只信你这位不收一文礼银的清官。匣中装着二十年来江南织造局与严党藩臬层层抽成的铁账——只要当堂封存，严党贪腐便铁证如山，可杨金水与郑泌昌也会拼死反扑！',
          quote: '“海大人，全浙江唯有您真按《大明律》办事——您是封存这本真账直捅贪腐黑幕，还是先借沈某米船救活淳安百姓？”',
        };
      }
      if (dilemma.id === 'dil_ming_3_imperial_memorial') {
        return {
          ...dilemma,
          speakerNpcId: 'npc_hairui',
          speakerName: '海瑞',
          speakerRole: '严州府淳安县知县 · 正七品铁骨',
          story:
            '第七日黎明，八百里加急驿马已在杭城驿馆外备鞍。你（海瑞）案头摆着连夜誊清的实证副本：一边是与谭纶联手、绕开内阁严党直抵西苑与裕王府的雷霆密疏；另一边是胡宗宪劝你签字附议的「以粮换桑 · 分年交丝」缓改实疏，以防京城大震断了沿海抗倭军饷。七品铁骨，今日如何落笔？',
          quote: '“明知一纸密疏上去便可能触怒严党丢官下狱，可若不揭穿这二十年硕鼠黑账，大明律法何在？今日由你亲自决断！”',
        };
      }
    }

    if (roleId === 'npc_yangjinshui') {
      if (dilemma.id === 'dil_ming_1_dike_order') {
        return {
          ...dilemma,
          story:
            '夜雨倾盆，江南织造局灯火通明。你（杨金水）刚收到急报：布政使郑泌昌、按察使何茂才为赶五十万匹西洋丝绸差事，竟真派按察司兵丁趁夜去掘淳安新安江分水堤！一旦酿成民变捅进西苑，司礼监吕公公头一个饶不了织造局——你是要立刻递话胡宗宪拦堤自保、借外省粮稳丝期，还是干脆装作不知、默许外官先把桑田抢到手？',
          quote: '“咱家只替宫里管丝绸和西苑体面！郑、何这俩外官敢把天捅个窟窿，今晚到底拦是不拦，全看你一句话！”',
        };
      }
      if (dilemma.id === 'dil_ming_2_shen_ledger') {
        return {
          ...dilemma,
          story:
            '运河码头孤灯如豆，替你江南织造局采办二十年的皇商沈一石跪在堂下，手里死攥着那本记清宫里与严党抽成的真账册！外头海瑞与胡宗宪步步紧逼——你（杨金水）最清楚司礼监的规矩：保住五十万匹丝绸与宫里体面才是头等大事，如今是果断抄没沈家推皇商顶罪切割干净，还是借粮缓图稳住丝船？',
          quote: '“杨公公，沈家替织造局当了二十年皇商，您今日若要弃卒保局，小人也认命——可真要撕破脸，这本账可藏不住！”',
        };
      }
      if (dilemma.id === 'dil_ming_3_imperial_memorial') {
        return {
          ...dilemma,
          speakerNpcId: 'npc_yangjinshui',
          speakerName: '杨金水',
          speakerRole: '江南织造局总管太监 · 司礼监系',
          zoneId: 'zone_silk_bureau',
          story:
            '第七日黎明，司礼监八百里加急密驿已候在江南织造局后门。你（杨金水）望着案上三份截然不同的发京文书：一份是你连夜拟好直呈吕公公的内廷密札——报五十万匹丝绸如期完差，同时把郑泌昌、何茂才与沈一石的外官丑事切割得一干二净；一份是附议胡宗宪的「以粮换桑」折中实疏；还有一份则是跟着严党联署「浙省大丰」赌命遮掩。司礼监的体面与你的前程，尽在此一笔！',
          quote: '“外官的祸外官自己扛，西苑要的是丝绸银子和圣明体面——今日这一封入京密札，咱家怎么写才滴水不漏？”',
          choices: [
            {
              id: 'ch_ming3_eunuch_severance',
              label: '直呈司礼监吕公公密札：报丝绸完差并彻底与严党外官内外切割！',
              stanceTag: '司礼切割',
              description: '精准拿捏嘉靖与司礼监心思：保住五十万匹丝绸银子与西苑体面，将毁堤兼并骂名全数撇给外官与沈家，江南织造局滴水不沾、独善其身！',
              riskHint: '丝绸 +16万匹 · 圣意警觉 -20 · 资源 +14 · 秩序 +16 / 信任 -2 · 直通杨金水 S 级专属结局',
              immediateEffects: {
                vitals: { order: 16, resources: 14, panic: -16, trust: -2, morale: 6 },
                ruleDelta: { orderEnforcement: 16, rumorVirality: -14 },
                ledgerDelta: { silk_quota: 16, court_alert: -20, war_fund: 6, grain_days: 4 },
                npcMoodShift: [
                  { npcId: 'npc_yangjinshui', mood: 'calm', fear: -26, stress: -24, hope: 26 },
                  { npcId: 'npc_zhengmichang', mood: 'panicked', fear: 32, stress: 28 },
                  { npcId: 'npc_hemaocai', mood: 'panicked', fear: 30, stress: 26 },
                  { npcId: 'npc_huzongxian', mood: 'calm', stress: -10 },
                ],
                relationshipDelta: [
                  { fromNpcId: 'npc_yangjinshui', toNpcId: 'npc_zhengmichang', delta: -45 },
                  { fromNpcId: 'npc_yangjinshui', toNpcId: 'npc_hemaocai', delta: -45 },
                ],
                narrativeFlags: ['eunuch_clean_severance'],
                outcomeHeadline: '【司礼独善】杨金水密札抢先抵京报完差并彻底切割外官，西苑龙颜大悦！',
                outcomeNarrative: '五十万匹丝绸稳稳交差，吕公公在西苑替织造局记下头功，郑泌昌与何茂才顿时成了孤立无援的弃子！',
              },
            },
            dilemma.choices[0],
            dilemma.choices[2],
          ],
        };
      }
    }
  }

  if (roleId !== dilemma.speakerNpcId) {
    return dilemma;
  }
  if (dilemma.id === 'dil_scandal_1_midnight_pr') {
    return {
      ...dilemma,
      story:
        '凌晨两点，公关作战室的电话快被打爆。热搜第一阅读量已经破五亿，高奢品牌总监陆明轩刚发来最后通牒，而狗仔老K 在茶室等着八位数报价，前女友林初夏则死攥着完整未剪辑聊天录屏。你（程岚）把三份拟好的公关通稿拍在桌上——再拖一小时，明天早高峰全网就定性塌房了，现在该走哪条路？',
      quote: '“作为金牌经纪人，要么花大钱压热搜甩锅对家，要么把完整税单摊开、逼顾言低头认错——现在由你亲自拍板！”',
    };
  }
  if (dilemma.id === 'dil_ming_3_imperial_memorial' && roleId === 'npc_huzongxian') {
    return {
      ...dilemma,
      story:
        '第七日黎明，八百里加急驿马已在巡抚衙门外备鞍。你（胡宗宪）望着公案上并排放着的三份文书：郑泌昌与何茂才送来的「浙省大丰」报喜题本、海瑞与谭纶递来的直刺严党密疏，以及你彻夜拟就的「以粮换桑、兼保抗倭军饷」实疏。这一纸发往京城，便定大明东南数年气运——现在轮到你亲自落笔！',
      quote: '“身为浙直总督，前线是三万抗倭将士，身后是浙江百万生民——今日这一纸疏文，由你亲自定调！”',
    };
  }
  return {
    ...dilemma,
    story: dilemma.story.replace(dilemma.speakerName, `你（${dilemma.speakerName}）`),
    quote: dilemma.quote.replace(/你怎么拍板|选吧/g, '现在轮到你亲自拍板'),
  };
}

/**
 * Deterministically picks the next eligible Crisis Dilemma for this tick, if any.
 */
export function pickNextDilemma(world: WorldState): CrisisDilemma | null {
  if (world.activeDilemma) return null;
  const tick = world.environment.tick;
  const isShortArc = world.environment.maxTicks <= 10;
  const earliestAllowed = isShortArc ? 2 : 3;
  const minSpacing = isShortArc ? 3 : 4;
  if (tick < earliestAllowed || tick >= world.environment.maxTicks) return null;

  const resolvedIds = new Set((world.resolvedDilemmas || []).map((r) => r.dilemmaId));
  const lastResolvedTick = (world.resolvedDilemmas || []).reduce((max, r) => Math.max(max, r.tick), -99);
  // Keep crisp pacing: 3 ticks apart for 8-tick starter arcs, 4 ticks apart for 24-tick epics
  if (tick - lastResolvedTick < minSpacing) return null;

  const pool = SCENARIO_DILEMMAS.filter((d) => d.scenarioId === world.scenarioId && !resolvedIds.has(d.id));
  if (pool.length > 0) {
    // Prioritize conditional trigger dilemmas once minTick reached
    const condHit = pool.find((d) => tick >= d.minTick && d.triggerCondition?.(world));
    if (condHit) {
      const { minTick: _m, triggerCondition: _t, ...dilemma } = condHit;
      return personalizeDilemmaForRole(world, { ...dilemma, triggeredAtTick: tick });
    }
    const scheduledHit = pool.find((d) => tick >= d.minTick);
    if (scheduledHit) {
      const { minTick: _m, triggerCondition: _t, ...dilemma } = scheduledHit;
      return personalizeDilemmaForRole(world, { ...dilemma, triggeredAtTick: tick });
    }
    return null;
  }

  // Fallback for custom WorldForge worlds at ticks 4, 10, 17
  const resolvedCount = (world.resolvedDilemmas || []).length;
  const forgedSchedule = [4, 10, 17];
  if (resolvedCount < forgedSchedule.length && tick >= forgedSchedule[resolvedCount]) {
    return personalizeDilemmaForRole(world, buildForgedDilemma(world, resolvedCount));
  }
  return null;
}
