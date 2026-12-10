import type {
  FateCard,
  Faction,
  RoadSegment,
  RumorEntity,
  ScenarioTemplate,
  ThemeStyle,
  WorldZone,
} from '@worldloom/shared';
import type { ProviderManager } from '../llm/providerManager.js';
import { buildNpc } from './scenarioBuilder.js';

export interface ForgeRequest {
  title?: string;
  seedText: string;
  theme?: ThemeStyle;
  agentCount?: number;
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

function extractSeedKeywords(seedText: string): string[] {
  // 1. Prioritize explicitly quoted names/titles like 「赫利俄斯站」 or 《...》
  const quoted = [...seedText.matchAll(/[「《“"]([\u4e00-\u9fffA-Za-z0-9-]{2,10})[」》”"]/g)].map((m) => m[1]);

  // 2. High-signal domain keywords / conflict nouns in Chinese text
  const domainPatterns =
    /(保研名额|人工智能学院|绩点保研|火星殖民地|脉冲信号|太阳风暴|古镇申遗|网红改造|裁员名单|期权归属|供氧系统|粮价风波|水污染|公投方案|拆迁方案|科研竞赛|企业实战|匿名答辩|外星微生物|古建保护|文旅资本|黑市交易)/g;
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
    if (clean.length < 2 || clean.length > 8) return;
    freq.set(clean, (freq.get(clean) || 0) + bonus);
  };

  for (const q of quoted) addScore(q, 5);
  for (const d of domainHits) addScore(d, 4);
  for (const seg of segments) {
    if (seg.length <= 5) {
      addScore(seg, 2);
    } else {
      addScore(seg.slice(0, 4), 1);
      addScore(seg.slice(-4), 1);
    }
  }

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k)
    .slice(0, 10);
}

/**
 * WorldForge (MiroFish 2.0 Custom Seed -> Ontology -> Graph -> 2D Sandbox Generator)
 *
 * Accepts ANY news snippet, policy draft, story outline, or "What If" premise,
 * extracts structured ontology + factions + realistic NPCs + spatial world,
 * powered by Antigravity ACP / LLM when available and seamless local NLP synthesis otherwise.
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
          `要求生成严格 JSON：{`,
          `  "title": "10字以内中文场景名",`,
          `  "subtitle": "简短英文副标题",`,
          `  "premise": "80-120字背景冲突综述",`,
          `  "headline": "30字以内实时新闻头条",`,
          `  "factions": [恰好4个阵营，每项含 name, ideology, agenda],`,
          `  "npcs": [${agentCount}位鲜活人物，每项含 name, role, factionIdx(0-3), bio, secretAgenda, beliefStatement, stance(-90到90)],`,
          `  "rumors": [2条初始传闻，每项含 title, content, truthfulness(10-80)]`,
          `}`,
        ].join('\n'),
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
    const subtitle = aiSpec?.subtitle || `CUSTOM WORLDLINE · ${theme.toUpperCase()}`;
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
            originActorName: aiSpec?.npcs?.[(i * 3 + 2) % agentCount]?.name || DEFAULT_NAMES[(i * 3 + 2) % DEFAULT_NAMES.length],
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
        const otherF = Math.max(0, Math.min(factions.length - 1, aiSpec?.npcs?.[j]?.factionIdx ?? ARCHETYPES[j % ARCHETYPES.length].factionIdx));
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

    return {
      id: `custom_${Date.now().toString(36)}`,
      title,
      subtitle,
      tagline: premise.slice(0, 62),
      theme,
      difficulty: '高张力',
      durationLabel: '自定义推演 · 24刻',
      coverAccent: factionColors[0],
      premise,
      initialHeadline,
      weather: theme === 'frostpunk' ? 'snow' : theme === 'changan' ? 'lantern_dusk' : theme === 'coastal' ? 'overcast' : 'neon_drizzle',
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
      ontologySummary: `自定义本体：从种子文本提取出 ${factions.length} 大阵营、${npcs.length} 位自主智能体与 ${zones.length} 处空间区域，围绕「${coreTopic}」展开动态群体推演。`,
    };
  }
}
