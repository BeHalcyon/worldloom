import {
  cloneDomainLawPackLedger,
  getDomainLawPack,
  inferDomainLawPackId,
  type DomainLawPackId,
  type FateCard,
  type Faction,
  type IngestionSourceKind,
  type ManuscriptAuditIssue,
  type ManuscriptAuditReport,
  type PlayableRoleOption,
  type RoadSegment,
  type RumorEntity,
  type ScenarioTemplate,
  type ThemeStyle,
  type WorldZone,
} from '@worldloom/shared';
import type { ProviderManager } from '../llm/providerManager.js';
import { buildNpc } from './scenarioBuilder.js';

export interface ForgeRequest {
  title?: string;
  seedText: string;
  theme?: ThemeStyle;
  agentCount?: number;
  domainPackId?: DomainLawPackId;
}

export interface IngestDocumentRequest {
  title?: string;
  documentText: string;
  sourceKind: IngestionSourceKind;
  theme?: ThemeStyle;
  domainPackId?: DomainLawPackId;
  agentCount?: number;
}

interface ParsedCharacterProfile {
  name: string;
  role: string;
  faction: string;
  factionIdx: number;
  suspectedAgenda: string;
  mentions: number;
  sectionIndices: number[];
  hasMotiveTension: boolean;
  sampleLine: string;
}

interface ParsedDocumentData {
  detectedTitle: string;
  sections: string[];
  keywords: string[];
  characters: ParsedCharacterProfile[];
  locations: string[];
  secrets: Array<{ term: string; sectionIdx: number; initialKnowers: Set<string>; snippet: string }>;
  numericConstraints: string[];
  hasWishfulPromises: boolean;
  hasCostTradeoff: boolean;
  hasTickingClock: boolean;
  hasContingency: boolean;
  stakeholderCoverage: {
    authority: boolean;
    finance: boolean;
    legal: boolean;
    frontline: boolean;
    media: boolean;
  };
  inferredPackId: DomainLawPackId;
  resolvedTheme: ThemeStyle;
}

const LAYOUT_SLOTS: Array<{ x: number; y: number; width: number; height: number }> = [
  { x: 384, y: 44, width: 232, height: 118 },
  { x: 78, y: 226, width: 250, height: 146 },
  { x: 384, y: 226, width: 232, height: 146 },
  { x: 672, y: 226, width: 242, height: 146 },
  { x: 90, y: 438, width: 236, height: 138 },
  { x: 384, y: 438, width: 232, height: 138 },
  { x: 672, y: 438, width: 242, height: 138 },
];

const THEME_ZONE_PRESETS: Record<
  ThemeStyle,
  Array<{ name: string; enName: string; kind: WorldZone['kind']; color: string; icon: string }>
> = {
  corporate: [
    { name: '高层决策室', enName: 'EXEC COUNCIL', kind: 'executive', color: '#D4A359', icon: 'crown' },
    { name: '核心业务大厅', enName: 'CORE FLOOR', kind: 'office', color: '#4BA39B', icon: 'cpu' },
    { name: '中庭信息交汇区', enName: 'CENTRAL HUB', kind: 'cafe', color: '#C87D55', icon: 'coffee' },
    { name: '审计与风控室', enName: 'AUDIT ROOM', kind: 'council', color: '#E05A47', icon: 'shield' },
    { name: '数据档案库', enName: 'DATA VAULT', kind: 'server', color: '#6E85B7', icon: 'server' },
    { name: '公开广场', enName: 'OPEN PLAZA', kind: 'plaza', color: '#8B7FD6', icon: 'users' },
    { name: '媒体与外部联络口', enName: 'PRESS LOBBY', kind: 'press', color: '#D97757', icon: 'radio' },
  ],
  frostpunk: [
    { name: '应急指挥中枢', enName: 'COMMAND DOME', kind: 'council', color: '#D4A359', icon: 'shield' },
    { name: '核心能源塔', enName: 'ENERGY CORE', kind: 'reactor', color: '#E07A5F', icon: 'flame' },
    { name: '公共分配广场', enName: 'CENTRAL PLAZA', kind: 'plaza', color: '#4BA39B', icon: 'users' },
    { name: '生命维持与医疗舱', enName: 'MED BAY', kind: 'clinic', color: '#67B7A4', icon: 'heart' },
    { name: '储备物资密库', enName: 'RESERVE VAULT', kind: 'granary', color: '#C59A5B', icon: 'lock' },
    { name: '生态休整区', enName: 'BIO GARDEN', kind: 'cafe', color: '#5BA37F', icon: 'sprout' },
    { name: '外联气闸与通信站', enName: 'COMMS GATE', kind: 'gate', color: '#7C8EC4', icon: 'radio' },
  ],
  coastal: [
    { name: '议事大厅', enName: 'ASSEMBLY HALL', kind: 'council', color: '#5B9BD5', icon: 'building' },
    { name: '中心钟楼广场', enName: 'TOWN SQUARE', kind: 'plaza', color: '#D4A359', icon: 'landmark' },
    { name: '港口与商贸区', enName: 'HARBOR PIER', kind: 'harbor', color: '#4BA39B', icon: 'anchor' },
    { name: '街角咖啡与茶室', enName: 'CORNER CAFE', kind: 'cafe', color: '#C87D55', icon: 'coffee' },
    { name: '独立报社', enName: 'NEWSROOM', kind: 'press', color: '#8B7FD6', icon: 'newspaper' },
    { name: '直播舆论工坊', enName: 'MEDIA LOFT', kind: 'server', color: '#E05A47', icon: 'mic' },
    { name: '新势力展示馆', enName: 'FUTURE HALL', kind: 'office', color: '#6EA8D6', icon: 'cpu' },
  ],
  changan: [
    { name: '官署议事堂', enName: 'MAGISTRATE HALL', kind: 'council', color: '#C87D55', icon: 'landmark' },
    { name: '坊市大集', enName: 'GRAND MARKET', kind: 'market', color: '#D4A359', icon: 'scale' },
    { name: '听风茶肆', enName: 'TEAHOUSE', kind: 'teahouse', color: '#8B7FD6', icon: 'coffee' },
    { name: '官办仓廪', enName: 'GRANARY', kind: 'granary', color: '#4BA39B', icon: 'shield' },
    { name: '百姓里弄', enName: 'COMMONER ALLEY', kind: 'alley', color: '#E05A47', icon: 'home' },
    { name: '鼓楼通衢', enName: 'DRUM PLAZA', kind: 'plaza', color: '#D98C6C', icon: 'bell' },
    { name: '城门驿道', enName: 'GATE POST', kind: 'gate', color: '#5BA37F', icon: 'compass' },
  ],
};

const STANDARD_ROADS: RoadSegment[] = [
  { fromZoneId: 'z0', toZoneId: 'z2', style: 'avenue' },
  { fromZoneId: 'z1', toZoneId: 'z2', style: 'avenue' },
  { fromZoneId: 'z2', toZoneId: 'z3', style: 'avenue' },
  { fromZoneId: 'z1', toZoneId: 'z4', style: 'alley' },
  { fromZoneId: 'z2', toZoneId: 'z5', style: 'bridge' },
  { fromZoneId: 'z4', toZoneId: 'z5', style: 'alley' },
  { fromZoneId: 'z5', toZoneId: 'z6', style: 'avenue' },
  { fromZoneId: 'z3', toZoneId: 'z6', style: 'corridor' },
];

const DEFAULT_NAMES = [
  '沈砚', '林清和', '周致远', '苏晚晴', '陈墨', '陆星河',
  '许知南', '顾长宁', '韩明澈', '叶青岚', '唐怀瑾', '程北辰',
  '温如初', '秦牧之', '江听雨', '宋闻溪',
];

const ARCHETYPES = [
  { role: '核心决策代表', factionIdx: 0, style: '冷静权威、习惯从制度与全局切入', o: 0.55, c: 0.85, e: 0.65, a: 0.38, n: 0.35 },
  { role: '温和改革派骨干', factionIdx: 0, style: '务实克制、试图在各方间寻找折中方案', o: 0.72, c: 0.8, e: 0.58, a: 0.72, n: 0.42 },
  { role: '一线权益代言人', factionIdx: 1, style: '直率激昂、对不公高度敏感且号召力强', o: 0.66, c: 0.62, e: 0.86, a: 0.4, n: 0.6 },
  { role: '资深专业技术专家', factionIdx: 1, style: '重事实重逻辑、厌恶空洞口号', o: 0.78, c: 0.9, e: 0.42, a: 0.56, n: 0.36 },
  { role: '独立调查与媒体观察员', factionIdx: 2, style: '敏锐犀利、不断追问信息来源与盲点', o: 0.88, c: 0.78, e: 0.72, a: 0.48, n: 0.44 },
  { role: '流量推手与流言放大器', factionIdx: 2, style: '夸张敏锐、善于抓住情绪爆点制造转发', o: 0.76, c: 0.34, e: 0.92, a: 0.24, n: 0.56 },
  { role: '摇摆中间派长老/导师', factionIdx: 3, style: '德高望重、语气温和却能左右风向', o: 0.68, c: 0.84, e: 0.52, a: 0.82, n: 0.32 },
  { role: '焦虑的普通亲历者', factionIdx: 3, style: '真诚焦虑、关注切身得失与安全感', o: 0.52, c: 0.66, e: 0.64, a: 0.74, n: 0.78 },
  { role: '暗中套利的幕后掮客', factionIdx: 2, style: '圆滑试探、表面和气实则盘算利益筹码', o: 0.74, c: 0.58, e: 0.78, a: 0.22, n: 0.34 },
  { role: '掌握关键证据的知情者', factionIdx: 1, style: '谨慎低声、握有实锤却在犹豫何时公开', o: 0.62, c: 0.88, e: 0.3, a: 0.58, n: 0.64 },
  { role: '热情冲动的年轻参与者', factionIdx: 1, style: '热血直言、容易被口号与突发事件点燃', o: 0.7, c: 0.45, e: 0.85, a: 0.46, n: 0.68 },
  { role: '擅长斡旋的社区协调人', factionIdx: 3, style: '善解人意、总能促成私下对话化解敌意', o: 0.78, c: 0.74, e: 0.74, a: 0.88, n: 0.3 },
];

const COMMON_CJK_SURNAMES = new Set(
  '赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜戚谢邹喻柏水窦章云苏潘葛奚范彭郎鲁韦昌马苗凤花方俞任袁柳酆鲍史唐费廉岑薛雷贺倪汤滕殷罗毕郝邬安常乐于时傅皮卞齐康伍余元卜顾孟平黄和穆萧尹姚邵湛汪祁毛禹狄米贝明臧计伏成戴谈宋茅庞熊纪舒屈项祝董梁杜阮蓝闵席季麻强贾路娄危江童颜郭梅盛林刁钟徐邱骆高夏蔡田樊胡凌霍虞万支柯昝管卢莫经房裘缪干解应宗丁宣贲邓郁单杭洪包诸左石崔吉钮龚程嵇邢滑裴陆荣翁荀羊於惠甄曲家封芮羿储靳汲邴糜松井段富巫乌焦巴弓牧隗山谷车侯宓蓬全郗班仰秋仲伊宫宁仇栾暴甘钭厉戎祖武符刘景詹束龙叶幸司韶郜黎蓟薄印宿白怀蒲邰从鄂索咸籍赖卓蔺屠蒙池乔阴郁胥能苍双闻莘党翟谭贡劳逄姬申扶堵冉宰郦雍却璩桑桂濮牛寿通边扈燕冀郏浦尚农温别庄晏柴瞿阎充慕连茹习宦艾鱼容向古易慎戈廖庾终暨居衡步都耿满弘匡国文寇广禄阙东欧殳沃利蔚越夔隆师巩厍聂晁勾敖融冷訾辛阚那简饶空曾毋沙乜养鞠须丰巢关蒯相查后荆红游竺权逯盖益桓公海司马诸葛东方欧阳夏侯上官皇甫慕容'.split(
    ''
  )
);

const NON_NAME_STOPWORDS = new Set([
  '我们', '他们', '她们', '大家', '众人', '有人', '无人', '自己', '对方', '各方', '双方', '全员',
  '公司', '集团', '企业', '团队', '部门', '中心', '委员会', '办公室', '会议室', '董事会', '管理层',
  '问题', '方案', '计划', '措施', '决定', '结论', '意见', '建议', '要求', '目标', '结果', '原因',
  '情况', '现状', '背景', '核心', '重点', '关键', '细节', '内容', '材料', '报告', '文件', '纪要',
  '时间', '地点', '今日', '今天', '明日', '明天', '昨日', '昨天', '目前', '现在', '已经', '即将',
  '如果', '但是', '然而', '因此', '所以', '因为', '虽然', '不过', '同时', '另外', '此外', '并且',
  '市场', '客户', '用户', '产品', '系统', '数据', '技术', '业务', '项目', '资金', '预算', '成本',
  '风险', '危机', '冲突', '争议', '舆论', '媒体', '公关', '热搜', '传闻', '谣言', '秘密', '真相',
  '朝廷', '皇上', '皇帝', '太仓', '官仓', '百姓', '灾民', '地方', '江南', '浙江', '京城', '内阁',
  '第一', '第二', '第三', '第四', '第五', '章节', '会议', '议题', '行动', '总结', '分析', '备注',
  '高管', '员工', '领导', '同事', '代表', '人员', '方面', '部分', '全部', '所有', '一切', '这种',
  '需要', '必须', '应该', '可以', '不能', '无法', '开始', '继续', '进行', '完成', '推动', '执行',
  '白银', '粮食', '丝绸', '军饷', '期权', '合同', '名单', '协议', '政策', '制度', '规则', '底线',
  '现场', '外面', '内部', '外部', '上游', '下游', '前线', '后方', '暗中', '私下', '公开', '正式',
  '严格', '迅速', '立刻', '马上', '直接', '完全', '彻底', '最终', '首先', '其次', '最后', '总之',
  '安全', '稳定', '秩序', '信任', '恐慌', '压力', '情绪', '态度', '立场', '利益', '筹码', '代价',
  '高层', '基层', '一线', '中层', '外围', '内部人', '负责人', '发言人', '知情人', '当事人',
  '通知', '公关', '严厉', '却突然', '突然', '律师函', '总督', '总监', '经理', '建议', '警告',
  '表示', '指出', '反馈', '提出', '强烈', '反对', '主持', '闭门', '低声', '禀报', '设宴',
  '闯入', '开口', '反问', '截留', '挪用', '勾结', '亏空', '孝敬', '密疏', '账册', '行辕',
  '钞关', '衙门', '码头', '苦力', '屏风', '快马', '官船', '题本', '户部', '江北', '扬州',
  '隆庆', '热搜', '博主', '视频', '固件', '补丁', '渠道', '明星', '条款', '绩效', '转岗',
  '赔偿', '算法', '权限', '架构', '交付', '瘫痪', '续约', '高薪', '内部信', '风调', '雨顺',
]);

const ENGLISH_NON_NAMES = new Set([
  'The', 'This', 'That', 'These', 'Those', 'Chapter', 'Scene', 'Act', 'Part', 'Section',
  'Meeting', 'Minutes', 'Notes', 'Summary', 'Agenda', 'Action', 'Plan', 'Crisis', 'Memo',
  'Report', 'Draft', 'Brief', 'Risk', 'Risks', 'Budget', 'Board', 'Team', 'Group', 'Office',
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December', 'Phase', 'Step', 'Goal', 'Objective', 'Key', 'Next',
  'Issue', 'Status', 'Owner', 'Timeline', 'Context', 'Background', 'Conclusion', 'Overview',
  'Restructuring', 'Executive', 'Strategy', 'Quarterly', 'Annual', 'Internal', 'External',
  'Emergency', 'Management', 'Operations', 'Engineering', 'Product', 'Finance', 'Legal',
  'Marketing', 'Global', 'Project', 'Update', 'Review', 'Launch', 'Response', 'Policy',
  'Proposal', 'Statement', 'Committee', 'Department', 'Division', 'Company', 'Corporate',
]);

function extractSeedKeywords(seedText: string): string[] {
  // 1. Prioritize explicitly quoted names/titles like 「赫利俄斯站」 or 《...》
  const quoted = [...seedText.matchAll(/[「《“"]([\u4e00-\u9fffA-Za-z0-9-]{2,12})[」》”"]/g)].map((m) => m[1]);

  // 2. High-signal domain keywords / conflict nouns in Chinese & English text
  const domainPatterns =
    /(保研名额|人工智能学院|绩点保研|火星殖民地|脉冲信号|太阳风暴|古镇申遗|网红改造|裁员名单|期权归属|供氧系统|粮价风波|水污染|公投方案|拆迁方案|科研竞赛|企业实战|匿名答辩|外星微生物|古建保护|文旅资本|黑市交易|改稻为桑|毁堤淹田|现金流|劳动仲裁|热搜塌房|芯片断供|海峡封锁|阴阳合同|董事会|撤资危机)/g;
  const domainHits = seedText.match(domainPatterns) || [];

  // 3. Clean 2-4 char chunks split on common Chinese function words & punctuation
  const splitters =
    /[，。！？；：、“”‘’（）()\[\]\n\r\t\s]|(?:国内某|某顶尖|突然|宣布|发布|计划|改为|消息|瞬间|引爆|同时|因此|但是|如果|因为|所以|以及|展开|激烈|博弈|我们|他们|一个|一些|进行|开始|已经|可以|需要|成为|通过)/g;
  const segments = seedText
    .split(splitters)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const freq = new Map<string, number>();
  const addScore = (term: string, bonus: number) => {
    const clean = term.replace(/^[的了在与和把将被从对向]/, '').replace(/[的了在]$/, '');
    if (clean.length < 2 || clean.length > 10) return;
    if (NON_NAME_STOPWORDS.has(clean)) return;
    freq.set(clean, (freq.get(clean) || 0) + bonus);
  };

  for (const q of quoted) addScore(q, 5);
  for (const d of domainHits) addScore(d, 4);
  for (const seg of segments) {
    if (seg.length <= 5) {
      addScore(seg, 2);
    } else if (/^[\u4e00-\u9fff]+$/.test(seg)) {
      addScore(seg.slice(0, 4), 1);
      addScore(seg.slice(-4), 1);
    }
  }

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k)
    .slice(0, 10);
}

function splitDocumentIntoSections(rawText: string): string[] {
  const text = rawText.replace(/\r\n/g, '\n').trim();
  if (!text) return [];

  // 1. Try explicit chapter / markdown heading boundaries
  const headingSplit = text
    .split(/\n(?=(?:#{1,4}\s+|第[一二三四五六七八九十百千0-9]+[章回幕节部]|Chapter\s+\d+|Scene\s+\d+|议题[一二三四五六七八九十0-9]+|阶段[一二三四0-9]+))/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);
  if (headingSplit.length >= 2) {
    return headingSplit.slice(0, 12);
  }

  // 2. Try paragraph blocks separated by blank lines
  const paragraphs = text
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);
  if (paragraphs.length >= 3) {
    // Merge very large paragraph lists into up to 8 chronological sections
    if (paragraphs.length <= 8) return paragraphs;
    const chunkSize = Math.ceil(paragraphs.length / 6);
    const merged: string[] = [];
    for (let i = 0; i < paragraphs.length; i += chunkSize) {
      merged.push(paragraphs.slice(i, i + chunkSize).join('\n\n'));
    }
    return merged;
  }

  // 3. Fallback: split single dense block by sentences into 3 chronological sections
  const sentences = text
    .split(/(?<=[。！？.!?\n])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (sentences.length >= 6) {
    const chunkSize = Math.ceil(sentences.length / 3);
    return [
      sentences.slice(0, chunkSize).join(''),
      sentences.slice(chunkSize, chunkSize * 2).join(''),
      sentences.slice(chunkSize * 2).join(''),
    ].filter((s) => s.length > 0);
  }

  return [text];
}

function detectDocumentTitle(
  text: string,
  sourceKind: IngestionSourceKind,
  keywords: string[],
  explicitTitle?: string
): string {
  if (explicitTitle?.trim()) return explicitTitle.trim().slice(0, 32);

  const mdHeading = text.match(/^\s*#{1,3}\s+([^\n]{2,36})/m);
  if (mdHeading?.[1]) return mdHeading[1].trim();

  const bookTitle = text.match(/《([^》\n]{2,26})》/);
  if (bookTitle?.[1]) return bookTitle[1].trim();

  const firstLine = text.split('\n').map((l) => l.trim()).find((l) => l.length >= 2);
  if (firstLine && firstLine.length <= 26 && !/[，。！？；,.!?]/.test(firstLine)) {
    return firstLine.replace(/^[#*\-\s【\[]+|[】\]]+$/g, '').trim();
  }

  const core = keywords[0] || '关键风暴';
  if (sourceKind === 'novel_manuscript') return `手稿推演：${core}`;
  if (sourceKind === 'meeting_brief') return `会议博弈：${core}`;
  return `危机预案：${core}`;
}

function isLikelyChinesePersonName(candidate: string): boolean {
  const clean = candidate.trim();
  if (clean.length < 2 || clean.length > 4) return false;
  if (!/^[\u4e00-\u9fff]+$/.test(clean)) return false;
  if (NON_NAME_STOPWORDS.has(clean)) return false;
  // Block grammatical particles, conjunctions, adverbs, and non-name function characters
  if (/[的了在是有不和与把将被从对向这那什么怎么如何却突然并未没已刚则仅只仍更最每各该某很极较太过于]/.test(clean)) {
    return false;
  }
  // Block institutional/document endings that cannot be person names
  if (/[函部司院局署门关帮会团队案账书报信单表款]$/.test(clean)) {
    return false;
  }
  // Two-char surname check or single common surname check
  if (COMMON_CJK_SURNAMES.has(clean[0])) return true;
  if (clean.length >= 3 && COMMON_CJK_SURNAMES.has(clean.slice(0, 2))) return true;
  return false;
}

function inferCharacterRoleAndFaction(
  name: string,
  contextText: string,
  sourceKind: IngestionSourceKind,
  fallbackIndex: number
): { role: string; faction: string; factionIdx: number; suspectedAgenda: string } {
  const lower = contextText.toLowerCase();

  // Direct title match strictly adjacent to character name (never swallowing surrounding clauses)
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const titleWords =
    '漕运总督|总督|巡抚|知县|知府|布政使|按察使|盐运使|侍郎|阁老|尚书|太监|公公|将军|参将|督抚|书生|掌柜|师爷|盐商|首领|心腹|幕僚|皇后|贵妃|皇商|谋士|大夫|首席架构师|架构师|工程师|研发负责人|商务负责人|产品负责人|技术负责人|负责人|研发总监|技术总监|产品总监|市场总监|财务总监|法务总监|公关总监|人事总监|董事长|总裁|副总裁|总经理|经理|总监|主管|律师|法务|公关|记者|主笔|经纪人|医生|医师|教授|博士|队长|船长|镇长|大客户VP|CEO|CTO|CFO|COO|HRD|HRBP|HR|VP';
  const postTitleRegex = new RegExp(`(?:${escapedName})[（(\\s·]*(${titleWords})`, 'i');
  const preTitleRegex = new RegExp(`(${titleWords})[：:\\s·]*(?:${escapedName})`, 'i');
  const directTitle = contextText.match(preTitleRegex)?.[1] || contextText.match(postTitleRegex)?.[1];

  if (/(ceo|总裁|董事长|老板|总督|巡抚|皇帝|皇上|君主|阁老|总监|掌舵|主导|拍板|决策|director|chief|vp)/i.test(lower)) {
    return {
      role: directTitle || (sourceKind === 'novel_manuscript' ? '核心掌权者' : '决策主导方'),
      faction: '主导决策阵营',
      factionIdx: 0,
      suspectedAgenda: '力保核心方案推进与自身权威不被质疑，必要时愿意切割边缘代价。',
    };
  }
  if (/(cfo|财务|预算|户部|银粮|太仓|成本|投资人|股东|审计|finance|budget|investor)/i.test(lower)) {
    return {
      role: directTitle || '财务与资源把关人',
      faction: '硬账本与风控派',
      factionIdx: 0,
      suspectedAgenda: '死守现金流/银粮账目底线，拒绝一切无资金来源的空头支票。',
    };
  }
  if (/(法务|律师|合规|劳动法|仲裁|大明律|御史|知县|监察|监管|合规官|legal|counsel|compliance)/i.test(lower)) {
    return {
      role: directTitle || '法务与制度制衡者',
      faction: '制度底线与质疑派',
      factionIdx: 1,
      suspectedAgenda: '警惕越线操作与证据反噬，宁可叫停方案也不愿替违规决定背锅。',
    };
  }
  if (/(研发|架构|技术|工程|cto|一线|员工|工会|百姓|灾民|民众|基层|用户|客户|engineer|worker|staff)/i.test(lower)) {
    return {
      role: directTitle || '一线骨干与权益代表',
      faction: '一线反制阵营',
      factionIdx: 1,
      suspectedAgenda: '握有执行命脉或基层民意，若感到被牺牲或画饼将立刻反制或倒戈。',
    };
  }
  if (/(公关|媒体|记者|热搜|爆料|狗仔|舆论|博主|市场|经纪|太监|密探|掮客|pr|media|press|reporter)/i.test(lower)) {
    return {
      role: directTitle || '舆论与暗线观察者',
      faction: '舆论与筹码博弈方',
      factionIdx: 2,
      suspectedAgenda: '紧盯口径漏洞与幕后风声，随时准备借信息差放大声势或换取筹码。',
    };
  }

  const fIdx = fallbackIndex % 4;
  const fallbackRoles = ['关键决策参与者', '强硬质疑者', '暗线情报推手', '摇摆斡旋中间派'];
  const fallbackFactions = ['主导推进阵营', '质疑反制阵营', '外部舆论与博弈圈', '务实斡旋派'];
  const fallbackAgendas = [
    '表面支持大局方案，暗中盘算如何保住自身核心资源与退路。',
    '对现有方案的公平性与隐蔽代价高度警惕，握有随时发难的筹码。',
    '试图抢占信息先机，在各方摊牌前最大化自身话语权与议价空间。',
    '试图避免局势彻底失控，但在底线被触碰时会迅速倒向更稳妥的一方。',
  ];
  return {
    role: directTitle || fallbackRoles[fIdx],
    faction: fallbackFactions[fIdx],
    factionIdx: fIdx,
    suspectedAgenda: fallbackAgendas[fIdx],
  };
}

function extractCharactersFromDocument(
  sections: string[],
  fullText: string,
  sourceKind: IngestionSourceKind
): ParsedCharacterProfile[] {
  const candidates = new Map<
    string,
    { score: number; mentions: number; sectionSet: Set<number>; contexts: string[] }
  >();

  const register = (rawName: string, bonus: number, sectionIdx: number, contextLine: string) => {
    const name = rawName.trim();
    if (!name) return;
    const isCjk = /^[\u4e00-\u9fff]{2,4}$/.test(name);
    if (isCjk && !isLikelyChinesePersonName(name)) return;
    if (!isCjk) {
      if (ENGLISH_NON_NAMES.has(name) || name.length < 3 || name.length > 24) return;
      const parts = name.split(/\s+/);
      if (parts.some((p) => ENGLISH_NON_NAMES.has(p))) return;
    }

    let entry = candidates.get(name);
    if (!entry) {
      entry = { score: 0, mentions: 0, sectionSet: new Set(), contexts: [] };
      candidates.set(name, entry);
    }
    entry.score += bonus;
    entry.mentions += 1;
    entry.sectionSet.add(sectionIdx);
    if (entry.contexts.length < 5 && contextLine) {
      entry.contexts.push(contextLine.slice(0, 140));
    }
  };

  // Helper to trim trailing Chinese particles/adverbs/verbs accidentally glued to a 3-char candidate
  const cleanCandidateCjk = (raw: string): string => {
    let s = raw.trim();
    if (
      s.length === 3 &&
      /[在把将被从对向与和给让也却便就已正忽突说笑问道看听站起坐点摇的了并私警低建指强表提称回暗刚则主未没设大开反派]/.test(
        s[2]
      )
    ) {
      s = s.slice(0, 2);
    }
    return s;
  };

  const prefixRolePattern =
    '(?:漕运总督|总督|巡抚|知县|知府|布政使|按察使|盐运使|侍郎|阁老|尚书|太监|公公|将军|参将|督抚|书生|掌柜|师爷|盐商|首领|心腹|幕僚|小姐|公子|夫人|皇后|贵妃|谋士|大夫|总裁|董事长|经理|公关总监|技术总监|财务总监|法务总监|总监|主管|研发负责人|商务负责人|负责人|架构师|工程师|律师|法务|顾问|记者|主笔|公关|经纪人|医生|医师|教授|博士|队长|船长|镇长|大客户VP|CEO|CTO|CFO|COO|HRD|HRBP|HR|VP)';
  const followingBoundary =
    '(?:私下|警告|低声|建议|提出|强烈|表示|指出|主持|并未|未曾|没见|突然|忽然|大惊|刚下|则在|已经|已暗|暗中|反问|开口|质问|反对|强调|反馈|回应|拍案|喝道|冷笑|说道|笑道|点头|摇头|转身|下令|坚持|威胁|宣布|承诺|认为|设宴|禀报|递来|闯入|在旁|当场|连忙|随后|称|道|说|问|在|与|和|把|将|被|对|向|从|于|也|却|便|就|已|刚|则|并|未|没|仅|还|又|才|仍|$|[，。！？；：、“”‘’（）()、\\s])';
  const prefixRoleBoundedRegex = new RegExp(
    `${prefixRolePattern}[\\s·：:]*([\\u4e00-\\u9fff]{2,3}?)(?=${followingBoundary})`,
    'gi'
  );
  const prefixRoleFallbackRegex = new RegExp(
    `${prefixRolePattern}[\\s·：:]*([\\u4e00-\\u9fff]{2,3})`,
    'gi'
  );

  sections.forEach((section, secIdx) => {
    const lines = section.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      // 1. Speaker prefix pattern: "张三：..." or "Alice Chen: ..."
      const cjkSpeaker = line.match(/^[\s>*\-•·【\[]*([\u4e00-\u9fff]{2,3})(?:[（(][^）)]{1,12}[）)])?[】\]]?[：:]/);
      if (cjkSpeaker?.[1]) {
        register(cleanCandidateCjk(cjkSpeaker[1]), 7, secIdx, line);
      }
      const enSpeaker = line.match(/^[\s>*\-•]*([A-Z][a-z]{2,14}(?:\s+[A-Z][a-z]{2,14})?)\s*[:：]/);
      if (enSpeaker?.[1]) {
        register(enSpeaker[1], 7, secIdx, line);
      }

      // 2. Prefix Role + Name pattern (bounded non-greedy first so 2-char names never swallow verbs!)
      const matchedSpans = new Set<number>();
      for (const m of line.matchAll(prefixRoleBoundedRegex)) {
        if (m[1]) {
          const cleaned = cleanCandidateCjk(m[1]);
          register(cleaned, 7, secIdx, line);
          if (m.index !== undefined) matchedSpans.add(m.index);
        }
      }
      for (const m of line.matchAll(prefixRoleFallbackRegex)) {
        if (m.index !== undefined && matchedSpans.has(m.index)) continue;
        if (m[1]) register(cleanCandidateCjk(m[1]), 6, secIdx, line);
      }

      // 3. Chinese dialogue/action attribution (allowing short modifiers like 突然/在旁/连忙)
      const cjkActionMatches = line.matchAll(
        /([\u4e00-\u9fff]{2,3})(?:突然|忽然|在旁|当场|连忙|随后|此时|随即|齐声|默默|悄悄|私下|低声|强烈|却|也|正)?(?:说道|笑道|冷笑道|怒道|叹道|低声道|沉声道|问道|答道|表示|指出|强调|反驳|质问|警告|提出|认为|回应|拍案|起身|开口|犹豫|暗想|密报|主张|反对|同意|拒绝|下令|坚持|威胁|点头|摇头|附和|站出来|追问|打断|表态|承诺|汇报|喝道|皱眉|沉吟|吩咐|建议|反馈|禀报|主持)/g
      );
      for (const m of cjkActionMatches) {
        if (m[1]) register(cleanCandidateCjk(m[1]), 5, secIdx, line);
      }

      // 4. Chinese surname + honorific suffix ONLY ("王总", "陈经理", "沈大人") — never inside "总督/总监/律师函"
      const titleSuffixMatches = line.matchAll(
        /([\u4e00-\u9fff]{1,2})(总(?!督|监|部|办|司|裁|计|结|体|共|理|统|和|账|额)|经理|总监|主任|局长|大人|公公|先生|女士|博士|教授|律师(?!函|费|所|团)|掌柜|知县|巡抚|总督|阁老|船长|队长)/g
      );
      for (const m of titleSuffixMatches) {
        const surnamePart = m[1];
        const titlePart = m[2];
        if (!surnamePart || !titlePart) continue;
        // Require strict surname match (single surname or 2-char compound surname) so "通知总"/"公关总"/"严厉律师" are rejected!
        if (!COMMON_CJK_SURNAMES.has(surnamePart)) continue;
        const hit = `${surnamePart}${titlePart}`;
        if (hit.length >= 2 && hit.length <= 4) {
          register(hit, 4, secIdx, line);
        }
      }

      // 5. English full names (First Last) — skip markdown headings
      if (!/^\s*#{1,4}\s/.test(line)) {
        const enNameMatches = line.matchAll(/\b([A-Z][a-z]{2,12}\s+[A-Z][a-z]{2,12})\b/g);
        for (const m of enNameMatches) {
          if (m[1]) register(m[1], 5, secIdx, line);
        }
      }
    }
  });

  // 6. Recurring CJK surname-led 2-3 char names appearing >= 2 times across clauses
  const recurringMap = new Map<string, { count: number; secIdx: number; line: string }>();
  sections.forEach((sec, secIdx) => {
    const tokens = sec
      .split(/[，。！？；：、“”‘’（）()\[\]\n\r\t\s在把将被从对向与和给让使令由跟找见问说]/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2 && t.length <= 3 && /^[\u4e00-\u9fff]+$/.test(t));
    for (const tok of tokens) {
      if (!isLikelyChinesePersonName(tok)) continue;
      const prev = recurringMap.get(tok);
      if (prev) {
        prev.count += 1;
      } else {
        recurringMap.set(tok, { count: 1, secIdx, line: sec.slice(0, 120) });
      }
    }
  });
  for (const [tok, info] of recurringMap.entries()) {
    if (info.count >= 2 && !candidates.has(tok)) {
      register(tok, 4, info.secIdx, info.line);
    }
  }

  // Also count raw occurrences across all sections for every discovered candidate
  for (const [name, entry] of candidates.entries()) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'g');
    let totalCount = 0;
    sections.forEach((sec, idx) => {
      const hits = sec.match(regex);
      if (hits && hits.length > 0) {
        totalCount += hits.length;
        entry.sectionSet.add(idx);
      }
    });
    entry.mentions = Math.max(entry.mentions, totalCount);
    entry.score += Math.min(12, totalCount * 1.5);
  }

  // Deduplicate substring overlap (e.g. if both "王明" and "王明总" appear, prefer the higher-scoring one)
  const sortedRaw = [...candidates.entries()]
    .filter(([, v]) => v.score >= 4)
    .sort((a, b) => b[1].score - a[1].score || b[1].mentions - a[1].mentions);

  const kept: Array<[string, (typeof sortedRaw)[number][1]]> = [];
  for (const item of sortedRaw) {
    const [name] = item;
    if (kept.some(([existing]) => existing.includes(name) || name.includes(existing))) {
      continue;
    }
    kept.push(item);
    if (kept.length >= 10) break;
  }

  const tensionRegex =
    /(但是|然而|私下|暗自|担心|犹豫|实则|其实|不甘|忌惮|底线|保住|筹码|反对|质疑|退路|妥协|威胁|顾虑|矛盾|勉强|无奈|冷笑|暗中|however|secretly|fear|hesitate|agenda|refuse|object|warn|threat|leverage)/i;

  const profiles: ParsedCharacterProfile[] = kept.map(([name, info], idx) => {
    const ctxBlob = info.contexts.join(' ');
    const inferred = inferCharacterRoleAndFaction(name, ctxBlob, sourceKind, idx);
    // Inspect all sentences mentioning this character in fullText for motive tension
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const charSentences = fullText
      .split(/[。！？.!?\n]+/)
      .filter((s) => new RegExp(escaped).test(s));
    const hasMotiveTension = charSentences.some((s) => tensionRegex.test(s));

    return {
      name,
      role: inferred.role,
      faction: inferred.faction,
      factionIdx: inferred.factionIdx,
      suspectedAgenda: inferred.suspectedAgenda,
      mentions: info.mentions,
      sectionIndices: [...info.sectionSet].sort((a, b) => a - b),
      hasMotiveTension,
      sampleLine: charSentences[0]?.trim().slice(0, 90) || info.contexts[0] || '',
    };
  });

  return profiles;
}

function extractLocationsFromDocument(text: string): string[] {
  const locMatches = [
    ...text.matchAll(
      /([\u4e00-\u9fff]{2,6}(?:会议室|办公室|大厅|议事堂|衙门|官署|茶肆|港口|码头|广场|总督府|县衙|医院|实验室|机房|总部|工厂|基地|直播间|公关部|仓库|官仓|矿区|宫殿|书房))/g
    ),
  ].map((m) => m[1]);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const loc of locMatches) {
    const clean = loc.replace(/^[的在到从向]/, '');
    if (clean.length < 2 || clean.length > 8 || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 5) break;
  }
  return out;
}

function extractSecretsFromSections(
  sections: string[],
  characters: ParsedCharacterProfile[]
): ParsedDocumentData['secrets'] {
  const secretTriggerRegex =
    /(秘密|机密|私下|暗中|绝密|密谋|底牌|黑箱|密函|密疏|内定|私吞|毁堤|阴阳合同|裁员名单|撤资|暗账|偷录|内幕|后门协议|隐瞒|私藏|secret|confidential|backchannel|cover-up|private deal|hidden ledger)/gi;

  const found: ParsedDocumentData['secrets'] = [];
  const seenTerms = new Set<string>();

  sections.forEach((sec, secIdx) => {
    const sentences = sec.split(/[。！？.!?\n]+/).map((s) => s.trim()).filter(Boolean);
    for (const sentence of sentences) {
      const matches = [...sentence.matchAll(secretTriggerRegex)];
      if (matches.length === 0) continue;

      // Build a concrete secret anchor term from surrounding phrase
      const quotedSecret = sentence.match(/[「《“"]([\u4e00-\u9fffA-Za-z0-9_-]{2,14})[」》”"]/)?.[1];
      const phraseMatch = sentence.match(
        /(?:毁堤淹田|毁堤暗账|裁员名单|阴阳合同|撤资计划|后门协议|秘密协议|内定名单|暗账|京城密疏|密疏|密函|挪用赈灾银|私藏物资|调试日志上报代码|隐私日志|虚标续航|漏洞|排污数据|偷税证据|保密方案|secret\s+[a-z]+|confidential\s+[a-z]+|private\s+deal)/i
      )?.[0];
      const afterAdverbMatch = sentence.match(
        /(?:私下|暗中|秘密)(?:反馈|透露|定下|商议|策划|约定|签署)?[：:]*([\u4e00-\u9fffA-Za-z0-9]{3,14})/
      )?.[1];
      const term = (quotedSecret || phraseMatch || afterAdverbMatch || matches[0][0]).trim();
      const normKey = term.toLowerCase();
      if (seenTerms.has(normKey)) continue;
      seenTerms.add(normKey);

      const initialKnowers = new Set<string>();
      for (const ch of characters) {
        if (sec.includes(ch.name)) {
          initialKnowers.add(ch.name);
        }
      }

      found.push({
        term,
        sectionIdx: secIdx,
        initialKnowers,
        snippet: sentence.slice(0, 72),
      });
      if (found.length >= 5) return;
    }
  });

  return found;
}

function parseDocumentForAudit(input: IngestDocumentRequest): ParsedDocumentData {
  const text = input.documentText.trim();
  const sections = splitDocumentIntoSections(text);
  const keywords = extractSeedKeywords(text);
  const detectedTitle = detectDocumentTitle(text, input.sourceKind, keywords, input.title);
  const characters = extractCharactersFromDocument(sections, text, input.sourceKind);
  const locations = extractLocationsFromDocument(text);
  const secrets = extractSecretsFromSections(sections, characters);

  const numericMatches =
    text.match(
      /\d+(?:\.\d+)?\s*(?:万两|万匹|万石|万元|万美元|亿元|万|亿|千|百|两|石|匹|天|日|小时|周|个月|年|%|成|人|名|家|元|美元|USD|RMB|days|hours|months|weeks|million|k\b)/gi
    ) || [];
  const numericConstraints = Array.from(new Set(numericMatches.map((m) => m.trim()))).slice(0, 12);

  const hasWishfulPromises =
    /(立刻解决|马上解决|圆满化解|顺利摆平|全部安抚|全额兑现|彻底平息|无条件同意|一举搞定|毫无阻力|everyone agrees|seamlessly|easily resolved|zero pushback)/i.test(
      text
    );
  const hasCostTradeoff =
    /(代价|成本|亏损|预算上限|缺口|赤字|烧钱|不足|短缺|削减|取舍|违约金|赔付|N\+1|耗尽|shortfall|cost|trade-off|burn rate|deficit|penalty)/i.test(
      text
    );
  const hasTickingClock =
    /(小时内|天内|日前|明早|截止|倒计时|最后期限|限期|死线|within\s+\d+|deadline|countdown|before\s+\w+)/i.test(
      text
    );
  const hasContingency =
    /(最坏情况|备用方案|B计划|止损|兜底|预案|撤退|退路|应急|fallback|worst-case|contingency|plan\s*b|mitigation)/i.test(
      text
    );

  const stakeholderCoverage = {
    authority: /(高层|决策|总裁|ceo|董事|总督|巡抚|皇帝|皇上|官方|领导|主席|管理层|board|exec|director|mayor)/i.test(text),
    finance: /(财务|预算|cfo|资金|现金流|户部|银粮|太仓|成本|投资人|资方|股东|finance|budget|runway|investor)/i.test(text),
    legal: /(法务|合规|律师|监管|审计|劳动法|仲裁|大明律|御史|合同|违约|legal|compliance|regulator|audit)/i.test(text),
    frontline: /(一线|员工|研发|工程|百姓|灾民|民众|用户|客户|粉丝|工会|基层|employee|worker|public|customer|citizen)/i.test(text),
    media: /(媒体|记者|舆情|热搜|公众|竞争对手|狗仔|政敌|反对派|外媒|press|media|reporter|rival|public backlash)/i.test(text),
  };

  const inferredByText = inferDomainLawPackId(text, input.theme);
  const historicalCue =
    /(总督|早朝|官署|公堂|毁堤|衙门|皇宫|后宫|朝堂|书生|茶肆|阁老|侍郎|皇商|圣旨|奏折|密疏|盐铁|知府)/i.test(text);
  const prCue = /(直播|热搜|公关|危机声明|粉丝|代言|曝光|狗仔|微博|全网|塌房)/i.test(text);
  const geoCue = /(芯片|航道|港口|制裁|外交|关税|禁运|盟友|供应链|稀土|海峡)/i.test(text);

  const inferredPackId: DomainLawPackId =
    inferredByText !== 'none'
      ? inferredByText
      : historicalCue
        ? 'ming_fiscal_court'
        : prCue
          ? 'pr_virality_optics'
          : geoCue
            ? 'geopolitics_supply_chain'
            : input.sourceKind === 'crisis_plan'
              ? 'pr_virality_optics'
              : input.sourceKind === 'meeting_brief'
                ? 'corporate_runway_labor'
                : input.theme === 'changan'
                  ? 'ming_fiscal_court'
                  : 'corporate_runway_labor';

  let resolvedTheme: ThemeStyle = input.theme || 'corporate';
  if (!input.theme) {
    const targetPack = input.domainPackId && input.domainPackId !== 'none' ? input.domainPackId : inferredPackId;
    if (targetPack === 'ming_fiscal_court') resolvedTheme = 'changan';
    else if (targetPack === 'geopolitics_supply_chain') resolvedTheme = 'coastal';
    else if (/(极寒|暴雪|供氧|穹顶|火星|核冬|避难所|冰霜)/i.test(text)) resolvedTheme = 'frostpunk';
    else resolvedTheme = 'corporate';
  }

  return {
    detectedTitle,
    sections,
    keywords,
    characters,
    locations,
    secrets,
    numericConstraints,
    hasWishfulPromises,
    hasCostTradeoff,
    hasTickingClock,
    hasContingency,
    stakeholderCoverage,
    inferredPackId,
    resolvedTheme,
  };
}

function buildDeterministicAuditReport(
  input: IngestDocumentRequest,
  parsed: ParsedDocumentData
): ManuscriptAuditReport {
  const issues: ManuscriptAuditIssue[] = [];
  const recommendedPackId: DomainLawPackId =
    parsed.inferredPackId !== 'none'
      ? parsed.inferredPackId
      : input.domainPackId && input.domainPackId !== 'none'
        ? input.domainPackId
        : 'corporate_runway_labor';
  const recommendedPack = getDomainLawPack(recommendedPackId);

  // ---- AUDIT 1: Epistemic Leak Detection (信息穿帮 / 跨段全知漏洞) -----------
  const transmissionVerbRegex =
    /(得知|听说|收到|截获|泄露|告密|汇报|转告|目睹|发现|撞见|风闻|传出|偷听|heard|learned|leaked|intercepted|told|reported|discovered)/i;
  let epistemicLeakCount = 0;

  for (const secret of parsed.secrets) {
    const secretCoreTokens = [
      secret.term,
      ...secret.term.split(/\s+/).filter((t) => t.length >= 3),
    ];

    for (let secIdx = secret.sectionIdx + 1; secIdx < parsed.sections.length; secIdx += 1) {
      const secText = parsed.sections[secIdx];
      const sentences = secText.split(/[。！？.!?\n]+/).map((s) => s.trim()).filter(Boolean);

      for (const sentence of sentences) {
        const mentionsSecret = secretCoreTokens.some((tok) => tok.length >= 2 && sentence.includes(tok));
        if (!mentionsSecret) continue;
        if (transmissionVerbRegex.test(sentence)) continue;

        for (const ch of parsed.characters) {
          if (secret.initialKnowers.has(ch.name)) continue;
          if (!sentence.includes(ch.name)) continue;

          // Check whether this character actually interacted with an initial knower in an
          // intermediate section (ignoring negated mentions like "并未见过X" / "never met X")
          const metKnowerEarlier = Array.from(secret.initialKnowers).some((knowerName) => {
            const knower = parsed.characters.find((c) => c.name === knowerName);
            if (!knower) return false;
            const escapedKnower = knowerName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const negatedMention = new RegExp(
              `(?:并未见过|没见过|未曾见过|从未见过|素未谋面|不认识|没有见过|未见|never\\s+met|has\\s+not\\s+met)\\s*${escapedKnower}`,
              'i'
            );
            const meetingCue = /(见面|会面|密谈|交谈|告知|汇报|转告|商议|面谈|对质|同席|met|spoke|told|briefed)/i;
            return ch.sectionIndices.some((sIdx) => {
              if (sIdx < secret.sectionIdx || sIdx >= secIdx) return false;
              if (!knower.sectionIndices.includes(sIdx)) return false;
              const interSec = parsed.sections[sIdx] || '';
              if (negatedMention.test(interSec)) return false;
              return meetingCue.test(interSec);
            });
          });

          if (!metKnowerEarlier) {
            epistemicLeakCount += 1;
            issues.push({
              id: `audit_epistemic_${epistemicLeakCount}`,
              severity: 'high',
              category: 'epistemic_leak',
              title: `疑似信息穿帮：${ch.name} 提前知晓「${secret.term}」`,
              detail: `「${secret.term}」首次出现在第 ${secret.sectionIdx + 1} 段（当时在场知情者：${
                Array.from(secret.initialKnowers).slice(0, 3).join('、') || '未点名内部人'
              }），但 ${ch.name} 在第 ${secIdx + 1} 段未交代消息渠道便直接提及或回应此事。`,
              suggestion: `在开机推演前补写一条明确的信息传导链（谁告密/截获哪份文件），或在沙盘中开启「战争迷雾」验证 ${ch.name} 在不知情时的真实反应。`,
            });
            secret.initialKnowers.add(ch.name);
            break;
          }
        }
        if (epistemicLeakCount >= 2) break;
      }
      if (epistemicLeakCount >= 2) break;
    }
  }

  if (epistemicLeakCount === 0 && parsed.secrets.length > 0 && parsed.sections.length >= 2) {
    const firstSecret = parsed.secrets[0];
    const hasExplicitLeakPath = transmissionVerbRegex.test(input.documentText);
    if (!hasExplicitLeakPath) {
      issues.push({
        id: 'audit_epistemic_channel',
        severity: 'medium',
        category: 'epistemic_leak',
        title: `密谋传播链未闭合：「${firstSecret.term}」缺乏外泄路径`,
        detail: `文本在第 ${firstSecret.sectionIdx + 1} 段引入了敏感/保密要素「${firstSecret.term}」，但全文未界定谁有权接触该信息、以及外泄需要经过何种媒介或时滞。`,
        suggestion: `明确列出初始知情名单与保密边界；进入沙盘后，Worldloom 认知隔离引擎将阻止未在场角色“凭空知道密室对话”。`,
      });
    }
  }

  // ---- AUDIT 2: Missing Hard Resource / Fiscal Constraints (硬账本与主角光环风险) ----
  const packLedgerPreview = recommendedPack
    ? recommendedPack.initialLedger.map((l) => l.label).join('、')
    : '预算、库存、合规底线';

  if (parsed.numericConstraints.length < 2 || (parsed.hasWishfulPromises && !parsed.hasCostTradeoff)) {
    issues.push({
      id: 'audit_resource_gap',
      severity: 'high',
      category: 'resource_gap',
      title: '硬资源与财政约束缺位（高概率触发“主角光环/空头支票”）',
      detail:
        parsed.numericConstraints.length < 2
          ? `全文仅检测到 ${parsed.numericConstraints.length} 处量化边界（${
              parsed.numericConstraints.join('、') || '无明确数字/预算/截止期'
            }），缺少资金、人力、库存或时间上限，角色容易靠口号凭空解决难题。`
          : `文本出现乐观收尾表述，但未交代对应资金来源、人力成本或违约代价（守恒硬账缺失）。`,
      suggestion: `强烈建议挂载「${recommendedPack?.name || '现实硬规律包'}」（硬账本：${packLedgerPreview}），强制每个角色在真实资源约束下谈判妥协。`,
    });
  } else if (!parsed.hasCostTradeoff) {
    issues.push({
      id: 'audit_resource_tradeoff',
      severity: 'medium',
      category: 'resource_gap',
      title: '存在量化指标，但缺少硬代价与反噬边界',
      detail: `已识别到部分量化约束（如 ${parsed.numericConstraints.slice(0, 3).join('、')}），但未说明超支、延期或失守后的刚性惩罚（如停供、仲裁、弹劾或解约）。`,
      suggestion: `挂载「${recommendedPack?.name || '领域规律包'}」以在推演中实时扣减硬账本指标，检验方案是否经得起资源挤兑。`,
    });
  }

  // ---- AUDIT 3: Stakeholder Concentration & Blind Spots (关键否决者盲区) ----
  const missingVetos: string[] = [];
  if (!parsed.stakeholderCoverage.finance) missingVetos.push('财务/预算把关方');
  if (!parsed.stakeholderCoverage.legal) missingVetos.push('法务/合规与监管方');
  if (!parsed.stakeholderCoverage.frontline) missingVetos.push('一线执行者/基层受影响群体');
  if (!parsed.stakeholderCoverage.media) missingVetos.push('外部媒体/舆论与竞争对手');

  const totalMentions = parsed.characters.reduce((s, c) => s + c.mentions, 0);
  const topChar = parsed.characters[0];
  const overConcentrated =
    parsed.characters.length >= 2 && topChar && totalMentions > 0 && topChar.mentions / totalMentions >= 0.56;

  if (missingVetos.length >= 2 || overConcentrated) {
    issues.push({
      id: 'audit_stakeholder_blindspot',
      severity: missingVetos.length >= 3 ? 'high' : 'medium',
      category: 'stakeholder_blindspot',
      title: overConcentrated
        ? `视角过度集中于「${topChar.name}」，缺少沉默否决者反制`
        : `关键利益方盲区：缺席 ${missingVetos.slice(0, 2).join('、')}`,
      detail: `当前文本对【${missingVetos.slice(0, 3).join('、') || '反对派视角'}】着墨极少${
        overConcentrated ? `，且「${topChar.name}」独占约 ${Math.round((topChar.mentions / totalMentions) * 100)}% 戏份` : ''
      }。现实博弈或高分群像中，最常掀翻棋盘的恰恰是文档里没给台词的沉默否决者。`,
      suggestion: `启动推演时系统将自动补齐缺失的【${missingVetos[0] || '强硬反制者'}】角色入场，建议重点在圆桌对质中测试其一票否决权。`,
    });
  }

  // ---- AUDIT 4: Character Motive Tension / Anti-OOC (角色扁平 / 工具人检测) ----
  const flatCharacters = parsed.characters.filter((c) => !c.hasMotiveTension);
  if (parsed.characters.length < 3) {
    issues.push({
      id: 'audit_ooc_sparse_cast',
      severity: 'medium',
      category: 'character_ooc',
      title: '具名博弈主体偏少，易退化为“单人独角戏”',
      detail: `全文仅稳定识别到 ${parsed.characters.length} 位具名角色（${
        parsed.characters.map((c) => c.name).join('、') || '暂无显式人名'
      }），缺乏多派系彼此掣肘的立体张力。`,
      suggestion: `建议为对立阵营补齐 2–3 位有私心与退路的具名代表，开机推演时沙盘将按文本冲突自动补足核心群像。`,
    });
  } else if (flatCharacters.length >= Math.ceil(parsed.characters.length * 0.5)) {
    const sampleFlat = flatCharacters.slice(0, 3).map((c) => c.name).join('、');
    issues.push({
      id: 'audit_ooc_flat_motives',
      severity: 'medium',
      category: 'character_ooc',
      title: `人物动机偏扁平：${sampleFlat} 缺少隐藏私心或犹豫代价`,
      detail: `检测到 ${flatCharacters.length}/${parsed.characters.length} 位角色（如 ${sampleFlat}）在文本中未体现明确利益纠葛、底线顾虑或内部矛盾，续写或彩排时极易沦为无脑配合或脸谱化反派（OOC 风险）。`,
      suggestion: `给 ${flatCharacters[0].name} 增加一项与公开立场冲突的私人顾虑（如保乌纱、保期权、保家庭或怕泄密），在 1v1 追问中观察其表里不一的内心独白。`,
    });
  }

  // ---- AUDIT 5: Pacing / Deadline & Contingency Check ----------------------
  if (!parsed.hasTickingClock || (input.sourceKind !== 'novel_manuscript' && !parsed.hasContingency)) {
    issues.push({
      id: 'audit_pacing_clock',
      severity: input.sourceKind === 'crisis_plan' ? 'medium' : 'low',
      category: 'pacing',
      title: !parsed.hasTickingClock ? '缺少刚性时间倒计时与失控引爆点' : '缺少最坏情况下的止损与 Plan B 预案',
      detail:
        !parsed.hasTickingClock
          ? '全文未设定明确的截止时点（如 48 小时舆情窗口、发薪日/开仓期限），容易让冲突停留在泛泛议论而缺乏紧迫感。'
          : '预案偏重理想路径推演，未界定一旦关键环节泄密或谈判破裂时的止损红线。',
      suggestion: '开机后可直接点击顶部「蒙特卡洛压力测试」，2 秒内跑出 16 路失控推演并直接钻进最惨崩盘世界线彩排 Plan B。',
    });
  }

  // Ensure extractedCharacters always has 4..8 crisp entries
  const extractedCharacters = parsed.characters.slice(0, 8).map((c) => ({
    name: c.name,
    role: c.role,
    faction: c.faction,
    suspectedAgenda: c.suspectedAgenda,
  }));

  if (extractedCharacters.length < 4) {
    const topic = parsed.keywords[0] || '核心方案';
    const syntheticCast = [
      {
        name: DEFAULT_NAMES[0],
        role: '方案主导人',
        faction: '主导决策阵营',
        suspectedAgenda: `力推「${topic}」尽快落地，避免局势久拖失控。`,
      },
      {
        name: DEFAULT_NAMES[2],
        role: missingVetos[0] || '财务与合规把关人',
        faction: '制度制衡派',
        suspectedAgenda: `质疑「${topic}」背后的隐性账目与合规风险，拒绝签字背锅。`,
      },
      {
        name: DEFAULT_NAMES[3],
        role: '一线执行/受影响代表',
        faction: '一线反制阵营',
        suspectedAgenda: `担心成为「${topic}」代价转嫁对象，随时准备联合发声。`,
      },
      {
        name: DEFAULT_NAMES[4],
        role: '外部舆论/独立观察员',
        faction: '舆论与博弈圈',
        suspectedAgenda: `追踪「${topic}」未公开细节，借信息差撬动风向。`,
      },
    ];
    for (const sc of syntheticCast) {
      if (extractedCharacters.length >= 4) break;
      if (!extractedCharacters.some((e) => e.name === sc.name)) {
        extractedCharacters.push(sc);
      }
    }
  }

  const leadA = extractedCharacters[0]?.name || '核心主角';
  const leadB = extractedCharacters[1]?.name || '关键对手';
  const leadC = extractedCharacters[2]?.name || '沉默否决者';
  const topic = parsed.keywords[0] || parsed.detectedTitle;
  const topIssue = issues[0];

  // ---- 3 Concrete Tailored Rehearsal Prompts -------------------------------
  let rehearsalPrompts: string[];
  if (input.sourceKind === 'novel_manuscript') {
    rehearsalPrompts = [
      `【反 OOC 角色深挖】切入 ${leadA} 视角与 ${leadB} 单独对质：绝不给台阶，逼问对方在「${topic}」中究竟藏了什么私心，看看双轨心智会撞出怎样的潜台词。`,
      `【战争迷雾续章验证】开启「战争迷雾」推进 3 幕：在 ${leadC} 尚未得知密室筹码的情况下，观察下一章自然演化会不会出现比原大纲更意外的反转。`,
      `【硬账本极端压测】${
        topIssue?.category === 'epistemic_leak'
          ? `针对检测到的「${topIssue.title}」，在圆桌会上故意抛出半真半假的消息试探谁先露马脚。`
          : `打开「蒙特卡洛压力测试」跑 16 路平行终局，把最惨崩盘分支导出成《下一章文学草稿》。`
      }`,
    ];
  } else if (input.sourceKind === 'meeting_brief') {
    rehearsalPrompts = [
      `【最刁难干系人质询】召集 ${leadA}、${leadB}、${leadC} 开启多人圆桌，直接抛出会议中最敏感的利益切割方案，看谁会当场拆台或暗中结盟。`,
      `【防画饼硬账本拷问】当着 ${leadB} 的面追问预算、人手与截止底线——故意给出两组互相矛盾的口头承诺，测试「言行反噬引擎」如何当堂掀桌。`,
      `【会后最坏局面红蓝彩排】运行「高压铁腕封控 vs 全面透明安抚」两组蒙特卡洛压力测试，提前定位最先倒戈的高危参会者并制定一对一沟通话术。`,
    ];
  } else {
    rehearsalPrompts = [
      `【凌晨实锤突袭演练】假设未剪辑录音或内部截屏在正式声明前 2 小时突然刷屏，立即在圆桌测试 ${leadA} 与 ${leadB} 是统一口径还是互相甩锅。`,
      `【史翠珊捂嘴反噬对比】先分裂两条世界线（α 透明致歉补偿 vs β 强硬撤热搜/封控），用 16 路蒙特卡洛压力测试对比两条路线的崩盘概率与品牌/信任留存。`,
      `【沉默否决者破防拆弹】直奔压力测试榜首的高危人物（重点盯防 ${leadC} / ${missingVetos[0] || '法务与外部监管'}），用证据质询与底线交换提前拆除引爆点。`,
    ];
  }

  const highCount = issues.filter((i) => i.severity === 'high').length;
  const medCount = issues.filter((i) => i.severity === 'medium').length;
  const summary = `已完成《${parsed.detectedTitle}》深度逻辑与连续性体检：解析 ${parsed.sections.length} 个叙事/议程段落、提取 ${parsed.characters.length} 位原文具名主体，共揪出 ${highCount} 项高危逻辑漏洞与 ${medCount} 项中度风险。推荐挂载「${recommendedPack?.name || '现实硬规律包'}」开机演活并执行红蓝压力测试。`;

  return {
    sourceKind: input.sourceKind,
    detectedTitle: parsed.detectedTitle,
    extractedCharacters,
    continuityIssues: issues,
    recommendedPackId,
    rehearsalPrompts,
    summary,
  };
}

function buildPlayableRolesFromCast(
  scenarioId: string,
  title: string,
  npcs: ScenarioTemplate['npcs']
): PlayableRoleOption[] {
  const roles: PlayableRoleOption[] = [];
  for (const lead of npcs.slice(0, 2)) {
    roles.push({
      id: `role_${scenarioId}_${lead.id}`,
      mode: 'role',
      npcId: lead.id,
      roleName: lead.name,
      title: lead.role,
      oneLiner: lead.bio.slice(0, 62),
      goalSummary: lead.secretAgenda.slice(0, 44),
      accentColor: lead.avatarColor || '#D4A359',
    });
  }
  roles.push({
    id: `role_${scenarioId}_god`,
    mode: 'god',
    roleName: '幕后导演',
    title: `上帝视角 · 执掌《${title.slice(0, 12)}》`,
    oneLiner: '俯瞰全盘硬账本与各方真实心声，随时分裂世界线或发动 20 路压力测试。',
    goalSummary: '操控全局演化变量，探索截然不同的终局走向',
    accentColor: '#C94A4A',
  });
  return roles;
}

function buildScenarioFromParsedDocument(
  input: IngestDocumentRequest,
  parsed: ParsedDocumentData,
  audit: ManuscriptAuditReport
): ScenarioTemplate {
  const theme = parsed.resolvedTheme;
  const agentCount = Math.max(8, Math.min(14, input.agentCount || Math.max(8, Math.min(12, audit.extractedCharacters.length + 4))));
  const coreTopic = parsed.keywords[0] || parsed.detectedTitle;
  const secondTopic = parsed.keywords[1] || '资源与底线';

  const effectivePackId: DomainLawPackId =
    input.domainPackId === 'none'
      ? 'none'
      : input.domainPackId ?? audit.recommendedPackId;
  const domainPack = getDomainLawPack(effectivePackId);

  const factionColors = ['#D4A359', '#E05A47', '#8B7FD6', '#4BA39B'];
  const factions: Faction[] = [
    {
      id: 'f0',
      name: input.sourceKind === 'novel_manuscript' ? '主导权势方' : '决策推进阵营',
      color: factionColors[0],
      ideology: '既定目标推进与秩序掌控',
      agenda: `确保围绕「${coreTopic}」的核心决策落地，同时守住自身权威与资源底盘`,
      cohesion: 68,
      influence: 76,
    },
    {
      id: 'f1',
      name: input.sourceKind === 'novel_manuscript' ? '抗争与制衡方' : '质疑与底线反制派',
      color: factionColors[1],
      ideology: '程序正义、生存底线与利益反制',
      agenda: `防止「${coreTopic}」以黑箱方式将代价转嫁给一线与弱势群体`,
      cohesion: 66,
      influence: 70,
    },
    {
      id: 'f2',
      name: input.sourceKind === 'crisis_plan' ? '舆情与外部围猎方' : '暗线情报与筹码派',
      color: factionColors[2],
      ideology: '放大漏洞、捕捉真相与套利博弈',
      agenda: `紧盯「${coreTopic}」的口径裂隙与幕后密谋，借势重塑局势天平`,
      cohesion: 56,
      influence: 66,
    },
    {
      id: 'f3',
      name: '务实中间与斡旋派',
      color: factionColors[3],
      ideology: '软着陆妥协与风险止损',
      agenda: `在「${coreTopic}」彻底失控前促成可验证的妥协协议`,
      cohesion: 60,
      influence: 62,
    },
  ];

  // Hydrate spatial zones, weaving extracted document locations into the top slots
  const presetZones = THEME_ZONE_PRESETS[theme];
  const zones: WorldZone[] = presetZones.map((pz, idx) => {
    const docLoc = parsed.locations[idx];
    const zoneName = docLoc || pz.name;
    return {
      id: `z${idx}`,
      name: zoneName,
      enName: pz.enName,
      kind: pz.kind,
      description: `《${parsed.detectedTitle}》中围绕「${coreTopic}」展开交锋的关键现场：${zoneName}。`,
      ...LAYOUT_SLOTS[idx],
      accentColor: pz.color,
      capacity: 8,
      tension: 50 + (idx % 3) * 10,
      rumorHeat: 46 + (idx % 4) * 11,
      landmarkIcon: pz.icon,
    };
  });

  // Assemble NPCs: prioritize real extracted characters first, then inject missing blind-spot veto-holders
  const usedNames = new Set<string>();
  const castSpecs: Array<{
    name: string;
    role: string;
    factionIdx: number;
    bio: string;
    secretAgenda: string;
    beliefStatement: string;
    stance: number;
  }> = [];

  for (const ch of parsed.characters) {
    if (castSpecs.length >= agentCount) break;
    usedNames.add(ch.name);
    const stance = ch.factionIdx === 0 ? 58 : ch.factionIdx === 1 ? -68 : ch.factionIdx === 2 ? -24 : 12;
    castSpecs.push({
      name: ch.name,
      role: ch.role,
      factionIdx: ch.factionIdx,
      bio: ch.sampleLine
        ? `出自导入文本核心人物（${ch.role}）：${ch.sampleLine}`
        : `身处《${parsed.detectedTitle}》风暴中心的${ch.role}，深度卷入「${coreTopic}」博弈。`,
      secretAgenda: ch.suspectedAgenda,
      beliefStatement:
        stance >= 0
          ? `围绕「${coreTopic}」必须先稳住大局与底盘，不能任由失控`
          : `「${coreTopic}」背后暗藏未摊开的代价，绝不能轻易妥协让步`,
      stance,
    });
  }

  // Inject concrete blind-spot stakeholders identified by the audit so red-teaming is razor sharp!
  const blindspotArchetypes: Array<{
    needed: boolean;
    role: string;
    factionIdx: number;
    agenda: string;
    belief: string;
    stance: number;
  }> = [
    {
      needed: !parsed.stakeholderCoverage.finance,
      role: '财务与硬账本审计官',
      factionIdx: 0,
      agenda: '死守真实资金与资源红线，绝不替没有出处的承诺签字背书。',
      belief: `账面经不起空头支票，「${coreTopic}」每一笔承诺都必须写明出处`,
      stance: 24,
    },
    {
      needed: !parsed.stakeholderCoverage.legal,
      role: '法务合规与制度监察人',
      factionIdx: 1,
      agenda: '握有合规一票否决权，一旦发现越线或前后矛盾将留存铁证自保。',
      belief: `任何绕开底线规矩的捷径，最终都会招致十倍反噬`,
      stance: -48,
    },
    {
      needed: !parsed.stakeholderCoverage.frontline,
      role: '一线基层代表',
      factionIdx: 1,
      agenda: '代表沉默的大多数，一旦察觉自身利益被暗箱牺牲就会引爆集体反制。',
      belief: `凭什么总要我们替上面的失误买单？必须公开方案底细`,
      stance: -74,
    },
    {
      needed: !parsed.stakeholderCoverage.media,
      role: '独立调查记者/外部舆论推手',
      factionIdx: 2,
      agenda: '敏锐捕捉发言口径漏洞与内部匿名料，随时准备把暗箱公之于众。',
      belief: `越是急着遮掩「${coreTopic}」，里面藏着的猛料就越值钱`,
      stance: -35,
    },
  ];

  let nameCursor = 0;
  const pickUnusedName = (): string => {
    while (nameCursor < DEFAULT_NAMES.length && usedNames.has(DEFAULT_NAMES[nameCursor])) {
      nameCursor += 1;
    }
    const candidate = DEFAULT_NAMES[nameCursor] || `参演者${nameCursor + 1}`;
    nameCursor += 1;
    usedNames.add(candidate);
    return candidate;
  };

  for (const bs of blindspotArchetypes) {
    if (!bs.needed || castSpecs.length >= agentCount) continue;
    const name = pickUnusedName();
    castSpecs.push({
      name,
      role: bs.role,
      factionIdx: bs.factionIdx,
      bio: `逻辑体检自动补齐的沉默否决者（${bs.role}），专门用于红蓝对抗检验《${parsed.detectedTitle}》的盲区。`,
      secretAgenda: bs.agenda,
      beliefStatement: bs.belief,
      stance: bs.stance,
    });
  }

  while (castSpecs.length < agentCount) {
    const idx = castSpecs.length;
    const arch = ARCHETYPES[idx % ARCHETYPES.length];
    const name = pickUnusedName();
    const stance = arch.factionIdx === 0 ? 55 : arch.factionIdx === 1 ? -65 : arch.factionIdx === 2 ? -20 : 10;
    castSpecs.push({
      name,
      role: `${factions[arch.factionIdx].name}·${arch.role}`,
      factionIdx: arch.factionIdx,
      bio: `卷入《${parsed.detectedTitle}》风暴的${arch.role}，密切注视「${coreTopic}」的下一步动向。`,
      secretAgenda: `表面附和局势，实则试图在「${coreTopic}」与「${secondTopic}」博弈中抢占先机。`,
      beliefStatement:
        stance >= 0
          ? `推进「${coreTopic}」势在必行，但必须守住基本秩序`
          : `现有「${coreTopic}」方案暗藏隐患，必须公开透明重新谈判`,
      stance,
    });
  }

  const firstSecret = parsed.secrets[0];
  const rumors: RumorEntity[] = [
    {
      id: 'rum_ingest_0',
      title: firstSecret ? `暗流疯传：${firstSecret.term}` : `${coreTopic}未公开内幕`,
      content: firstSecret
        ? `私下已传开关于「${firstSecret.term}」的敏感风声（${firstSecret.snippet.slice(0, 48)}），知情与不知情各方正在激烈试探！`
        : `有人声称围绕「${coreTopic}」的真实底牌与公开口径截然不同，关键人物早已私下布局。`,
      originActorId: `inpc_${Math.min(2, castSpecs.length - 1)}`,
      originActorName: castSpecs[Math.min(2, castSpecs.length - 1)].name,
      createdAtTick: 0,
      truthfulness: firstSecret ? 62 : 44,
      virality: 82,
      emotionalCharge: 'scandal',
      carrierIds: ['inpc_0', 'inpc_2', 'inpc_4'].filter((_, i) => i < castSpecs.length),
      believerIds: ['inpc_2', 'inpc_4'].filter((_, i) => i < castSpecs.length),
      mutationHistory: [],
    },
    {
      id: 'rum_ingest_1',
      title: `${secondTopic}幕后让步风声`,
      content: `有传言称决策核心正准备在「${secondTopic}」上私下妥协，以换取少数强硬派暂缓发难。`,
      originActorId: `inpc_${Math.min(4, castSpecs.length - 1)}`,
      originActorName: castSpecs[Math.min(4, castSpecs.length - 1)].name,
      createdAtTick: 0,
      truthfulness: 38,
      virality: 70,
      emotionalCharge: 'fear',
      carrierIds: ['inpc_1', 'inpc_3', 'inpc_5'].filter((_, i) => i < castSpecs.length),
      believerIds: ['inpc_3'],
      mutationHistory: [],
    },
  ];

  const npcs = castSpecs.map((spec, i) => {
    const arch = ARCHETYPES[i % ARCHETYPES.length];
    const faction = factions[spec.factionIdx];
    const rels: Record<string, number> = {};
    for (let j = 0; j < castSpecs.length; j += 1) {
      if (j === i) continue;
      const otherF = castSpecs[j].factionIdx;
      if (otherF === spec.factionIdx) rels[`inpc_${j}`] = 42;
      else if ((spec.factionIdx === 0 && otherF === 1) || (spec.factionIdx === 1 && otherF === 0)) {
        rels[`inpc_${j}`] = -46;
      }
    }

    return buildNpc(
      {
        id: `inpc_${i}`,
        name: spec.name,
        role: spec.role,
        factionId: faction.id,
        archetype: arch.role,
        bio: spec.bio,
        secretAgenda: spec.secretAgenda,
        avatarColor: faction.color,
        influence: i < 4 ? 8 : i < 8 ? 7 : 5,
        speakingStyle: arch.style,
        zoneId: zones[i % zones.length].id,
        traits: {
          openness: arch.o,
          conscientiousness: arch.c,
          extraversion: arch.e,
          agreeableness: arch.a,
          neuroticism: arch.n,
        },
        emotions: {
          fear: 34 + (i % 4) * 8,
          anger: spec.factionIdx === 1 ? 56 : 28 + (i % 3) * 8,
          hope: spec.factionIdx === 3 ? 60 : 44,
          trust: spec.factionIdx === 3 ? 54 : 36,
          stress: 48 + (i % 4) * 7,
        },
        beliefs: [
          {
            topic: coreTopic,
            statement: spec.beliefStatement,
            confidence: 78 + (i % 3) * 5,
            stance: spec.stance,
            source: '文本原始立场',
          },
        ],
        relationships: rels,
        knownRumorIds: rumors.filter((r) => r.carrierIds.includes(`inpc_${i}`)).map((r) => r.id),
      },
      i
    );
  });

  const scenarioId = `ingest_${Date.now().toString(36)}`;
  const sourceLabel =
    input.sourceKind === 'novel_manuscript'
      ? '小说草稿续写与逻辑实演'
      : input.sourceKind === 'meeting_brief'
        ? '会议纪要红蓝彩排'
        : '危机预案压力推演';

  const premise = `【${sourceLabel}】基于导入文档《${parsed.detectedTitle}》实时锻造的群体博弈沙盘：${parsed.characters
    .slice(0, 4)
    .map((c) => c.name)
    .join('、') || npcs.slice(0, 3).map((n) => n.name).join('、')}等 ${npcs.length} 位角色围绕「${coreTopic}」展开硬约束对抗。原始脉络摘录：${input.documentText
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)}……`;

  const fateCards: FateCard[] = [
    {
      id: 'inf_leak',
      title: firstSecret ? `「${firstSecret.term}」实锤彻底外泄` : `内部核心备忘录突发外泄`,
      subtitle: '最担心的秘密提前暴露，各方被迫亮出底牌',
      category: 'rumor',
      icon: 'flame',
      description: `原本仅限小范围知晓的敏感细节突然公开流传，全场信任骤降、矛盾正面引爆！`,
      flavorQuote: '“纸终究包不住火，越晚曝光反噬越猛。”',
      targetType: 'global',
      effects: {
        vitals: { panic: 18, trust: -16, order: -10 },
        rumor: {
          title: firstSecret ? `${firstSecret.term}铁证曝光` : `${coreTopic}绝密纪要流出`,
          content: `完整细节截屏正在各区疯狂转发，所有先前的口头安抚正遭到逐字核对！`,
          truthfulness: 72,
          virality: 92,
          emotionalCharge: 'scandal',
        },
      },
      cooldownTicks: 4,
    },
    {
      id: 'inf_transparent',
      title: '全员公开听证与硬账本摊牌',
      subtitle: '主动摊开约束与代价，争夺解释权主动性',
      category: 'policy',
      icon: 'megaphone',
      description: `直面核心质疑，公开硬账本数据与补偿底线，试图以透明换取脆弱共识。`,
      flavorQuote: '“宁可今天挨真骂，绝不留到明天被实锤打脸。”',
      targetType: 'global',
      effects: {
        vitals: { trust: 20, order: 10, panic: -15, morale: 14 },
        ruleDelta: { informationTransparency: 26, rumorVirality: -18 },
      },
      cooldownTicks: 5,
    },
    {
      id: 'inf_crackdown',
      title: '强硬封控与单边拍板',
      subtitle: '立刻压住表面杂音，但地下反弹成倍蓄积',
      category: 'shock',
      icon: 'lock',
      description: '强行收紧口径与讨论权限、压制反对派声音，短时稳住秩序却透支信任。',
      flavorQuote: '“按住葫芦的那一刻，瓢已经浮了起来。”',
      targetType: 'global',
      effects: {
        vitals: { order: 14, trust: -20, panic: 12, morale: -16 },
        ruleDelta: { orderEnforcement: 24, informationTransparency: -22 },
      },
      cooldownTicks: 5,
    },
    {
      id: 'inf_buffer',
      title: '紧急调度外部资源与折中方案',
      subtitle: '为硬账本注入喘息空间，分化强硬反对阵营',
      category: 'relief',
      icon: 'sparkles',
      description: '引入第三方缓冲筹码与分阶段过渡协议，暂缓刚性资源挤兑。',
      flavorQuote: '“只要还有得谈，最激进的人也会先算一笔账。”',
      targetType: 'global',
      effects: {
        vitals: { resources: 18, morale: 14, panic: -12, trust: 10 },
        ruleDelta: { resourceScarcity: -16 },
      },
      cooldownTicks: 5,
    },
  ];

  const scenario: ScenarioTemplate = {
    id: scenarioId,
    title: parsed.detectedTitle,
    subtitle: `${input.sourceKind.toUpperCase()} · ${domainPack ? domainPack.subtitle : theme.toUpperCase()}`,
    tagline: premise.slice(0, 68),
    theme,
    difficulty: '高张力',
    durationLabel: `${sourceLabel} · 16刻`,
    coverAccent: domainPack?.badgeColor || factionColors[0],
    premise,
    initialHeadline: `【${sourceLabel}启幕】围绕「${coreTopic}」的分歧进入摊牌窗口，${npcs[0].name}与${npcs[1].name}各自落子`,
    weather:
      theme === 'frostpunk'
        ? 'snow'
        : theme === 'changan'
          ? 'lantern_dusk'
          : theme === 'coastal'
            ? 'overcast'
            : 'neon_drizzle',
    startHour: 9,
    maxTicks: 16,
    initialVitals: {
      order: 60,
      trust: 46,
      resources: 56,
      panic: 48,
      morale: 48,
    },
    initialRules: {
      informationTransparency: 38,
      resourceScarcity: 54,
      rumorVirality: 74,
      orderEnforcement: 54,
    },
    zones,
    roads: STANDARD_ROADS,
    factions,
    npcs,
    initialRumors: rumors,
    fateCards,
    playableRoles: buildPlayableRolesFromCast(scenarioId, parsed.detectedTitle, npcs),
    ontologySummary: `文档导入本体（${sourceLabel}）：提取 ${parsed.characters.length} 位原文人物并补齐 ${Math.max(
      0,
      npcs.length - parsed.characters.length
    )} 位盲区博弈方，共 ${npcs.length} 位自主智能体；${
      domainPack ? `已挂载【${domainPack.name}】硬账本与制度铁律。` : '未挂载领域规律包。'
    }`,
  };

  if (domainPack) {
    scenario.domainPackId = domainPack.id;
    scenario.initialLedger = cloneDomainLawPackLedger(domainPack.id);
    scenario.institutionalRules = [...domainPack.institutionalRules];
  }

  return scenario;
}

/**
 * WorldForge (MiroFish 2.0 + V4 Manuscript Ingestion & Domain Law Pack Forge)
 *
 * Accepts ANY news snippet, policy draft, novel manuscript, meeting brief, or crisis plan,
 * runs deterministic Logic & Continuity Auditing, mounts pluggable Domain Law Packs,
 * and synthesizes a live multi-agent 2D sandbox scenario.
 */
export class WorldForge {
  constructor(private readonly providerManager: ProviderManager) {}

  public async forge(req: ForgeRequest): Promise<ScenarioTemplate> {
    const theme: ThemeStyle = req.theme || 'corporate';
    const agentCount = Math.max(8, Math.min(14, req.agentCount || 12));
    const seedText = req.seedText.trim();
    const keywords = extractSeedKeywords(seedText);
    const coreTopic = keywords[0] || '核心争议';
    const secondTopic = keywords[1] || '秩序与利益';

    // Resolve pluggable Domain Law Pack (#6)
    const resolvedPackId: DomainLawPackId =
      req.domainPackId === 'none'
        ? 'none'
        : req.domainPackId ?? inferDomainLawPackId(seedText, theme);
    const domainPack = getDomainLawPack(resolvedPackId);

    // Try AI-assisted Ontology & Cast Synthesis first if Antigravity ACP / LLM is live
    let aiSpec: {
      title?: string;
      subtitle?: string;
      premise?: string;
      headline?: string;
      factions?: Array<{ name: string; ideology: string; agenda: string }>;
      npcs?: Array<{
        name: string;
        role: string;
        factionIdx: number;
        bio: string;
        secretAgenda: string;
        beliefStatement: string;
        stance: number;
      }>;
      rumors?: Array<{ title: string; content: string; truthfulness: number }>;
    } | null = null;

    if (this.providerManager.canUseExternalAi()) {
      const res = await this.providerManager.tryExternalGenerate({
        systemPrompt:
          '你是 Worldloom (升级版 MiroFish) 的世界本体锻造师。根据用户提供的种子文本，提炼高度真实、有冲突张力的多智能体沙盘设定，严格输出合法 JSON。',
        userPrompt: [
          `请将以下种子材料转化为可推演的群体沙盘设定：`,
          `"""${seedText.slice(0, 1800)}"""`,
          domainPack ? `已挂载领域规律包：【${domainPack.name}】— ${domainPack.summary}` : '',
          `要求生成严格 JSON：{`,
          `  "title": "10字以内中文场景名",`,
          `  "subtitle": "简短英文副标题",`,
          `  "premise": "80-120字背景冲突综述",`,
          `  "headline": "30字以内实时新闻头条",`,
          `  "factions": [恰好4个阵营，每项含 name, ideology, agenda],`,
          `  "npcs": [${agentCount}位鲜活人物，每项含 name, role, factionIdx(0-3), bio, secretAgenda, beliefStatement, stance(-90到90)],`,
          `  "rumors": [2条初始传闻，每项含 title, content, truthfulness(10-80)]`,
          `}`,
        ]
          .filter(Boolean)
          .join('\n'),
        jsonMode: true,
        maxTokens: 1600,
        timeoutMs: 35000,
      });

      if (res) {
        try {
          const s = res.text.indexOf('{');
          const e = res.text.lastIndexOf('}');
          if (s !== -1 && e > s) {
            aiSpec = JSON.parse(res.text.slice(s, e + 1));
          }
        } catch {
          aiSpec = null;
        }
      }
    }

    const title = req.title?.trim() || aiSpec?.title || `推演沙盘：${coreTopic}风暴`;
    const subtitle =
      aiSpec?.subtitle ||
      `CUSTOM WORLDLINE · ${domainPack ? domainPack.subtitle : theme.toUpperCase()}`;
    const premise =
      aiSpec?.premise ||
      `基于用户种子文本自动构建的群体推演世界：围绕「${coreTopic}」与「${secondTopic}」，各方阵营在信息不对称与利益冲突中展开实时博弈。原始脉络：${seedText.slice(0, 130)}${seedText.length > 130 ? '……' : ''}`;
    const initialHeadline = aiSpec?.headline || `【突发推演】围绕“${coreTopic}”的争议骤然升温，各方紧急表态`;

    const factionColors = ['#D4A359', '#E05A47', '#8B7FD6', '#4BA39B'];
    const defaultFactions: Faction[] = [
      {
        id: 'f0',
        name: `${coreTopic}主导方`,
        color: factionColors[0],
        ideology: '效率与既定方案推进',
        agenda: `确保关于“${coreTopic}”的核心方案平稳落地并维持秩序`,
        cohesion: 70,
        influence: 76,
      },
      {
        id: 'f1',
        name: '质疑与维权阵线',
        color: factionColors[1],
        ideology: '公平公开与底线抗争',
        agenda: `反对黑箱推进“${coreTopic}”，要求全面公开细节并保障受影响群体`,
        cohesion: 68,
        influence: 70,
      },
      {
        id: 'f2',
        name: '舆论与利益博弈圈',
        color: factionColors[2],
        ideology: '热点放大与筹码套利',
        agenda: `追踪“${coreTopic}”背后的隐秘内幕，借舆论起伏扩大自身影响`,
        cohesion: 54,
        influence: 66,
      },
      {
        id: 'f3',
        name: '务实中间与协调者',
        color: factionColors[3],
        ideology: '理性沟通与危机软着陆',
        agenda: `避免围绕“${coreTopic}”的冲突演变为不可逆撕裂，寻求折中共识`,
        cohesion: 62,
        influence: 62,
      },
    ];

    const factions: Faction[] =
      aiSpec?.factions && aiSpec.factions.length >= 3
        ? aiSpec.factions.slice(0, 4).map((f, idx) => ({
            id: `f${idx}`,
            name: f.name || defaultFactions[idx].name,
            color: factionColors[idx % factionColors.length],
            ideology: f.ideology || defaultFactions[idx].ideology,
            agenda: f.agenda || defaultFactions[idx].agenda,
            cohesion: 64 + (idx % 2) * 6,
            influence: 74 - idx * 3,
          }))
        : defaultFactions;

    const presetZones = THEME_ZONE_PRESETS[theme];
    const zones: WorldZone[] = presetZones.map((pz, idx) => ({
      id: `z${idx}`,
      name: pz.name,
      enName: pz.enName,
      kind: pz.kind,
      description: `围绕「${coreTopic}」展开互动与博弈的关键空间：${pz.name}。`,
      ...LAYOUT_SLOTS[idx],
      accentColor: pz.color,
      capacity: 8,
      tension: 48 + (idx % 3) * 10,
      rumorHeat: 44 + (idx % 4) * 12,
      landmarkIcon: pz.icon,
    }));

    const rumors: RumorEntity[] =
      aiSpec?.rumors && aiSpec.rumors.length > 0
        ? aiSpec.rumors.slice(0, 2).map((r, i) => ({
            id: `rum_custom_${i}`,
            title: r.title,
            content: r.content,
            originActorId: `cnpc_${(i * 3 + 2) % agentCount}`,
            originActorName:
              aiSpec?.npcs?.[(i * 3 + 2) % agentCount]?.name ||
              DEFAULT_NAMES[(i * 3 + 2) % DEFAULT_NAMES.length],
            createdAtTick: 0,
            truthfulness: r.truthfulness ?? 38,
            virality: 80 - i * 8,
            emotionalCharge: i === 0 ? 'fear' : 'scandal',
            carrierIds: [`cnpc_${i}`, `cnpc_${(i + 2) % agentCount}`, `cnpc_${(i + 4) % agentCount}`],
            believerIds: [`cnpc_${i}`, `cnpc_${(i + 2) % agentCount}`],
            mutationHistory: [],
          }))
        : [
            {
              id: 'rum_custom_0',
              title: `${coreTopic}未公开内幕`,
              content: `私下疯传关于“${coreTopic}”的真实方案比公开口径苛刻得多，核心利益相关者早已提前部署！`,
              originActorId: 'cnpc_5',
              originActorName: DEFAULT_NAMES[5],
              createdAtTick: 0,
              truthfulness: 42,
              virality: 82,
              emotionalCharge: 'fear',
              carrierIds: ['cnpc_2', 'cnpc_4', 'cnpc_5', 'cnpc_7'],
              believerIds: ['cnpc_2', 'cnpc_5', 'cnpc_7'],
              mutationHistory: [],
            },
            {
              id: 'rum_custom_1',
              title: `${secondTopic}关键妥协传闻`,
              content: `有人称幕后正在酝酿针对“${secondTopic}”的秘密补偿协议，但只覆盖少数核心派系。`,
              originActorId: 'cnpc_8',
              originActorName: DEFAULT_NAMES[8],
              createdAtTick: 0,
              truthfulness: 35,
              virality: 68,
              emotionalCharge: 'scandal',
              carrierIds: ['cnpc_0', 'cnpc_8', 'cnpc_9'],
              believerIds: ['cnpc_8'],
              mutationHistory: [],
            },
          ];

    const npcs = Array.from({ length: agentCount }, (_, i) => {
      const arch = ARCHETYPES[i % ARCHETYPES.length];
      const aiNpc = aiSpec?.npcs?.[i];
      const fIdx = Math.max(0, Math.min(factions.length - 1, aiNpc?.factionIdx ?? arch.factionIdx));
      const faction = factions[fIdx];
      const name = aiNpc?.name || DEFAULT_NAMES[i % DEFAULT_NAMES.length];
      const role = aiNpc?.role || `${faction.name}·${arch.role}`;
      const stance =
        aiNpc?.stance ?? (fIdx === 0 ? 64 : fIdx === 1 ? -72 : fIdx === 2 ? -25 : 10);

      const rels: Record<string, number> = {};
      for (let j = 0; j < agentCount; j++) {
        if (j === i) continue;
        const otherF = Math.max(
          0,
          Math.min(factions.length - 1, aiSpec?.npcs?.[j]?.factionIdx ?? ARCHETYPES[j % ARCHETYPES.length].factionIdx)
        );
        if (otherF === fIdx) rels[`cnpc_${j}`] = 44;
        else if ((fIdx === 0 && otherF === 1) || (fIdx === 1 && otherF === 0)) rels[`cnpc_${j}`] = -42;
      }

      return buildNpc(
        {
          id: `cnpc_${i}`,
          name,
          role,
          factionId: faction.id,
          archetype: arch.role,
          bio: aiNpc?.bio || `身处「${title}」风波中心的${role}，高度关注“${coreTopic}”走向。`,
          secretAgenda:
            aiNpc?.secretAgenda ||
            `表面顺应局势，实则试图在“${coreTopic}”博弈中为自己和${faction.name}争取最大筹码。`,
          avatarColor: faction.color,
          influence: i < 4 ? 8 : i < 8 ? 7 : 5,
          speakingStyle: arch.style,
          zoneId: zones[i % zones.length].id,
          traits: {
            openness: arch.o,
            conscientiousness: arch.c,
            extraversion: arch.e,
            agreeableness: arch.a,
            neuroticism: arch.n,
          },
          emotions: {
            fear: 34 + (i % 4) * 9,
            anger: fIdx === 1 ? 58 : 28 + (i % 3) * 8,
            hope: fIdx === 3 ? 62 : 44,
            trust: fIdx === 3 ? 56 : 36,
            stress: 46 + (i % 4) * 7,
          },
          beliefs: [
            {
              topic: coreTopic,
              statement:
                aiNpc?.beliefStatement ||
                (stance >= 0
                  ? `推进“${coreTopic}”势在必行，但必须稳住局面`
                  : `现有“${coreTopic}”方案损害了普通人的底线权益`),
              confidence: 76 + (i % 4) * 5,
              stance,
              source: '核心立场',
            },
          ],
          relationships: rels,
          knownRumorIds: rumors.filter((r) => r.carrierIds.includes(`cnpc_${i}`)).map((r) => r.id),
        },
        i
      );
    });

    const fateCards: FateCard[] = [
      {
        id: 'cf_leak',
        title: `匿名实锤引爆“${coreTopic}”`,
        subtitle: '内部核心文件截屏突然疯传全场',
        category: 'rumor',
        icon: 'flame',
        description: `一份直指“${coreTopic}”隐秘细节的匿名文档突然在公开渠道刷屏，群体信任骤降！`,
        flavorQuote: '“藏得越深，曝光时的冲击波就越猛烈。”',
        targetType: 'global',
        effects: {
          vitals: { panic: 18, trust: -16, order: -10 },
          rumor: {
            title: `${coreTopic}绝密备忘录外泄`,
            content: `匿名者晒出内部讨论纪要，暗示真正代价将全部转嫁给沉默的大多数！`,
            truthfulness: 48,
            virality: 92,
            emotionalCharge: 'scandal',
          },
        },
        cooldownTicks: 4,
      },
      {
        id: 'cf_transparent',
        title: '公开听证与账本透明化',
        subtitle: '各方代表同台质询，信息壁垒大幅下降',
        category: 'policy',
        icon: 'megaphone',
        description: `围绕“${coreTopic}”召开全公开听证会，坦诚回应质疑并给出补偿底线。`,
        flavorQuote: '“阳光是最好的消毒剂，也是拆解流言的唯一解药。”',
        targetType: 'global',
        effects: {
          vitals: { trust: 20, order: 12, panic: -16, morale: 14 },
          ruleDelta: { informationTransparency: 26, rumorVirality: -18 },
        },
        cooldownTicks: 5,
      },
      {
        id: 'cf_crackdown',
        title: '强力封控与禁言令',
        subtitle: '短暂稳住秩序，但地下怨气倍增',
        category: 'shock',
        icon: 'lock',
        description: '主导方宣布收紧讨论渠道并提高管控力度，表面安静下暗流翻涌。',
        flavorQuote: '“堵住嘴的那一刻，人们开始用脚投票。”',
        targetType: 'global',
        effects: {
          vitals: { order: 14, trust: -20, panic: 12, morale: -16 },
          ruleDelta: { orderEnforcement: 24, informationTransparency: -22 },
        },
        cooldownTicks: 5,
      },
      {
        id: 'cf_relief',
        title: '外部资源驰援与缓冲方案',
        subtitle: '意外利好缓解稀缺焦虑，重塑博弈空间',
        category: 'relief',
        icon: 'sparkles',
        description: '一笔意外的外部资源与折中方案落地，让濒临撕裂的各方看到共赢可能。',
        flavorQuote: '“蛋糕变大的那一瞬，争吵的声音轻了一半。”',
        targetType: 'global',
        effects: {
          vitals: { resources: 20, morale: 16, panic: -14, trust: 10 },
          ruleDelta: { resourceScarcity: -18 },
        },
        cooldownTicks: 5,
      },
    ];

    const scenarioId = `custom_${Date.now().toString(36)}`;
    const scenario: ScenarioTemplate = {
      id: scenarioId,
      title,
      subtitle,
      tagline: premise.slice(0, 62),
      theme,
      difficulty: '高张力',
      durationLabel: '自定义推演 · 24刻',
      coverAccent: domainPack?.badgeColor || factionColors[0],
      premise,
      initialHeadline,
      weather:
        theme === 'frostpunk'
          ? 'snow'
          : theme === 'changan'
            ? 'lantern_dusk'
            : theme === 'coastal'
              ? 'overcast'
              : 'neon_drizzle',
      startHour: 10,
      maxTicks: 24,
      initialVitals: {
        order: 62,
        trust: 46,
        resources: 58,
        panic: 46,
        morale: 48,
      },
      initialRules: {
        informationTransparency: 38,
        resourceScarcity: 52,
        rumorVirality: 74,
        orderEnforcement: 54,
      },
      zones,
      roads: STANDARD_ROADS,
      factions,
      npcs,
      initialRumors: rumors,
      fateCards,
      playableRoles: buildPlayableRolesFromCast(scenarioId, title, npcs),
      ontologySummary: `自定义本体：从种子文本提取出 ${factions.length} 大阵营、${npcs.length} 位自主智能体与 ${zones.length} 处空间区域，围绕「${coreTopic}」展开动态群体推演。${
        domainPack ? `已挂载【${domainPack.name}】硬账本与制度铁律。` : ''
      }`,
    };

    if (domainPack) {
      scenario.domainPackId = domainPack.id;
      scenario.initialLedger = cloneDomainLawPackLedger(domainPack.id);
      scenario.institutionalRules = [...domainPack.institutionalRules];
    }

    return scenario;
  }

  /**
   * Fast synchronous deterministic Logic & Continuity Audit (used for instant audit-only inspection).
   */
  public auditDocument(input: IngestDocumentRequest): ManuscriptAuditReport {
    const parsed = parseDocumentForAudit(input);
    return buildDeterministicAuditReport(input, parsed);
  }

  /**
   * #4 Reality & Manuscript Ingestion + Deterministic Logic Audit + #6 Domain Law Pack Forge
   *
   * Parses Chinese & English long documents (novel drafts, meeting briefs, crisis plans),
   * runs epistemic-leak, hard-resource, stakeholder-blindspot & motive-tension audits,
   * and forges a playable ScenarioTemplate with the chosen/recommended Domain Law Pack mounted.
   */
  public async auditAndIngestDocument(
    input: IngestDocumentRequest
  ): Promise<{ audit: ManuscriptAuditReport; scenario: ScenarioTemplate }> {
    const parsed = parseDocumentForAudit(input);
    const audit = buildDeterministicAuditReport(input, parsed);
    const scenario = buildScenarioFromParsedDocument(input, parsed, audit);
    return { audit, scenario };
  }
}

export async function forgeScenario(
  providerManager: ProviderManager,
  req: ForgeRequest
): Promise<ScenarioTemplate> {
  return new WorldForge(providerManager).forge(req);
}

export async function auditAndIngestDocument(
  input: IngestDocumentRequest
): Promise<{ audit: ManuscriptAuditReport; scenario: ScenarioTemplate }> {
  const parsed = parseDocumentForAudit(input);
  const audit = buildDeterministicAuditReport(input, parsed);
  const scenario = buildScenarioFromParsedDocument(input, parsed, audit);
  return { audit, scenario };
}
