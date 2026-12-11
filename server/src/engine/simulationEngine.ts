import {
  buildRashomonRevealTimeline,
  cloneDomainLawPackLedger,
  getDomainLawPack,
  getPlayerCurrentZoneId,
  type CheckpointForkPayload,
  type ClueItem,
  type CognitionMode,
  type ConfrontationScene,
  type CrisisDilemma,
  type DomainLawPackId,
  type DominantMood,
  type EpistemicIntelEntry,
  type EvidenceConfrontationResponse,
  type FateBudgetState,
  type GroupDialogueEntry,
  type HotSeatPlayer,
  type InterventionPayload,
  type PlayMode,
  type PlayableRoleOption,
  type PlayerPersona,
  type RashomonRevealItem,
  type ScenarioTemplate,
  type SimulationReport,
  type TurnBeat,
  type TurnBeatChange,
  type UnlockedEndingRecord,
  type Vec2,
  type WorldEvent,
  type WorldState,
  type WorldlineBranchMeta,
  type WorldlineDiffReport,
} from '@worldloom/shared';
import { LocalTemporalGraphRAG } from '../graph/graphRag.js';
import type { ProviderManager } from '../llm/providerManager.js';
import { SCENARIO_DILEMMAS, getCluesForScenario, pickNextDilemma } from '../scenarios/dilemmas.js';
import { getScenarioById } from '../scenarios/index.js';
import { SCENARIO_PLAYER_ROLES, hydrateCharacterDepth } from '../scenarios/characterDepth.js';
import {
  ENDING_CATALOG,
  buildMissionsForScenario,
  evaluateMissionProgress,
  evaluateWorldEnding,
} from '../scenarios/endings.js';
import { WorldStore } from '../storage/store.js';
import { sanitizeEventTitleForSpeech } from './causalPlotEngine.js';
import { CognitiveCore, formatClockLabel, type ThoughtStreamCallback } from './cognitiveCore.js';
import { trackPlayerPromiseAndDetectHypocrisy } from './promiseTracker.js';
import { SpatialEngine } from './spatialEngine.js';

const DEFAULT_ROLES_BY_SCENARIO: Record<string, PlayableRoleOption[]> = {
  ming_silk_reform: [
    {
      id: 'role_ming_huzongxian',
      mode: 'role',
      npcId: 'npc_huzongxian',
      roleName: '胡宗宪',
      title: '浙直总督兼浙江巡抚 · 夹缝柱石',
      oneLiner: '前线抗倭欠饷如山，京城严党与织造局又逼着改稻为桑——既不能毁堤逼民，又不能断了军饷。',
      goalSummary: '截住毁堤毒计、借邻省平价粮稳住浙西，以粮换桑保东南不乱',
      accentColor: '#C87D55',
    },
    {
      id: 'role_ming_hairui',
      mode: 'role',
      npcId: 'npc_hairui',
      roleName: '海瑞',
      title: '淳安县知县 · 正七品铁骨',
      oneLiner: '一介七品知县直面布政使、按察使与织造太监：手握《大明律》，宁丢乌纱绝不许淹田兼并。',
      goalSummary: '查实毁堤与沈家分润暗账，借清流与密疏撬动浙江贪腐大局',
      accentColor: '#4BA39B',
    },
    {
      id: 'role_ming_god',
      mode: 'god',
      roleName: '历史导演',
      title: '上帝视角 · 执掌嘉靖四十年',
      oneLiner: '俯瞰内廷司礼监、严党藩臬、抗倭督抚与淳安百姓的硬账本博弈，亲手验证历史反事实。',
      goalSummary: '拨动丝绸、余粮、军饷与圣意警觉，推演截然不同的大明东南终局',
      accentColor: '#D4A359',
    },
  ],
  chibi_eve: [
    {
      id: 'role_chibi_zhouyu',
      mode: 'role',
      npcId: 'npc_zhouyu',
      roleName: '周瑜',
      title: '江东大都督 · 奇谋统帅',
      oneLiner: '三万水军迎战北岸大军，你一手握着苦肉计与反间局，一手防着身旁的卧龙。',
      goalSummary: '稳住江东战意、识破曹营细作，借东南风一战烧穿赤壁',
      accentColor: '#D15B47',
    },
    {
      id: 'role_chibi_zhugeliang',
      mode: 'role',
      npcId: 'npc_zhugeliang',
      roleName: '诸葛亮',
      title: '过江军师 · 卧龙先生',
      oneLiner: '孤身渡江舌战群儒，在江东刀锋与猜忌间替刘备借来改写三国的一把火。',
      goalSummary: '促成孙刘同盟、化解周瑜杀心，静待东风破曹',
      accentColor: '#4BA39B',
    },
    {
      id: 'role_chibi_god',
      mode: 'god',
      roleName: '历史导演',
      title: '上帝视角 · 改写建安十三年',
      oneLiner: '自由拨动天时风向与人心暗流，亲眼见证火烧连营还是群臣降曹。',
      goalSummary: '操控赤壁三日全局，探索多元三国平行结局',
      accentColor: '#D4A359',
    },
  ],
  changan_grain: [
    {
      id: 'role_changan_magistrate',
      mode: 'role',
      npcId: 'npc_magistrate',
      roleName: '裴清晏',
      title: '京兆府尹 · 执印稳市',
      oneLiner: '常平仓虎符就在案头，你故意按兵不动半日，正等囤粮巨贾把银子全押进去。',
      goalSummary: '击穿奸商囤米局、揪出太仓硕鼠，稳住长安一百零八坊',
      accentColor: '#C87D55',
    },
    {
      id: 'role_changan_merchant',
      mode: 'role',
      npcId: 'npc_good_merchant',
      roleName: '林素衣',
      title: '青禾粮庄掌柜 · 商道良心',
      oneLiner: '全西市同行都在翻倍抬价，唯有你死守平价木牌——存粮只够撑两日。',
      goalSummary: '借丝路胡商麦车破局，在奸商围剿下守住百年良心招牌',
      accentColor: '#4BA39B',
    },
    {
      id: 'role_changan_god',
      mode: 'god',
      roleName: '幕后导演',
      title: '上帝视角 · 执掌长安西市',
      oneLiner: '俯瞰茶肆说书、官仓密账与百工坊怒火，随时落子扭转盛唐米价风波。',
      goalSummary: '自由导演三日长安粮荒，解锁盛唐良政或市井动荡结局',
      accentColor: '#D4A359',
    },
  ],
  layoff_eve: [
    {
      id: 'role_layoff_techlead',
      mode: 'role',
      npcId: 'npc_tech_lead',
      roleName: '陆燃',
      title: '首席架构师 · 手握集群密钥',
      oneLiner: '离期权归属只剩十一天，裁员名单却把你标红——手里的核心集群是你唯一的筹码。',
      goalSummary: '守住核心研发兄弟与期权尊严，倒逼总裁办回到谈判桌',
      accentColor: '#4BA39B',
    },
    {
      id: 'role_layoff_hrbp',
      mode: 'role',
      npcId: 'npc_hrbp',
      roleName: '苏婉',
      title: '高级 HRBP · 玻璃房守秘人',
      oneLiner: '抽屉里压着老板的密谈名单，名字里还有刚请你喝喜酒的老同事。',
      goalSummary: '在老板考核与同事良心间周旋，为全员撬出体面的透明补偿',
      accentColor: '#E05A47',
    },
    {
      id: 'role_layoff_god',
      mode: 'god',
      roleName: '幕后导演',
      title: '上帝视角 · 操控星云 36 小时',
      oneLiner: '偷听高管与程序员的真实算盘，随手丢出热搜爆文或高管降薪牌改写职场终局。',
      goalSummary: '导演独角兽裁员前夜，验证体面软着陆还是全线暴雷',
      accentColor: '#D4A359',
    },
  ],
  frost_ring: [
    {
      id: 'role_frost_doctor',
      mode: 'role',
      npcId: 'npc_doctor',
      roleName: '白芷',
      title: '穹顶首席医师 · 人道底线',
      oneLiner: '医疗站孩子的血氧每小时都在掉，而总督把最后的新滤芯死锁在 C 区铁门后。',
      goalSummary: '撬开 C 区救命滤芯、拉住暴躁矿工，一个不落熬到破冰车队',
      accentColor: '#4BA39B',
    },
    {
      id: 'role_frost_miner',
      mode: 'role',
      npcId: 'npc_miner_boss',
      roleName: '雷震',
      title: '反应堆工团领袖 · 炉膛硬汉',
      oneLiner: '在六十度炉膛边铲霜十二年，透过 C 区门缝瞥见成箱罐头的那刻火气彻底冲顶。',
      goalSummary: '讨回公平与透明账本，同时别让冲动砸毁全舱供氧主阀',
      accentColor: '#E07A5F',
    },
    {
      id: 'role_frost_god',
      mode: 'god',
      roleName: '极夜导演',
      title: '上帝视角 · 执掌霜环七号',
      oneLiner: '掌控极夜暴雪、广播电波与配给规则，考验零下七十度下的人性底线。',
      goalSummary: '自由编排 72 小时极夜求生，见证共识破冰还是铁腕军管',
      accentColor: '#5B9BD5',
    },
  ],
  echo_valley: [
    {
      id: 'role_echo_journalist',
      mode: 'role',
      npcId: 'npc_journalist',
      roleName: '林知微',
      title: '《回声日报》主笔 · 真相猎手',
      oneLiner: '排污录音有 AI 剪辑断层，可财团环评也藏了鬼——同时拆穿两边意味着两头挨骂。',
      goalSummary: '集齐双面实锤真相，把撕裂的海港公投拉回理性轨道',
      accentColor: '#8B7FD6',
    },
    {
      id: 'role_echo_mayor',
      mode: 'role',
      npcId: 'npc_mayor',
      roleName: '温明哲',
      title: '回声谷镇长 · 夹缝调停者',
      oneLiner: '老港在衰老、财政见底，而乡亲骂你拿回扣——你必须用三成渔民基金赢回信任。',
      goalSummary: '化解渔民与财团对立，促成小镇发展与海湾生态双赢',
      accentColor: '#5B9BD5',
    },
    {
      id: 'role_echo_god',
      mode: 'god',
      roleName: '幕后导演',
      title: '上帝视角 · 操控公投舆论战',
      oneLiner: '把玩真相与谣言流向，亲眼观察一座海港小镇如何在 48 小时内分裂或和解。',
      goalSummary: '导演回声谷选前风暴，解锁真相核查或后真相狂潮结局',
      accentColor: '#D4A359',
    },
  ],
};

export function buildDefaultRolesForScenario(
  scenario: Pick<ScenarioTemplate, 'id' | 'title' | 'npcs' | 'playableRoles'>
): PlayableRoleOption[] {
  if (scenario.playableRoles && scenario.playableRoles.length > 0) {
    return deepClone(scenario.playableRoles);
  }
  const preset = DEFAULT_ROLES_BY_SCENARIO[scenario.id];
  if (preset) {
    return deepClone(preset);
  }
  const roles: PlayableRoleOption[] = [];
  const leadA = scenario.npcs[0];
  const leadB = scenario.npcs[1];
  if (leadA) {
    roles.push({
      id: `role_${scenario.id}_${leadA.id}`,
      mode: 'role',
      npcId: leadA.id,
      roleName: leadA.name,
      title: leadA.role,
      oneLiner: leadA.bio.slice(0, 56),
      goalSummary: leadA.secretAgenda.slice(0, 38),
      accentColor: leadA.avatarColor || '#D4A359',
    });
  }
  if (leadB) {
    roles.push({
      id: `role_${scenario.id}_${leadB.id}`,
      mode: 'role',
      npcId: leadB.id,
      roleName: leadB.name,
      title: leadB.role,
      oneLiner: leadB.bio.slice(0, 56),
      goalSummary: leadB.secretAgenda.slice(0, 38),
      accentColor: leadB.avatarColor || '#4BA39B',
    });
  }
  roles.push({
    id: `role_${scenario.id}_god`,
    mode: 'god',
    roleName: '幕后导演',
    title: `上帝视角 · 执掌《${scenario.title.slice(0, 12)}》`,
    oneLiner: '跳出单一身份，偷听全员心声、打出剧情牌，亲手把故事推向截然不同的终局。',
    goalSummary: '自由编排全局风波，探索平行世界线的多重结局',
    accentColor: '#C94A4A',
  });
  return roles;
}

function buildPersonaFromRole(role: PlayableRoleOption): PlayerPersona {
  return {
    mode: role.mode,
    roleId: role.id,
    npcId: role.npcId,
    roleName: role.roleName,
    title: role.title,
    goalSummary: role.goalSummary,
  };
}

function resolveDefaultDomainPackId(
  scenarioId: string,
  explicitPackId?: DomainLawPackId
): DomainLawPackId | undefined {
  if (explicitPackId !== undefined) return explicitPackId;
  if (scenarioId === 'layoff_eve') return 'corporate_runway_labor';
  if (scenarioId === 'celebrity_scandal') return 'pr_virality_optics';
  if (scenarioId === 'ming_silk_reform') return 'ming_fiscal_court';
  return undefined;
}

function trimCleanBeatText(raw: string, maxLen = 44): string {
  const cleaned = sanitizeEventTitleForSpeech(raw)
    .replace(/[“”"「」【】]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned
    .slice(0, maxLen - 1)
    .replace(/[\s+＋/·、，,；;：:—\-]+$/, '')
    .trim();
  return `${sliced || cleaned.slice(0, maxLen - 1)}…`;
}

const MOOD_SHIFT_PHRASE: Record<DominantMood, string> = {
  panicked: '彻底慌了神',
  angry: '动了真怒',
  scheming: '暗起算计',
  hopeful: '重燃一线希望',
  determined: '铁了心硬刚到底',
  anxious: '愈发坐立难安',
  calm: '强自镇定下来',
};

function safeClamp(v: number, min: number, max: number, fallback = min): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function deepClone<T>(obj: T): T {
  return structuredClone(obj);
}

const BRANCH_GREEK = ['α', 'β', 'γ', 'δ', 'ε', 'ζ', 'η', 'θ'];

interface ManagedWorld {
  active: WorldState;
  /** Full frozen/live snapshots for every branch in this world */
  branchSnapshots: Map<string, WorldState>;
  timer: ReturnType<typeof setTimeout> | null;
  tickInProgress: boolean;
}

export interface SimulationCallbacks {
  onWorldUpdate: (world: WorldState, kind: 'world_state' | 'tick_delta') => void;
  onThoughtStream: ThoughtStreamCallback;
  onNotification: (
    worldId: string,
    payload: { level: 'info' | 'warn' | 'crisis' | 'success'; title: string; message: string }
  ) => void;
  onDilemmaTriggered?: (worldId: string, dilemma: CrisisDilemma) => void;
  onConfrontationEvent?: (worldId: string, scene: ConfrontationScene) => void;
  onEndingUnlocked?: (worldId: string, record: UnlockedEndingRecord) => void;
}

/**
 * SimulationEngine
 *
 * Runs an in-process deterministic state machine with real-time WebSocket frame streaming,
 * live player/god interventions, branching Crisis Dilemmas, Mission Objectives,
 * Fate Points tactical budgeting, Clue & Evidence Confrontations, Multi-Ending Codex,
 * and Multiverse Worldline branching.
 */
export class SimulationEngine {
  private worlds = new Map<string, ManagedWorld>();
  private readonly core: CognitiveCore;
  private readonly store: WorldStore;

  constructor(
    private readonly providerManager: ProviderManager,
    private readonly callbacks: SimulationCallbacks,
    options?: { storeDir?: string }
  ) {
    this.core = new CognitiveCore(providerManager);
    this.store = new WorldStore(options?.storeDir);
  }

  public createWorldFromScenario(scenario: ScenarioTemplate): WorldState {
    const worldId = `w_${scenario.id}_${Date.now().toString(36)}`;
    const branchId = 'branch_alpha';
    const clockLabel = scenario.clockLabels?.[0] || formatClockLabel(1, scenario.startHour);

    const clonedZones = deepClone(scenario.zones);
    const clonedNpcs = deepClone(scenario.npcs);
    const clonedRumors = deepClone(scenario.initialRumors);
    const clonedFactions = deepClone(scenario.factions);
    const clonedFateCards = deepClone(scenario.fateCards).map((c) => ({
      ...c,
      fateCost: c.fateCost ?? 2,
    }));

    const startZone = clonedZones[0];
    const initialEvents: WorldEvent[] = [
      {
        id: `ev_init_${worldId}`,
        tick: 0,
        clockLabel,
        kind: 'milestone',
        title: `推演启幕：${scenario.title}`,
        description: scenario.premise,
        zoneId: startZone?.id,
        actorIds: clonedNpcs.slice(0, 3).map((n) => n.id),
        impact: {},
        severity: 'high',
      },
    ];

    const graph = LocalTemporalGraphRAG.buildInitialGraph(
      {
        factions: clonedFactions,
        zones: clonedZones,
        npcs: clonedNpcs,
        rumors: clonedRumors,
        events: initialEvents,
      },
      scenario.ontologySummary
    );

    const branchMeta: WorldlineBranchMeta = {
      id: branchId,
      label: '世界线 α · 原点',
      parentBranchId: null,
      forkTick: 0,
      forkReason: '初始世界线',
      createdAt: new Date().toISOString(),
      currentTick: 0,
      headline: scenario.initialHeadline,
      vitals: deepClone(scenario.initialVitals),
    };

    const defaultFateBudget: FateBudgetState = {
      points: 8,
      maxPoints: 12,
      regenPerTick: 1,
      unlimitedSandbox: false,
      cardCostDefault: 2,
      whisperCost: 1,
      customEventCost: 2,
    };

    const rawMissions = buildMissionsForScenario(scenario.id);
    const playableRoles = buildDefaultRolesForScenario(scenario);
    const defaultGodRole = playableRoles.find((r) => r.mode === 'god') || playableRoles[0];
    const initialPersona: PlayerPersona | null = defaultGodRole ? buildPersonaFromRole(defaultGodRole) : null;

    const resolvedDomainPackId = resolveDefaultDomainPackId(scenario.id, scenario.domainPackId);
    const domainPack = getDomainLawPack(resolvedDomainPackId);
    const hydratedLedger =
      scenario.initialLedger && scenario.initialLedger.length > 0
        ? deepClone(scenario.initialLedger)
        : domainPack
          ? cloneDomainLawPackLedger(domainPack.id)
          : undefined;
    const hydratedRules =
      scenario.institutionalRules && scenario.institutionalRules.length > 0
        ? [...scenario.institutionalRules]
        : domainPack
          ? [...domainPack.institutionalRules]
          : undefined;

    const world: WorldState = {
      worldId,
      scenarioId: scenario.id,
      title: scenario.title,
      subtitle: scenario.subtitle,
      theme: scenario.theme,
      status: 'paused',
      playMode: 'god',
      cognitionMode: this.providerManager.getCognitionMode(),
      speedMs: 2200,
      activeBranchId: branchId,
      branches: [branchMeta],
      environment: {
        tick: 0,
        maxTicks: scenario.maxTicks,
        clockLabel,
        clockLabels: scenario.clockLabels ? [...scenario.clockLabels] : undefined,
        hoursPerTick: scenario.hoursPerTick,
        hourOfDay: scenario.startHour,
        day: 1,
        weather: scenario.weather,
        rules: deepClone(scenario.initialRules),
        vitals: deepClone(scenario.initialVitals),
        headline: scenario.initialHeadline,
        activeCrisisTags: [],
      },
      zones: clonedZones,
      roads: deepClone(scenario.roads),
      factions: clonedFactions,
      npcs: clonedNpcs,
      player: {
        name: scenario.playerRoleName || '亲历者',
        role: scenario.playerRoleName || '局中人',
        zoneId: startZone?.id || 'plaza',
        position: {
          x: (startZone?.x ?? 420) + (startZone?.width ?? 160) * 0.5,
          y: (startZone?.y ?? 260) + (startZone?.height ?? 110) * 0.65,
        },
        targetPosition: {
          x: (startZone?.x ?? 420) + (startZone?.width ?? 160) * 0.5,
          y: (startZone?.y ?? 260) + (startZone?.height ?? 110) * 0.65,
        },
        credibility: 66,
      },
      rumors: clonedRumors,
      posts: [],
      events: initialEvents,
      pulses: [],
      graph,
      fateCards: clonedFateCards,
      vitalsHistory: [
        {
          tick: 0,
          clockLabel,
          order: scenario.initialVitals.order,
          trust: scenario.initialVitals.trust,
          resources: scenario.initialVitals.resources,
          panic: scenario.initialVitals.panic,
          morale: scenario.initialVitals.morale,
          activeRumors: clonedRumors.length,
        },
      ],
      aiStats: {
        system1Ticks: 0,
        system2Calls: 0,
        acpCalls: 0,
        avgLatencyMs: 0,
        activeProviderLabel: this.providerManager.getEffectiveEngineLabel(),
      },
      availableMissions: rawMissions,
      activeMission: rawMissions[0],
      fateBudget: defaultFateBudget,
      activeDilemma: null,
      resolvedDilemmas: [],
      pendingRipples: [],
      clues: [],
      confrontations: [],
      ending: null,
      unlockedEndingIds: [],
      contradictionsDetected: 0,
      latestTurnBeat: null,
      turnBeats: [],
      playableRoles,
      playerPersona: initialPersona,
      groupDialogues: [],
      narrativeFlags: [],
      scenarioLedger: hydratedLedger,
      institutionalRules: hydratedRules,
      domainPackId: resolvedDomainPackId,
      fogOfWarEnabled: false,
      fogRevealed: false,
      epistemicIntelLog: [],
      playerPromises: [],
      hypocrisyExposures: [],
      povTimeline: initialPersona
        ? [
            {
              fromTick: 0,
              roleName: initialPersona.roleName,
              npcId: initialPersona.npcId,
              title: initialPersona.title,
            },
          ]
        : [],
      hotSeatPlayers: [],
      hotSeatPrivacyCurtain: false,
    };

    // Hydrate rich 60-character depth (personalStory, vulnerability, named bonds) & mission progress
    hydrateCharacterDepth(world);
    this.refreshMissionProgress(world);
    SpatialEngine.updateNpcSpatialPositions(world, true);

    const branchSnapshots = new Map<string, WorldState>();
    branchSnapshots.set(branchId, deepClone(world));

    this.worlds.set(worldId, {
      active: world,
      branchSnapshots,
      timer: null,
      tickInProgress: false,
    });

    this.store.saveWorld(world);
    return world;
  }

  /**
   * Creates a live playable world forked directly from a featured real-LLM replay checkpoint
   * (any act 0..maxTicks-1), preserving role persona, hard ledger values, vitals, narrative flags,
   * POV timeline, and mission alignment so players can take over history in one click.
   */
  public createWorldFromCheckpoint(payload: CheckpointForkPayload): WorldState {
    if (!payload || !payload.scenarioId) {
      throw new Error('缺少剧本 ID，无法从高光战报节点接管世界线。');
    }
    const scenario = getScenarioById(payload.scenarioId);
    if (!scenario) {
      throw new Error(`未找到剧本「${payload.scenarioId}」，无法从高光战报接管世界线。`);
    }

    const world = this.createWorldFromScenario(scenario);
    const managed = this.worlds.get(world.worldId)!;

    // 1. Clamp tick into 0..maxTicks-1 and compute matching in-world clockLabel
    const maxTakeoverTick = Math.max(0, world.environment.maxTicks - 1);
    const rawTick = typeof payload.tick === 'number' && Number.isFinite(payload.tick) ? Math.floor(payload.tick) : 0;
    const targetTick = safeClamp(rawTick, 0, maxTakeoverTick, 0);
    world.environment.tick = targetTick;

    const stepHours = world.environment.hoursPerTick ?? 1.5;
    const totalHours = scenario.startHour + targetTick * stepHours;
    world.environment.day = 1 + Math.floor(totalHours / 24);
    world.environment.hourOfDay = ((totalHours % 24) + 24) % 24;
    world.environment.clockLabel =
      world.environment.clockLabels?.[targetTick] ||
      formatClockLabel(world.environment.day, world.environment.hourOfDay);

    // 2. Select requested playable role, hydrate playerPersona, povTimeline & auto-bind role mission
    const roles = world.playableRoles || [];
    const chosenRole =
      (payload.roleId
        ? roles.find((r) => r.id === payload.roleId || r.npcId === payload.roleId)
        : undefined) ||
      roles.find((r) => r.mode === 'role') ||
      roles[0];

    world.playMode = 'player';
    if (chosenRole) {
      const persona = buildPersonaFromRole(chosenRole);
      world.playerPersona = persona;
      if (persona.mode === 'role') {
        world.player.name = persona.roleName;
        world.player.role = persona.title;
        if (persona.npcId) {
          const roleNpc = world.npcs.find((n) => n.id === persona.npcId);
          if (roleNpc) {
            roleNpc.currentActivity = '由你亲自掌控行动';
            SpatialEngine.movePlayer(world, undefined, roleNpc.zoneId);
          }
          // Auto-bind role-aligned objective mission (mirroring updateSettings)
          if (world.scenarioId === 'ming_silk_reform' && world.availableMissions) {
            const roleMissionMap: Record<string, string> = {
              npc_huzongxian: 'mis_ming_grain_for_silk',
              npc_hairui: 'mis_ming_clean_law',
              npc_yangjinshui: 'mis_ming_eunuch_silk_grace',
            };
            const targetMissionId = roleMissionMap[persona.npcId];
            const matchedMission = targetMissionId
              ? world.availableMissions.find((m) => m.id === targetMissionId)
              : undefined;
            if (matchedMission) {
              world.activeMission = deepClone(matchedMission);
            }
          }
        }
      } else {
        world.player.name = SCENARIO_PLAYER_ROLES[world.scenarioId] || persona.roleName;
        world.player.role = persona.title;
      }
      world.povTimeline = [
        {
          fromTick: targetTick,
          roleName: persona.roleName,
          npcId: persona.npcId,
          title: persona.title,
        },
      ];
    }

    // 3. Mark strictly earlier scheduled dilemmas as already settled in the prior replay timeline
    //    so taking over at Act 5 proceeds cleanly to Act 5/8 dilemmas instead of replaying Act 2!
    if (targetTick > 0) {
      const priorDilemmas = SCENARIO_DILEMMAS.filter(
        (d) => d.scenarioId === scenario.id && d.minTick < targetTick
      );
      if (priorDilemmas.length > 0) {
        world.resolvedDilemmas = priorDilemmas.map((d) => ({
          dilemmaId: d.id,
          title: d.title,
          choiceId: 'checkpoint_prior',
          choiceLabel: '高光战报前情既定',
          tick: d.minTick,
          outcomeSummary: `接管前原世界线已于第 ${d.minTick} 幕落定此抉择`,
        }));
      }
    }

    // 4. Apply checkpoint vitals, hard ledger values, narrativeFlags & headline
    if (payload.vitals) {
      const v = world.environment.vitals;
      if (typeof payload.vitals.order === 'number' && Number.isFinite(payload.vitals.order)) {
        v.order = safeClamp(payload.vitals.order, 0, 100, v.order);
      }
      if (typeof payload.vitals.trust === 'number' && Number.isFinite(payload.vitals.trust)) {
        v.trust = safeClamp(payload.vitals.trust, 0, 100, v.trust);
      }
      if (typeof payload.vitals.resources === 'number' && Number.isFinite(payload.vitals.resources)) {
        v.resources = safeClamp(payload.vitals.resources, 0, 100, v.resources);
      }
      if (typeof payload.vitals.panic === 'number' && Number.isFinite(payload.vitals.panic)) {
        v.panic = safeClamp(payload.vitals.panic, 0, 100, v.panic);
      }
      if (typeof payload.vitals.morale === 'number' && Number.isFinite(payload.vitals.morale)) {
        v.morale = safeClamp(payload.vitals.morale, 0, 100, v.morale);
      }
    }

    if (payload.ledgerValues && world.scenarioLedger && world.scenarioLedger.length > 0) {
      for (const item of world.scenarioLedger) {
        const nextVal = payload.ledgerValues[item.id];
        if (typeof nextVal === 'number' && Number.isFinite(nextVal)) {
          const min = item.min ?? 0;
          const max = item.max ?? 100;
          item.value = Math.round(safeClamp(nextVal, min, max, item.value));
          this.refreshLedgerTone(item);
        }
      }
    }

    if (Array.isArray(payload.narrativeFlags) && payload.narrativeFlags.length > 0) {
      const flagSet = new Set<string>(world.narrativeFlags || []);
      for (const flag of payload.narrativeFlags) {
        if (typeof flag === 'string' && flag.trim()) {
          flagSet.add(flag.trim());
        }
      }
      world.narrativeFlags = Array.from(flagSet);
    }

    if (payload.headline && payload.headline.trim()) {
      world.environment.headline = payload.headline.trim();
    }

    // 5. Seed clean vitalsHistory point, opening TurnBeat, milestone event & active branch label
    const vNow = world.environment.vitals;
    const ckptHistoryPoint = {
      tick: targetTick,
      clockLabel: world.environment.clockLabel,
      order: Math.round(vNow.order),
      trust: Math.round(vNow.trust),
      resources: Math.round(vNow.resources),
      panic: Math.round(vNow.panic),
      morale: Math.round(vNow.morale),
      activeRumors: world.rumors.length,
    };
    if (targetTick === 0) {
      world.vitalsHistory = [ckptHistoryPoint];
    } else {
      world.vitalsHistory.push(ckptHistoryPoint);
    }

    const roleLabel = world.playerPersona?.roleName || world.player.name;
    const sourceTitle = payload.sourceReplayTitle?.trim();
    const takeoverHeadline =
      payload.headline?.trim() || `从高光战报第 ${targetTick} 幕接管世界线`;
    const activeZoneName = SpatialEngine.findZoneById(world, world.player.zoneId)?.name;

    const openingBeat: TurnBeat = {
      tick: targetTick,
      clockLabel: world.environment.clockLabel,
      actTitle: `第 ${targetTick} 幕 · 接管世界线`,
      headline: trimCleanBeatText(takeoverHeadline, 48),
      bridgeFromPrevAct: sourceTitle
        ? `承接实测战报《${trimCleanBeatText(sourceTitle, 22)}》前情 → 你以「${roleLabel}」身份在第 ${targetTick} 幕亲自接管世界线`
        : `你以「${roleLabel}」身份在第 ${targetTick} 幕切入现场，准备亲手改写接下来的局势`,
      changes: [
        {
          tag: '抉择',
          actorName: roleLabel,
          zoneName: activeZoneName,
          summary: trimCleanBeatText(
            `从高光战报第 ${targetTick} 幕接管现场，账本与危机态势已同步就位`,
            44
          ),
          tone: 'twist',
        },
      ],
      vitalDeltas: { order: 0, trust: 0, resources: 0, panic: 0 },
      spotlightNpcIds: world.npcs
        .filter((n) => n.id !== world.playerPersona?.npcId)
        .slice(0, 3)
        .map((n) => n.id),
    };
    world.turnBeats = [openingBeat];
    world.latestTurnBeat = openingBeat;

    const milestoneEvent: WorldEvent = {
      id: `ev_ckpt_${targetTick}_${Date.now().toString(36)}`,
      tick: targetTick,
      clockLabel: world.environment.clockLabel,
      kind: 'milestone',
      title: `从高光战报第 ${targetTick} 幕接管世界线`,
      description: sourceTitle
        ? `已从真模型战报《${sourceTitle}》第 ${targetTick} 幕切入接管世界线，当前扮演【${roleLabel}】——现在即可私聊斡旋、召集圆桌对质或推进下一幕改写终局。`
        : `已从高光战报第 ${targetTick} 幕切入接管世界线，当前扮演【${roleLabel}】——接下来的每一步都将开启全新平行结局。`,
      zoneId: world.player.zoneId,
      actorIds: world.playerPersona?.npcId ? [world.playerPersona.npcId] : [],
      impact: {},
      severity: 'high',
    };
    world.events.push(milestoneEvent);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, milestoneEvent);

    const branchLabel = payload.branchLabel?.trim() || `接管世界线 · 第${targetTick}幕`;
    const activeBranch = world.branches.find((b) => b.id === world.activeBranchId);
    if (activeBranch) {
      activeBranch.label = branchLabel;
      activeBranch.forkTick = targetTick;
      activeBranch.forkReason = sourceTitle
        ? `从高光战报《${sourceTitle}》第 ${targetTick} 幕接管`
        : `从高光战报第 ${targetTick} 幕接管`;
      activeBranch.currentTick = targetTick;
      activeBranch.headline = world.environment.headline;
      activeBranch.vitals = deepClone(world.environment.vitals);
    }

    this.enforceWorldInvariants(world);
    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  private ensureManaged(worldId: string): ManagedWorld | undefined {
    const existing = this.worlds.get(worldId);
    if (existing) {
      this.ensureV2State(existing.active);
      return existing;
    }
    const loaded = this.store.loadWorld(worldId);
    if (!loaded) return undefined;
    this.ensureV2State(loaded);
    const snaps = new Map<string, WorldState>();
    snaps.set(loaded.activeBranchId, deepClone(loaded));
    const managed: ManagedWorld = {
      active: loaded,
      branchSnapshots: snaps,
      timer: null,
      tickInProgress: false,
    };
    this.worlds.set(worldId, managed);
    return managed;
  }

  public getWorld(worldId: string): WorldState | undefined {
    return this.ensureManaged(worldId)?.active;
  }

  public listSavedWorlds() {
    return this.store.listWorlds();
  }

  public deleteWorld(worldId: string): boolean {
    const managed = this.worlds.get(worldId);
    let existed = false;
    if (managed) {
      this.stopTimer(managed);
      this.worlds.delete(worldId);
      existed = true;
    }
    const deletedOnDisk = this.store.deleteWorld(worldId);
    return existed || deletedOnDisk;
  }

  /**
   * Multi-Person Group Dialogue / Roundtable Confrontation (`POST /api/worlds/:id/group-speak`).
   * Summons 2..6 NPCs into a single shared scene where every participant reacts to both
   * the player and each other, persists the entry into `world.groupDialogues`, and emits `world_state`.
   */
  public async processGroupSpeak(
    worldId: string,
    targetNpcIds: string[],
    message: string
  ): Promise<{ world: WorldState; entry: GroupDialogueEntry }> {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) {
      throw new Error('请输入要对众人说的话。');
    }

    const playedNpcId = world.playerPersona?.mode === 'role' ? world.playerPersona.npcId : undefined;
    const uniqueIds = Array.from(new Set((targetNpcIds || []).map((id) => String(id).trim()).filter(Boolean)))
      .filter((id) => !playedNpcId || id !== playedNpcId)
      .slice(0, 6);

    const targets = uniqueIds
      .map((id) => world.npcs.find((n) => n.id === id))
      .filter((n): n is WorldState['npcs'][number] => Boolean(n));

    if (targets.length < 2) {
      throw new Error('多人对质至少需要选择 2 位不同的在场角色（最多 6 位）。');
    }

    world.player.lastStatement = cleanMsg;
    SpatialEngine.movePlayer(world, undefined, targets[0].zoneId);

    const promiseOutcome = trackPlayerPromiseAndDetectHypocrisy(
      world,
      cleanMsg,
      targets.map((t) => t.id)
    );

    const entry = await this.core.processGroupDialogue(
      world,
      targets,
      cleanMsg,
      this.callbacks.onThoughtStream,
      { freshHypocrisyExposure: promiseOutcome.exposure }
    );

    if (!world.groupDialogues) world.groupDialogues = [];
    world.groupDialogues.push(entry);
    if (world.groupDialogues.length > 30) {
      world.groupDialogues.shift();
    }

    const tick = world.environment.tick;
    const namesLabel = entry.targetNpcNames.slice(0, 4).join('、');
    const zoneName = SpatialEngine.findZoneById(world, targets[0].zoneId)?.name || '现场';
    const ev: WorldEvent = {
      id: `ev_grp_${tick}_${Date.now().toString(36)}`,
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'confrontation',
      title: promiseOutcome.exposure
        ? `圆桌穿帮：${promiseOutcome.exposure.exposerNpcName}当众拆穿两面承诺`
        : `多人对质：${entry.senderName} 召集 ${namesLabel} 当面摊牌`,
      description: promiseOutcome.exposure
        ? `你先前对${promiseOutcome.exposure.earlierAudience}承诺「${promiseOutcome.exposure.earlierPromiseQuote.slice(0, 30)}」，此刻当众改口被${promiseOutcome.exposure.exposerNpcName}识破（公信力 -${promiseOutcome.exposure.credibilityPenalty}）`
        : entry.clashSummary || `${entry.senderName}召集${namesLabel}正面交锋：「${cleanMsg.slice(0, 36)}」`,
      zoneId: targets[0].zoneId,
      actorIds: targets.map((t) => t.id),
      impact: promiseOutcome.exposure ? { trust: -5, panic: 4 } : {},
      severity: 'high',
    };
    world.events.push(ev);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
    LocalTemporalGraphRAG.syncNpcRelations(world.graph, world.npcs, tick);

    if (promiseOutcome.exposure) {
      this.callbacks.onNotification(world.worldId, {
        level: 'crisis',
        title: `言行反噬：${promiseOutcome.exposure.exposerNpcName}当众揭穿两面承诺`,
        message: `公信力 -${promiseOutcome.exposure.credibilityPenalty}！你先前对${promiseOutcome.exposure.earlierAudience}的承诺被当面翻出。`,
      });
    }

    if (world.latestTurnBeat && world.latestTurnBeat.tick === tick) {
      const grpChange: TurnBeatChange = {
        tag: '冲突',
        actorName: entry.senderName,
        targetName: namesLabel,
        zoneName,
        summary: trimCleanBeatText(
          entry.clashSummary || `${entry.senderName}召集${namesLabel}当面摊牌交锋`,
          44
        ),
        tone: 'twist',
      };
      world.latestTurnBeat.changes = [grpChange, ...world.latestTurnBeat.changes.slice(0, 2)];
      world.latestTurnBeat.spotlightNpcIds = [
        ...targets.slice(0, 3).map((t) => t.id),
      ];
    }

    this.enforceWorldInvariants(world);
    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return { world, entry };
  }

  public setPlayMode(worldId: string, mode: PlayMode): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    this.ensureV2State(managed.active);
    managed.active.playMode = mode;
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  public setCognitionMode(worldId: string, mode: CognitionMode): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    managed.active.cognitionMode = mode;
    this.providerManager.updateConfig({ cognitionMode: mode });
    managed.active.aiStats.activeProviderLabel = this.providerManager.getEffectiveEngineLabel();
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  public setSpeed(worldId: string, speedMs: number): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    managed.active.speedMs = safeClamp(speedMs, 450, 8000, 2200);
    if (managed.active.status === 'running') {
      this.stopTimer(managed);
      this.startTimer(managed);
    }
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  public updateSettings(
    worldId: string,
    patch: {
      playMode?: PlayMode;
      cognitionMode?: CognitionMode;
      speedMs?: number;
      rules?: Partial<WorldState['environment']['rules']>;
      playerPersona?: PlayerPersona | null;
      fogOfWarEnabled?: boolean;
      domainPackId?: DomainLawPackId;
    }
  ): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    const world = managed.active;
    this.ensureV2State(world);

    if (patch.playMode) {
      world.playMode = patch.playMode;
    }
    if (patch.cognitionMode) {
      world.cognitionMode = patch.cognitionMode;
      this.providerManager.updateConfig({ cognitionMode: patch.cognitionMode });
      world.aiStats.activeProviderLabel = this.providerManager.getEffectiveEngineLabel();
    }
    if (typeof patch.speedMs === 'number') {
      world.speedMs = safeClamp(patch.speedMs, 450, 8000, 2200);
      if (world.status === 'running') {
        this.stopTimer(managed);
        this.startTimer(managed);
      }
    }
    if (patch.rules) {
      const r = world.environment.rules;
      if (patch.rules.informationTransparency !== undefined) {
        r.informationTransparency = safeClamp(
          patch.rules.informationTransparency,
          0,
          100,
          r.informationTransparency
        );
      }
      if (patch.rules.resourceScarcity !== undefined) {
        r.resourceScarcity = safeClamp(patch.rules.resourceScarcity, 0, 100, r.resourceScarcity);
      }
      if (patch.rules.rumorVirality !== undefined) {
        r.rumorVirality = safeClamp(patch.rules.rumorVirality, 0, 100, r.rumorVirality);
      }
      if (patch.rules.orderEnforcement !== undefined) {
        r.orderEnforcement = safeClamp(patch.rules.orderEnforcement, 0, 100, r.orderEnforcement);
      }
    }
    if (patch.fogOfWarEnabled !== undefined) {
      world.fogOfWarEnabled = Boolean(patch.fogOfWarEnabled);
      if (world.fogOfWarEnabled && world.status !== 'completed') {
        world.fogRevealed = false;
      } else if (!world.fogOfWarEnabled) {
        world.fogRevealed = false;
      }
    }
    if (patch.domainPackId !== undefined) {
      world.domainPackId = patch.domainPackId;
      if (patch.domainPackId === 'none') {
        world.scenarioLedger = undefined;
        world.institutionalRules = undefined;
      } else {
        const pack = getDomainLawPack(patch.domainPackId);
        if (pack) {
          world.scenarioLedger = cloneDomainLawPackLedger(pack.id);
          world.institutionalRules = [...pack.institutionalRules];
        }
      }
    }
    if (patch.playerPersona !== undefined) {
      const prevPersona = world.playerPersona;
      if (
        prevPersona?.mode === 'role' &&
        prevPersona.npcId &&
        prevPersona.npcId !== patch.playerPersona?.npcId
      ) {
        const prevNpc = world.npcs.find((n) => n.id === prevPersona.npcId);
        if (prevNpc && prevNpc.currentActivity === '由你亲自掌控行动') {
          prevNpc.currentActivity = '恢复自主研判局势';
        }
      }

      world.playerPersona = patch.playerPersona ? deepClone(patch.playerPersona) : null;
      if (patch.playerPersona) {
        const personaChanged =
          !prevPersona ||
          prevPersona.roleId !== patch.playerPersona.roleId ||
          prevPersona.npcId !== patch.playerPersona.npcId ||
          prevPersona.roleName !== patch.playerPersona.roleName;
        if (personaChanged) {
          this.recordPovTransition(
            world,
            patch.playerPersona.roleName,
            patch.playerPersona.title,
            patch.playerPersona.npcId
          );
        }

        if (patch.playerPersona.mode === 'role') {
          world.player.name = patch.playerPersona.roleName;
          world.player.role = patch.playerPersona.title;
          if (!patch.playMode) {
            world.playMode = 'player';
          }
          if (patch.playerPersona.npcId) {
            const roleNpc = world.npcs.find((n) => n.id === patch.playerPersona!.npcId);
            if (roleNpc) {
              roleNpc.currentActivity = '由你亲自掌控行动';
              SpatialEngine.movePlayer(world, undefined, roleNpc.zoneId);
            }
            // Auto-bind role-aligned objective mission in Ming Silk Reform so 胡宗宪 / 海瑞 / 杨金水 each pursue their own distinct mission!
            if (world.scenarioId === 'ming_silk_reform' && world.availableMissions) {
              const roleMissionMap: Record<string, string> = {
                npc_huzongxian: 'mis_ming_grain_for_silk',
                npc_hairui: 'mis_ming_clean_law',
                npc_yangjinshui: 'mis_ming_eunuch_silk_grace',
              };
              const targetMissionId = roleMissionMap[patch.playerPersona.npcId];
              const matchedMission = targetMissionId
                ? world.availableMissions.find((m) => m.id === targetMissionId)
                : undefined;
              if (matchedMission) {
                world.activeMission = deepClone(matchedMission);
                this.refreshMissionProgress(world);
              }
            }
          }
        } else {
          world.player.name = SCENARIO_PLAYER_ROLES[world.scenarioId] || patch.playerPersona.roleName;
          world.player.role = patch.playerPersona.title;
          if (!patch.playMode) {
            world.playMode = 'god';
          }
        }
      }
    }

    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  // ---- V4 Fog of War Reveal, Multi-POV Hot-Seat & Forked World Registration --

  /**
   * Lifts the Epistemic Fog of War and returns the chronological Rashomon Reveal timeline.
   */
  public revealFog(worldId: string): { world: WorldState; timeline: RashomonRevealItem[] } {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    world.fogRevealed = true;
    const timeline = buildRashomonRevealTimeline(world);

    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return { world, timeline };
  }

  /**
   * Configures local Hot-Seat multi-human play: activates Seat 0 as the current player persona
   * in Player Mode, optionally enables the privacy handoff curtain, and records the POV timeline.
   */
  public configureHotSeat(
    worldId: string,
    seats: HotSeatPlayer[],
    enableCurtain = true
  ): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    if (!seats || seats.length === 0) {
      throw new Error('热座接力模式至少需要配置 1 位玩家席位。');
    }

    const world = managed.active;
    this.ensureV2State(world);

    this.releaseCurrentRoleNpc(world);

    const clonedSeats = deepClone(seats);
    world.hotSeatPlayers = clonedSeats;
    world.activeSeatIndex = 0;
    world.hotSeatPrivacyCurtain = Boolean(enableCurtain);
    this.activateHotSeat(world, clonedSeats[0]);

    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  /**
   * Advances to the next Hot-Seat player, switches active persona & map zone,
   * raises the privacy curtain for device handoff, and logs the POV transition.
   */
  public advanceHotSeatTurn(worldId: string): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    const seats = world.hotSeatPlayers || [];
    if (seats.length === 0) {
      throw new Error('当前未启用热座接力席位。');
    }

    this.releaseCurrentRoleNpc(world);

    const prevIndex = typeof world.activeSeatIndex === 'number' ? world.activeSeatIndex : -1;
    const nextIndex = (prevIndex + 1) % seats.length;
    world.activeSeatIndex = nextIndex;
    world.hotSeatPrivacyCurtain = true;
    this.activateHotSeat(world, seats[nextIndex]);

    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  /**
   * Dismisses the Hot-Seat privacy handoff curtain once the next player is seated.
   */
  public dismissHotSeatCurtain(worldId: string): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    world.hotSeatPrivacyCurtain = false;
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  /**
   * Exits Hot-Seat multi-human mode cleanly without disturbing current world history.
   */
  public disableHotSeat(worldId: string): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    world.hotSeatPlayers = [];
    world.activeSeatIndex = undefined;
    world.hotSeatPrivacyCurtain = false;

    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  /**
   * Cleanly registers an externally produced branched WorldState (e.g., from Monte Carlo
   * jump-to-worst-run reproduction) into this world's branch registry as the active branch.
   */
  public registerForkedWorldState(
    worldId: string,
    forkedState: WorldState,
    label: string,
    reason: string
  ): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    this.pause(worldId);

    const current = managed.active;
    this.ensureV2State(current);
    this.syncBranchMeta(managed);
    managed.branchSnapshots.set(current.activeBranchId, deepClone(current));

    const branchIndex = current.branches.length;
    const greek = BRANCH_GREEK[branchIndex] || `W${branchIndex + 1}`;
    const newBranchId = `branch_${Date.now().toString(36)}_${branchIndex}`;
    const newLabel = label?.trim() || `世界线 ${greek} · 压测跳转`;
    const newReason = reason?.trim() || '蒙特卡洛压力测试样本分叉跳转';

    const registered = deepClone(forkedState);
    registered.worldId = worldId;
    registered.activeBranchId = newBranchId;
    if (registered.status === 'running') {
      registered.status = 'paused';
    }
    if (registered.status === 'completed' && registered.environment.tick < registered.environment.maxTicks) {
      registered.status = 'paused';
    }
    this.ensureV2State(registered);
    this.enforceWorldInvariants(registered);

    const newMeta: WorldlineBranchMeta = {
      id: newBranchId,
      label: newLabel,
      parentBranchId: current.activeBranchId,
      forkTick: current.environment.tick,
      forkReason: newReason,
      createdAt: new Date().toISOString(),
      currentTick: registered.environment.tick,
      headline: registered.environment.headline,
      vitals: deepClone(registered.environment.vitals),
    };

    const updatedBranches = [...current.branches, newMeta];
    const sharedUnlocked = Array.from(
      new Set([...(current.unlockedEndingIds || []), ...(registered.unlockedEndingIds || [])])
    );

    for (const snap of managed.branchSnapshots.values()) {
      snap.branches = deepClone(updatedBranches);
      snap.unlockedEndingIds = [...sharedUnlocked];
    }

    registered.branches = deepClone(updatedBranches);
    registered.unlockedEndingIds = [...sharedUnlocked];
    registered.latestReport = undefined;

    registered.events.push({
      id: `ev_mc_fork_${Date.now().toString(36)}`,
      tick: registered.environment.tick,
      clockLabel: registered.environment.clockLabel,
      kind: 'milestone',
      title: `世界线跃迁：${newLabel}`,
      description: `已载入新分叉世界线（${newReason}），现在可直接接管现场尝试扭转危局。`,
      actorIds: [],
      impact: {},
      severity: 'high',
    });

    this.refreshMissionProgress(registered);
    managed.active = registered;
    managed.branchSnapshots.set(newBranchId, deepClone(registered));
    this.store.saveWorld(registered);
    this.callbacks.onWorldUpdate(registered, 'world_state');
    return registered;
  }

  /**
   * Records a 1-on-1 NPC interview exchange onto the live WorldState (private conversation history,
   * NPC bubble, and player_action WorldEvent — cleanly separated from public world.posts)
   * and broadcasts the update immediately.
   */
  public recordInterviewDialogue(
    worldId: string,
    npcId: string,
    question: string,
    reply: string,
    innerThought: string,
    engineUsed: string,
    meta?: {
      fallbackReason?: string;
      latencyMs?: number;
      moodShiftNote?: string;
      isDeceptive?: boolean;
    }
  ): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    const world = managed.active;
    this.ensureV2State(world);

    const npc = world.npcs.find((n) => n.id === npcId);
    if (!npc) return world;

    const tick = world.environment.tick;
    const zone = SpatialEngine.findZoneById(world, npc.zoneId) || world.zones[0];
    const zoneName = zone?.name || '现场';
    const persona = world.playerPersona;
    const isRoleSpeaker = Boolean(persona && persona.mode === 'role' && persona.npcId !== npc.id);
    const speakerName = isRoleSpeaker ? persona!.roleName : world.player.name;

    if (isRoleSpeaker && zone) {
      SpatialEngine.movePlayer(world, undefined, zone.id);
    }

    world.player.lastStatement = question;

    const stamp = Date.now().toString(36);
    const mappedEngine: 'system1_local' | 'system2_acp' | 'system2_llm' | 'system2_local' =
      engineUsed.includes('acp')
        ? 'system2_acp'
        : engineUsed.includes('Local') || engineUsed === 'system2_local'
          ? 'system2_local'
          : 'system2_llm';

    if (!npc.playerConversationHistory) npc.playerConversationHistory = [];
    npc.playerConversationHistory.push({
      tick,
      playerText: question,
      npcReply: reply,
      innerMonologue: innerThought || undefined,
      engineUsed: mappedEngine,
      fallbackReason: meta?.fallbackReason,
      latencyMs: meta?.latencyMs,
      moodShiftNote: meta?.moodShiftNote || `${npc.name}记下了你的追问`,
      isDeceptive: meta?.isDeceptive,
    });
    if (npc.playerConversationHistory.length > 24) {
      npc.playerConversationHistory.shift();
    }

    npc.currentBubble = {
      text: reply.slice(0, 42) + (reply.length > 42 ? '…' : ''),
      kind: 'speech',
      tick,
    };

    const ev: WorldEvent = {
      id: `ev_int_${tick}_${stamp}`,
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'player_action',
      title: `${speakerName}与${npc.name}私下交谈`,
      description: `${speakerName}在${zoneName}追问「${question.slice(0, 32)}」，${npc.name}回应：「${reply.slice(0, 44)}」`,
      zoneId: npc.zoneId,
      actorIds: [npc.id],
      impact: {},
      severity: 'medium',
    };
    world.events.push(ev);

    // Reflect fresh dialogue in current TurnBeat if one exists for this tick
    if (world.latestTurnBeat && world.latestTurnBeat.tick === tick) {
      const chatChange: TurnBeatChange = {
        tag: '密谈',
        actorName: speakerName,
        targetName: npc.name,
        zoneName,
        summary: trimCleanBeatText(`${speakerName}私下追问${npc.name}，探出了对方的新口风`, 44),
        tone: 'drama',
      };
      world.latestTurnBeat.changes = [chatChange, ...world.latestTurnBeat.changes.slice(0, 2)];
      if (!world.latestTurnBeat.spotlightNpcIds.includes(npc.id)) {
        world.latestTurnBeat.spotlightNpcIds = [npc.id, ...world.latestTurnBeat.spotlightNpcIds].slice(0, 3);
      }
    }

    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  public start(worldId: string): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    this.ensureV2State(managed.active);
    if (managed.active.environment.tick >= managed.active.environment.maxTicks) {
      managed.active.environment.maxTicks += 16; // Allow extending sandbox seamlessly!
    }
    if (managed.active.activeDilemma) {
      managed.active.status = 'paused';
      this.callbacks.onNotification(worldId, {
        level: 'warn',
        title: '存在待决危机抉择',
        message: `请先完成【${managed.active.activeDilemma.title}】的抉择再继续自动推演。`,
      });
      this.callbacks.onWorldUpdate(managed.active, 'world_state');
      return managed.active;
    }
    managed.active.status = 'running';
    this.startTimer(managed);
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  public pause(worldId: string): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    this.stopTimer(managed);
    if (managed.active.status === 'running') {
      managed.active.status = 'paused';
    }
    this.syncBranchMeta(managed);
    this.store.saveWorld(managed.active);
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  public async stepOnce(worldId: string): Promise<WorldState | undefined> {
    const managed = this.ensureManaged(worldId);
    if (!managed || managed.tickInProgress) return managed?.active;

    managed.tickInProgress = true;
    const stepStartedAt = Date.now();
    try {
      const world = managed.active;
      this.ensureV2State(world);

      const prevVitals = {
        order: world.environment.vitals.order,
        trust: world.environment.vitals.trust,
        resources: world.environment.vitals.resources,
        panic: world.environment.vitals.panic,
      };
      const prevEventCount = world.events.length;
      const prevConfrontationCount = (world.confrontations || []).length;
      const prevPostIds = new Set(world.posts.map((p) => p.id));
      const prevRumorIds = new Set(world.rumors.map((r) => r.id));
      const prevNpcMoods = new Map<string, DominantMood>(world.npcs.map((n) => [n.id, n.dominantMood]));
      const prevMissionStatus = world.activeMission?.status;

      // Regenerate tactical Fate Points each tick
      if (world.fateBudget) {
        world.fateBudget.points = safeClamp(
          world.fateBudget.points + world.fateBudget.regenPerTick,
          0,
          world.fateBudget.maxPoints,
          world.fateBudget.points
        );
      }

      const nextTick = world.environment.tick + 1;
      const runDirectorConcurrently = this.core.shouldRunAiDirector(world, nextTick);

      // Run NPC System-2 deliberation AND optional World Director macro event generation
      // concurrently via Promise.all(...) instead of sequentially to slash step latency!
      const [{ newEvents }, directorDraft] = await Promise.all([
        this.core.advanceTick(world, this.callbacks.onThoughtStream, undefined, {
          skipAsyncDirector: true,
        }),
        runDirectorConcurrently
          ? this.core.generateAiDirectorDraft(world, nextTick).catch(() => null)
          : Promise.resolve(null),
      ]);

      if (directorDraft) {
        this.core.applyAiDirectorDraft(world, world.environment.tick, directorDraft, newEvents);
      }

      // Process any delayed Dilemma Ripple consequences due this tick
      this.processDueRipples(world, newEvents);

      // Apply scenario-specific hard institutional ledger drift (e.g., Ming 1561 spring grain depletion / silk quota)
      this.applyTickLedgerDrift(world);

      // Passive eavesdropping / clue discovery in Player Mode when standing with clue source
      if (world.playMode === 'player') {
        this.tryPassiveClueDiscovery(world, newEvents);
      }

      // Enforce strict numeric invariants across all vitals, rules, emotions & relationships
      this.enforceWorldInvariants(world);

      // Record muffled street rumors vs hidden reality for distant-zone confrontations, breaking points & secret milestones
      this.recordDistantEpistemicIntel(world, prevEventCount, prevConfrontationCount);

      // Emit live confrontation callback if CognitiveCore spawned a new NPC-to-NPC confrontation
      const currConfrontations = world.confrontations || [];
      if (currConfrontations.length > prevConfrontationCount) {
        const latestScene = currConfrontations[currConfrontations.length - 1];
        this.callbacks.onConfrontationEvent?.(world.worldId, latestScene);
      }

      // Refresh Mission progress & celebrate completion
      this.refreshMissionProgress(world);
      if (
        prevMissionStatus === 'active' &&
        world.activeMission?.status === 'completed' &&
        !world.activeMission.isSandbox
      ) {
        this.callbacks.onNotification(world.worldId, {
          level: 'success',
          title: `使命达成：${world.activeMission.title}`,
          message: `你已完成【${world.activeMission.roleName}】全部目标！继续推演至终局或立即开启结局图鉴结算。`,
        });
      }

      // Check deterministic Crisis Dilemma trigger (only before maxTicks)
      if (!world.activeDilemma && world.environment.tick < world.environment.maxTicks) {
        const triggered = pickNextDilemma(world);
        if (triggered) {
          world.activeDilemma = triggered;
          this.stopTimer(managed);
          if (world.status === 'running') {
            world.status = 'paused';
          }
          const isSelfDilemma =
            world.playerPersona?.mode === 'role' && world.playerPersona.npcId === triggered.speakerNpcId;
          const dEvent: WorldEvent = {
            id: `ev_dil_trig_${world.environment.tick}_${Date.now().toString(36)}`,
            tick: world.environment.tick,
            clockLabel: world.environment.clockLabel,
            kind: 'dilemma',
            title: `危机抉择降临：${triggered.title}`,
            description: isSelfDilemma
              ? `轮到你（${triggered.speakerName}）拍板：${triggered.title}`
              : `${triggered.speakerName}（${triggered.speakerRole}）请求你立刻拍板！`,
            zoneId: triggered.zoneId,
            actorIds: [triggered.speakerNpcId],
            impact: {},
            severity: triggered.urgency,
          };
          world.events.push(dEvent);
          newEvents.push(dEvent);
          LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, dEvent);
          this.callbacks.onDilemmaTriggered?.(world.worldId, triggered);
          this.callbacks.onNotification(world.worldId, {
            level: 'crisis',
            title: `危机抉择：${triggered.title}`,
            message: isSelfDilemma
              ? `局势已至临界，轮到你（${triggered.speakerName}）亲自拍板，推演已自动暂停！`
              : `${triggered.speakerName}正在等待你的决定，推演已自动暂停！`,
          });
        }
      }

      // Check catastrophic collapse early ending unlock (non-blocking for stepOnce audits)
      const v = world.environment.vitals;
      const catastrophicCollapse =
        world.environment.tick >= 16 &&
        world.environment.tick < world.environment.maxTicks &&
        !world.ending &&
        ((v.order <= 10 && v.panic >= 95) || v.resources <= 4);

      if (catastrophicCollapse) {
        const earlyEnding = this.unlockAndAttachEnding(managed, world);
        this.callbacks.onNotification(world.worldId, {
          level: 'crisis',
          title: `提前触发崩盘结局：【${earlyEnding.ending.rank}】${earlyEnding.ending.title}`,
          message: earlyEnding.ending.verdict,
        });
      }

      // Clean deterministic completion transition at maxTicks
      if (world.environment.tick >= world.environment.maxTicks) {
        this.stopTimer(managed);
        world.status = 'completed';
        world.activeDilemma = null;
        if (world.fogOfWarEnabled) {
          world.fogRevealed = true;
        }
        this.refreshMissionProgress(world);

        const prevEndingId = world.ending?.ending.id;
        const candidateEnding = evaluateWorldEnding(world);
        if (!prevEndingId || candidateEnding.ending.id !== prevEndingId) {
          const endingRecord = this.unlockAndAttachEnding(managed, world);
          this.callbacks.onNotification(world.worldId, {
            level: 'success',
            title: `结局达成【${endingRecord.ending.rank}级】：${endingRecord.ending.title}`,
            message: `${endingRecord.ending.verdict}（综合评分 ${endingRecord.score}/1000）`,
          });
        } else if (world.ending) {
          // Extended sandbox finished without changing ending archetype — update stats quietly without duplicate ending popup!
          world.ending = {
            ...world.ending,
            score: candidateEnding.score,
            missionCompleted: candidateEnding.missionCompleted,
            keyStats: candidateEnding.keyStats,
          };
          this.callbacks.onNotification(world.worldId, {
            level: 'info',
            title: `延展推演告一段落（维持「${world.ending.ending.title}」）`,
            message: `你已完成本轮延展推演，局势保持原有结局定调；可分裂世界线改走其他分支探索新结局！`,
          });
        }
      }

      // Alert critical turning points
      for (const ev of newEvents) {
        if (ev.severity === 'critical' && ev.kind !== 'dilemma') {
          this.callbacks.onNotification(world.worldId, {
            level: 'crisis',
            title: ev.title,
            message: ev.description,
          });
        }
      }

      // Synthesize a crisp, zero-jargon TurnBeat capturing ONLY what changed on THIS tick
      const beat = this.synthesizeTurnBeat(world, {
        prevVitals,
        prevEventCount,
        prevConfrontationCount,
        prevPostIds,
        prevRumorIds,
        prevNpcMoods,
      });
      world.latestTurnBeat = beat;
      if (!world.turnBeats) world.turnBeats = [];
      world.turnBeats.push(beat);

      world.aiStats.lastStepLatencyMs = Math.max(1, Date.now() - stepStartedAt);

      this.syncBranchMeta(managed);
      this.callbacks.onWorldUpdate(world, 'tick_delta');

      if (world.environment.tick % 3 === 0 || world.status === 'completed' || world.activeDilemma) {
        this.store.saveWorld(world);
      }

      return world;
    } finally {
      managed.tickInProgress = false;
    }
  }

  public movePlayer(worldId: string, pos?: Vec2, zoneId?: string): WorldState | undefined {
    const managed = this.ensureManaged(worldId);
    if (!managed) return undefined;
    SpatialEngine.movePlayer(managed.active, pos, zoneId);
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return managed.active;
  }

  // ---- V2 Gameplay Actions: Dilemmas, Missions, Fate Budget, Clues, Endings -

  public resolveDilemma(
    worldId: string,
    dilemmaId: string,
    choiceId: string
  ): {
    world: WorldState;
    outcomeHeadline: string;
    outcomeNarrative: string;
    grantedClue?: ClueItem;
  } {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    const dilemma = world.activeDilemma;
    if (!dilemma || dilemma.id !== dilemmaId) {
      throw new Error('当前没有匹配的待决危机事件。');
    }

    const choice = dilemma.choices.find((c) => c.id === choiceId);
    if (!choice) {
      throw new Error(`Invalid choice '${choiceId}' for dilemma '${dilemmaId}'`);
    }

    const budget = world.fateBudget!;
    const hasRequiredClue = choice.requiredClueId
      ? (world.clues || []).some((c) => c.id === choice.requiredClueId)
      : false;

    // If choice requires a clue AND player has it -> FREE tactical masterstroke!
    // Otherwise check fateCost if not in unlimited sandbox mode.
    const requiredFate = hasRequiredClue ? 0 : choice.fateCost ?? 0;
    if (choice.requiredClueId && !hasRequiredClue && !choice.fateCost) {
      throw new Error('该破局选项需要先收集对应的关键铁证线索。');
    }
    if (!budget.unlimitedSandbox && requiredFate > 0) {
      if (budget.points < requiredFate) {
        throw new Error(`命运点不足（该选项需要 ${requiredFate} 点，当前仅剩 ${budget.points} 点）。`);
      }
      budget.points = safeClamp(budget.points - requiredFate, 0, budget.maxPoints, 0);
    }

    const tick = world.environment.tick;
    const fx = choice.immediateEffects;

    // 1. Apply macro vital impacts
    if (fx.vitals) {
      this.applyVitalDelta(world, fx.vitals);
    }

    // 2. Apply world rule deltas
    if (fx.ruleDelta) {
      this.applyRuleDelta(world, fx.ruleDelta);
    }

    // 3. Apply targeted NPC mood & emotion shifts
    if (fx.npcMoodShift) {
      for (const shift of fx.npcMoodShift) {
        const npc = world.npcs.find((n) => n.id === shift.npcId);
        if (!npc) continue;
        if (shift.fear) npc.emotions.fear = safeClamp(npc.emotions.fear + shift.fear, 0, 100, npc.emotions.fear);
        if (shift.anger) npc.emotions.anger = safeClamp(npc.emotions.anger + shift.anger, 0, 100, npc.emotions.anger);
        if (shift.hope) npc.emotions.hope = safeClamp(npc.emotions.hope + shift.hope, 0, 100, npc.emotions.hope);
        if (shift.trust) npc.emotions.trust = safeClamp(npc.emotions.trust + shift.trust, 0, 100, npc.emotions.trust);
        if (shift.stress) npc.emotions.stress = safeClamp(npc.emotions.stress + shift.stress, 0, 100, npc.emotions.stress);
        if (shift.mood) npc.dominantMood = shift.mood;
      }
    }

    // 4. Apply relationship deltas
    if (fx.relationshipDelta) {
      for (const rel of fx.relationshipDelta) {
        const fromNpc = world.npcs.find((n) => n.id === rel.fromNpcId);
        const toNpc = world.npcs.find((n) => n.id === rel.toNpcId);
        if (fromNpc) {
          fromNpc.relationships[rel.toNpcId] = safeClamp(
            (fromNpc.relationships[rel.toNpcId] ?? 0) + rel.delta,
            -100,
            100,
            0
          );
        }
        if (toNpc) {
          toNpc.relationships[rel.fromNpcId] = safeClamp(
            (toNpc.relationships[rel.fromNpcId] ?? 0) + Math.round(rel.delta * 0.65),
            -100,
            100,
            0
          );
        }
      }
    }

    // 5. Spawn rumor (maintaining strict carrierIds <-> knownRumorIds parity!)
    if (fx.spawnRumor) {
      const zoneNpcs = world.npcs.filter(
        (n) => n.id === dilemma.speakerNpcId || (dilemma.zoneId && n.zoneId === dilemma.zoneId)
      );
      const seedActors = zoneNpcs.length > 0 ? zoneNpcs.slice(0, 3) : world.npcs.slice(0, 2);
      const newRumor = {
        id: `rum_dil_${tick}_${Date.now().toString(36)}`,
        title: fx.spawnRumor.title,
        content: fx.spawnRumor.content,
        originActorId: dilemma.speakerNpcId,
        originActorName: dilemma.speakerName,
        createdAtTick: tick,
        truthfulness: safeClamp(fx.spawnRumor.truthfulness, 0, 100, 50),
        virality: safeClamp(fx.spawnRumor.virality, 0, 100, 70),
        emotionalCharge: fx.spawnRumor.emotionalCharge,
        carrierIds: seedActors.map((a) => a.id),
        believerIds: seedActors.slice(0, 2).map((a) => a.id),
        mutationHistory: [],
      };
      world.rumors.unshift(newRumor);
      for (const a of seedActors) {
        if (!a.knownRumorIds.includes(newRumor.id)) a.knownRumorIds.push(newRumor.id);
      }
      LocalTemporalGraphRAG.upsertRumorIntoGraph(world.graph, newRumor, tick);
    }

    // 6. Grant clue if any
    let grantedClue: ClueItem | undefined;
    if (fx.grantClue) {
      grantedClue = this.addClueToDossier(world, fx.grantClue, tick);
    }

    // 7. Player credibility delta
    if (fx.credibilityDelta) {
      world.player.credibility = safeClamp(
        world.player.credibility + fx.credibilityDelta,
        0,
        100,
        world.player.credibility
      );
    }

    // 7b. Write decisive semantic narrativeFlags so later Breaking Points, Confrontations & Endings stay coherent!
    if (fx.narrativeFlags && fx.narrativeFlags.length > 0) {
      if (!world.narrativeFlags) world.narrativeFlags = [];
      for (const flag of fx.narrativeFlags) {
        if (flag && !world.narrativeFlags.includes(flag)) {
          world.narrativeFlags.push(flag);
        }
      }
    }

    // 7c. Update hard institutional scenario ledger (e.g., Ming silk quota, grain days, war fund, court alert)
    if (fx.ledgerDelta) {
      this.applyLedgerDelta(world, fx.ledgerDelta);
    }

    // 8. Record memories in involved NPCs so cognitive core reacts organically!
    const speaker = world.npcs.find((n) => n.id === dilemma.speakerNpcId);
    const affectedNpcs = world.npcs.filter(
      (n) => n.id === dilemma.speakerNpcId || (dilemma.zoneId && n.zoneId === dilemma.zoneId)
    );
    for (const npc of affectedNpcs) {
      npc.memories.push({
        id: `mem_dil_${tick}_${npc.avatarSeed}_${Date.now().toString(36)}`,
        tick,
        summary: `危机抉择【${dilemma.title.slice(0, 18)}】落地：采取了「${choice.label.slice(0, 26)}」`,
        category: 'event',
        salience: 0.95,
        emotionalImpact: (fx.vitals?.trust ?? 0) >= 0 ? 0.5 : -0.55,
        relatedNpcIds: speaker && speaker.id !== npc.id ? [speaker.id] : [],
        zoneId: dilemma.zoneId || npc.zoneId,
      });
      if (npc.memories.length > 24) npc.memories.shift();
    }
    if (speaker) {
      speaker.currentBubble = {
        text: fx.outcomeNarrative.slice(0, 40) + (fx.outcomeNarrative.length > 40 ? '…' : ''),
        kind: (fx.vitals?.panic ?? 0) > 0 ? 'alert' : 'speech',
        tick,
      };
    }

    // 9. Schedule delayed ripple consequence
    if (choice.delayedRipple) {
      world.pendingRipples!.push({
        id: `rip_${tick}_${Date.now().toString(36)}`,
        sourceDilemmaTitle: dilemma.title,
        triggerTick: tick + Math.max(1, choice.delayedRipple.delayTicks),
        title: choice.delayedRipple.title,
        description: choice.delayedRipple.description,
        vitals: choice.delayedRipple.vitals,
        ruleDelta: choice.delayedRipple.ruleDelta,
        ledgerDelta: choice.delayedRipple.ledgerDelta,
        headline: choice.delayedRipple.headline,
      });
    }

    // 10. Record resolved dilemma, WorldEvent & headline
    world.resolvedDilemmas!.push({
      dilemmaId: dilemma.id,
      title: dilemma.title,
      choiceId: choice.id,
      choiceLabel: choice.label,
      tick,
      outcomeSummary: fx.outcomeNarrative,
    });
    world.activeDilemma = null;
    world.environment.headline = fx.outcomeHeadline;

    const resolveEvent: WorldEvent = {
      id: `ev_dil_res_${tick}_${Date.now().toString(36)}`,
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'dilemma',
      title: `抉择拍板：${choice.stanceTag} · ${choice.label.slice(0, 24)}`,
      description: fx.outcomeNarrative,
      zoneId: dilemma.zoneId,
      actorIds: [dilemma.speakerNpcId],
      impact: fx.vitals || {},
      severity: 'high',
    };
    world.events.push(resolveEvent);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, resolveEvent);
    LocalTemporalGraphRAG.syncNpcRelations(world.graph, world.npcs, tick);

    if (world.latestTurnBeat && world.latestTurnBeat.tick === tick) {
      const dilemmaChange: TurnBeatChange = {
        tag: '抉择',
        actorName: world.playerPersona?.roleName || world.player.name,
        zoneName: dilemma.zoneId ? SpatialEngine.findZoneById(world, dilemma.zoneId)?.name : undefined,
        summary: trimCleanBeatText(`你拍板「${choice.stanceTag}」：${fx.outcomeNarrative}`, 44),
        tone: (fx.vitals?.panic ?? 0) > 4 ? 'crisis' : (fx.vitals?.trust ?? 0) >= 8 ? 'positive' : 'twist',
      };
      world.latestTurnBeat.headline = trimCleanBeatText(fx.outcomeHeadline, 48);
      world.latestTurnBeat.changes = [dilemmaChange, ...world.latestTurnBeat.changes.slice(0, 2)];
      if (fx.vitals) {
        world.latestTurnBeat.vitalDeltas = {
          order: world.latestTurnBeat.vitalDeltas.order + Math.round(fx.vitals.order ?? 0),
          trust: world.latestTurnBeat.vitalDeltas.trust + Math.round(fx.vitals.trust ?? 0),
          resources: world.latestTurnBeat.vitalDeltas.resources + Math.round(fx.vitals.resources ?? 0),
          panic: world.latestTurnBeat.vitalDeltas.panic + Math.round(fx.vitals.panic ?? 0),
        };
      }
    }

    this.enforceWorldInvariants(world);
    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    this.callbacks.onNotification(world.worldId, {
      level: 'success',
      title: `抉择已生效 · ${choice.stanceTag}`,
      message: fx.outcomeNarrative,
    });

    return {
      world,
      outcomeHeadline: fx.outcomeHeadline,
      outcomeNarrative: fx.outcomeNarrative,
      grantedClue,
    };
  }

  public selectMission(worldId: string, missionId: string): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    const target = (world.availableMissions || []).find((m) => m.id === missionId);
    if (!target) throw new Error(`Mission '${missionId}' not found`);

    world.activeMission = evaluateMissionProgress(world, deepClone(target));
    if (target.isSandbox && world.fateBudget) {
      world.fateBudget.unlimitedSandbox = true;
    }

    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  public setFateMode(worldId: string, unlimitedSandbox: boolean): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    world.fateBudget!.unlimitedSandbox = Boolean(unlimitedSandbox);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return world;
  }

  public getClueStatus(worldId: string): { clues: ClueItem[]; totalAvailable: number } {
    const world = this.getWorld(worldId);
    if (!world) throw new Error(`World ${worldId} not found`);
    const catalog = getCluesForScenario(world);
    return {
      clues: world.clues || [],
      totalAvailable: catalog.length,
    };
  }

  /**
   * Player Mode active investigation: searches the player's current zone (or specified zone)
   * for hidden secrets, documents, or eavesdropped evidence!
   */
  public investigateZone(
    worldId: string,
    zoneId?: string
  ): { world: WorldState; discoveredClue: ClueItem | null; message: string } {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    if (zoneId) {
      SpatialEngine.movePlayer(world, undefined, zoneId);
    }

    const activeZoneId = world.player.zoneId;
    const zone = world.zones.find((z) => z.id === activeZoneId) || world.zones[0];
    const catalog = getCluesForScenario(world);
    const ownedIds = new Set((world.clues || []).map((c) => c.id));
    const remaining = catalog.filter((c) => !ownedIds.has(c.id));

    // Priority 1: clue tied directly to this zone; Priority 2: clue held by NPC standing in this zone; Priority 3: any remaining scenario lead
    const npcsInZoneIds = new Set(world.npcs.filter((n) => n.zoneId === activeZoneId).map((n) => n.id));
    const candidate =
      remaining.find((c) => c.zoneId === activeZoneId) ||
      remaining.find((c) => c.sourceNpcId && npcsInZoneIds.has(c.sourceNpcId)) ||
      remaining[0];

    if (!candidate) {
      return {
        world,
        discoveredClue: null,
        message: `你已在【${zone.name}】及全城搜集齐了全部核心线索，快去向嫌疑目标出示铁证质询吧！`,
      };
    }

    const added = this.addClueToDossier(world, candidate, world.environment.tick);
    world.player.credibility = safeClamp(world.player.credibility + 3, 0, 100, world.player.credibility);
    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');

    const msg = `在【${zone.name}】暗访获得关键线索《${candidate.title}》！可在档案中向目标角色当面出示质询。`;
    this.callbacks.onNotification(world.worldId, {
      level: 'success',
      title: `新线索入档：${candidate.title}`,
      message: candidate.summary.slice(0, 72),
    });

    return { world, discoveredClue: added || null, message: msg };
  }

  /**
   * Evidence-Based Confrontation ("出示证据当面质询")!
   * Slams a collected Clue on the table in front of a target NPC, triggering an immediate
   * cognitive reaction, exposure shockwave, credibility update, and ConfrontationScene!
   */
  public async confrontWithEvidence(
    worldId: string,
    clueId: string,
    targetNpcId: string
  ): Promise<EvidenceConfrontationResponse> {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    const clue = (world.clues || []).find((c) => c.id === clueId);
    if (!clue) throw new Error('未找到该线索，请先搜集后再发起质询。');

    const targetNpc = world.npcs.find((n) => n.id === targetNpcId);
    if (!targetNpc) throw new Error('目标角色不存在。');

    const tick = world.environment.tick;
    SpatialEngine.movePlayer(world, undefined, targetNpc.zoneId);
    const zone = world.zones.find((z) => z.id === targetNpc.zoneId) || world.zones[0];

    const isExposed =
      clue.targetNpcId === targetNpc.id ||
      (clue.reliability === 'smoking_gun' && clue.sourceNpcId !== targetNpc.id);

    const playerPrompt = isExposed
      ? `我手里有《${clue.title}》的实证：${clue.summary} ${targetNpc.name}，面对这份铁证你还有什么可辩解的？`
      : `我查到了关于《${clue.title}》的线索：${clue.summary} ${targetNpc.name}，你怎么看待这份情报？`;

    const presentedClue = {
      id: clue.id,
      title: clue.title,
      summary: clue.summary,
      targetNpcId: clue.targetNpcId,
      isExposed,
    };

    const res = await this.core.processDirectDialogue(
      world,
      targetNpc,
      playerPrompt,
      this.callbacks.onThoughtStream,
      { presentedClue }
    );

    const wasAlreadyUsed = Boolean(clue.usedInConfrontation);
    clue.usedInConfrontation = true;

    let impactSummary: string;
    let trustDelta = 0;

    if (isExposed) {
      const mult = wasAlreadyUsed ? 0.35 : 1;
      targetNpc.emotions.stress = safeClamp(targetNpc.emotions.stress + 18 * mult, 0, 100, targetNpc.emotions.stress);
      targetNpc.emotions.fear = safeClamp(targetNpc.emotions.fear + 16 * mult, 0, 100, targetNpc.emotions.fear);
      targetNpc.emotions.anger = safeClamp(targetNpc.emotions.anger + 12 * mult, 0, 100, targetNpc.emotions.anger);
      targetNpc.dominantMood = targetNpc.emotions.fear >= targetNpc.emotions.anger ? 'panicked' : 'angry';

      this.applyVitalDelta(world, {
        trust: Math.round(9 * mult),
        panic: Math.round(-5 * mult),
        order: Math.round(4 * mult),
        morale: Math.round(5 * mult),
      });
      this.applyRuleDelta(world, { informationTransparency: Math.round(8 * mult) });
      world.player.credibility = safeClamp(world.player.credibility + Math.round(8 * mult), 0, 100, 66);
      trustDelta = -Math.round(14 * mult);

      // Nearby same-zone witnesses adjust their trust toward the exposed NPC
      const witnesses = world.npcs.filter((n) => n.id !== targetNpc.id && n.zoneId === targetNpc.zoneId);
      for (const w of witnesses) {
        w.relationships[targetNpc.id] = safeClamp((w.relationships[targetNpc.id] ?? 0) + trustDelta, -100, 100, 0);
        w.memories.push({
          id: `mem_exp_${tick}_${w.avatarSeed}_${Date.now().toString(36)}`,
          tick,
          summary: `亲眼目睹${world.player.name}拿出《${clue.title}》当众质询${targetNpc.name}，对方明显阵脚大乱`,
          category: 'observation',
          salience: 0.94,
          emotionalImpact: -0.45,
          relatedNpcIds: [targetNpc.id],
          zoneId: zone.id,
        });
        if (w.memories.length > 24) w.memories.shift();
      }

      if (witnesses[0]) {
        world.pulses.push({
          id: `pls_conf_${tick}_${Date.now().toString(36)}`,
          tick,
          fromNpcId: witnesses[0].id,
          toNpcId: targetNpc.id,
          kind: 'confrontation',
          label: `铁证质询：${clue.title.slice(0, 10)}`,
        });
      }

      world.environment.headline = `【铁证质询】《${clue.title}》当场亮出，${targetNpc.name}在【${zone.name}】陷入被动！`;
      impactSummary = `铁证直击要害！${targetNpc.name}心神震动，全城信任 +${Math.round(9 * mult)}、公信力 +${Math.round(8 * mult)}、信息透明度提升！`;
    } else {
      const mult = wasAlreadyUsed ? 0.35 : 1;
      targetNpc.emotions.trust = safeClamp(targetNpc.emotions.trust + 10 * mult, 0, 100, targetNpc.emotions.trust);
      targetNpc.emotions.hope = safeClamp(targetNpc.emotions.hope + 8 * mult, 0, 100, targetNpc.emotions.hope);
      this.applyVitalDelta(world, {
        trust: Math.round(5 * mult),
        panic: Math.round(-3 * mult),
      });
      world.player.credibility = safeClamp(world.player.credibility + Math.round(4 * mult), 0, 100, 66);
      trustDelta = Math.round(8 * mult);
      impactSummary = `已与 ${targetNpc.name} 共享情报《${clue.title}》，对方信任提升且全城公信力微涨！`;
    }

    const scene: ConfrontationScene = {
      id: `conf_ev_${tick}_${Date.now().toString(36)}`,
      tick,
      clockLabel: world.environment.clockLabel,
      zoneId: zone.id,
      zoneName: zone.name,
      initiatorId: 'player',
      initiatorName: world.player.name,
      targetId: targetNpc.id,
      targetName: targetNpc.name,
      triggerReason: `出示证据《${clue.title}》当面质询`,
      exchanges: [
        {
          speakerId: 'player',
          speakerName: world.player.name,
          speakerRole: world.player.role,
          speech: `我手里有实证——《${clue.title}》：${clue.summary}`,
          emotionTone: isExposed ? 'accusing' : 'cold',
        },
        {
          speakerId: targetNpc.id,
          speakerName: targetNpc.name,
          speakerRole: targetNpc.role,
          speech: res.reply,
          innerThought: res.innerMonologue,
          emotionTone: isExposed ? (targetNpc.emotions.anger > targetNpc.emotions.fear ? 'furious' : 'defensive') : 'cold',
        },
      ],
      outcomeSummary: impactSummary,
      trustDelta,
    };
    world.confrontations!.push(scene);
    if (world.confrontations!.length > 24) world.confrontations!.shift();

    const ev: WorldEvent = {
      id: `ev_conf_${tick}_${Date.now().toString(36)}`,
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'confrontation',
      title: `证据质询：${targetNpc.name} 面对《${clue.title}》`,
      description: impactSummary,
      zoneId: zone.id,
      actorIds: [targetNpc.id],
      impact: isExposed ? { trust: 9, panic: -5 } : { trust: 5 },
      severity: isExposed ? 'high' : 'medium',
    };
    world.events.push(ev);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);

    this.enforceWorldInvariants(world);
    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onConfrontationEvent?.(world.worldId, scene);
    this.callbacks.onWorldUpdate(world, 'world_state');

    return {
      world,
      clue,
      targetNpcId: targetNpc.id,
      targetNpcName: targetNpc.name,
      reactionSpeech: res.reply,
      innerMonologue: res.innerMonologue,
      isExposed,
      impactSummary,
    };
  }

  public getEndingCodex(worldId: string, forceEvaluate = false): {
    ending: UnlockedEndingRecord | null;
    unlockedEndingIds: string[];
    catalog: typeof ENDING_CATALOG;
  } {
    const managed = this.ensureManaged(worldId);
    if (!managed) {
      const loaded = this.getWorld(worldId);
      if (!loaded) throw new Error(`World ${worldId} not found`);
    }
    const m = this.ensureManaged(worldId)!;
    const world = m.active;
    this.ensureV2State(world);

    if (forceEvaluate) {
      this.refreshMissionProgress(world);
      this.unlockAndAttachEnding(m, world);
      this.syncBranchMeta(m);
      this.store.saveWorld(world);
      this.callbacks.onWorldUpdate(world, 'world_state');
    }

    return {
      ending: world.ending || null,
      unlockedEndingIds: world.unlockedEndingIds || [],
      catalog: ENDING_CATALOG,
    };
  }

  /**
   * Real-time God-Mode & Protagonist Intervention processor.
   */
  public async applyIntervention(
    worldId: string,
    payload: InterventionPayload
  ): Promise<{
    world: WorldState;
    feedback: string;
    npcReply?: {
      npcName: string;
      reply: string;
      innerMonologue: string;
      isDeceptive: boolean;
      engineUsed?: string;
      fallbackReason?: string;
      latencyMs?: number;
      moodShiftNote?: string;
    };
    discoveredClue?: ClueItem;
    engineUsed?: string;
    fallbackReason?: string;
    latencyMs?: number;
    moodShiftNote?: string;
  }> {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    const world = managed.active;
    this.ensureV2State(world);

    const tick = world.environment.tick;
    const budget = world.fateBudget!;
    let feedback = '已应用世界干预';
    let npcReply:
      | {
          npcName: string;
          reply: string;
          innerMonologue: string;
          isDeceptive: boolean;
          engineUsed?: string;
          fallbackReason?: string;
          latencyMs?: number;
          moodShiftNote?: string;
        }
      | undefined;
    let discoveredClue: ClueItem | undefined;
    let engineUsed: string | undefined;
    let fallbackReason: string | undefined;
    let latencyMs: number | undefined;
    let moodShiftNote: string | undefined;

    if (payload.kind === 'rule_update' && payload.rules) {
      const r = world.environment.rules;
      if (payload.rules.informationTransparency !== undefined) {
        r.informationTransparency = safeClamp(
          payload.rules.informationTransparency,
          0,
          100,
          r.informationTransparency
        );
      }
      if (payload.rules.resourceScarcity !== undefined) {
        r.resourceScarcity = safeClamp(payload.rules.resourceScarcity, 0, 100, r.resourceScarcity);
      }
      if (payload.rules.rumorVirality !== undefined) {
        r.rumorVirality = safeClamp(payload.rules.rumorVirality, 0, 100, r.rumorVirality);
      }
      if (payload.rules.orderEnforcement !== undefined) {
        r.orderEnforcement = safeClamp(payload.rules.orderEnforcement, 0, 100, r.orderEnforcement);
      }
      feedback = '实时世界规则参数已生效，群体行为与舆论演化正在重算。';
    } else if (payload.kind === 'weather_change' && payload.weather) {
      world.environment.weather = payload.weather;
      feedback = `天气已切换为 ${payload.weather}`;
    } else if (payload.kind === 'whisper' && payload.targetNpcId && payload.message) {
      const npc = world.npcs.find((n) => n.id === payload.targetNpcId);
      if (!npc) throw new Error('Target NPC not found');

      if (!budget.unlimitedSandbox) {
        if (budget.points < budget.whisperCost) {
          throw new Error(
            `命运点不足（悄悄托梦需要 ${budget.whisperCost} 点，当前仅剩 ${budget.points} 点）。请推进推演回复命运点或切换「无限沙盒」。`
          );
        }
        budget.points = safeClamp(budget.points - budget.whisperCost, 0, budget.maxPoints, 0);
      }

      npc.pendingWhispers.push(payload.message.trim());
      npc.currentBubble = {
        text: `（心头一震…）`,
        kind: 'whisper',
        tick,
      };
      world.events.push({
        id: `ev_wh_${tick}_${Date.now().toString(36)}`,
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'intervention',
        title: `造物主托梦 → ${npc.name}`,
        description: `一道隐秘念头被悄然植入 ${npc.name} 的潜意识：“${payload.message.trim()}”`,
        zoneId: npc.zoneId,
        actorIds: [npc.id],
        impact: {},
        severity: 'medium',
      });
      feedback = `已向 ${npc.name} 植入潜意识低语，下一刻起 TA 将据此自主思考与行动！`;
    } else if (payload.kind === 'player_speak' && payload.message) {
      const msg = payload.message.trim();
      world.player.lastStatement = msg;
      const targetNpc =
        (payload.targetNpcId && world.npcs.find((n) => n.id === payload.targetNpcId)) ||
        world.npcs.find((n) => n.zoneId === world.player.zoneId) ||
        world.npcs[0];

      if (targetNpc) {
        // Move player close to target NPC's zone
        SpatialEngine.movePlayer(world, undefined, targetNpc.zoneId);
        const promiseOutcome = trackPlayerPromiseAndDetectHypocrisy(world, msg, [targetNpc.id]);
        const res = await this.core.processDirectDialogue(
          world,
          targetNpc,
          msg,
          this.callbacks.onThoughtStream,
          { freshHypocrisyExposure: promiseOutcome.exposure }
        );
        engineUsed = res.engineUsed;
        fallbackReason = res.fallbackReason;
        latencyMs = res.latencyMs;
        moodShiftNote = res.moodShiftNote;
        npcReply = {
          npcName: targetNpc.name,
          reply: res.reply,
          innerMonologue: res.innerMonologue,
          isDeceptive: res.isDeceptive,
          engineUsed: res.engineUsed,
          fallbackReason: res.fallbackReason,
          latencyMs: res.latencyMs,
          moodShiftNote: res.moodShiftNote,
        };

        if (promiseOutcome.exposure) {
          this.callbacks.onNotification(world.worldId, {
            level: 'crisis',
            title: `言行反噬：${promiseOutcome.exposure.exposerNpcName}拆穿两面承诺`,
            message: `公信力 -${promiseOutcome.exposure.credibilityPenalty}！你此前对${promiseOutcome.exposure.earlierAudience}的承诺被当面翻出。`,
          });
        }

        // Reward investigative dialogue by unlocking NPC's secret clue if matched!
        const clueCatalog = getCluesForScenario(world);
        const ownedIds = new Set((world.clues || []).map((c) => c.id));
        const matchedClue = clueCatalog.find(
          (c) =>
            !ownedIds.has(c.id) &&
            (c.sourceNpcId === targetNpc.id ||
              (c.zoneId === targetNpc.zoneId && c.keywords.some((kw) => msg.includes(kw)))) &&
            (c.keywords.some((kw) => msg.includes(kw)) || world.player.credibility >= 60)
        );
        if (matchedClue) {
          discoveredClue = this.addClueToDossier(world, matchedClue, tick);
          const hist = targetNpc.playerConversationHistory;
          if (hist && hist.length > 0) {
            hist[hist.length - 1].discoveredClueTitle = matchedClue.title;
          }
          feedback = `${targetNpc.name} 回应了你，并在交谈中吐露了关键线索《${matchedClue.title}》！`;
        } else if (promiseOutcome.exposure) {
          feedback = `${targetNpc.name} 当面揭穿你前后两面承诺（公信力 -${promiseOutcome.exposure.credibilityPenalty}）！`;
        } else {
          feedback = `${targetNpc.name} 回应了你的话，并已写入其记忆与图谱。`;
        }
      }
    } else if (payload.kind === 'fate_card' && payload.cardId) {
      const card = world.fateCards.find((c) => c.id === payload.cardId);
      if (!card) throw new Error('Fate card not found');

      // Enforce card cooldown deterministically
      if (card.lastUsedTick !== undefined && tick - card.lastUsedTick < card.cooldownTicks) {
        const remaining = card.cooldownTicks - (tick - card.lastUsedTick);
        throw new Error(`命运卡牌【${card.title}】冷却中，还需推进 ${remaining} 刻才可再次使用。`);
      }

      // Enforce tactical Fate Points budget unless Unlimited Sandbox is active
      const cost = card.fateCost ?? budget.cardCostDefault;
      if (!budget.unlimitedSandbox) {
        if (budget.points < cost) {
          throw new Error(
            `命运点不足（卡牌【${card.title}】需 ${cost} 点，当前仅剩 ${budget.points} 点）。请推进推演回复命运点，或开启「无限沙盒」模式。`
          );
        }
        budget.points = safeClamp(budget.points - cost, 0, budget.maxPoints, 0);
      }

      card.lastUsedTick = tick;

      if (card.effects.vitals) {
        this.applyVitalDelta(world, card.effects.vitals);
      }
      if (card.effects.weather) {
        world.environment.weather = card.effects.weather;
      }
      if (card.effects.ruleDelta) {
        this.applyRuleDelta(world, card.effects.ruleDelta);
      }
      if (card.effects.ledgerDelta) {
        this.applyLedgerDelta(world, card.effects.ledgerDelta);
      }

      if (card.effects.rumor) {
        const seedActors = world.npcs.slice(0, 3);
        const newRumor = {
          id: `rum_card_${tick}_${Date.now().toString(36)}`,
          title: card.effects.rumor.title,
          content: card.effects.rumor.content,
          originActorId: seedActors[0]?.id || 'god',
          originActorName: '匿名引爆点',
          createdAtTick: tick,
          truthfulness: safeClamp(card.effects.rumor.truthfulness, 0, 100, 40),
          virality: safeClamp(card.effects.rumor.virality, 0, 100, 80),
          emotionalCharge: card.effects.rumor.emotionalCharge,
          carrierIds: seedActors.map((n) => n.id),
          believerIds: seedActors.slice(0, 2).map((n) => n.id),
          mutationHistory: [],
        };
        world.rumors.unshift(newRumor);
        for (const a of seedActors) {
          if (!a.knownRumorIds.includes(newRumor.id)) a.knownRumorIds.push(newRumor.id);
        }
        LocalTemporalGraphRAG.upsertRumorIntoGraph(world.graph, newRumor, tick);
      }

      // Jolt NPCs emotionally (including trust!)
      for (const npc of world.npcs) {
        if ((card.effects.vitals?.panic ?? 0) > 0) {
          npc.emotions.fear = safeClamp(
            npc.emotions.fear + (card.effects.vitals?.panic ?? 0) * 0.7,
            0,
            100,
            npc.emotions.fear
          );
          npc.emotions.stress = safeClamp(npc.emotions.stress + 8, 0, 100, npc.emotions.stress);
        }
        if ((card.effects.vitals?.panic ?? 0) < 0) {
          npc.emotions.fear = safeClamp(
            npc.emotions.fear + (card.effects.vitals?.panic ?? 0) * 0.55,
            0,
            100,
            npc.emotions.fear
          );
          npc.emotions.stress = safeClamp(npc.emotions.stress - 6, 0, 100, npc.emotions.stress);
        }
        if ((card.effects.vitals?.trust ?? 0) !== 0) {
          const td = card.effects.vitals?.trust ?? 0;
          npc.emotions.trust = safeClamp(npc.emotions.trust + td * 0.65, 0, 100, npc.emotions.trust);
          if (td > 0) {
            npc.emotions.hope = safeClamp(npc.emotions.hope + td * 0.5, 0, 100, npc.emotions.hope);
          } else {
            npc.emotions.anger = safeClamp(npc.emotions.anger + Math.abs(td) * 0.4, 0, 100, npc.emotions.anger);
          }
        }
        npc.memories.push({
          id: `mem_card_${tick}_${npc.avatarSeed}_${Date.now().toString(36)}`,
          tick,
          summary: `突发变故【${card.title}】：${card.description.slice(0, 42)}`,
          category: 'event',
          salience: 0.92,
          emotionalImpact: (card.effects.vitals?.panic ?? 0) > 0 ? -0.6 : 0.45,
          relatedNpcIds: [],
        });
        if (npc.memories.length > 24) npc.memories.shift();
      }

      const ev: WorldEvent = {
        id: `ev_card_${tick}_${Date.now().toString(36)}`,
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'intervention',
        title: `命运卡牌触发：${card.title}`,
        description: card.description,
        zoneId: payload.targetZoneId || world.zones[0]?.id,
        actorIds: world.npcs.slice(0, 4).map((n) => n.id),
        impact: card.effects.vitals || {},
        severity: 'high',
      };
      world.events.push(ev);
      world.environment.headline = `【突发干预】${card.title} — ${card.subtitle}`;
      LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
      if (world.latestTurnBeat && world.latestTurnBeat.tick === tick) {
        const cardChange: TurnBeatChange = {
          tag: '出招',
          actorName: world.playerPersona?.roleName || world.player.name,
          summary: trimCleanBeatText(`打出剧情牌「${card.title}」，${card.subtitle}`, 44),
          tone: (card.effects.vitals?.panic ?? 0) > 0 ? 'crisis' : 'twist',
        };
        world.latestTurnBeat.headline = trimCleanBeatText(`${card.title}：${card.subtitle}`, 48);
        world.latestTurnBeat.changes = [cardChange, ...world.latestTurnBeat.changes.slice(0, 2)];
      }
      feedback = `命运卡牌【${card.title}】已降临世界！`;
    } else if (payload.kind === 'custom_event' && payload.message) {
      if (!budget.unlimitedSandbox) {
        if (budget.points < budget.customEventCost) {
          throw new Error(
            `命运点不足（自定义突发设定需 ${budget.customEventCost} 点，当前仅剩 ${budget.points} 点）。`
          );
        }
        budget.points = safeClamp(budget.points - budget.customEventCost, 0, budget.maxPoints, 0);
      }

      const title = payload.title?.trim() || `突发异变：${payload.message.trim().slice(0, 16)}`;
      const msg = payload.message.trim();
      const isPositive = /涨薪|补贴|救援|透明|公开|和解|物资到达|丰收|放粮|和平|好消息/.test(msg);
      const isCrisis = /停电|泄露|爆炸|封锁|裁员|暴涨|失踪|疫情|罢工|内鬼|崩盘|洪灾|恐慌|断网/.test(msg);

      if (isPositive && !isCrisis) {
        this.applyVitalDelta(world, { trust: 10, morale: 12, panic: -11, resources: 8 });
      } else {
        this.applyVitalDelta(world, { panic: 14, order: -9, trust: -8 });
      }

      for (const npc of world.npcs) {
        npc.memories.push({
          id: `mem_ce_${tick}_${npc.avatarSeed}_${Date.now().toString(36)}`,
          tick,
          summary: `突发事件【${title}】：${msg.slice(0, 44)}`,
          category: 'event',
          salience: 0.96,
          emotionalImpact: isPositive && !isCrisis ? 0.6 : -0.7,
          relatedNpcIds: [],
        });
        if (npc.memories.length > 24) npc.memories.shift();
        if (isPositive && !isCrisis) {
          npc.emotions.hope = safeClamp(npc.emotions.hope + 12, 0, 100, npc.emotions.hope);
          npc.emotions.trust = safeClamp(npc.emotions.trust + 9, 0, 100, npc.emotions.trust);
          npc.emotions.fear = safeClamp(npc.emotions.fear - 9, 0, 100, npc.emotions.fear);
        } else {
          npc.emotions.fear = safeClamp(npc.emotions.fear + 13, 0, 100, npc.emotions.fear);
          npc.emotions.trust = safeClamp(npc.emotions.trust - 7, 0, 100, npc.emotions.trust);
          npc.emotions.stress = safeClamp(npc.emotions.stress + 11, 0, 100, npc.emotions.stress);
        }
      }

      const ev: WorldEvent = {
        id: `ev_cust_${tick}_${Date.now().toString(36)}`,
        tick,
        clockLabel: world.environment.clockLabel,
        kind: 'intervention',
        title,
        description: msg,
        zoneId: payload.targetZoneId,
        actorIds: world.npcs.slice(0, 4).map((n) => n.id),
        impact: isPositive && !isCrisis ? { trust: 10, panic: -11 } : { panic: 14, order: -9 },
        severity: 'critical',
      };
      world.events.push(ev);
      world.environment.headline = `【实时设定】${title}`;
      LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
      feedback = `自定义世界事件【${title}】已广播至全城，所有角色正在重构判断！`;
    }

    this.enforceWorldInvariants(world);
    this.refreshMissionProgress(world);
    this.syncBranchMeta(managed);
    this.store.saveWorld(world);
    this.callbacks.onWorldUpdate(world, 'world_state');
    return { world, feedback, npcReply, discoveredClue, engineUsed, fallbackReason, latencyMs, moodShiftNote };
  }

  /**
   * Multiverse Branching: Snapshots the active branch and forks a brand-new
   * divergent Worldline from the current tick!
   */
  public forkBranch(worldId: string, label?: string, reason?: string): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    this.pause(worldId);

    const current = managed.active;
    this.ensureV2State(current);
    this.syncBranchMeta(managed);
    managed.branchSnapshots.set(current.activeBranchId, deepClone(current));

    const branchIndex = current.branches.length;
    const greek = BRANCH_GREEK[branchIndex] || `W${branchIndex + 1}`;
    const newBranchId = `branch_${Date.now().toString(36)}_${branchIndex}`;
    const newLabel = label?.trim() || `世界线 ${greek} · 分叉@${current.environment.tick}刻`;
    const newReason =
      reason?.trim() ||
      `从 ${current.branches.find((b) => b.id === current.activeBranchId)?.label || '原点'} 注入新变量`;

    const newMeta: WorldlineBranchMeta = {
      id: newBranchId,
      label: newLabel,
      parentBranchId: current.activeBranchId,
      forkTick: current.environment.tick,
      forkReason: newReason,
      createdAt: new Date().toISOString(),
      currentTick: current.environment.tick,
      headline: current.environment.headline,
      vitals: deepClone(current.environment.vitals),
    };

    const updatedBranches = [...current.branches, newMeta];
    const sharedUnlocked = [...(current.unlockedEndingIds || [])];
    // Sync branch list & codex trophies across all stored branch snapshots
    for (const snap of managed.branchSnapshots.values()) {
      snap.branches = deepClone(updatedBranches);
      snap.unlockedEndingIds = [...sharedUnlocked];
    }

    const forkedWorld = deepClone(current);
    forkedWorld.activeBranchId = newBranchId;
    forkedWorld.branches = deepClone(updatedBranches);
    forkedWorld.unlockedEndingIds = [...sharedUnlocked];
    forkedWorld.latestReport = undefined;
    forkedWorld.ending = null;
    if (forkedWorld.status === 'completed') {
      forkedWorld.status = 'paused';
      forkedWorld.environment.maxTicks = Math.max(
        forkedWorld.environment.maxTicks,
        forkedWorld.environment.tick + 12
      );
    }
    forkedWorld.events.push({
      id: `ev_fork_${Date.now().toString(36)}`,
      tick: forkedWorld.environment.tick,
      clockLabel: forkedWorld.environment.clockLabel,
      kind: 'milestone',
      title: `世界线分裂：${newLabel}`,
      description: `蝴蝶效应分叉已建立（${newReason}）。现在注入不同变量，即可对比两条平行未来的结局差异！`,
      actorIds: [],
      impact: {},
      severity: 'medium',
    });

    managed.active = forkedWorld;
    managed.branchSnapshots.set(newBranchId, deepClone(forkedWorld));
    this.store.saveWorld(forkedWorld);
    this.callbacks.onWorldUpdate(forkedWorld, 'world_state');
    return forkedWorld;
  }

  public switchBranch(worldId: string, branchId: string): WorldState {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    this.pause(worldId);

    // Save current before switching
    this.syncBranchMeta(managed);
    managed.branchSnapshots.set(managed.active.activeBranchId, deepClone(managed.active));

    const target = managed.branchSnapshots.get(branchId);
    if (!target) throw new Error(`Branch ${branchId} not found`);

    const latestBranches = deepClone(managed.active.branches);
    const sharedUnlocked = [...(managed.active.unlockedEndingIds || [])];
    const restored = deepClone(target);
    restored.branches = latestBranches;
    restored.unlockedEndingIds = sharedUnlocked;
    restored.activeBranchId = branchId;
    if (restored.status === 'running') {
      restored.status = 'paused';
    }
    this.ensureV2State(restored);

    managed.active = restored;
    this.callbacks.onWorldUpdate(restored, 'world_state');
    return restored;
  }

  public compareBranches(worldId: string, branchAId: string, branchBId: string): WorldlineDiffReport {
    const managed = this.ensureManaged(worldId);
    if (!managed) throw new Error(`World ${worldId} not found`);
    this.syncBranchMeta(managed);
    managed.branchSnapshots.set(managed.active.activeBranchId, deepClone(managed.active));

    const worldA = managed.branchSnapshots.get(branchAId);
    const worldB = managed.branchSnapshots.get(branchBId);
    if (!worldA || !worldB) throw new Error('One or both branches not found');

    const metaA = managed.active.branches.find((b) => b.id === branchAId)!;
    const metaB = managed.active.branches.find((b) => b.id === branchBId)!;

    const vA = worldA.environment.vitals;
    const vB = worldB.environment.vitals;
    const vitalsDelta = {
      order: Math.round(vB.order - vA.order),
      trust: Math.round(vB.trust - vA.trust),
      resources: Math.round(vB.resources - vA.resources),
      panic: Math.round(vB.panic - vA.panic),
      morale: Math.round(vB.morale - vA.morale),
    };

    const avgVitalGap =
      (Math.abs(vitalsDelta.order) +
        Math.abs(vitalsDelta.trust) +
        Math.abs(vitalsDelta.resources) +
        Math.abs(vitalsDelta.panic) +
        Math.abs(vitalsDelta.morale)) /
      5;

    const npcFateDiffs = worldA.npcs.map((nA) => {
      const nB = worldB.npcs.find((x) => x.id === nA.id) || nA;
      const zoneAName = worldA.zones.find((z) => z.id === nA.zoneId)?.name || nA.zoneId;
      const zoneBName = worldB.zones.find((z) => z.id === nB.zoneId)?.name || nB.zoneId;
      const stanceDiff = Math.round((nB.beliefs[0]?.stance ?? 0) - (nA.beliefs[0]?.stance ?? 0));
      const moodChanged = nA.dominantMood !== nB.dominantMood;
      return {
        npcId: nA.id,
        npcName: nA.name,
        role: nA.role,
        moodA: nA.dominantMood,
        moodB: nB.dominantMood,
        zoneA: zoneAName,
        zoneB: zoneBName,
        beliefShiftSummary: moodChanged
          ? `情绪从【${nA.dominantMood}】转向【${nB.dominantMood}】，立场偏移 ${stanceDiff >= 0 ? `+${stanceDiff}` : stanceDiff}`
          : `核心立场偏移 ${stanceDiff >= 0 ? `+${stanceDiff}` : stanceDiff}，活动于${zoneBName}`,
      };
    });

    const changedMoodCount = npcFateDiffs.filter((d) => d.moodA !== d.moodB).length;
    const divergenceIndex = safeClamp(
      Math.round(avgVitalGap * 1.35 + (changedMoodCount / Math.max(1, npcFateDiffs.length)) * 45),
      0,
      100,
      0
    );

    const titlesA = new Set(worldA.events.map((e) => e.title));
    const uniqueB = worldB.events.filter((e) => !titlesA.has(e.title)).slice(-4);
    const keyDivergenceMoments = uniqueB.map((e) => `[${e.clockLabel}] ${e.title}`);

    const summary =
      divergenceIndex >= 55
        ? `强蝴蝶效应分叉（偏移指数 ${divergenceIndex}%）：【${metaB.label}】与【${metaA.label}】走向了截然不同的社会演化轨迹，${changedMoodCount} 位核心角色的命运与心态发生逆转。`
        : divergenceIndex >= 22
          ? `中度演化分叉（偏移指数 ${divergenceIndex}%）：关键干预正在逐步放大差异，恐慌差值 ${vitalsDelta.panic >= 0 ? '+' : ''}${vitalsDelta.panic}、信任差值 ${vitalsDelta.trust >= 0 ? '+' : ''}${vitalsDelta.trust}。`
          : `轻度分叉（偏移指数 ${divergenceIndex}%）：两条世界线尚处于分叉初期，建议在【${metaB.label}】注入更强变量并推进 6–10 刻观察级联效应。`;

    return {
      branchA: metaA,
      branchB: metaB,
      divergenceIndex,
      vitalsDelta,
      seriesA: worldA.vitalsHistory,
      seriesB: worldB.vitalsHistory,
      npcFateDiffs,
      keyDivergenceMoments,
      summary,
    };
  }

  public attachReport(worldId: string, report: SimulationReport): SimulationReport {
    const managed = this.ensureManaged(worldId);
    if (!managed) return report;
    const synced = this.syncReportWithEnding(managed.active, report);
    managed.active.latestReport = synced;
    const activeMeta = managed.active.branches.find((b) => b.id === managed.active.activeBranchId);
    if (activeMeta) activeMeta.archetypeTag = synced.archetypeTitle;
    this.syncBranchMeta(managed);
    this.store.saveWorld(managed.active);
    this.callbacks.onWorldUpdate(managed.active, 'world_state');
    return synced;
  }

  private syncReportWithEnding(world: WorldState, report: SimulationReport): SimulationReport {
    if (!world.ending) return report;
    const rec = world.ending;
    const end = rec.ending;
    const shortName = (end.title.split(/[·\s]/)[0] || end.title).trim();
    const badge =
      end.rank === 'CHAOS'
        ? `混沌·${shortName.slice(0, 2)}`
        : `${end.rank}·${shortName.slice(0, 4)}`;

    const isExternalAiReport = Boolean(
      report.aiVerdict || (report.engineUsed && !/Local/i.test(report.engineUsed))
    );

    return {
      ...report,
      archetypeBadge: badge,
      archetypeTitle: `${end.rank}级结局 · ${end.title}`,
      dramaticHeadline: `${end.title}：《${world.title}》${
        rec.missionCompleted ? '使命达成收官' : `第${rec.unlockedAtTick}幕终局定音`
      }`,
      subHeadline: `${rec.worldlineLabel} · 评分 ${rec.score}/1000 · 关键线索 ${rec.keyStats.cluesFound} 条 · 危机抉择 ${rec.keyStats.dilemmasResolved} 次`,
      executiveSummary:
        isExternalAiReport || report.executiveSummary?.includes(end.title)
          ? report.executiveSummary
          : `${end.verdict} ${report.executiveSummary || end.epilogue}`,
    };
  }

  public disposeAll(): void {
    for (const m of this.worlds.values()) {
      this.stopTimer(m);
    }
  }

  // ---- Internal Helpers ----------------------------------------------------

  private ensureV2State(world: WorldState): void {
    hydrateCharacterDepth(world);
    if (!world.availableMissions || world.availableMissions.length === 0) {
      world.availableMissions = buildMissionsForScenario(world.scenarioId);
    }
    if (!world.activeMission) {
      world.activeMission = deepClone(world.availableMissions[0]);
    }
    if (!world.fateBudget) {
      world.fateBudget = {
        points: 8,
        maxPoints: 12,
        regenPerTick: 1,
        unlimitedSandbox: false,
        cardCostDefault: 2,
        whisperCost: 1,
        customEventCost: 2,
      };
    }
    if (world.activeDilemma === undefined) world.activeDilemma = null;
    if (!world.resolvedDilemmas) world.resolvedDilemmas = [];
    if (!world.pendingRipples) world.pendingRipples = [];
    if (!world.clues) world.clues = [];
    if (!world.confrontations) world.confrontations = [];
    if (world.ending === undefined) world.ending = null;
    if (!world.unlockedEndingIds) world.unlockedEndingIds = [];
    if (world.contradictionsDetected === undefined) world.contradictionsDetected = 0;
    if (!world.turnBeats) world.turnBeats = [];
    if (world.latestTurnBeat === undefined) {
      world.latestTurnBeat = world.turnBeats.length > 0 ? world.turnBeats[world.turnBeats.length - 1] : null;
    }
    if (!world.playableRoles || world.playableRoles.length === 0) {
      world.playableRoles = buildDefaultRolesForScenario({
        id: world.scenarioId,
        title: world.title,
        npcs: world.npcs,
      });
    }
    if (world.playerPersona === undefined) {
      const godRole = world.playableRoles.find((r) => r.mode === 'god') || world.playableRoles[0];
      world.playerPersona = godRole ? buildPersonaFromRole(godRole) : null;
    }
    if (!world.groupDialogues) world.groupDialogues = [];
    if (!world.narrativeFlags) world.narrativeFlags = [];
    if (world.fogOfWarEnabled === undefined) world.fogOfWarEnabled = false;
    if (world.fogRevealed === undefined) world.fogRevealed = false;
    if (!world.epistemicIntelLog) world.epistemicIntelLog = [];
    if (!world.playerPromises) world.playerPromises = [];
    if (!world.hypocrisyExposures) world.hypocrisyExposures = [];
    if (!world.hotSeatPlayers) world.hotSeatPlayers = [];
    if (world.hotSeatPrivacyCurtain === undefined) world.hotSeatPrivacyCurtain = false;
    if (!world.povTimeline) {
      world.povTimeline = world.playerPersona
        ? [
            {
              fromTick: 0,
              roleName: world.playerPersona.roleName,
              npcId: world.playerPersona.npcId,
              title: world.playerPersona.title,
            },
          ]
        : [];
    }
    if (world.domainPackId === undefined) {
      const defaultPackId = resolveDefaultDomainPackId(world.scenarioId);
      if (defaultPackId) {
        world.domainPackId = defaultPackId;
        const pack = getDomainLawPack(defaultPackId);
        if (pack) {
          if (!world.scenarioLedger || world.scenarioLedger.length === 0) {
            world.scenarioLedger = cloneDomainLawPackLedger(pack.id);
          }
          if (!world.institutionalRules || world.institutionalRules.length === 0) {
            world.institutionalRules = [...pack.institutionalRules];
          }
        }
      }
    }
  }

  private releaseCurrentRoleNpc(world: WorldState): void {
    const prevNpcId = world.playerPersona?.mode === 'role' ? world.playerPersona.npcId : undefined;
    if (!prevNpcId) return;
    const prevNpc = world.npcs.find((n) => n.id === prevNpcId);
    if (prevNpc && prevNpc.currentActivity === '由你亲自掌控行动') {
      prevNpc.currentActivity = '恢复自主研判局势';
    }
  }

  private activateHotSeat(world: WorldState, seat: HotSeatPlayer): void {
    world.playMode = 'player';
    world.playerPersona = {
      mode: 'role',
      roleId: seat.id,
      npcId: seat.npcId,
      roleName: seat.roleName,
      title: seat.title,
      goalSummary: seat.goalSummary,
    };
    world.player.name = seat.roleName;
    world.player.role = seat.title;

    const npc = world.npcs.find((n) => n.id === seat.npcId);
    if (npc) {
      npc.currentActivity = '由你亲自掌控行动';
      SpatialEngine.movePlayer(world, undefined, npc.zoneId);
    }

    this.recordPovTransition(world, seat.roleName, seat.title, seat.npcId, seat.seatName);
  }

  private recordPovTransition(
    world: WorldState,
    roleName: string,
    title: string,
    npcId?: string,
    seatName?: string
  ): void {
    if (!world.povTimeline) world.povTimeline = [];
    const tick = world.environment.tick;
    const prev = world.povTimeline[world.povTimeline.length - 1];
    if (
      prev &&
      prev.toTick === undefined &&
      prev.roleName === roleName &&
      prev.npcId === npcId &&
      prev.seatName === seatName
    ) {
      return;
    }
    if (prev && prev.toTick === undefined) {
      prev.toTick = tick;
    }
    world.povTimeline.push({
      fromTick: tick,
      roleName,
      npcId,
      title,
      ...(seatName ? { seatName } : {}),
    });
  }

  private recordDistantEpistemicIntel(
    world: WorldState,
    prevEventCount: number,
    prevConfrontationCount: number
  ): void {
    const playerZoneId = getPlayerCurrentZoneId(world);
    if (!playerZoneId) return;
    if (!world.epistemicIntelLog) world.epistemicIntelLog = [];

    const tick = world.environment.tick;
    const isHist =
      world.theme === 'changan' ||
      world.scenarioId === 'ming_silk_reform' ||
      world.scenarioId === 'palace_tea' ||
      world.scenarioId === 'chibi_eve' ||
      world.scenarioId === 'changan_grain';

    const pushIntel = (entry: Omit<EpistemicIntelEntry, 'id' | 'tick' | 'clockLabel'>) => {
      if (!entry.zoneId || entry.zoneId === playerZoneId) return;
      const dup = world.epistemicIntelLog!.some(
        (existing) =>
          existing.tick === tick &&
          existing.zoneId === entry.zoneId &&
          existing.headline === entry.headline
      );
      if (dup) return;
      world.epistemicIntelLog!.push({
        id: `intel_${tick}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        tick,
        clockLabel: world.environment.clockLabel,
        ...entry,
      });
      if (world.epistemicIntelLog!.length > 60) {
        world.epistemicIntelLog!.shift();
      }
    };

    // 1. Distant NPC-to-NPC Confrontations
    const newConfs = (world.confrontations || []).slice(prevConfrontationCount);
    for (const scene of newConfs) {
      if (!scene.zoneId || scene.zoneId === playerZoneId) continue;
      const firstLine = scene.exchanges[0]
        ? `${scene.exchanges[0].speakerName}厉声道：「${scene.exchanges[0].speech.slice(0, 52)}」`
        : '';
      const secondLine = scene.exchanges[1]
        ? `${scene.exchanges[1].speakerName}回敬：「${scene.exchanges[1].speech.slice(0, 48)}」`
        : '';
      pushIntel({
        zoneId: scene.zoneId,
        zoneName: scene.zoneName,
        actorNames: [scene.initiatorName, scene.targetName],
        headline: `${scene.zoneName}爆发暗室争执`,
        publicRumoredVersion: isHist
          ? `坊间隐约风闻「${scene.zoneName}」刚才灯火骤乱、拍案声隔墙可闻，却无人听清究竟是谁与谁撕破了脸。`
          : `外围小群只传「${scene.zoneName}」刚才闭门争吵得极凶，气氛瞬间跌到冰点，但具体反目原因众说纷纭。`,
        hiddenReality: `${scene.initiatorName}与${scene.targetName}在${scene.zoneName}因「${scene.triggerReason}」当场翻脸：${[firstLine, secondLine].filter(Boolean).join('；')}。结果：${scene.outcomeSummary}`,
        reliability: 'distorted',
      });
    }

    // 2. Distant Breaking Points & Secret Milestones / Conflicts
    const newTickEvents = world.events.slice(prevEventCount);
    for (const ev of newTickEvents) {
      const actor = ev.actorIds[0] ? world.npcs.find((n) => n.id === ev.actorIds[0]) : undefined;
      const evZoneId = ev.zoneId || actor?.zoneId;
      if (!evZoneId || evZoneId === playerZoneId) continue;
      const zoneName = SpatialEngine.findZoneById(world, evZoneId)?.name || evZoneId;
      const actorNames = ev.actorIds
        .map((id) => world.npcs.find((n) => n.id === id)?.name)
        .filter((name): name is string => Boolean(name));

      if (ev.kind === 'breaking_point') {
        pushIntel({
          zoneId: evZoneId,
          zoneName,
          actorNames: actorNames.length > 0 ? actorNames : ['关键人物'],
          headline: `${zoneName}暗潮剧变`,
          publicRumoredVersion: isHist
            ? `外间只传「${zoneName}」方才有人神色骤沉、急遣心腹闭门密议，旁人皆以为不过是寻常公干。`
            : `外间只见「${zoneName}」突然拉响内部警觉、有人匆匆离席，许多人还以为只是常规分歧。`,
          hiddenReality: `${actor ? `${actor.name}（${actor.role}）` : '核心人物'}在${zoneName}彻底突破心理防线（${actor?.breakingPointLabel || ev.title}）：${ev.description}`,
          reliability: 'intercepted',
        });
      } else if (
        ev.kind === 'milestone' ||
        ev.kind === 'rumor_outbreak' ||
        ev.kind === 'crisis' ||
        ev.kind === 'conflict' ||
        ev.kind === 'turning_point'
      ) {
        pushIntel({
          zoneId: evZoneId,
          zoneName,
          actorNames: actorNames.length > 0 ? actorNames : ['暗线人物'],
          headline: `${zoneName}异动风声`,
          publicRumoredVersion: isHist
            ? `远处传来零星风声，称「${zoneName}」一带人影往来频密、似有大事暗中落地，真假难辨。`
            : `匿名渠道传出模糊消息，称「${zoneName}」刚刚出现了足以改写局面的异动，但核心细节被严密捂住。`,
          hiddenReality: `【${ev.title}】${ev.description}`,
          reliability: ev.kind === 'rumor_outbreak' ? 'rumor' : 'distorted',
        });
      }
    }
  }

  private synthesizeTurnBeat(
    world: WorldState,
    snapshot: {
      prevVitals: { order: number; trust: number; resources: number; panic: number };
      prevEventCount: number;
      prevConfrontationCount: number;
      prevPostIds: Set<string>;
      prevRumorIds: Set<string>;
      prevNpcMoods: Map<string, DominantMood>;
    }
  ): TurnBeat {
    const tick = world.environment.tick;
    const v = world.environment.vitals;
    const vitalDeltas = {
      order: Math.round(v.order - snapshot.prevVitals.order),
      trust: Math.round(v.trust - snapshot.prevVitals.trust),
      resources: Math.round(v.resources - snapshot.prevVitals.resources),
      panic: Math.round(v.panic - snapshot.prevVitals.panic),
    };

    const tickEvents = world.events.slice(snapshot.prevEventCount);
    const tickConfrontations = (world.confrontations || []).slice(snapshot.prevConfrontationCount);
    const tickPosts = world.posts.filter((p) => !snapshot.prevPostIds.has(p.id) && p.tick === tick);
    const tickRumors = world.rumors.filter((r) => !snapshot.prevRumorIds.has(r.id) && r.createdAtTick === tick);
    const zoneNameById = (zId?: string) => (zId ? world.zones.find((z) => z.id === zId)?.name : undefined);
    const npcById = new Map(world.npcs.map((n) => [n.id, n]));

    const changes: TurnBeatChange[] = [];
    const spotlightIds: string[] = [];
    const seenActorKeys = new Set<string>();

    const pushChange = (change: TurnBeatChange, actorIds: string[]) => {
      if (changes.length >= 3) return;
      const key = `${change.tag}:${change.actorName}`;
      if (seenActorKeys.has(key)) return;
      seenActorKeys.add(key);
      changes.push({
        ...change,
        summary: trimCleanBeatText(change.summary, 44),
      });
      for (const id of actorIds) {
        if (id && id !== 'player' && npcById.has(id) && !spotlightIds.includes(id)) {
          spotlightIds.push(id);
        }
      }
    };

    // 1. Live NPC-to-NPC Confrontation this tick (highest drama!)
    for (const scene of tickConfrontations) {
      pushChange(
        {
          tag: '冲突',
          actorName: scene.initiatorName,
          targetName: scene.targetName,
          zoneName: scene.zoneName,
          summary: `${scene.initiatorName}与${scene.targetName}在${scene.zoneName}当面撕破脸`,
          tone: 'crisis',
        },
        [scene.initiatorId, scene.targetId]
      );
    }

    // 2. Character Breaking Point this tick
    for (const ev of tickEvents.filter((e) => e.kind === 'breaking_point')) {
      const actor = ev.actorIds[0] ? npcById.get(ev.actorIds[0]) : undefined;
      const actorName = actor?.name || '关键人物';
      const label = actor?.breakingPointLabel || sanitizeEventTitleForSpeech(ev.title);
      pushChange(
        {
          tag: '变故',
          actorName,
          zoneName: zoneNameById(ev.zoneId || actor?.zoneId),
          summary: `${actorName}忍无可忍：${label}`,
          tone: 'twist',
        },
        actor ? [actor.id] : []
      );
    }

    // 3. New Crisis Dilemma triggered this tick
    if (world.activeDilemma && world.activeDilemma.triggeredAtTick === tick) {
      const dil = world.activeDilemma;
      const isSelfDil =
        world.playerPersona?.mode === 'role' && world.playerPersona.npcId === dil.speakerNpcId;
      pushChange(
        {
          tag: '抉择',
          actorName: isSelfDil ? `你（${dil.speakerName}）` : dil.speakerName,
          zoneName: zoneNameById(dil.zoneId),
          summary: isSelfDil
            ? `轮到你（${dil.speakerName}）拍板：${sanitizeEventTitleForSpeech(dil.title)}`
            : `${dil.speakerName}等你拍板：${sanitizeEventTitleForSpeech(dil.title)}`,
          tone: 'crisis',
        },
        [dil.speakerNpcId]
      );
    }

    // 4. Delayed Ripple / Turning Point / Ending event
    for (const ev of tickEvents.filter(
      (e) => e.kind === 'turning_point' || e.kind === 'crisis' || (e.kind === 'dilemma' && e.title.startsWith('余波'))
    )) {
      const actor = ev.actorIds[0] ? npcById.get(ev.actorIds[0]) : undefined;
      pushChange(
        {
          tag: ev.kind === 'dilemma' ? '抉择' : '变故',
          actorName: actor?.name || '全局局势',
          zoneName: zoneNameById(ev.zoneId),
          summary: sanitizeEventTitleForSpeech(ev.title) || ev.description,
          tone: (ev.impact?.panic ?? 0) > 0 ? 'crisis' : 'twist',
        },
        ev.actorIds
      );
    }

    // 5. Newly hatched Rumor this tick
    for (const r of tickRumors) {
      const origin = npcById.get(r.originActorId);
      pushChange(
        {
          tag: '谣言',
          actorName: r.originActorName,
          zoneName: zoneNameById(origin?.zoneId),
          summary: `${r.originActorName}暗中放风：${r.title}`,
          tone: r.emotionalCharge === 'hope' ? 'positive' : 'drama',
        },
        origin ? [origin.id] : []
      );
    }

    // 6. High-salience NPC Speech / Move from this tick
    for (const post of tickPosts) {
      if (changes.length >= 3) break;
      const author = npcById.get(post.authorId);
      const zName = zoneNameById(post.zoneId);
      const tag: TurnBeatChange['tag'] =
        post.channel === 'street_gossip'
          ? '谣言'
          : post.channel === 'player_voice'
            ? '密谈'
            : post.channel === 'official_bulletin'
              ? '出招'
              : post.channel === 'public_square'
                ? '出招'
                : '密谈';
      const tone: TurnBeatChange['tone'] =
        post.sentiment >= 0.25 ? 'positive' : post.sentiment <= -0.45 ? 'crisis' : 'drama';
      const snippet = trimCleanBeatText(post.content, 24);
      pushChange(
        {
          tag,
          actorName: post.authorName,
          zoneName: zName,
          summary: `${post.authorName}${zName ? `在${zName}` : ''}开口：${snippet}`,
          tone,
        },
        author ? [author.id] : []
      );
    }

    // 7. Noticeable NPC Mood Shift (fills up to 2-3 changes if tick was quieter)
    for (const npc of world.npcs) {
      if (changes.length >= 3) break;
      const oldMood = snapshot.prevNpcMoods.get(npc.id);
      if (oldMood && oldMood !== npc.dominantMood) {
        const zName = zoneNameById(npc.zoneId);
        const phrase = MOOD_SHIFT_PHRASE[npc.dominantMood] || '神色骤变';
        pushChange(
          {
            tag: '心态波动',
            actorName: npc.name,
            zoneName: zName,
            summary: `${npc.name}${phrase}，在${zName || '现场'}暗自重算后手`,
            tone: npc.dominantMood === 'hopeful' || npc.dominantMood === 'calm' ? 'positive' : 'drama',
          },
          [npc.id]
        );
      }
    }

    // Guarantee at least 1 vivid beat even in ultra-calm ticks
    if (changes.length === 0) {
      const lead = [...world.npcs].sort((a, b) => b.lastSystem2Tick - a.lastSystem2Tick)[0] || world.npcs[0];
      if (lead) {
        const zName = zoneNameById(lead.zoneId);
        pushChange(
          {
            tag: '变故',
            actorName: lead.name,
            zoneName: zName,
            summary: `${lead.name}在${zName || '现场'}暗中试探风向，各方仍在静观其变`,
            tone: 'drama',
          },
          [lead.id]
        );
      }
    }

    // Ensure 1..3 spotlightNpcIds
    if (spotlightIds.length === 0) {
      const activeIds = [...world.npcs]
        .filter((n) => n.lastSystem2Tick === tick)
        .slice(0, 3)
        .map((n) => n.id);
      spotlightIds.push(...(activeIds.length > 0 ? activeIds : world.npcs.slice(0, 2).map((n) => n.id)));
    }

    const phaseRotation = ['暗流初涌', '风声渐紧', '步步试探', '剑拔弩张', '局势反转', '暗度陈仓', '风雨欲来', '终局摊牌'];
    let shortPhaseTitle = phaseRotation[(tick - 1) % phaseRotation.length];
    if (world.status === 'completed' || tick >= world.environment.maxTicks) {
      shortPhaseTitle = '终局定音';
    } else if (tickConfrontations.length > 0) {
      shortPhaseTitle = '正面交锋';
    } else if (world.activeDilemma && world.activeDilemma.triggeredAtTick === tick) {
      shortPhaseTitle = '生死拍板';
    } else if (tickEvents.some((e) => e.kind === 'breaking_point')) {
      shortPhaseTitle =
        world.theme === 'changan' || world.scenarioId === 'ming_silk_reform' || world.scenarioId === 'chibi_eve' || world.scenarioId === 'palace_tea'
          ? '孤注一掷'
          : '彻底破防';
    } else if (vitalDeltas.panic >= 8) {
      shortPhaseTitle = '风云突变';
    } else if (vitalDeltas.trust >= 8) {
      shortPhaseTitle = '破冰转机';
    }

    let headline = changes[0]?.summary || trimCleanBeatText(world.environment.headline, 44);
    if (tickConfrontations[0]) {
      headline = `${tickConfrontations[0].initiatorName}与${tickConfrontations[0].targetName}在${tickConfrontations[0].zoneName}公开翻脸！`;
    } else if (world.activeDilemma && world.activeDilemma.triggeredAtTick === tick) {
      headline = `关键抉择降临：${sanitizeEventTitleForSpeech(world.activeDilemma.title)}`;
    } else if (tickEvents.find((e) => e.kind === 'breaking_point')) {
      const bpEv = tickEvents.find((e) => e.kind === 'breaking_point')!;
      headline = trimCleanBeatText(bpEv.title, 48);
    } else if (world.status === 'completed' && world.ending) {
      headline = `终局定音：${world.ending.ending.title}`;
    }

    const bridgeFromPrevAct = this.computeBridgeFromPrevAct(world, {
      tick,
      vitalDeltas,
      changes,
      tickConfrontations,
      tickEvents,
    });

    return {
      tick,
      clockLabel: world.environment.clockLabel,
      actTitle: `第 ${tick} 幕 · ${shortPhaseTitle}`,
      headline,
      bridgeFromPrevAct,
      changes,
      vitalDeltas,
      spotlightNpcIds: spotlightIds.slice(0, 3),
    };
  }

  /**
   * Computes a concrete Act-to-Act Causal Bridge explicitly linking what the player
   * (or previous climax) did in `tick - 1` to what just erupted in `tick`!
   */
  private computeBridgeFromPrevAct(
    world: WorldState,
    ctx: {
      tick: number;
      vitalDeltas: { order: number; trust: number; resources: number; panic: number };
      changes: TurnBeatChange[];
      tickConfrontations: ConfrontationScene[];
      tickEvents: WorldEvent[];
    }
  ): string {
    const { tick, vitalDeltas, changes, tickConfrontations, tickEvents } = ctx;
    const prevTick = tick - 1;

    // 1. Identify what just erupted in THIS tick (effect clause)
    let effectClause = '';
    const bpEvent = tickEvents.find((e) => e.kind === 'breaking_point');
    const dueRipple = tickEvents.find((e) => e.kind === 'dilemma' && e.title.startsWith('余波'));

    if (world.status === 'completed' && world.ending) {
      effectClause = `本幕尘埃落定，最终锁定「${world.ending.ending.title}」`;
    } else if (tickConfrontations[0]) {
      const c = tickConfrontations[0];
      effectClause = `本幕${c.initiatorName}与${c.targetName}在${c.zoneName}当面撕破脸`;
    } else if (world.activeDilemma && world.activeDilemma.triggeredAtTick === tick) {
      effectClause = `本幕局势逼近生死线，触发关键拍板「${trimCleanBeatText(world.activeDilemma.title, 20)}」`;
    } else if (bpEvent) {
      const bpNpc = world.npcs.find((n) => n.id === bpEvent.actorIds[0]);
      const isHistWorld =
        world.theme === 'changan' ||
        world.scenarioId === 'ming_silk_reform' ||
        world.scenarioId === 'palace_tea' ||
        world.scenarioId === 'chibi_eve';
      effectClause = bpNpc
        ? `本幕${bpNpc.name}彻底坐不住，${isHistWorld ? '毅然亮剑触发' : '破防触发'}「${bpNpc.breakingPointLabel || trimCleanBeatText(bpEvent.title, 18)}」`
        : `本幕引爆临界变故「${trimCleanBeatText(bpEvent.title, 20)}」`;
    } else if (dueRipple) {
      effectClause = `本幕前因余波正式落地：${trimCleanBeatText(dueRipple.title, 22)}`;
    } else if (vitalDeltas.trust >= 6 && vitalDeltas.panic <= -4) {
      effectClause = `本幕信任显著回暖、恐慌降温，风向出现明显松动`;
    } else if (vitalDeltas.panic >= 6) {
      effectClause = `本幕紧张情绪连锁发酵，风声进一步蔓延`;
    } else if (changes[0]) {
      effectClause = `本幕${trimCleanBeatText(changes[0].summary, 28)}`;
    } else {
      effectClause = `本幕各方暗中调整筹码，局势继续发酵`;
    }

    // 2. Identify concrete player cause from prevTick (highest impact first!)
    const prevDilemma = [...(world.resolvedDilemmas || [])].reverse().find((d) => d.tick === prevTick);
    if (prevDilemma) {
      return `承接上一幕你拍板「${trimCleanBeatText(prevDilemma.choiceLabel, 20)}」 → ${effectClause}`;
    }

    const prevGroup = [...(world.groupDialogues || [])].reverse().find((g) => g.tick === prevTick);
    if (prevGroup) {
      const groupNames = prevGroup.targetNpcNames.slice(0, 3).join('、');
      return `承接上一幕你召集${groupNames}当面对质 → ${effectClause}`;
    }

    const prevEvConf = [...(world.confrontations || [])]
      .reverse()
      .find((c) => c.initiatorId === 'player' && c.tick === prevTick);
    if (prevEvConf) {
      return `承接上一幕你亮出铁证质询${prevEvConf.targetName} → ${effectClause}`;
    }

    const prevCardOrIntervention = [...world.events]
      .reverse()
      .find((e) => e.kind === 'intervention' && e.tick === prevTick);
    if (prevCardOrIntervention) {
      return `承接上一幕你打出「${trimCleanBeatText(prevCardOrIntervention.title, 18)}」 → ${effectClause}`;
    }

    // Check 1-on-1 direct chats at prevTick
    const chattedPrevTick = world.npcs
      .map((npc) => {
        const turns = (npc.playerConversationHistory || []).filter((t) => t.tick === prevTick);
        return turns.length > 0 ? { npc, lastTurn: turns[turns.length - 1], count: turns.length } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (chattedPrevTick.length > 0) {
      const lead = chattedPrevTick.sort((a, b) => b.count - a.count)[0];
      const actedThisTick =
        changes.some((ch) => ch.actorName === lead.npc.name) ||
        tickConfrontations.some((c) => c.initiatorId === lead.npc.id || c.targetId === lead.npc.id) ||
        bpEvent?.actorIds.includes(lead.npc.id);
      const actionVerb =
        lead.lastTurn.moodShiftNote && /慌了|震动|真怒|起疑/.test(lead.lastTurn.moodShiftNote)
          ? `步步紧逼并戳中${lead.npc.name}要害`
          : lead.lastTurn.moodShiftNote && /松口|稍缓/.test(lead.lastTurn.moodShiftNote)
            ? `与${lead.npc.name}私下斡旋试探`
            : `当面追问${lead.npc.name}口风`;
      if (
        actedThisTick &&
        !bpEvent &&
        !tickConfrontations[0] &&
        !(world.activeDilemma && world.activeDilemma.triggeredAtTick === tick) &&
        !(world.status === 'completed' && world.ending)
      ) {
        return `承接上一幕你${actionVerb} → 本幕${lead.npc.name}坐不住率先出招，引发连锁反应`;
      }
      return `承接上一幕你${actionVerb} → ${effectClause}`;
    }

    const prevClue = (world.clues || []).find((c) => c.discoveredAtTick === prevTick);
    if (prevClue) {
      return `承接上一幕你暗访查获《${trimCleanBeatText(prevClue.title, 16)}》 → ${effectClause}`;
    }

    // On finale/ending acts without an explicit prevTick action, pay off the player's
    // latest decisive turning point (dilemma choice, roundtable confrontation, or evidence)
    // instead of quoting ambient NPC chatter from prevBeat.headline.
    if (world.status === 'completed' && world.ending) {
      const latestDilemma = [...(world.resolvedDilemmas || [])].reverse().find((d) => d.tick < tick);
      if (latestDilemma) {
        return `承接你第 ${latestDilemma.tick} 幕拍板「${trimCleanBeatText(latestDilemma.choiceLabel, 24)}」的连锁余波 → ${effectClause}`;
      }
      const latestGroup = [...(world.groupDialogues || [])].reverse().find((g) => g.tick < tick);
      if (latestGroup) {
        const groupNames = latestGroup.targetNpcNames.slice(0, 3).join('、');
        return `承接你此前召集${groupNames}当面对质的连锁余波 → ${effectClause}`;
      }
      const latestEvConf = [...(world.confrontations || [])]
        .reverse()
        .find((c) => c.initiatorId === 'player' && c.tick < tick);
      if (latestEvConf) {
        return `承接你此前亮出铁证质询${latestEvConf.targetName}的余波 → ${effectClause}`;
      }
      const latestIntervention = [...world.events]
        .reverse()
        .find((e) => e.kind === 'intervention' && e.tick < tick);
      if (latestIntervention) {
        return `承接你此前打出「${trimCleanBeatText(latestIntervention.title, 20)}」的连锁余波 → ${effectClause}`;
      }
    }

    const prevBeat = (world.turnBeats || []).find((b) => b.tick === prevTick);
    if (prevBeat) {
      return `承接上一幕「${trimCleanBeatText(prevBeat.headline, 22)}」的余波 → ${effectClause}`;
    }

    return `风暴开场暗流初涌，各方围绕核心矛盾率先落子 → ${effectClause}`;
  }

  private applyVitalDelta(world: WorldState, delta: Partial<WorldState['environment']['vitals']>): void {
    const v = world.environment.vitals;
    if (delta.order) v.order = safeClamp(v.order + delta.order, 0, 100, v.order);
    if (delta.trust) v.trust = safeClamp(v.trust + delta.trust, 0, 100, v.trust);
    if (delta.resources) v.resources = safeClamp(v.resources + delta.resources, 0, 100, v.resources);
    if (delta.panic) v.panic = safeClamp(v.panic + delta.panic, 0, 100, v.panic);
    if (delta.morale) v.morale = safeClamp(v.morale + delta.morale, 0, 100, v.morale);
  }

  private applyLedgerDelta(world: WorldState, delta: Record<string, number>): void {
    if (!world.scenarioLedger || world.scenarioLedger.length === 0) return;
    for (const item of world.scenarioLedger) {
      const d = delta[item.id];
      if (typeof d !== 'number' || !Number.isFinite(d) || d === 0) continue;
      const min = item.min ?? 0;
      const max = item.max ?? 100;
      item.value = Math.round(safeClamp(item.value + d, min, max, item.value));
      this.refreshLedgerTone(item);
    }
  }

  private refreshLedgerTone(item: NonNullable<WorldState['scenarioLedger']>[number]): void {
    const val = item.value;
    if (item.invertTone) {
      if (item.dangerAt !== undefined && val >= item.dangerAt) {
        item.tone = 'danger';
      } else if (item.warnAt !== undefined && val >= item.warnAt) {
        item.tone = 'gold';
      } else {
        item.tone = 'teal';
      }
    } else {
      if (item.dangerAt !== undefined && val <= item.dangerAt) {
        item.tone = 'danger';
      } else if (item.warnAt !== undefined && val <= item.warnAt) {
        item.tone = 'gold';
      } else {
        item.tone = 'teal';
      }
    }
  }

  private applyTickLedgerDrift(world: WorldState): void {
    if (!world.scenarioLedger?.length) return;
    const flags = new Set(world.narrativeFlags || []);
    const v = world.environment.vitals;
    const r = world.environment.rules;
    const tick = world.environment.tick;
    const packId = world.domainPackId;
    const delta: Record<string, number> = {};

    // 1. Ming 1561 bespoke ledger + ming_fiscal_court pack ledger
    if (world.scenarioId === 'ming_silk_reform' || packId === 'ming_fiscal_court') {
      if (flags.has('dike_breached')) {
        delta.grain_days = -2;
        delta.court_alert = 3;
        delta.war_fund = -2;
        delta.grain_reserve = -2;
        delta.imperial_suspicion = 4;
        delta.military_stipend = -2;
      } else if (flags.has('grain_loan_started') || flags.has('shen_saved_grain_deal')) {
        delta.grain_days = 1;
        delta.silk_quota = 2;
        delta.grain_reserve = 1;
        delta.silver_treasury = 1;
      } else {
        delta.grain_days = -1;
        delta.silk_quota = 1;
        delta.grain_reserve = r.resourceScarcity >= 60 ? -2 : -1;
        delta.silver_treasury = r.resourceScarcity >= 55 || v.panic >= 64 ? -2 : -1;
      }

      if (v.panic >= 68) {
        delta.war_fund = (delta.war_fund ?? 0) - 2;
        delta.court_alert = (delta.court_alert ?? 0) + 3;
        delta.military_stipend = (delta.military_stipend ?? 0) - 2;
        delta.imperial_suspicion = (delta.imperial_suspicion ?? 0) + 3;
      } else if ((flags.has('dike_saved') || v.order >= 64) && v.trust >= 54) {
        delta.court_alert = (delta.court_alert ?? 0) - 1;
        delta.war_fund = (delta.war_fund ?? 0) + 1;
        delta.imperial_suspicion = (delta.imperial_suspicion ?? 0) - 1;
        delta.military_stipend = (delta.military_stipend ?? 0) + 1;
      }
    }

    // 2. Corporate Runway & Labor Law pack (supports both domainLawPacks IDs & semantic aliases)
    if (packId === 'corporate_runway_labor') {
      const runwayDrift = r.resourceScarcity >= 60 ? -1 : tick % 2 === 0 ? -1 : 0;
      const retentionDrift =
        v.panic >= 64 || v.trust <= 38 ? -3 : v.trust >= 60 && v.panic <= 45 ? 2 : -1;
      const complianceRiskDrift =
        (r.orderEnforcement >= 64 && r.informationTransparency <= 42) || v.panic >= 62
          ? 4
          : r.informationTransparency >= 62 && v.trust >= 52
            ? -3
            : 1;
      const boardConfidenceDrift =
        v.panic >= 65 || v.order <= 40 ? -3 : v.order >= 62 && v.panic <= 48 ? 2 : -1;

      delta.cash_runway = runwayDrift;
      delta.prod_stability = retentionDrift;
      delta.board_confidence = boardConfidenceDrift;
      delta.labor_compliance_risk = complianceRiskDrift;

      // Semantic alias support if a forged scenario uses alternative IDs
      delta.runway_months = runwayDrift;
      delta.core_retention = retentionDrift;
      delta.legal_compliance = -complianceRiskDrift;
      delta.board_pressure = -boardConfidenceDrift;
    }

    // 3. PR Virality & Optics pack (Streisand backfire + sponsor legal triggers)
    if (packId === 'pr_virality_optics') {
      const isStreisandGag = r.informationTransparency <= 40 && r.orderEnforcement >= 60;
      const rumorPressure = world.rumors.length >= 2 || r.rumorVirality >= 65;
      const heatDrift = isStreisandGag
        ? 5
        : v.trust >= 56 && r.informationTransparency >= 60
          ? -4
          : rumorPressure || v.panic >= 60
            ? 3
            : -1;
      const credDrift = isStreisandGag
        ? -4
        : v.trust >= 56 && r.informationTransparency >= 60
          ? 3
          : v.panic >= 64
            ? -3
            : -1;
      const currentHeat =
        world.scenarioLedger.find((i) => i.id === 'backlash_heat' || i.id === 'hotsearch_heat')
          ?.value ?? v.panic;
      const sponsorDrift =
        currentHeat >= 72 || v.panic >= 68
          ? -4
          : currentHeat <= 42 && v.trust >= 58
            ? 2
            : -1;
      const warchestDrift = isStreisandGag ? -4 : v.panic >= 55 ? -2 : -1;
      const evidenceDrift = (world.clues?.length ?? 0) > 0 && r.informationTransparency >= 55 ? 3 : 0;

      delta.backlash_heat = heatDrift;
      delta.public_credibility = credDrift;
      delta.brand_retention = sponsorDrift;
      delta.pr_warchest = warchestDrift;

      // Semantic alias support
      delta.hotsearch_heat = heatDrift;
      delta.brand_trust = credDrift;
      delta.sponsor_retention = sponsorDrift;
      delta.evidence_score = evidenceDrift;
    }

    // 4. Geopolitics & Supply Chain pack
    if (packId === 'geopolitics_supply_chain') {
      const corridorItem = world.scenarioLedger.find((i) => i.id === 'corridor_capacity');
      const escalationItem = world.scenarioLedger.find((i) => i.id === 'escalation_index');
      const corridorVal = corridorItem?.value ?? 60;
      const escalationVal = escalationItem?.value ?? 40;

      delta.strategic_stockpile =
        r.resourceScarcity >= 58 || corridorVal <= 40
          ? -2
          : v.resources >= 68 && v.order >= 60
            ? 1
            : -1;
      delta.corridor_capacity =
        v.panic >= 64 || escalationVal >= 68 ? -3 : v.order >= 60 && v.trust >= 56 ? 2 : -1;
      delta.alliance_cohesion =
        r.informationTransparency <= 36 || v.trust <= 38
          ? -3
          : v.trust >= 60 && v.panic <= 46
            ? 2
            : 0;
      delta.escalation_index =
        r.orderEnforcement >= 66 || v.panic >= 66
          ? 4
          : v.trust >= 58 && r.informationTransparency >= 55
            ? -3
            : 1;
    }

    this.applyLedgerDelta(world, delta);
  }

  private applyRuleDelta(world: WorldState, delta: Partial<WorldState['environment']['rules']>): void {
    const r = world.environment.rules;
    if (delta.informationTransparency) {
      r.informationTransparency = safeClamp(
        r.informationTransparency + delta.informationTransparency,
        0,
        100,
        r.informationTransparency
      );
    }
    if (delta.resourceScarcity) {
      r.resourceScarcity = safeClamp(r.resourceScarcity + delta.resourceScarcity, 0, 100, r.resourceScarcity);
    }
    if (delta.rumorVirality) {
      r.rumorVirality = safeClamp(r.rumorVirality + delta.rumorVirality, 0, 100, r.rumorVirality);
    }
    if (delta.orderEnforcement) {
      r.orderEnforcement = safeClamp(r.orderEnforcement + delta.orderEnforcement, 0, 100, r.orderEnforcement);
    }
  }

  private addClueToDossier(
    world: WorldState,
    clueSpec: Omit<ClueItem, 'discoveredAtTick' | 'usedInConfrontation'>,
    tick: number
  ): ClueItem | undefined {
    const clues = world.clues || (world.clues = []);
    if (clues.some((c) => c.id === clueSpec.id)) return undefined;

    const item: ClueItem = {
      id: clueSpec.id,
      title: clueSpec.title,
      summary: clueSpec.summary,
      sourceNpcId: clueSpec.sourceNpcId,
      sourceNpcName: clueSpec.sourceNpcName,
      targetNpcId: clueSpec.targetNpcId,
      zoneId: clueSpec.zoneId,
      reliability: clueSpec.reliability,
      discoveredAtTick: tick,
      usedInConfrontation: false,
    };
    clues.unshift(item);

    const ev: WorldEvent = {
      id: `ev_clue_${tick}_${Date.now().toString(36)}`,
      tick,
      clockLabel: world.environment.clockLabel,
      kind: 'clue_found',
      title: `线索入档：${item.title}`,
      description: item.summary,
      zoneId: item.zoneId,
      actorIds: item.sourceNpcId ? [item.sourceNpcId] : [],
      impact: {},
      severity: item.reliability === 'smoking_gun' ? 'high' : 'medium',
    };
    world.events.push(ev);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
    return item;
  }

  private processDueRipples(world: WorldState, newEvents: WorldEvent[]): void {
    const pending = world.pendingRipples || [];
    if (pending.length === 0) return;

    const tick = world.environment.tick;
    const stillPending = [];
    for (const ripple of pending) {
      if (ripple.triggerTick <= tick) {
        if (ripple.vitals) this.applyVitalDelta(world, ripple.vitals);
        if (ripple.ruleDelta) this.applyRuleDelta(world, ripple.ruleDelta);
        if (ripple.ledgerDelta) this.applyLedgerDelta(world, ripple.ledgerDelta);
        if (ripple.headline) world.environment.headline = ripple.headline;

        const ev: WorldEvent = {
          id: `ev_rip_${tick}_${Date.now().toString(36)}`,
          tick,
          clockLabel: world.environment.clockLabel,
          kind: 'dilemma',
          title: ripple.title,
          description: `【因果余波 · 源于「${ripple.sourceDilemmaTitle.slice(0, 16)}」】${ripple.description}`,
          actorIds: world.npcs.slice(0, 3).map((n) => n.id),
          impact: ripple.vitals || {},
          severity: 'high',
        };
        world.events.push(ev);
        newEvents.push(ev);
        LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
        this.callbacks.onNotification(world.worldId, {
          level: (ripple.vitals?.panic ?? 0) > 0 ? 'warn' : 'info',
          title: ripple.title,
          message: ripple.description,
        });
      } else {
        stillPending.push(ripple);
      }
    }
    world.pendingRipples = stillPending;
  }

  private tryPassiveClueDiscovery(world: WorldState, newEvents: WorldEvent[]): void {
    const catalog = getCluesForScenario(world);
    const owned = new Set((world.clues || []).map((c) => c.id));
    const npcsHere = new Set(world.npcs.filter((n) => n.zoneId === world.player.zoneId).map((n) => n.id));
    const hit = catalog.find(
      (c) => !owned.has(c.id) && c.zoneId === world.player.zoneId && (!c.sourceNpcId || npcsHere.has(c.sourceNpcId))
    );
    if (!hit) return;

    const added = this.addClueToDossier(world, hit, world.environment.tick);
    if (added) {
      const latestEv = world.events[world.events.length - 1];
      if (latestEv) newEvents.push(latestEv);
      this.callbacks.onNotification(world.worldId, {
        level: 'success',
        title: `暗访截获线索：${added.title}`,
        message: added.summary.slice(0, 66),
      });
    }
  }

  private enforceWorldInvariants(world: WorldState): void {
    const v = world.environment.vitals;
    v.order = safeClamp(v.order, 0, 100, 50);
    v.trust = safeClamp(v.trust, 0, 100, 50);
    v.resources = safeClamp(v.resources, 0, 100, 50);
    v.panic = safeClamp(v.panic, 0, 100, 50);
    v.morale = safeClamp(v.morale, 0, 100, 50);

    const r = world.environment.rules;
    r.informationTransparency = safeClamp(r.informationTransparency, 0, 100, 50);
    r.resourceScarcity = safeClamp(r.resourceScarcity, 0, 100, 50);
    r.rumorVirality = safeClamp(r.rumorVirality, 0, 100, 50);
    r.orderEnforcement = safeClamp(r.orderEnforcement, 0, 100, 50);

    world.player.credibility = safeClamp(world.player.credibility, 0, 100, 66);

    for (const npc of world.npcs) {
      npc.emotions.fear = safeClamp(npc.emotions.fear, 0, 100, 35);
      npc.emotions.anger = safeClamp(npc.emotions.anger, 0, 100, 35);
      npc.emotions.hope = safeClamp(npc.emotions.hope, 0, 100, 50);
      npc.emotions.trust = safeClamp(npc.emotions.trust, 0, 100, 45);
      npc.emotions.stress = safeClamp(npc.emotions.stress, 0, 100, 45);
      for (const peerId of Object.keys(npc.relationships)) {
        npc.relationships[peerId] = safeClamp(npc.relationships[peerId], -100, 100, 0);
      }
    }
  }

  private refreshMissionProgress(world: WorldState): void {
    if (world.availableMissions) {
      world.availableMissions = world.availableMissions.map((m) => evaluateMissionProgress(world, m));
    }
    if (world.activeMission) {
      world.activeMission = evaluateMissionProgress(world, world.activeMission);
    }
  }

  private unlockAndAttachEnding(managed: ManagedWorld, world: WorldState): UnlockedEndingRecord {
    const record = evaluateWorldEnding(world);
    world.ending = record;
    world.latestReport = undefined; // Force fresh Chronicle Poster synced to this unlocked Ending!
    const unlocked = world.unlockedEndingIds || (world.unlockedEndingIds = []);
    if (!unlocked.includes(record.ending.id)) {
      unlocked.push(record.ending.id);
    }
    // Sync trophy unlocks across all parallel branches in this world
    for (const snap of managed.branchSnapshots.values()) {
      snap.unlockedEndingIds = [...unlocked];
    }

    const activeMeta = world.branches.find((b) => b.id === world.activeBranchId);
    if (activeMeta) {
      activeMeta.archetypeTag = `【${record.ending.rank}】${record.ending.title}`;
    }

    const ev: WorldEvent = {
      id: `ev_end_${world.environment.tick}_${Date.now().toString(36)}`,
      tick: world.environment.tick,
      clockLabel: world.environment.clockLabel,
      kind: 'ending',
      title: `世界线结局【${record.ending.rank}】：${record.ending.title}`,
      description: record.ending.verdict,
      actorIds: world.npcs.slice(0, 3).map((n) => n.id),
      impact: {},
      severity: 'high',
    };
    world.events.push(ev);
    LocalTemporalGraphRAG.recordEventIntoGraph(world.graph, ev);
    this.callbacks.onEndingUnlocked?.(world.worldId, record);
    return record;
  }

  private startTimer(managed: ManagedWorld): void {
    this.stopTimer(managed);
    const scheduleNext = () => {
      if (managed.active.status !== 'running') return;
      if (managed.active.activeDilemma) {
        managed.active.status = 'paused';
        return;
      }
      managed.timer = setTimeout(async () => {
        if (managed.active.status !== 'running') return;
        await this.stepOnce(managed.active.worldId);
        scheduleNext();
      }, managed.active.speedMs);
    };
    scheduleNext();
  }

  private stopTimer(managed: ManagedWorld): void {
    if (managed.timer) {
      clearTimeout(managed.timer);
      managed.timer = null;
    }
  }

  private syncBranchMeta(managed: ManagedWorld): void {
    const world = managed.active;
    const meta = world.branches.find((b) => b.id === world.activeBranchId);
    if (meta) {
      meta.currentTick = world.environment.tick;
      meta.headline = world.environment.headline;
      meta.vitals = deepClone(world.environment.vitals);
    }
    managed.branchSnapshots.set(world.activeBranchId, deepClone(world));
  }
}
