import type { DominantMood, NpcAgent, ThemeStyle } from '@worldloom/shared';

// ============================================================================
// Worldloom Lead Character Art & Portrait DNA Registry
// Deterministic, lore-accurate visual identities for all 48 built-in NPCs
// across Layoff Eve, FrostRing-7, Echo Valley, and Chang'an Grain, plus
// intelligent semantic visual synthesis for custom WorldForge NPCs.
// ============================================================================

export type HairStyle =
  | 'slick_back'
  | 'tousled_wave'
  | 'sharp_fringe'
  | 'low_bun'
  | 'wavy_bob'
  | 'rebel_undercut'
  | 'neat_part'
  | 'half_ponytail'
  | 'pompadour'
  | 'asym_bob'
  | 'swept_updo'
  | 'cropped_iron'
  | 'bristly_short'
  | 'buzzcut_scar'
  | 'hooded_cowl'
  | 'long_disheveled'
  | 'braided_side'
  | 'spiky_youth'
  | 'tang_topknot'
  | 'tang_lady_bun'
  | 'cloth_headband'
  | 'curly_western'
  | 'kerchief_bun';

export type OutfitStyle =
  | 'pinstripe_suit'
  | 'blazer_turtleneck'
  | 'tech_hoodie'
  | 'cashmere_blazer'
  | 'turtleneck_vest'
  | 'fleece_zip'
  | 'knit_cardigan'
  | 'trenchcoat'
  | 'arctic_greatcoat'
  | 'lab_coat'
  | 'miner_boiler'
  | 'engineer_vest'
  | 'security_armor'
  | 'fur_parka'
  | 'prophet_cloak'
  | 'wool_jacket'
  | 'tweed_coat'
  | 'oilskin_sweater'
  | 'barista_apron'
  | 'sheriff_uniform'
  | 'tang_official'
  | 'tang_brocade'
  | 'tang_ruqun'
  | 'tang_jianghu'
  | 'tang_artisan'
  | 'tang_scholar'
  | 'silk_kaftan'
  | 'courier_vest';

export type AccessoryType =
  | 'none'
  | 'gold_glasses'
  | 'thick_glasses'
  | 'round_glasses'
  | 'brass_monocle'
  | 'neck_headphones'
  | 'broadcast_headset'
  | 'earpiece'
  | 'stethoscope'
  | 'forehead_goggles'
  | 'snow_goggles'
  | 'wrench'
  | 'scarf'
  | 'lapel_badge'
  | 'press_badge'
  | 'captain_cap'
  | 'sheriff_cap'
  | 'futou_hat'
  | 'scholar_cap'
  | 'jade_hairpin'
  | 'folding_fan'
  | 'jade_crown'
  | 'turban_cap'
  | 'scroll_bundle';

export type FacialHair = 'none' | 'stubble' | 'goatee' | 'mustache' | 'full_beard' | 'scholar_beard';
export type FaceShape = 'oval' | 'angular' | 'square' | 'soft' | 'gaunt';
export type AgeCue = 'young' | 'prime' | 'mature' | 'veteran';

export interface CharacterVisualProfile {
  id: string;
  name: string;
  role: string;
  scenarioId?: string;
  theme: ThemeStyle;
  genderCue: 'male' | 'female';
  ageCue: AgeCue;
  faceShape: FaceShape;
  skinTone: string;
  skinShadow: string;
  hairStyle: HairStyle;
  hairColor: string;
  hairHighlight: string;
  eyeColor: string;
  facialHair: FacialHair;
  outfitStyle: OutfitStyle;
  outfitPrimary: string;
  outfitSecondary: string;
  outfitTrim: string;
  accessory: AccessoryType;
  secondaryAccessory?: AccessoryType;
  accentColor: string;
  backdropTone: [string, string];
  signatureMotif: 'corporate' | 'frostpunk' | 'coastal' | 'changan';
  /** Optional static portrait image under client/public/portraits/ */
  portraitImage?: string;
  /** Short artistic tag shown in Mind Card editorial bio */
  visualArchetypeTag: string;
}

export interface MoodVisualSpec {
  label: string;
  enLabel: string;
  color: string;
  glowColor: string;
  bgTint: string;
}

export const MOOD_VISUALS: Record<DominantMood, MoodVisualSpec> = {
  calm: {
    label: '沉着',
    enLabel: 'CALM',
    color: '#4BA39B',
    glowColor: 'rgba(75, 163, 155, 0.42)',
    bgTint: 'rgba(75, 163, 155, 0.14)',
  },
  hopeful: {
    label: '希冀',
    enLabel: 'HOPEFUL',
    color: '#67C5A8',
    glowColor: 'rgba(103, 197, 168, 0.48)',
    bgTint: 'rgba(103, 197, 168, 0.16)',
  },
  determined: {
    label: '笃定',
    enLabel: 'RESOLUTE',
    color: '#D4A359',
    glowColor: 'rgba(212, 163, 89, 0.5)',
    bgTint: 'rgba(212, 163, 89, 0.16)',
  },
  anxious: {
    label: '焦灼',
    enLabel: 'ANXIOUS',
    color: '#E8A849',
    glowColor: 'rgba(232, 168, 73, 0.5)',
    bgTint: 'rgba(232, 168, 73, 0.16)',
  },
  scheming: {
    label: '城府',
    enLabel: 'SCHEMING',
    color: '#9C8BF0',
    glowColor: 'rgba(156, 139, 240, 0.52)',
    bgTint: 'rgba(156, 139, 240, 0.18)',
  },
  angry: {
    label: '激愤',
    enLabel: 'FURIOUS',
    color: '#E05A47',
    glowColor: 'rgba(224, 90, 71, 0.56)',
    bgTint: 'rgba(224, 90, 71, 0.18)',
  },
  panicked: {
    label: '失措',
    enLabel: 'PANICKED',
    color: '#FF4E42',
    glowColor: 'rgba(255, 78, 66, 0.62)',
    bgTint: 'rgba(255, 78, 66, 0.22)',
  },
};

// Curated painterly skin tones (warm editorial palette)
const SKIN = {
  porcelain: ['#F4DFC8', '#D7B293'] as const,
  ivory: ['#EED2B5', '#CCA380'] as const,
  warm: ['#E5C19B', '#BC916B'] as const,
  olive: ['#D9B088', '#AE815B'] as const,
  weathered: ['#D3A47E', '#A1724E'] as const,
  bronze: ['#C69268', '#93623E'] as const,
  frostPale: ['#EBD7C7', '#C09F8B'] as const,
};

// ============================================================================
// Complete 48-Character Hand-Crafted Visual Registry
// ============================================================================

export const CHARACTER_ART_REGISTRY: Record<string, CharacterVisualProfile> = {
  // ---------------- SCENARIO 1: LAYOFF EVE (corporate) ----------------
  npc_vp: {
    id: 'npc_vp',
    name: '沈致远',
    role: '战略与运营VP',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'angular',
    skinTone: SKIN.ivory[0],
    skinShadow: SKIN.ivory[1],
    hairStyle: 'slick_back',
    hairColor: '#252B36',
    hairHighlight: '#7D8798',
    eyeColor: '#26303E',
    facialHair: 'none',
    outfitStyle: 'pinstripe_suit',
    outfitPrimary: '#1D2430',
    outfitSecondary: '#EDE6D8',
    outfitTrim: '#D4A359',
    accessory: 'gold_glasses',
    secondaryAccessory: 'lapel_badge',
    accentColor: '#D4A359',
    backdropTone: ['#2A2319', '#111622'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '金丝眼镜 · 董事操盘手',
  },
  npc_cto: {
    id: 'npc_cto',
    name: '林深',
    role: '联合创始人兼CTO',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'oval',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'tousled_wave',
    hairColor: '#1E222B',
    hairHighlight: '#475063',
    eyeColor: '#2B3542',
    facialHair: 'stubble',
    outfitStyle: 'blazer_turtleneck',
    outfitPrimary: '#242F42',
    outfitSecondary: '#161B24',
    outfitTrim: '#E5B96B',
    accessory: 'thick_glasses',
    accentColor: '#E5B96B',
    backdropTone: ['#28241A', '#101724'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '高领羊绒 · 理想派CTO',
  },
  npc_tech_lead: {
    id: 'npc_tech_lead',
    name: '陆燃',
    role: '首席基础架构师',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'angular',
    skinTone: SKIN.ivory[0],
    skinShadow: SKIN.ivory[1],
    hairStyle: 'sharp_fringe',
    hairColor: '#171C24',
    hairHighlight: '#3D4B5E',
    eyeColor: '#21343A',
    facialHair: 'stubble',
    outfitStyle: 'tech_hoodie',
    outfitPrimary: '#1F3A3D',
    outfitSecondary: '#121922',
    outfitTrim: '#4BA39B',
    accessory: 'neck_headphones',
    secondaryAccessory: 'press_badge',
    accentColor: '#4BA39B',
    backdropTone: ['#122A2E', '#0D131D'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '挂颈耳机 · 架构王牌',
  },
  npc_hrbp: {
    id: 'npc_hrbp',
    name: '苏婉',
    role: '高级HRBP',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'female',
    ageCue: 'prime',
    faceShape: 'oval',
    skinTone: SKIN.porcelain[0],
    skinShadow: SKIN.porcelain[1],
    hairStyle: 'low_bun',
    hairColor: '#3A2823',
    hairHighlight: '#725144',
    eyeColor: '#3B2C27',
    facialHair: 'none',
    outfitStyle: 'cashmere_blazer',
    outfitPrimary: '#8A5D4B',
    outfitSecondary: '#F3E9DC',
    outfitTrim: '#E8BE76',
    accessory: 'lapel_badge',
    accentColor: '#D98C6C',
    backdropTone: ['#2D1E1B', '#141722'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '暖驼西装 · 夹缝HRBP',
  },
  npc_gossip_pm: {
    id: 'npc_gossip_pm',
    name: '周可可',
    role: '资深产品经理',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'female',
    ageCue: 'young',
    faceShape: 'soft',
    skinTone: SKIN.porcelain[0],
    skinShadow: SKIN.porcelain[1],
    hairStyle: 'wavy_bob',
    hairColor: '#4D2B24',
    hairHighlight: '#965744',
    eyeColor: '#3D2722',
    facialHair: 'none',
    outfitStyle: 'turtleneck_vest',
    outfitPrimary: '#B8543F',
    outfitSecondary: '#242A36',
    outfitTrim: '#F0B87A',
    accessory: 'round_glasses',
    secondaryAccessory: 'scarf',
    accentColor: '#E07A5F',
    backdropTone: ['#301D1A', '#131622'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '圆框玳瑁 · 情报女王',
  },
  npc_union_fe: {
    id: 'npc_union_fe',
    name: '陈野',
    role: '前端架构师 · 内网意见领袖',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'male',
    ageCue: 'young',
    faceShape: 'angular',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'rebel_undercut',
    hairColor: '#191C24',
    hairHighlight: '#50566A',
    eyeColor: '#2B2226',
    facialHair: 'none',
    outfitStyle: 'tech_hoodie',
    outfitPrimary: '#8C2F27',
    outfitSecondary: '#1B1F29',
    outfitTrim: '#FF7D6B',
    accessory: 'earpiece',
    accentColor: '#E05A47',
    backdropTone: ['#321617', '#10131C'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '赤焰卫衣 · 维权旗手',
  },
  npc_dba: {
    id: 'npc_dba',
    name: '许默',
    role: '数据库与安全工程师',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'gaunt',
    skinTone: SKIN.frostPale[0],
    skinShadow: SKIN.frostPale[1],
    hairStyle: 'neat_part',
    hairColor: '#1B202A',
    hairHighlight: '#455166',
    eyeColor: '#233040',
    facialHair: 'none',
    outfitStyle: 'fleece_zip',
    outfitPrimary: '#2A3F59',
    outfitSecondary: '#131A26',
    outfitTrim: '#7BB0DE',
    accessory: 'thick_glasses',
    secondaryAccessory: 'press_badge',
    accentColor: '#5B8FB9',
    backdropTone: ['#152334', '#0D121B'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '黑框极客 · 审计守夜人',
  },
  npc_intern: {
    id: 'npc_intern',
    name: '林小桃',
    role: '应届AI算法实习生',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'female',
    ageCue: 'young',
    faceShape: 'soft',
    skinTone: SKIN.porcelain[0],
    skinShadow: SKIN.porcelain[1],
    hairStyle: 'half_ponytail',
    hairColor: '#282329',
    hairHighlight: '#594D5C',
    eyeColor: '#2D2833',
    facialHair: 'none',
    outfitStyle: 'knit_cardigan',
    outfitPrimary: '#4B8E85',
    outfitSecondary: '#F4EFE4',
    outfitTrim: '#A4E5DB',
    accessory: 'press_badge',
    accentColor: '#7DC4B8',
    backdropTone: ['#172C2C', '#111622'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '工牌针织 · 实习新人',
  },
  npc_algo_eng: {
    id: 'npc_algo_eng',
    name: '韩景川',
    role: '多模态算法专家',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'oval',
    skinTone: SKIN.ivory[0],
    skinShadow: SKIN.ivory[1],
    hairStyle: 'neat_part',
    hairColor: '#1E242E',
    hairHighlight: '#4C5B6E',
    eyeColor: '#1F3138',
    facialHair: 'none',
    outfitStyle: 'turtleneck_vest',
    outfitPrimary: '#23595E',
    outfitSecondary: '#E7E4DD',
    outfitTrim: '#78CFCB',
    accessory: 'gold_glasses',
    accentColor: '#3B9C9C',
    backdropTone: ['#12292D', '#0E1520'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '银丝冷眸 · 理性精英',
  },
  npc_headhunter: {
    id: 'npc_headhunter',
    name: '顾明轩',
    role: '顶级AI猎头顾问',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'angular',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'pompadour',
    hairColor: '#221E2E',
    hairHighlight: '#615482',
    eyeColor: '#352B4F',
    facialHair: 'goatee',
    outfitStyle: 'pinstripe_suit',
    outfitPrimary: '#362B54',
    outfitSecondary: '#EFE9F7',
    outfitTrim: '#B6A8F8',
    accessory: 'brass_monocle',
    secondaryAccessory: 'scarf',
    accentColor: '#8B7FD6',
    backdropTone: ['#241C38', '#0F131F'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '紫罗兰礼服 · 微笑秃鹫',
  },
  npc_reporter: {
    id: 'npc_reporter',
    name: '江晚照',
    role: '知名科技自媒体主笔',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'female',
    ageCue: 'prime',
    faceShape: 'angular',
    skinTone: SKIN.ivory[0],
    skinShadow: SKIN.ivory[1],
    hairStyle: 'asym_bob',
    hairColor: '#191722',
    hairHighlight: '#5A4A78',
    eyeColor: '#2E2342',
    facialHair: 'none',
    outfitStyle: 'trenchcoat',
    outfitPrimary: '#473663',
    outfitSecondary: '#1B1824',
    outfitTrim: '#D0B4F7',
    accessory: 'press_badge',
    secondaryAccessory: 'earpiece',
    accentColor: '#A678DE',
    backdropTone: ['#281B3A', '#10121C'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '风衣记事 · 爆款主笔',
  },
  npc_pr_dir: {
    id: 'npc_pr_dir',
    name: '唐镜',
    role: '公关与政府事务总监',
    scenarioId: 'layoff_eve',
    theme: 'corporate',
    genderCue: 'female',
    ageCue: 'mature',
    faceShape: 'oval',
    skinTone: SKIN.ivory[0],
    skinShadow: SKIN.ivory[1],
    hairStyle: 'swept_updo',
    hairColor: '#29221F',
    hairHighlight: '#735E4E',
    eyeColor: '#332820',
    facialHair: 'none',
    outfitStyle: 'cashmere_blazer',
    outfitPrimary: '#3D342B',
    outfitSecondary: '#F5EFE2',
    outfitTrim: '#E5BD73',
    accessory: 'earpiece',
    secondaryAccessory: 'lapel_badge',
    accentColor: '#C59A5B',
    backdropTone: ['#2B2218', '#12151F'],
    signatureMotif: 'corporate',
    visualArchetypeTag: '耳麦金徽 · 危机灭火手',
  },

  // ---------------- SCENARIO 2: FROSTRING-7 (frostpunk) ----------------
  npc_governor: {
    id: 'npc_governor',
    name: '秦寒山',
    role: '穹顶总督',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'male',
    ageCue: 'veteran',
    faceShape: 'square',
    skinTone: SKIN.frostPale[0],
    skinShadow: SKIN.frostPale[1],
    hairStyle: 'cropped_iron',
    hairColor: '#56606E',
    hairHighlight: '#B4BFC9',
    eyeColor: '#2B3A47',
    facialHair: 'full_beard',
    outfitStyle: 'arctic_greatcoat',
    outfitPrimary: '#2C2824',
    outfitSecondary: '#735B40',
    outfitTrim: '#D4A359',
    accessory: 'lapel_badge',
    accentColor: '#D4A359',
    backdropTone: ['#26231B', '#0D151D'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '毛领军大衣 · 铁腕总督',
  },
  npc_doctor: {
    id: 'npc_doctor',
    name: '白芷',
    role: '首席医师',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'female',
    ageCue: 'prime',
    faceShape: 'oval',
    skinTone: SKIN.porcelain[0],
    skinShadow: SKIN.porcelain[1],
    hairStyle: 'low_bun',
    hairColor: '#20262E',
    hairHighlight: '#506073',
    eyeColor: '#213B3D',
    facialHair: 'none',
    outfitStyle: 'lab_coat',
    outfitPrimary: '#DDE4E8',
    outfitSecondary: '#2C6966',
    outfitTrim: '#63C9BD',
    accessory: 'stethoscope',
    accentColor: '#4BA39B',
    backdropTone: ['#122B2F', '#0C141C'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '听诊白袍 · 人道灯塔',
  },
  npc_miner_boss: {
    id: 'npc_miner_boss',
    name: '雷震',
    role: '反应堆工团领袖',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'square',
    skinTone: SKIN.weathered[0],
    skinShadow: SKIN.weathered[1],
    hairStyle: 'bristly_short',
    hairColor: '#292220',
    hairHighlight: '#695750',
    eyeColor: '#36231C',
    facialHair: 'full_beard',
    outfitStyle: 'miner_boiler',
    outfitPrimary: '#8C3528',
    outfitSecondary: '#2A2625',
    outfitTrim: '#F0906C',
    accessory: 'forehead_goggles',
    secondaryAccessory: 'wrench',
    accentColor: '#E05A47',
    backdropTone: ['#331A16', '#0F131A'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '风镜扳手 · 铁血工头',
  },
  npc_reactor_eng: {
    id: 'npc_reactor_eng',
    name: '陈工',
    role: '供氧与反应堆总工',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'male',
    ageCue: 'veteran',
    faceShape: 'square',
    skinTone: SKIN.olive[0],
    skinShadow: SKIN.olive[1],
    hairStyle: 'cropped_iron',
    hairColor: '#3E424A',
    hairHighlight: '#8A909B',
    eyeColor: '#332C24',
    facialHair: 'stubble',
    outfitStyle: 'engineer_vest',
    outfitPrimary: '#7C4F2E',
    outfitSecondary: '#29303B',
    outfitTrim: '#E8A56B',
    accessory: 'forehead_goggles',
    accentColor: '#E08E5A',
    backdropTone: ['#2D2016', '#0E151D'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '铜质护目 · 供氧总工',
  },
  npc_sec_cap: {
    id: 'npc_sec_cap',
    name: '霍刚',
    role: '治安队长',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'square',
    skinTone: SKIN.weathered[0],
    skinShadow: SKIN.weathered[1],
    hairStyle: 'buzzcut_scar',
    hairColor: '#222429',
    hairHighlight: '#555A66',
    eyeColor: '#282E36',
    facialHair: 'stubble',
    outfitStyle: 'security_armor',
    outfitPrimary: '#292F3B',
    outfitSecondary: '#161A22',
    outfitTrim: '#C99B58',
    accessory: 'lapel_badge',
    secondaryAccessory: 'earpiece',
    accentColor: '#B5894A',
    backdropTone: ['#241F19', '#0E141D'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '眉疤盾徽 · 铁血巡卫',
  },
  npc_smuggler: {
    id: 'npc_smuggler',
    name: '黑鼠·阿九',
    role: '水培舱黑市中间商',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'gaunt',
    skinTone: SKIN.olive[0],
    skinShadow: SKIN.olive[1],
    hairStyle: 'hooded_cowl',
    hairColor: '#221E2B',
    hairHighlight: '#564E6B',
    eyeColor: '#3D3059',
    facialHair: 'goatee',
    outfitStyle: 'fur_parka',
    outfitPrimary: '#352F4D',
    outfitSecondary: '#1A1C26',
    outfitTrim: '#A89BF0',
    accessory: 'brass_monocle',
    secondaryAccessory: 'scarf',
    accentColor: '#8B7FD6',
    backdropTone: ['#211C33', '#0D131D'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '兜帽单片镜 · 黑市掮客',
  },
  npc_preacher: {
    id: 'npc_preacher',
    name: '莫沉',
    role: '极夜布道者',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'gaunt',
    skinTone: SKIN.frostPale[0],
    skinShadow: SKIN.frostPale[1],
    hairStyle: 'long_disheveled',
    hairColor: '#363340',
    hairHighlight: '#7E7A91',
    eyeColor: '#48346B',
    facialHair: 'scholar_beard',
    outfitStyle: 'prophet_cloak',
    outfitPrimary: '#2B223B',
    outfitSecondary: '#14111C',
    outfitTrim: '#B588F5',
    accessory: 'scarf',
    accentColor: '#A16AE8',
    backdropTone: ['#251836', '#0B0F18'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '灰袍深目 · 极夜先知',
  },
  npc_anchor: {
    id: 'npc_anchor',
    name: '夏岚',
    role: '全舱广播员',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'female',
    ageCue: 'young',
    faceShape: 'oval',
    skinTone: SKIN.porcelain[0],
    skinShadow: SKIN.porcelain[1],
    hairStyle: 'wavy_bob',
    hairColor: '#332A2E',
    hairHighlight: '#756470',
    eyeColor: '#2C3852',
    facialHair: 'none',
    outfitStyle: 'wool_jacket',
    outfitPrimary: '#35486E',
    outfitSecondary: '#C8CFD9',
    outfitTrim: '#98B0E8',
    accessory: 'broadcast_headset',
    secondaryAccessory: 'scarf',
    accentColor: '#7C8EC4',
    backdropTone: ['#19253B', '#0E141F'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '电台耳麦 · 穹顶之声',
  },
  npc_scout: {
    id: 'npc_scout',
    name: '陆远行',
    role: '地表雪原侦察员',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'angular',
    skinTone: SKIN.weathered[0],
    skinShadow: SKIN.weathered[1],
    hairStyle: 'tousled_wave',
    hairColor: '#232B36',
    hairHighlight: '#677E96',
    eyeColor: '#264159',
    facialHair: 'stubble',
    outfitStyle: 'fur_parka',
    outfitPrimary: '#2B4C6E',
    outfitSecondary: '#8B7968',
    outfitTrim: '#9AD2F5',
    accessory: 'snow_goggles',
    secondaryAccessory: 'scarf',
    accentColor: '#5B9BD5',
    backdropTone: ['#14283B', '#0B131C'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '霜雪风镜 · 极地斥候',
  },
  npc_mother: {
    id: 'npc_mother',
    name: '林素心',
    role: '水培区技术员与母亲',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'female',
    ageCue: 'prime',
    faceShape: 'soft',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'braided_side',
    hairColor: '#2A2422',
    hairHighlight: '#61534D',
    eyeColor: '#2D3A34',
    facialHair: 'none',
    outfitStyle: 'wool_jacket',
    outfitPrimary: '#366E5E',
    outfitSecondary: '#D8CDB8',
    outfitTrim: '#8AD4BD',
    accessory: 'scarf',
    accentColor: '#67B7A4',
    backdropTone: ['#162D2A', '#0D141C'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '编发暖巾 · 水培母亲',
  },
  npc_clerk: {
    id: 'npc_clerk',
    name: '周文渊',
    role: '配给审计书记官',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'gaunt',
    skinTone: SKIN.frostPale[0],
    skinShadow: SKIN.frostPale[1],
    hairStyle: 'neat_part',
    hairColor: '#363433',
    hairHighlight: '#7C7872',
    eyeColor: '#332F28',
    facialHair: 'mustache',
    outfitStyle: 'tweed_coat',
    outfitPrimary: '#5E4E38',
    outfitSecondary: '#E3D7C3',
    outfitTrim: '#D4B072',
    accessory: 'gold_glasses',
    secondaryAccessory: 'lapel_badge',
    accentColor: '#C5A265',
    backdropTone: ['#292218', '#0E141C'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '半框算镜 · 配给主簿',
  },
  npc_young_miner: {
    id: 'npc_young_miner',
    name: '阿拓',
    role: '年轻管道维修工',
    scenarioId: 'frost_ring',
    theme: 'frostpunk',
    genderCue: 'male',
    ageCue: 'young',
    faceShape: 'angular',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'spiky_youth',
    hairColor: '#211D1D',
    hairHighlight: '#5A4A48',
    eyeColor: '#36231F',
    facialHair: 'none',
    outfitStyle: 'miner_boiler',
    outfitPrimary: '#A3483A',
    outfitSecondary: '#2C2E36',
    outfitTrim: '#F2A08D',
    accessory: 'wrench',
    secondaryAccessory: 'forehead_goggles',
    accentColor: '#E5735F',
    backdropTone: ['#301A19', '#0E141B'],
    signatureMotif: 'frostpunk',
    visualArchetypeTag: '扳手刺头 · 热血管工',
  },

  // ---------------- SCENARIO 3: ECHO VALLEY (coastal) ----------------
  npc_mayor: {
    id: 'npc_mayor',
    name: '温明哲',
    role: '回声谷镇长',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'oval',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'neat_part',
    hairColor: '#303845',
    hairHighlight: '#8391A6',
    eyeColor: '#253A52',
    facialHair: 'none',
    outfitStyle: 'pinstripe_suit',
    outfitPrimary: '#243C5C',
    outfitSecondary: '#F2ECE1',
    outfitTrim: '#7BB6EB',
    accessory: 'lapel_badge',
    accentColor: '#5B9BD5',
    backdropTone: ['#15263B', '#0C141E'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '镇徽礼服 · 改革镇长',
  },
  npc_guild_chief: {
    id: 'npc_guild_chief',
    name: '海伯·陈守义',
    role: '老渔港工会会长',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'male',
    ageCue: 'veteran',
    faceShape: 'square',
    skinTone: SKIN.weathered[0],
    skinShadow: SKIN.weathered[1],
    hairStyle: 'cropped_iron',
    hairColor: '#8B95A1',
    hairHighlight: '#DCE3EB',
    eyeColor: '#203B3D',
    facialHair: 'full_beard',
    outfitStyle: 'oilskin_sweater',
    outfitPrimary: '#205254',
    outfitSecondary: '#D8CFB8',
    outfitTrim: '#D4A359',
    accessory: 'captain_cap',
    accentColor: '#4BA39B',
    backdropTone: ['#122B2E', '#0B141C'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '船长檐帽 · 百年渔魂',
  },
  npc_lobbyist: {
    id: 'npc_lobbyist',
    name: '维克多·周',
    role: '超算财团公关副总裁',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'angular',
    skinTone: SKIN.ivory[0],
    skinShadow: SKIN.ivory[1],
    hairStyle: 'slick_back',
    hairColor: '#1E2028',
    hairHighlight: '#555A6B',
    eyeColor: '#2E2B22',
    facialHair: 'none',
    outfitStyle: 'pinstripe_suit',
    outfitPrimary: '#262421',
    outfitSecondary: '#F4EFE4',
    outfitTrim: '#E8BE76',
    accessory: 'gold_glasses',
    secondaryAccessory: 'lapel_badge',
    accentColor: '#D4A359',
    backdropTone: ['#2B2316', '#0E141E'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '高定西装 · 资本说客',
  },
  npc_journalist: {
    id: 'npc_journalist',
    name: '林知微',
    role: '回声日报调查记者',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'female',
    ageCue: 'prime',
    faceShape: 'oval',
    skinTone: SKIN.porcelain[0],
    skinShadow: SKIN.porcelain[1],
    hairStyle: 'half_ponytail',
    hairColor: '#3B2C2A',
    hairHighlight: '#7D6059',
    eyeColor: '#2D2A42',
    facialHair: 'none',
    outfitStyle: 'trenchcoat',
    outfitPrimary: '#8C755C',
    outfitSecondary: '#222633',
    outfitTrim: '#A99CF0',
    accessory: 'press_badge',
    secondaryAccessory: 'round_glasses',
    accentColor: '#8B7FD6',
    backdropTone: ['#201D33', '#0E1520'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '卡其风衣 · 核查记者',
  },
  npc_podcaster: {
    id: 'npc_podcaster',
    name: '阿K',
    role: '爆款阴谋论播客主',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'male',
    ageCue: 'young',
    faceShape: 'angular',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'rebel_undercut',
    hairColor: '#381F22',
    hairHighlight: '#D9664E',
    eyeColor: '#381C1C',
    facialHair: 'goatee',
    outfitStyle: 'tech_hoodie',
    outfitPrimary: '#942F28',
    outfitSecondary: '#181A24',
    outfitTrim: '#FF8573',
    accessory: 'broadcast_headset',
    accentColor: '#E05A47',
    backdropTone: ['#33171A', '#0E131E'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '直播耳麦 · 流量推手',
  },
  npc_cafe_owner: {
    id: 'npc_cafe_owner',
    name: '许念',
    role: '灯塔咖啡馆主理人',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'female',
    ageCue: 'prime',
    faceShape: 'soft',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'wavy_bob',
    hairColor: '#3B2820',
    hairHighlight: '#855B45',
    eyeColor: '#3D2A20',
    facialHair: 'none',
    outfitStyle: 'barista_apron',
    outfitPrimary: '#8F5036',
    outfitSecondary: '#EDE2CE',
    outfitTrim: '#E6B383',
    accessory: 'scarf',
    accentColor: '#C87D55',
    backdropTone: ['#2E1F18', '#101721'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '帆布围裙 · 咖啡主理',
  },
  npc_entrepreneur: {
    id: 'npc_entrepreneur',
    name: '宋致新',
    role: '返乡青年创业者',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'male',
    ageCue: 'young',
    faceShape: 'oval',
    skinTone: SKIN.ivory[0],
    skinShadow: SKIN.ivory[1],
    hairStyle: 'tousled_wave',
    hairColor: '#222836',
    hairHighlight: '#586B8A',
    eyeColor: '#253D52',
    facialHair: 'none',
    outfitStyle: 'blazer_turtleneck',
    outfitPrimary: '#3A6A94',
    outfitSecondary: '#F2EFE8',
    outfitTrim: '#8FC8F5',
    accessory: 'scarf',
    accentColor: '#6EA8D6',
    backdropTone: ['#17293D', '#0D1521'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '海蓝夹克 · 返乡创客',
  },
  npc_fisherman: {
    id: 'npc_fisherman',
    name: '阿海',
    role: '年轻渔民代表',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'male',
    ageCue: 'young',
    faceShape: 'square',
    skinTone: SKIN.bronze[0],
    skinShadow: SKIN.bronze[1],
    hairStyle: 'spiky_youth',
    hairColor: '#1E2429',
    hairHighlight: '#4E5F69',
    eyeColor: '#1E3336',
    facialHair: 'stubble',
    outfitStyle: 'oilskin_sweater',
    outfitPrimary: '#246662',
    outfitSecondary: '#DFD9CA',
    outfitTrim: '#7CD6CC',
    accessory: 'scarf',
    accentColor: '#3B9C8C',
    backdropTone: ['#122B2B', '#0C151F'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '海风油衣 · 渔港青年',
  },
  npc_principal: {
    id: 'npc_principal',
    name: '郑明德',
    role: '回声中学校长',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'male',
    ageCue: 'veteran',
    faceShape: 'oval',
    skinTone: SKIN.ivory[0],
    skinShadow: SKIN.ivory[1],
    hairStyle: 'neat_part',
    hairColor: '#6D7685',
    hairHighlight: '#BDC6D4',
    eyeColor: '#2D3A4D',
    facialHair: 'mustache',
    outfitStyle: 'tweed_coat',
    outfitPrimary: '#4B5B73',
    outfitSecondary: '#ECE5D8',
    outfitTrim: '#B8CDE6',
    accessory: 'round_glasses',
    accentColor: '#7A9CC6',
    backdropTone: ['#1B2638', '#0D141F'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '儒雅圆镜 · 中学校长',
  },
  npc_sheriff: {
    id: 'npc_sheriff',
    name: '老高',
    role: '小镇治安官',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'square',
    skinTone: SKIN.weathered[0],
    skinShadow: SKIN.weathered[1],
    hairStyle: 'cropped_iron',
    hairColor: '#3D424D',
    hairHighlight: '#858E9E',
    eyeColor: '#253140',
    facialHair: 'mustache',
    outfitStyle: 'sheriff_uniform',
    outfitPrimary: '#293D57',
    outfitSecondary: '#16202E',
    outfitTrim: '#E8BE76',
    accessory: 'sheriff_cap',
    secondaryAccessory: 'lapel_badge',
    accentColor: '#6985A8',
    backdropTone: ['#192536', '#0C131D'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '警徽巡帽 · 海湾警长',
  },
  npc_scientist: {
    id: 'npc_scientist',
    name: '苏博士',
    role: '海洋生态学者',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'female',
    ageCue: 'prime',
    faceShape: 'angular',
    skinTone: SKIN.porcelain[0],
    skinShadow: SKIN.porcelain[1],
    hairStyle: 'asym_bob',
    hairColor: '#1E282E',
    hairHighlight: '#4E6B75',
    eyeColor: '#1E3D3A',
    facialHair: 'none',
    outfitStyle: 'lab_coat',
    outfitPrimary: '#E3EAEB',
    outfitSecondary: '#24665E',
    outfitTrim: '#6CE0CE',
    accessory: 'gold_glasses',
    secondaryAccessory: 'press_badge',
    accentColor: '#52A898',
    backdropTone: ['#122B2B', '#0C1520'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '实验白袍 · 海洋学者',
  },
  npc_blogger: {
    id: 'npc_blogger',
    name: '小葵',
    role: '镇民广场志愿者与剪辑师',
    scenarioId: 'echo_valley',
    theme: 'coastal',
    genderCue: 'female',
    ageCue: 'young',
    faceShape: 'soft',
    skinTone: SKIN.porcelain[0],
    skinShadow: SKIN.porcelain[1],
    hairStyle: 'wavy_bob',
    hairColor: '#6E4532',
    hairHighlight: '#B87C58',
    eyeColor: '#422B22',
    facialHair: 'none',
    outfitStyle: 'tech_hoodie',
    outfitPrimary: '#B86246',
    outfitSecondary: '#29242A',
    outfitTrim: '#F5BC96',
    accessory: 'neck_headphones',
    accentColor: '#E08B6B',
    backdropTone: ['#2F1F1B', '#0E1520'],
    signatureMotif: 'coastal',
    visualArchetypeTag: '挂耳监听 · 剪辑少女',
  },

  // ---------------- SCENARIO 4: CHANGAN GRAIN (changan) ----------------
  npc_magistrate: {
    id: 'npc_magistrate',
    name: '裴清晏',
    role: '京兆府尹',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'oval',
    skinTone: SKIN.ivory[0],
    skinShadow: SKIN.ivory[1],
    hairStyle: 'tang_topknot',
    hairColor: '#1B1A1E',
    hairHighlight: '#4B4B57',
    eyeColor: '#232F30',
    facialHair: 'scholar_beard',
    outfitStyle: 'tang_official',
    outfitPrimary: '#235E5B',
    outfitSecondary: '#162E30',
    outfitTrim: '#E5BD73',
    accessory: 'futou_hat',
    accentColor: '#4BA39B',
    backdropTone: ['#1A2926', '#14100C'],
    signatureMotif: 'changan',
    visualArchetypeTag: '青袍幞头 · 京兆能吏',
  },
  npc_merchant_lord: {
    id: 'npc_merchant_lord',
    name: '沈万贯',
    role: '西市米行总舵主',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'square',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'tang_topknot',
    hairColor: '#241E1C',
    hairHighlight: '#5E5048',
    eyeColor: '#36271C',
    facialHair: 'goatee',
    outfitStyle: 'tang_brocade',
    outfitPrimary: '#7D3226',
    outfitSecondary: '#D4A359',
    outfitTrim: '#F5D48E',
    accessory: 'folding_fan',
    secondaryAccessory: 'scholar_cap',
    accentColor: '#D4A359',
    backdropTone: ['#302016', '#140F0B'],
    signatureMotif: 'changan',
    visualArchetypeTag: '锦袍折扇 · 西市巨贾',
  },
  npc_good_merchant: {
    id: 'npc_good_merchant',
    name: '林素衣',
    role: '青禾粮庄女东家',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'female',
    ageCue: 'prime',
    faceShape: 'oval',
    skinTone: SKIN.porcelain[0],
    skinShadow: SKIN.porcelain[1],
    hairStyle: 'tang_lady_bun',
    hairColor: '#1E1B1E',
    hairHighlight: '#4F4952',
    eyeColor: '#29332D',
    facialHair: 'none',
    outfitStyle: 'tang_ruqun',
    outfitPrimary: '#4B826E',
    outfitSecondary: '#EFE6D5',
    outfitTrim: '#D9B87A',
    accessory: 'jade_hairpin',
    secondaryAccessory: 'scarf',
    accentColor: '#76B59C',
    backdropTone: ['#1B2B24', '#14100C'],
    signatureMotif: 'changan',
    visualArchetypeTag: '玉簪青襦 · 儒商东家',
  },
  npc_storyteller: {
    id: 'npc_storyteller',
    name: '柳三寸',
    role: '醉月茶肆金字说书人',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'angular',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'tang_topknot',
    hairColor: '#292530',
    hairHighlight: '#675D7A',
    eyeColor: '#322945',
    facialHair: 'goatee',
    outfitStyle: 'tang_jianghu',
    outfitPrimary: '#4B3E73',
    outfitSecondary: '#E5DCC8',
    outfitTrim: '#BCAFF5',
    accessory: 'folding_fan',
    secondaryAccessory: 'scholar_cap',
    accentColor: '#8B7FD6',
    backdropTone: ['#251D33', '#14100D'],
    signatureMotif: 'changan',
    visualArchetypeTag: '折扇幅巾 · 醉月说书',
  },
  npc_weaver: {
    id: 'npc_weaver',
    name: '赵大锤',
    role: '百工坊铁匠头领',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'square',
    skinTone: SKIN.bronze[0],
    skinShadow: SKIN.bronze[1],
    hairStyle: 'cloth_headband',
    hairColor: '#211A18',
    hairHighlight: '#54433C',
    eyeColor: '#36211B',
    facialHair: 'full_beard',
    outfitStyle: 'tang_artisan',
    outfitPrimary: '#8C3B2B',
    outfitSecondary: '#47362B',
    outfitTrim: '#E88C72',
    accessory: 'wrench',
    accentColor: '#E05A47',
    backdropTone: ['#301A15', '#140F0B'],
    signatureMotif: 'changan',
    visualArchetypeTag: '抹额粗褐 · 百工铁匠',
  },
  npc_moneylender: {
    id: 'npc_moneylender',
    name: '钱算盘',
    role: '西市金银钱庄大掌柜',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'gaunt',
    skinTone: SKIN.ivory[0],
    skinShadow: SKIN.ivory[1],
    hairStyle: 'tang_topknot',
    hairColor: '#262129',
    hairHighlight: '#695C70',
    eyeColor: '#382945',
    facialHair: 'mustache',
    outfitStyle: 'tang_brocade',
    outfitPrimary: '#4C3366',
    outfitSecondary: '#1F1826',
    outfitTrim: '#E0BE79',
    accessory: 'brass_monocle',
    secondaryAccessory: 'scholar_cap',
    accentColor: '#A678DE',
    backdropTone: ['#261A30', '#130F0C'],
    signatureMotif: 'changan',
    visualArchetypeTag: '紫绫单镜 · 钱庄掌柜',
  },
  npc_granary_clerk: {
    id: 'npc_granary_clerk',
    name: '孙仓曹',
    role: '常平仓管粮主簿',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'gaunt',
    skinTone: SKIN.olive[0],
    skinShadow: SKIN.olive[1],
    hairStyle: 'tang_topknot',
    hairColor: '#2B2822',
    hairHighlight: '#635C4F',
    eyeColor: '#363022',
    facialHair: 'mustache',
    outfitStyle: 'tang_official',
    outfitPrimary: '#78623B',
    outfitSecondary: '#2E281F',
    outfitTrim: '#D9B675',
    accessory: 'futou_hat',
    accentColor: '#C59A5B',
    backdropTone: ['#292217', '#13100C'],
    signatureMotif: 'changan',
    visualArchetypeTag: '褐袍幞头 · 仓曹主簿',
  },
  npc_censor: {
    id: 'npc_censor',
    name: '狄铁面',
    role: '微服巡察御史',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'male',
    ageCue: 'mature',
    faceShape: 'angular',
    skinTone: SKIN.weathered[0],
    skinShadow: SKIN.weathered[1],
    hairStyle: 'tang_topknot',
    hairColor: '#1E2326',
    hairHighlight: '#6B7780',
    eyeColor: '#1D3033',
    facialHair: 'scholar_beard',
    outfitStyle: 'tang_scholar',
    outfitPrimary: '#244A4F',
    outfitSecondary: '#E6DEC8',
    outfitTrim: '#8CE0DA',
    accessory: 'jade_crown',
    secondaryAccessory: 'lapel_badge',
    accentColor: '#3B9C9C',
    backdropTone: ['#15292B', '#13100C'],
    signatureMotif: 'changan',
    visualArchetypeTag: '玉冠青衫 · 暗访御史',
  },
  npc_caravan: {
    id: 'npc_caravan',
    name: '安禄山庄·阿史那商队首领',
    role: '关中丝路大商队掌舵',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'male',
    ageCue: 'prime',
    faceShape: 'angular',
    skinTone: SKIN.bronze[0],
    skinShadow: SKIN.bronze[1],
    hairStyle: 'curly_western',
    hairColor: '#2B1F19',
    hairHighlight: '#6E4E3D',
    eyeColor: '#264234',
    facialHair: 'full_beard',
    outfitStyle: 'silk_kaftan',
    outfitPrimary: '#2C694D',
    outfitSecondary: '#8A3B28',
    outfitTrim: '#E8BE76',
    accessory: 'turban_cap',
    accentColor: '#5BA37F',
    backdropTone: ['#192C22', '#14100B'],
    signatureMotif: 'changan',
    visualArchetypeTag: '翻领胡服 · 丝路豪商',
  },
  npc_messenger: {
    id: 'npc_messenger',
    name: '陈快马',
    role: '南门急递铺驿卒',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'male',
    ageCue: 'young',
    faceShape: 'oval',
    skinTone: SKIN.weathered[0],
    skinShadow: SKIN.weathered[1],
    hairStyle: 'cloth_headband',
    hairColor: '#222126',
    hairHighlight: '#595763',
    eyeColor: '#253445',
    facialHair: 'none',
    outfitStyle: 'courier_vest',
    outfitPrimary: '#3B5C7A',
    outfitSecondary: '#C9B99B',
    outfitTrim: '#E07A5F',
    accessory: 'scroll_bundle',
    accentColor: '#6E95B8',
    backdropTone: ['#1A2633', '#13100C'],
    signatureMotif: 'changan',
    visualArchetypeTag: '驿递革带 · 八百里快马',
  },
  npc_widow: {
    id: 'npc_widow',
    name: '温大娘',
    role: '百工坊成衣摊主',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'female',
    ageCue: 'veteran',
    faceShape: 'soft',
    skinTone: SKIN.warm[0],
    skinShadow: SKIN.warm[1],
    hairStyle: 'kerchief_bun',
    hairColor: '#4E4B4A',
    hairHighlight: '#9C9693',
    eyeColor: '#362A24',
    facialHair: 'none',
    outfitStyle: 'tang_ruqun',
    outfitPrimary: '#9E543E',
    outfitSecondary: '#DFD2BC',
    outfitTrim: '#E5B28C',
    accessory: 'scarf',
    accentColor: '#D97757',
    backdropTone: ['#2D1E18', '#14100C'],
    signatureMotif: 'changan',
    visualArchetypeTag: '布巾素裙 · 里弄摊主',
  },
  npc_scholar: {
    id: 'npc_scholar',
    name: '顾长风',
    role: '国子监太学生',
    scenarioId: 'changan_grain',
    theme: 'changan',
    genderCue: 'male',
    ageCue: 'young',
    faceShape: 'oval',
    skinTone: SKIN.porcelain[0],
    skinShadow: SKIN.porcelain[1],
    hairStyle: 'tang_topknot',
    hairColor: '#191C21',
    hairHighlight: '#4C5A66',
    eyeColor: '#233840',
    facialHair: 'none',
    outfitStyle: 'tang_scholar',
    outfitPrimary: '#3A7485',
    outfitSecondary: '#F2EBE0',
    outfitTrim: '#98D4E3',
    accessory: 'scroll_bundle',
    secondaryAccessory: 'jade_crown',
    accentColor: '#67A8B7',
    backdropTone: ['#172A30', '#14100C'],
    signatureMotif: 'changan',
    visualArchetypeTag: '书卷青衿 · 国子太学',
  },
};

// Curated Cast Preview lists for Scenario Gallery Cards (top 6 signature characters per scenario)
export interface ScenarioCastMember {
  id: string;
  name: string;
  role: string;
  mood: DominantMood;
  factionColor: string;
}

export const SCENARIO_CAST_PREVIEW: Record<string, ScenarioCastMember[]> = {
  layoff_eve: [
    { id: 'npc_vp', name: '沈致远', role: '战略VP', mood: 'scheming', factionColor: '#D4A359' },
    { id: 'npc_cto', name: '林深', role: 'CTO', mood: 'determined', factionColor: '#E5B96B' },
    { id: 'npc_tech_lead', name: '陆燃', role: '架构师', mood: 'angry', factionColor: '#4BA39B' },
    { id: 'npc_hrbp', name: '苏婉', role: 'HRBP', mood: 'anxious', factionColor: '#D98C6C' },
    { id: 'npc_union_fe', name: '陈野', role: '维权旗手', mood: 'angry', factionColor: '#E05A47' },
    { id: 'npc_reporter', name: '江晚照', role: '媒体主笔', mood: 'determined', factionColor: '#A678DE' },
  ],
  frost_ring: [
    { id: 'npc_governor', name: '秦寒山', role: '穹顶总督', mood: 'determined', factionColor: '#D4A359' },
    { id: 'npc_doctor', name: '白芷', role: '首席医师', mood: 'determined', factionColor: '#4BA39B' },
    { id: 'npc_miner_boss', name: '雷震', role: '工团领袖', mood: 'angry', factionColor: '#E05A47' },
    { id: 'npc_anchor', name: '夏岚', role: '广播员', mood: 'anxious', factionColor: '#7C8EC4' },
    { id: 'npc_preacher', name: '莫沉', role: '极夜先知', mood: 'anxious', factionColor: '#A16AE8' },
    { id: 'npc_scout', name: '陆远行', role: '雪原侦察', mood: 'hopeful', factionColor: '#5B9BD5' },
  ],
  echo_valley: [
    { id: 'npc_mayor', name: '温明哲', role: '改革镇长', mood: 'determined', factionColor: '#5B9BD5' },
    { id: 'npc_guild_chief', name: '陈守义', role: '渔港会长', mood: 'determined', factionColor: '#4BA39B' },
    { id: 'npc_lobbyist', name: '维克多', role: '财团说客', mood: 'scheming', factionColor: '#D4A359' },
    { id: 'npc_journalist', name: '林知微', role: '调查记者', mood: 'determined', factionColor: '#8B7FD6' },
    { id: 'npc_podcaster', name: '阿K', role: '爆款播客', mood: 'scheming', factionColor: '#E05A47' },
    { id: 'npc_cafe_owner', name: '许念', role: '咖啡馆主', mood: 'hopeful', factionColor: '#C87D55' },
  ],
  changan_grain: [
    { id: 'npc_magistrate', name: '裴清晏', role: '京兆府尹', mood: 'determined', factionColor: '#4BA39B' },
    { id: 'npc_merchant_lord', name: '沈万贯', role: '米行舵主', mood: 'scheming', factionColor: '#D4A359' },
    { id: 'npc_good_merchant', name: '林素衣', role: '粮庄东家', mood: 'determined', factionColor: '#76B59C' },
    { id: 'npc_storyteller', name: '柳三寸', role: '醉月说书', mood: 'hopeful', factionColor: '#8B7FD6' },
    { id: 'npc_weaver', name: '赵大锤', role: '铁匠头领', mood: 'angry', factionColor: '#E05A47' },
    { id: 'npc_censor', name: '狄铁面', role: '巡察御史', mood: 'determined', factionColor: '#3B9C9C' },
  ],
};

// Editorial cover artwork paths in client/public/portraits/
export const SCENARIO_COVER_ART: Record<string, string> = {
  layoff_eve: '/portraits/cover_layoff_eve.svg',
  frost_ring: '/portraits/cover_frost_ring.svg',
  echo_valley: '/portraits/cover_echo_valley.svg',
  changan_grain: '/portraits/cover_changan_grain.svg',
};

// ============================================================================
// Deterministic Fallback Synthesizer for Custom / WorldForge NPCs
// ============================================================================

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const FEMALE_HINT_RE = /(女|娘|姐|妹|姨|姑|妈|母|婉|岚|微|桃|念|芷|葵|可|照|衣|心|晴|瑶|琳|娜|莎|露|雪)/;

export function getCharacterVisualProfile(
  input:
    | (Pick<NpcAgent, 'id' | 'name' | 'role'> & Partial<Pick<NpcAgent, 'avatarColor' | 'avatarSeed' | 'archetype'>>)
    | { id?: string; name?: string; role?: string; avatarColor?: string; avatarSeed?: number; archetype?: string },
  theme: ThemeStyle = 'corporate'
): CharacterVisualProfile {
  if (input.id && CHARACTER_ART_REGISTRY[input.id]) {
    return CHARACTER_ART_REGISTRY[input.id];
  }

  // Secondary match by exact name in case a custom world cloned a signature character
  if (input.name) {
    const byName = Object.values(CHARACTER_ART_REGISTRY).find((p) => p.name === input.name);
    if (byName) return byName;
  }

  const key = `${input.id || ''}:${input.name || 'npc'}:${input.role || ''}:${input.avatarSeed ?? 0}`;
  const h = hashString(key);
  const roleText = `${input.role || ''} ${input.archetype || ''} ${input.name || ''}`;
  const isFemale = FEMALE_HINT_RE.test(input.name || '') || /(女|妇|母|姐|妹|夫人|小姐)/.test(roleText) || h % 5 === 2;

  const skins = [SKIN.porcelain, SKIN.ivory, SKIN.warm, SKIN.olive, SKIN.weathered, SKIN.frostPale];
  const [skinTone, skinShadow] = skins[h % skins.length];

  const hairColors: Array<[string, string]> = [
    ['#1C2029', '#4A5568'],
    ['#2E2220', '#6E5045'],
    ['#262430', '#5B5478'],
    ['#3D424D', '#8C94A3'],
    ['#3D2A1F', '#876045'],
  ];
  const [hairColor, hairHighlight] = hairColors[(h >> 3) % hairColors.length];

  const maleHairsByTheme: Record<ThemeStyle, HairStyle[]> = {
    corporate: ['slick_back', 'tousled_wave', 'sharp_fringe', 'neat_part', 'pompadour', 'rebel_undercut'],
    frostpunk: ['cropped_iron', 'bristly_short', 'buzzcut_scar', 'hooded_cowl', 'tousled_wave', 'spiky_youth'],
    coastal: ['neat_part', 'tousled_wave', 'cropped_iron', 'spiky_youth', 'slick_back'],
    changan: ['tang_topknot', 'cloth_headband', 'curly_western'],
  };
  const femaleHairsByTheme: Record<ThemeStyle, HairStyle[]> = {
    corporate: ['low_bun', 'wavy_bob', 'asym_bob', 'half_ponytail', 'swept_updo'],
    frostpunk: ['low_bun', 'braided_side', 'wavy_bob', 'hooded_cowl'],
    coastal: ['wavy_bob', 'half_ponytail', 'asym_bob', 'braided_side'],
    changan: ['tang_lady_bun', 'kerchief_bun'],
  };
  const hairPool = isFemale ? femaleHairsByTheme[theme] : maleHairsByTheme[theme];
  const hairStyle = hairPool[(h >> 5) % hairPool.length];

  // Semantic outfit & accessory inference from role keywords
  let outfitStyle: OutfitStyle =
    theme === 'changan'
      ? isFemale
        ? 'tang_ruqun'
        : 'tang_scholar'
      : theme === 'frostpunk'
        ? 'fur_parka'
        : theme === 'coastal'
          ? 'wool_jacket'
          : 'blazer_turtleneck';
  let accessory: AccessoryType = 'none';

  if (/(医|护|药|博士|学者|教授|科学家)/.test(roleText)) {
    outfitStyle = theme === 'changan' ? 'tang_scholar' : 'lab_coat';
    accessory = /(医|护)/.test(roleText) ? 'stethoscope' : 'gold_glasses';
  } else if (/(记者|媒体|主笔|编辑|调查)/.test(roleText)) {
    outfitStyle = theme === 'changan' ? 'tang_jianghu' : 'trenchcoat';
    accessory = theme === 'changan' ? 'folding_fan' : 'press_badge';
  } else if (/(主播|播客|广播|电台)/.test(roleText)) {
    outfitStyle = 'tech_hoodie';
    accessory = 'broadcast_headset';
  } else if (/(总裁|VP|高管|董事|官|镇长|市长|府尹|御史|总督)/.test(roleText)) {
    outfitStyle = theme === 'changan' ? 'tang_official' : theme === 'frostpunk' ? 'arctic_greatcoat' : 'pinstripe_suit';
    accessory = theme === 'changan' ? 'futou_hat' : 'lapel_badge';
  } else if (/(工程|架构|开发|黑客|技术|程序|算法)/.test(roleText)) {
    outfitStyle = 'tech_hoodie';
    accessory = h % 2 === 0 ? 'thick_glasses' : 'neck_headphones';
  } else if (/(矿|工|匠|维修|铁)/.test(roleText)) {
    outfitStyle = theme === 'changan' ? 'tang_artisan' : 'miner_boiler';
    accessory = theme === 'changan' ? 'wrench' : 'forehead_goggles';
  } else if (/(商|掌柜|财|钱|猎头|说客)/.test(roleText)) {
    outfitStyle = theme === 'changan' ? 'tang_brocade' : 'pinstripe_suit';
    accessory = theme === 'changan' ? 'folding_fan' : 'brass_monocle';
  } else if (/(警|治安|保卫|队长|护卫)/.test(roleText)) {
    outfitStyle = theme === 'frostpunk' ? 'security_armor' : 'sheriff_uniform';
    accessory = 'sheriff_cap';
  } else if (/(船|渔|海)/.test(roleText)) {
    outfitStyle = 'oilskin_sweater';
    accessory = 'captain_cap';
  } else if (/(咖啡|茶|说书)/.test(roleText)) {
    outfitStyle = theme === 'changan' ? 'tang_jianghu' : 'barista_apron';
    accessory = theme === 'changan' ? 'folding_fan' : 'scarf';
  } else {
    const fallbackAcc: AccessoryType[] =
      theme === 'changan'
        ? isFemale
          ? ['jade_hairpin', 'scarf']
          : ['folding_fan', 'scholar_cap', 'scroll_bundle']
        : theme === 'frostpunk'
          ? ['scarf', 'forehead_goggles', 'snow_goggles']
          : ['gold_glasses', 'round_glasses', 'scarf', 'lapel_badge', 'none'];
    accessory = fallbackAcc[(h >> 7) % fallbackAcc.length];
  }

  const accent = input.avatarColor || '#D4A359';
  const backdrops: Record<ThemeStyle, [string, string]> = {
    corporate: ['#1C2538', '#0E131D'],
    frostpunk: ['#162733', '#0B1219'],
    coastal: ['#162836', '#0C151F'],
    changan: ['#2B1F16', '#14100C'],
  };

  return {
    id: input.id || `custom_${h}`,
    name: input.name || '未知角色',
    role: input.role || '关键参与者',
    theme,
    genderCue: isFemale ? 'female' : 'male',
    ageCue: (['young', 'prime', 'mature', 'veteran'] as AgeCue[])[(h >> 9) % 4],
    faceShape: (['oval', 'angular', 'square', 'soft', 'gaunt'] as FaceShape[])[(h >> 11) % 5],
    skinTone,
    skinShadow,
    hairStyle,
    hairColor,
    hairHighlight,
    eyeColor: '#252E3B',
    facialHair: isFemale
      ? 'none'
      : (['none', 'none', 'stubble', 'goatee', 'mustache'] as FacialHair[])[(h >> 13) % 5],
    outfitStyle,
    outfitPrimary: accent,
    outfitSecondary: '#EAE2D2',
    outfitTrim: '#E8BE76',
    accessory,
    accentColor: accent,
    backdropTone: backdrops[theme],
    signatureMotif: theme,
    visualArchetypeTag: `${input.role || '定制角色'} · 定制形象`,
  };
}
