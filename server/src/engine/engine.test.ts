import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { OracleAgent } from './oracleAgent.js';
import { SimulationEngine } from './simulationEngine.js';
import { LocalTemporalGraphRAG } from '../graph/graphRag.js';
import {
  selectPreferredInteractiveAcpConfig,
  selectSimulationSidekickModel,
} from '../llm/antigravityAcp.js';
import { getTimeFlavor } from '../llm/localCognitive.js';
import { ProviderManager } from '../llm/providerManager.js';
import { evaluateMissionProgress } from '../scenarios/endings.js';
import { BUILTIN_SCENARIOS, getScenarioById } from '../scenarios/index.js';
import { WorldForge } from '../scenarios/worldForge.js';

// Isolate all Vitest world saves into a temporary directory so npm test NEVER pollutes server/data/worlds!
const TEST_STORE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'worldloom-engine-test-'));
afterAll(() => {
  fs.rmSync(TEST_STORE_DIR, { recursive: true, force: true });
});

function createTestHarness() {
  const providerManager = new ProviderManager();
  providerManager.updateConfig({ cognitionMode: 'local', activeProvider: 'local_cognitive' });
  const notifications: string[] = [];
  const unlockedEndings: string[] = [];
  const engine = new SimulationEngine(
    providerManager,
    {
      onWorldUpdate: () => {},
      onThoughtStream: () => {},
      onNotification: (_wId, payload) => notifications.push(payload.title),
      onEndingUnlocked: (_wId, rec) => unlockedEndings.push(rec.ending.id),
    },
    { storeDir: TEST_STORE_DIR }
  );
  const oracle = new OracleAgent(providerManager);
  const forge = new WorldForge(providerManager);
  return { providerManager, engine, oracle, forge, notifications, unlockedEndings };
}

describe('Worldloom Core Cognitive & Simulation Engine', () => {
  it('loads all 8 built-in scenarios (flagship 8-NPC Ming institutional scenario + 2 quick-starters + 5 classic epics)', () => {
    expect(BUILTIN_SCENARIOS.length).toBe(8);
    expect(BUILTIN_SCENARIOS[0].id).toBe('ming_silk_reform');
    expect(BUILTIN_SCENARIOS[1].id).toBe('palace_tea');
    expect(BUILTIN_SCENARIOS[2].id).toBe('celebrity_scandal');
    for (const sc of BUILTIN_SCENARIOS) {
      if (sc.id === 'ming_silk_reform') {
        expect(sc.isHistorical).toBe(true);
        expect(sc.isQuickStarter).toBe(true);
        expect(sc.zones.length).toBe(5);
        expect(sc.npcs.length).toBe(8);
        expect(sc.maxTicks).toBe(10);
        expect(sc.playableRoles?.length).toBe(4);
        expect(sc.initialLedger?.length).toBe(4);
        expect(sc.institutionalRules?.length).toBe(4);
      } else if (sc.isQuickStarter) {
        expect(sc.zones.length).toBe(4);
        expect(sc.npcs.length).toBe(6);
        expect(sc.maxTicks).toBe(8);
        expect(sc.playableRoles?.length).toBe(3);
      } else {
        expect(sc.zones.length).toBeGreaterThanOrEqual(7);
        expect(sc.npcs.length).toBe(12);
      }
      expect(sc.fateCards.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('generates vivid TurnBeats each tick, supports PlayerPersona role switching & in-character interviews, and completes 8-tick starter arcs with custom endings', async () => {
    const { engine, oracle } = createTestHarness();
    const palace = getScenarioById('palace_tea')!;
    const world = engine.createWorldFromScenario(palace);

    expect(world.turnBeats).toEqual([]);
    expect(world.latestTurnBeat).toBeNull();
    expect(world.playableRoles?.length).toBe(3);

    // Switch persona to 沈昭华 (中宫皇后)
    const empressRole = world.playableRoles!.find((r) => r.npcId === 'npc_empress')!;
    const updatedSettings = engine.updateSettings(world.worldId, {
      playMode: 'player',
      playerPersona: {
        mode: empressRole.mode,
        roleId: empressRole.id,
        npcId: empressRole.npcId,
        roleName: empressRole.roleName,
        title: empressRole.title,
        goalSummary: empressRole.goalSummary,
      },
    })!;
    expect(updatedSettings.playerPersona?.roleName).toBe('沈昭华');
    expect(updatedSettings.player.name).toBe('沈昭华');
    expect(updatedSettings.player.zoneId).toBe('zone_phoenix_hall');

    // Interview 周济川 as 沈昭华 -> he addresses you as 皇后娘娘 and private Q&A is saved in playerConversationHistory (NOT dumped to public world.posts!)
    const physician = updatedSettings.npcs.find((n) => n.id === 'npc_physician')!;
    const intRes = await oracle.interviewNpc(updatedSettings, physician, '昨夜御药房到底动过谁的茶盏，你心里真没数？');
    expect(intRes.reply).toContain('皇后娘娘');
    engine.recordInterviewDialogue(
      world.worldId,
      physician.id,
      '昨夜御药房到底动过谁的茶盏，你心里真没数？',
      intRes.reply,
      intRes.innerThought,
      intRes.engineUsed,
      {
        fallbackReason: intRes.fallbackReason,
        latencyMs: intRes.latencyMs,
        moodShiftNote: intRes.moodShiftNote,
      }
    );
    const afterInterview = engine.getWorld(world.worldId)!;
    const physicianAfter = afterInterview.npcs.find((n) => n.id === 'npc_physician')!;
    expect(physicianAfter.playerConversationHistory?.length).toBe(1);
    expect(physicianAfter.playerConversationHistory?.[0].npcReply).toBe(intRes.reply);
    expect(physicianAfter.playerConversationHistory?.[0].innerMonologue).toBe(intRes.innerThought);
    expect(physicianAfter.playerConversationHistory?.[0].engineUsed).toBeTruthy();
    expect(afterInterview.posts.some((p) => p.channel === 'player_voice')).toBe(false);
    expect(afterInterview.events.some((e) => e.kind === 'player_action' && e.actorIds.includes('npc_physician'))).toBe(true);

    // Step through full 8-tick starter arc, resolving dilemmas at tick 2 & tick 5
    const dilemmaTicks: number[] = [];
    for (let t = 1; t <= 8; t++) {
      await engine.stepOnce(world.worldId);
      const cur = engine.getWorld(world.worldId)!;
      expect(cur.latestTurnBeat).not.toBeNull();
      expect(cur.latestTurnBeat!.tick).toBe(t);
      expect(cur.latestTurnBeat!.actTitle).toContain(`第 ${t} 幕`);
      expect(cur.latestTurnBeat!.changes.length).toBeGreaterThanOrEqual(1);
      expect(cur.latestTurnBeat!.changes.length).toBeLessThanOrEqual(3);
      for (const ch of cur.latestTurnBeat!.changes) {
        expect(ch.summary.length).toBeLessThanOrEqual(45);
      }
      expect(cur.latestTurnBeat!.spotlightNpcIds.length).toBeGreaterThanOrEqual(1);
      if (cur.activeDilemma) {
        dilemmaTicks.push(cur.environment.tick);
        engine.resolveDilemma(world.worldId, cur.activeDilemma.id, cur.activeDilemma.choices[0].id);
      }
    }

    const finished = engine.getWorld(world.worldId)!;
    expect(finished.status).toBe('completed');
    expect(finished.turnBeats?.length).toBe(8);
    expect(dilemmaTicks).toEqual([2, 5]);
    expect(finished.ending?.ending.scenarioId).toBe('palace_tea');

    // Immersion guard: ZERO Chang'an market leaks or mid-clause chops in palace_tea!
    const palaceCorpus = [
      ...finished.posts.map((p) => p.content),
      ...(finished.confrontations || []).flatMap((c) => c.exchanges.map((e) => e.speech)),
    ].join('\n');
    expect(palaceCorpus).not.toMatch(/西市米价|一百零八坊|茶肆里捕风捉影|夜市灯火通明|要么把，/);

    // Quick check for celebrity_scandal persona (程岚 -> 王克 calls her 程姐), clean evidence topic, & 8-tick custom ending
    const scandal = getScenarioById('celebrity_scandal')!;
    const scandalWorld = engine.createWorldFromScenario(scandal);
    const agentRole = scandalWorld.playableRoles!.find((r) => r.npcId === 'npc_agent')!;
    engine.updateSettings(scandalWorld.worldId, {
      playMode: 'player',
      playerPersona: {
        mode: agentRole.mode,
        roleId: agentRole.id,
        npcId: agentRole.npcId,
        roleName: agentRole.roleName,
        title: agentRole.title,
        goalSummary: agentRole.goalSummary,
      },
    });
    const wScandal = engine.getWorld(scandalWorld.worldId)!;
    const pap = wScandal.npcs.find((n) => n.id === 'npc_paparazzi')!;
    const papReply = await oracle.interviewNpc(wScandal, pap, '老K，开个价把下集原片交出来。');
    expect(papReply.reply).toContain('程姐');
    const speakRes = await engine.applyIntervention(scandalWorld.worldId, {
      kind: 'player_speak',
      targetNpcId: pap.id,
      message: '王克，那段 18 秒录音背后的实据到底是谁给你的？',
    });
    expect(speakRes.npcReply?.reply || '').not.toContain('关于王克，');
    for (let t = 1; t <= 8; t++) {
      await engine.stepOnce(scandalWorld.worldId);
      const cur = engine.getWorld(scandalWorld.worldId)!;
      if (cur.activeDilemma) {
        engine.resolveDilemma(scandalWorld.worldId, cur.activeDilemma.id, cur.activeDilemma.choices[0].id);
      }
    }
    const scandalDone = engine.getWorld(scandalWorld.worldId)!;
    expect(scandalDone.status).toBe('completed');
    expect(scandalDone.turnBeats?.length).toBe(8);
    expect(scandalDone.ending?.ending.scenarioId).toBe('celebrity_scandal');
    const scandalCorpus = [
      ...scandalDone.posts.map((p) => p.content),
      ...(scandalDone.confrontations || []).flatMap((c) => c.exchanges.map((e) => e.speech)),
    ].join('\n');
    expect(scandalCorpus).not.toMatch(/KPI算盘|期权窗口/);
    engine.disposeAll();
  });

  it('runs deterministic ticks, updates GraphRAG, and cleanly reaches completed state without deadlocking', async () => {
    const { engine } = createTestHarness();
    const sc = getScenarioById('layoff_eve')!;
    const world = engine.createWorldFromScenario({ ...sc, maxTicks: 4 });

    expect(world.environment.tick).toBe(0);
    expect(world.graph.nodes.length).toBeGreaterThan(20);

    for (let i = 0; i < 4; i++) {
      await engine.stepOnce(world.worldId);
    }

    const updated = engine.getWorld(world.worldId)!;
    expect(updated.environment.tick).toBe(4);
    expect(updated.status).toBe('completed');
    expect(updated.posts.length).toBeGreaterThan(4);
    expect(updated.vitalsHistory.length).toBe(5);

    const hits = LocalTemporalGraphRAG.retrieve(updated.graph, '裁员 名单 沈致远');
    expect(hits.length).toBeGreaterThan(0);
    engine.disposeAll();
  });

  it('supports real-time Whisper, Fate Cards, Player Dialogue, and Multiverse Branch Diffing', async () => {
    const { engine } = createTestHarness();
    const world = engine.createWorldFromScenario(getScenarioById('changan_grain')!);

    await engine.stepOnce(world.worldId);
    await engine.stepOnce(world.worldId);

    // Fork into Worldline Beta at tick 2
    const beta = engine.forkBranch(world.worldId, '世界线 β · 开仓放粮', '立即开仓平粜测试蝴蝶效应');
    expect(beta.branches.length).toBe(2);

    // Trigger Fate Card + Whisper in Beta
    await engine.applyIntervention(world.worldId, { kind: 'fate_card', cardId: 'card_open_granary' });
    await engine.applyIntervention(world.worldId, {
      kind: 'whisper',
      targetNpcId: beta.npcs[0].id,
      message: '常平仓实则充盈，今日公开账本必可一举击溃囤粮奸商！',
    });

    // Direct Player Dialogue in Protagonist Mode
    const talkRes = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: beta.npcs[1].id,
      message: '沈掌柜，官府马上就要开仓平粜了，你还打算继续囤积吗？',
    });
    expect(talkRes.npcReply?.reply.length).toBeGreaterThan(10);
    expect(talkRes.npcReply?.innerMonologue.length).toBeGreaterThan(10);

    await engine.stepOnce(world.worldId);
    await engine.stepOnce(world.worldId);

    const diff = engine.compareBranches(world.worldId, 'branch_alpha', beta.activeBranchId);
    expect(diff.divergenceIndex).toBeGreaterThan(0);
    expect(diff.npcFateDiffs.length).toBe(12);
    expect(diff.seriesB.length).toBeGreaterThan(diff.seriesA.length);
    engine.disposeAll();
  });

  it('forges a playable custom world from arbitrary seed text and generates an Oracle Report', async () => {
    const { engine, oracle, forge } = createTestHarness();
    const customScenario = await forge.forge({
      seedText:
        '某顶尖大学突然宣布将人工智能学院的保研名额削减一半，改为全员答辩加企业项目评估。消息在校园论坛瞬间引爆，教授派、学生代表、教务处与校友投资人展开激烈博弈。',
      theme: 'corporate',
      agentCount: 10,
    });

    expect(customScenario.npcs.length).toBe(10);
    expect(customScenario.zones.length).toBe(7);

    const world = engine.createWorldFromScenario(customScenario);
    await engine.stepOnce(world.worldId);
    await engine.stepOnce(world.worldId);

    const report = await oracle.generateReport(engine.getWorld(world.worldId)!);
    expect(report.dramaticHeadline.length).toBeGreaterThan(6);
    expect(report.factionVerdicts.length).toBeGreaterThanOrEqual(3);
    expect(report.iconicQuotes.length).toBeGreaterThan(0);

    const interview = await oracle.interviewNpc(
      engine.getWorld(world.worldId)!,
      world.npcs[0],
      '你对目前这场风波有什么真实想法？'
    );
    expect(interview.reply.length).toBeGreaterThan(10);
    expect(interview.innerThought.length).toBeGreaterThan(10);

    const oracleAns = await oracle.queryOracle(engine.getWorld(world.worldId)!, '当前最大的风险点在哪里？');
    expect(oracleAns.answer).toContain('先知研判');
    engine.disposeAll();
  });

  it('fixes forensic dialogue bugs: zero parrot echoing, zero false evidence triggers, secret-hit panic, non-puppeting played role, and clean private chat history', async () => {
    const { engine } = createTestHarness();
    const scandal = getScenarioById('celebrity_scandal')!;
    const world = engine.createWorldFromScenario(scandal);

    // Play as 程岚 (npc_agent)
    const agentRole = world.playableRoles!.find((r) => r.npcId === 'npc_agent')!;
    engine.updateSettings(world.worldId, {
      playMode: 'player',
      playerPersona: {
        mode: agentRole.mode,
        roleId: agentRole.id,
        npcId: agentRole.npcId,
        roleName: agentRole.roleName,
        title: agentRole.title,
        goalSummary: agentRole.goalSummary,
      },
    });

    const agentInitial = engine.getWorld(world.worldId)!.npcs.find((n) => n.id === 'npc_agent')!;
    expect(agentInitial.currentActivity).toBe('由你亲自掌控行动');

    const starId = 'npc_star'; // 顾言
    const brandId = 'npc_brand'; // 陆明轩

    // 1. Pressure question mentioning 18s audio (MUST NOT hallucinate that player handed over evidence!)
    const g1 = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: starId,
      message: '顾言，那段 18 秒录音背后还有没放出来的原件吧？给我交个底。',
    });
    expect(g1.npcReply?.reply).toBeTruthy();
    expect(g1.npcReply?.reply).not.toMatch(/居然真让你查到了|你提到的“|上回你跟我提过的那茬/);
    expect(g1.engineUsed).toBe('system2_local');
    expect(g1.moodShiftNote).toBeTruthy();

    // 2. Direct secret / soft-spot hit on 顾言 (林初夏 + 泼脏水 + 聊天记录 + 骂粉丝)
    const starBeforeSecret = structuredClone(
      engine.getWorld(world.worldId)!.npcs.find((n) => n.id === starId)!
    );
    const g2 = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: starId,
      message: '林初夏手里真攥着当年泼脏水那段旧聊天记录，还有我私下骂粉丝那几句 这是什么？',
    });
    const starAfterSecret = engine.getWorld(world.worldId)!.npcs.find((n) => n.id === starId)!;
    expect(g2.npcReply?.reply).not.toMatch(/你提到的“|上回你跟我提过的那茬|居然真让你查到了/);
    expect(g2.npcReply?.reply).toMatch(/怎么会知道|小点声|别让人听见|旧事|漏出去|闭嘴/);
    expect(starAfterSecret.emotions.fear).toBeGreaterThanOrEqual(starBeforeSecret.emotions.fear + 10);
    expect(starAfterSecret.emotions.stress).toBeGreaterThanOrEqual(starBeforeSecret.emotions.stress + 8);

    // 3. Bribe / money deal negotiation on 顾言
    const g3 = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: starId,
      message: '你多给我100w，我给你处理掉',
    });
    expect(g3.npcReply?.reply).not.toMatch(/你提到的“|上回你跟我提过的那茬|居然真让你查到了/);
    expect(g3.npcReply?.reply).toMatch(/钱|破财|违约金|按死|摆平|压下去|热搜/);

    // 4. Ultimatum threat to 陆明轩 containing "实锤" (MUST NOT trigger false evidence hallucination!)
    const b1 = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: brandId,
      message: '陆明轩，别跟我打公关太极了，再不给准话，下一波实锤直接挂热搜。',
    });
    expect(b1.npcReply?.reply).not.toMatch(/居然真让你查到了|这份关于.*实据|你提到的“/);
    expect(b1.npcReply?.reply).toMatch(/底线|解约函|压我没用|威胁/);

    // 5. Accusation to 陆明轩 ("是你操盘的吗？")
    const b2 = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: brandId,
      message: '整个事件，是你操盘的吗？',
    });
    expect(b2.npcReply?.reply).not.toMatch(/你提到的“|上回你跟我提过的那茬|居然真让你查到了/);
    expect(b2.npcReply?.reply).toMatch(/操盘|品牌|陪葬|王克|荒谬|好处/);

    // Verify full multi-turn private chat history persisted with metadata, and public world.posts NOT spammed!
    const wAfterChats = engine.getWorld(world.worldId)!;
    const starHist = wAfterChats.npcs.find((n) => n.id === starId)!.playerConversationHistory || [];
    const brandHist = wAfterChats.npcs.find((n) => n.id === brandId)!.playerConversationHistory || [];
    expect(starHist.length).toBe(3);
    expect(brandHist.length).toBe(2);
    for (const turn of [...starHist, ...brandHist]) {
      expect(turn.innerMonologue).toBeTruthy();
      expect(turn.engineUsed).toBe('system2_local');
      expect(turn.moodShiftNote).toBeTruthy();
      expect(typeof turn.latencyMs).toBe('number');
    }
    expect(wAfterChats.posts.some((p) => p.channel === 'player_voice')).toBe(false);
    expect(wAfterChats.posts.length).toBe(0);

    // 6. Advance Tick 1 & Tick 2: verify played character 程岚 (npc_agent) is NEVER puppeted by AI,
    // AND self-dilemma at Tick 2 says "轮到你（程岚）拍板" instead of "程岚请求你立刻拍板！"
    await engine.stepOnce(world.worldId);
    await engine.stepOnce(world.worldId);

    const wTick2 = engine.getWorld(world.worldId)!;
    const agentAfterTick2 = wTick2.npcs.find((n) => n.id === 'npc_agent')!;
    expect(agentAfterTick2.currentActivity).toBe('由你亲自掌控行动');
    expect(wTick2.posts.some((p) => p.authorId === 'npc_agent')).toBe(false);
    expect(wTick2.posts.some((p) => p.replies.some((r) => r.authorId === 'npc_agent'))).toBe(false);
    expect(agentAfterTick2.thoughtHistory.length).toBe(0);

    expect(wTick2.activeDilemma?.speakerNpcId).toBe('npc_agent');
    const dilEvent = wTick2.events.find((e) => e.kind === 'dilemma');
    expect(dilEvent?.description).toContain('轮到你（程岚）拍板');
    expect(dilEvent?.description).not.toContain('请求你立刻拍板');

    engine.disposeAll();
  });

  it('probes local Antigravity ACP binary cleanly via JSON-RPC initialize', async () => {
    const pm = new ProviderManager();
    const info = await pm.probeAcp();
    expect(info.binaryPath.length).toBeGreaterThan(0);
    if (info.binaryFound) {
      expect(info.connected).toBe(true);
      expect(info.agentName).toContain('Antigravity');
      expect(info.authMethods.length).toBeGreaterThan(0);
    }
    pm.dispose();
  }, 15000);

  it('defaults ACP interactive model to gemini-4-neon (medium) when available and routes background simulation ticks to fast sidekick', () => {
    const modelsWithNeon = [
      { modelId: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen' },
      { modelId: 'gemini-4-neon', name: 'Gemini 4 Neon' },
      { modelId: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash' },
    ];
    const autoCfg = selectPreferredInteractiveAcpConfig(modelsWithNeon, 'gemini-4-hydrogen', 'low', false);
    expect(autoCfg).toEqual({ model: 'gemini-4-neon', effort: 'medium' });

    // Respect user-locked model explicitly
    const lockedCfg = selectPreferredInteractiveAcpConfig(modelsWithNeon, 'gemini-3.8-flash', 'low', true);
    expect(lockedCfg).toEqual({ model: 'gemini-3.8-flash', effort: 'low' });

    // Clean fallback when account does not have gemini-4-neon
    const modelsNoNeon = [{ modelId: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash' }];
    const fallbackCfg = selectPreferredInteractiveAcpConfig(modelsNoNeon, 'gemini-4-neon', 'medium', false);
    expect(fallbackCfg).toEqual({ model: 'gemini-3.8-flash', effort: 'low' });

    // Dual-speed background simulation sidekick selection
    expect(selectSimulationSidekickModel(modelsWithNeon, 'gemini-4-neon')).toBe('gemini-4-hydrogen');
    expect(selectSimulationSidekickModel(modelsNoNeon, 'gemini-4-neon')).toBe('gemini-3.8-flash');

    // Fresh ProviderManager defaults to gemini-4-neon + medium with fastSimulationModel OFF (unified main model!)
    if (!process.env.AGY_MODEL) {
      const pm = new ProviderManager();
      const status = pm.getStatus();
      expect(status.config.antigravity.model).toBe('gemini-4-neon');
      expect(status.config.antigravity.effort).toBe('medium');
      expect(status.config.antigravity.fastSimulationModel).toBe(false);

      const toggled = pm.updateConfig({
        antigravity: { ...status.config.antigravity, fastSimulationModel: true },
      });
      expect(toggled.config.antigravity.fastSimulationModel).toBe(true);
      pm.dispose();
    }
  });

  it('supports Multi-Person Group Dialogue / Roundtable API, persists world.groupDialogues, and enriches/deletes saves cleanly', async () => {
    const { engine } = createTestHarness();
    const scandal = getScenarioById('celebrity_scandal')!;
    const world = engine.createWorldFromScenario(scandal);

    const agentRole = world.playableRoles!.find((r) => r.npcId === 'npc_agent')!;
    engine.updateSettings(world.worldId, {
      playMode: 'player',
      playerPersona: {
        mode: agentRole.mode,
        roleId: agentRole.id,
        npcId: agentRole.npcId,
        roleName: agentRole.roleName,
        title: agentRole.title,
        goalSummary: agentRole.goalSummary,
      },
    });

    // Reject < 2 targets cleanly
    await expect(
      engine.processGroupSpeak(world.worldId, ['npc_star'], '只拉一个人')
    ).rejects.toThrow(/至少需要选择 2 位/);

    const { world: afterGroup, entry } = await engine.processGroupSpeak(
      world.worldId,
      ['npc_star', 'npc_ex', 'npc_brand'],
      '顾言、林初夏、陆总，今天把所有底牌都摊在桌面上，当面对质说个明白！'
    );

    expect(entry.targetNpcIds).toEqual(['npc_star', 'npc_ex', 'npc_brand']);
    expect(entry.reactions.length).toBe(3);
    expect(entry.clashSummary && entry.clashSummary.length >= 8).toBe(true);
    expect(afterGroup.groupDialogues?.length).toBe(1);
    for (const r of entry.reactions) {
      expect(r.speech.length).toBeGreaterThan(10);
      expect(r.innerThought && r.innerThought.length > 5).toBe(true);
      expect(r.moodShiftNote && r.moodShiftNote.length > 3).toBe(true);
    }

    // Verify enriched SavedWorldSummary & clean deleteWorld
    const savesBefore = engine.listSavedWorlds();
    const found = savesBefore.find((s) => s.worldId === world.worldId);
    expect(found).toBeDefined();
    expect(found?.maxTicks).toBe(8);
    expect(found?.roleName).toBe('程岚');
    expect(found?.chatCount).toBe(1);
    expect(found?.status).toBe('paused');

    expect(engine.deleteWorld(world.worldId)).toBe(true);
    expect(engine.getWorld(world.worldId)).toBeUndefined();
    expect(engine.listSavedWorlds().some((s) => s.worldId === world.worldId)).toBe(false);
    engine.disposeAll();
  });

  it('enforces narrativeFlags continuity (教科书翻盘 stays coherent), builds Act-to-Act bridgeFromPrevAct, and avoids duplicate endings on sandbox extension', async () => {
    const { engine, unlockedEndings } = createTestHarness();
    const scandal = getScenarioById('celebrity_scandal')!;
    const world = engine.createWorldFromScenario(scandal);

    const agentRole = world.playableRoles!.find((r) => r.npcId === 'npc_agent')!;
    engine.updateSettings(world.worldId, {
      playMode: 'player',
      playerPersona: {
        mode: agentRole.mode,
        roleId: agentRole.id,
        npcId: agentRole.npcId,
        roleName: agentRole.roleName,
        title: agentRole.title,
        goalSummary: agentRole.goalSummary,
      },
    });

    await engine.stepOnce(world.worldId); // Tick 1
    expect(engine.getWorld(world.worldId)!.latestTurnBeat?.bridgeFromPrevAct).toBeTruthy();

    // Chat with 顾言 at Tick 1 -> Tick 2 bridge MUST reference 顾言!
    await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: 'npc_star',
      message: '顾言，林初夏手里那段旧聊天记录你必须给我说实话！',
    });

    await engine.stepOnce(world.worldId); // Tick 2 -> Dilemma 1
    const w2 = engine.getWorld(world.worldId)!;
    expect(w2.latestTurnBeat?.bridgeFromPrevAct).toContain('顾言');
    expect(w2.activeDilemma?.id).toBe('dil_scandal_1_midnight_pr');
    engine.resolveDilemma(world.worldId, w2.activeDilemma!.id, 'ch_scandal1_honest_pivot');
    expect(engine.getWorld(world.worldId)!.narrativeFlags).toContain('tax_cleared');

    await engine.stepOnce(world.worldId); // Tick 3
    expect(engine.getWorld(world.worldId)!.latestTurnBeat?.bridgeFromPrevAct).toContain('拍板');
    await engine.stepOnce(world.worldId); // Tick 4
    await engine.stepOnce(world.worldId); // Tick 5 -> Dilemma 2

    const w5 = engine.getWorld(world.worldId)!;
    expect(w5.activeDilemma?.id).toBe('dil_scandal_2_final_48h');
    engine.resolveDilemma(world.worldId, w5.activeDilemma!.id, 'ch_scandal2_live_reconcile');

    const afterReconcile = engine.getWorld(world.worldId)!;
    expect(afterReconcile.narrativeFlags).toContain('scandal_reconciled');
    expect(afterReconcile.narrativeFlags).toContain('paparazzi_sued');

    // Stress-test continuity: even if Wang Ke / Gu Yan / Lin Chuxia are stressed & co-located in hot zone during Ticks 6-8,
    // narrativeFlags MUST block contradictory Gu Yan vs Lin Chuxia blowup AND Wang Ke meltdown!
    const star = afterReconcile.npcs.find((n) => n.id === 'npc_star')!;
    const ex = afterReconcile.npcs.find((n) => n.id === 'npc_ex')!;
    const pap = afterReconcile.npcs.find((n) => n.id === 'npc_paparazzi')!;
    pap.emotions.stress = 95;
    pap.emotions.anger = 95;
    star.zoneId = ex.zoneId;
    star.relationships[ex.id] = -50;
    ex.relationships[star.id] = -50;
    const hotZ = afterReconcile.zones.find((z) => z.id === ex.zoneId)!;
    hotZ.tension = 85;

    const confBefore = (afterReconcile.confrontations || []).length;
    for (let t = 6; t <= 8; t++) {
      await engine.stepOnce(world.worldId);
    }

    const done = engine.getWorld(world.worldId)!;
    expect(done.status).toBe('completed');
    expect(done.ending?.ending.id).toBe('ending_scandal_pr_miracle');
    expect(done.ending?.ending.rank).toBe('S');
    // Act 8 ending bridge MUST pay off the player's decisive Act 5 dilemma rather than falling back to ambient NPC chatter
    expect(done.latestTurnBeat?.bridgeFromPrevAct).toContain('第 5 幕拍板');
    expect(done.latestTurnBeat?.bridgeFromPrevAct).toContain(done.ending!.ending.title);
    expect(done.latestTurnBeat?.bridgeFromPrevAct).not.toContain('开口：');
    expect(done.latestTurnBeat?.bridgeFromPrevAct).not.toMatch(/[+＋/·、]…/);
    // Zero missing-comma timeCue joins or weak "其实没传得那么悬" filler across all emitted speeches/posts
    const allRunTexts = [
      ...done.posts.map((p) => p.content),
      ...done.posts.flatMap((p) => p.replies.map((r) => r.content)),
      ...done.npcs.flatMap((n) => n.thoughtHistory.map((t) => t.publicSpeech)),
    ];
    for (const txt of allRunTexts) {
      expect(txt).not.toContain('其实没传得那么悬');
      expect(txt).not.toMatch(/(热搜榜又翻一轮|舆情刚炸锅|广场沸腾|词条再翻|风向又拐|博弈正酣|热搜刷屏不止|灯火未熄)(?!，)/);
    }
    expect(done.npcs.find((n) => n.id === 'npc_paparazzi')?.breakingPointTriggered).not.toBe(true);
    const postReconcileStarExConf = (done.confrontations || [])
      .slice(confBefore)
      .filter(
        (c) =>
          (c.initiatorId === 'npc_star' && c.targetId === 'npc_ex') ||
          (c.initiatorId === 'npc_ex' && c.targetId === 'npc_star')
      );
    expect(postReconcileStarExConf.length).toBe(0);
    expect(unlockedEndings.length).toBe(1);

    // Sandbox extension: start() extends maxTicks by 16 -> reaching new maxTicks with same ending MUST NOT double-fire onEndingUnlocked!
    engine.start(world.worldId);
    engine.pause(world.worldId);
    const extended = engine.getWorld(world.worldId)!;
    extended.environment.maxTicks = extended.environment.tick + 2;
    await engine.stepOnce(world.worldId);
    await engine.stepOnce(world.worldId);
    expect(unlockedEndings.length).toBe(1);

    engine.disposeAll();
  });

  it('fixes contradiction false positives on mediation, deduplicates & attributes real contradictions accurately, fixes clock flavors & addressee mix-up, and generates instant accurate reports', async () => {
    const { engine, oracle } = createTestHarness();
    const scandal = getScenarioById('celebrity_scandal')!;
    const world = engine.createWorldFromScenario(scandal);

    // Play as 程岚
    const agentRole = world.playableRoles!.find((r) => r.npcId === 'npc_agent')!;
    engine.updateSettings(world.worldId, {
      playMode: 'player',
      playerPersona: {
        mode: agentRole.mode,
        roleId: agentRole.id,
        npcId: agentRole.npcId,
        roleName: agentRole.roleName,
        title: agentRole.title,
        goalSummary: agentRole.goalSummary,
      },
    });

    // 1. Addressee mix-up regression: 程岚 asking 王克 "怎么样了" must NEVER say "林小姐"
    const papCheck = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: 'npc_paparazzi',
      message: '怎么样了',
    });
    expect(papCheck.npcReply?.reply).not.toContain('林小姐');
    expect(papCheck.npcReply?.reply).toContain('程姐');

    // 2. Mediation across Lin Chuxia & Gu Yan MUST NOT falsely trigger contradiction!
    const w = engine.getWorld(world.worldId)!;
    const ex = w.npcs.find((n) => n.id === 'npc_ex')!;
    const star = w.npcs.find((n) => n.id === 'npc_star')!;
    ex.zoneId = star.zoneId;
    ex.relationships[star.id] = 40;
    star.relationships[ex.id] = 40;

    await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: 'npc_ex',
      message: '林初夏，顾言可以向你公开道歉，咱们把这场误会体面和解了吧。',
    });
    await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: 'npc_star',
      message: '顾言，你需要立刻向林初夏公开道歉，不然热搜曝光就彻底完蛋了！',
    });
    await engine.stepOnce(world.worldId);
    expect(engine.getWorld(world.worldId)!.contradictionsDetected).toBe(0);

    // 2b. Genuine opposing factual lies across two allies -> caught ONCE (deduplicated) with NON-swapped attribution!
    const wLie = engine.createWorldFromScenario(getScenarioById('layoff_eve')!);
    const techLead = wLie.npcs.find((n) => n.id === 'npc_tech_lead')!;
    const dba = wLie.npcs.find((n) => n.id === 'npc_dba')!;
    // Keep them in separate zones initially so propagatePlayerClaimsAndDetectLies catches the cross-NPC lie on Tick 2
    techLead.zoneId = 'smoking_balcony';
    dba.zoneId = 'server_room';
    techLead.relationships[dba.id] = 65;
    dba.relationships[techLead.id] = 65;

    const msgToTech = '陆燃你放心，高管绝不会裁员，期权全额保障，绝对安全。';
    const msgToDba = '许默快跑，高管已经确定马上裁员30%并且卡期权，大裁员内定了！';
    await engine.applyIntervention(wLie.worldId, {
      kind: 'player_speak',
      targetNpcId: techLead.id,
      message: msgToTech,
    });
    await engine.applyIntervention(wLie.worldId, {
      kind: 'player_speak',
      targetNpcId: dba.id,
      message: msgToDba,
    });
    await engine.stepOnce(wLie.worldId);
    await engine.stepOnce(wLie.worldId);

    const afterLie = engine.getWorld(wLie.worldId)!;
    // Must be caught ONCE (deduplicated even though message matches BOTH layoff & options topics and runs multiple ticks!)
    expect(afterLie.contradictionsDetected).toBe(1);
    const lieEv = afterLie.events.find((e) => e.title.includes('谎言曝光') || e.title.includes('谎言穿帮'));
    expect(lieEv).toBeDefined();
    // Verify attribution is NOT swapped: whichever recipient is named first gets the statement actually spoken to them!
    if (lieEv!.description.includes('对陆燃')) {
      expect(lieEv!.description).toMatch(/对陆燃[称说]“[^”]*绝不会裁员/);
      expect(lieEv!.description).toMatch(/对许默[称说]“[^”]*确定马上裁员/);
    } else if (lieEv!.description.includes('对许默')) {
      expect(lieEv!.description).toMatch(/对许默[称说]“[^”]*确定马上裁员/);
      expect(lieEv!.description).toMatch(/对陆燃[称说]“[^”]*绝不会裁员/);
    }

    // 3. Strict clock flavor hour ranges (0..4 NEVER says morning/早高峰/大清早!)
    for (const h of [0, 1, 2, 3, 4]) {
      for (const sc of ['celebrity_scandal', 'palace_tea', 'chibi_eve', undefined]) {
        for (const theme of ['corporate', 'frostpunk', 'coastal', 'changan'] as const) {
          for (let i = 0; i < 6; i++) {
            const flavor = getTimeFlavor(h, theme, i, sc);
            expect(flavor, `Hour ${h} (${sc || theme}) emitted morning flavor: ${flavor}`).not.toMatch(
              /早高峰|大清早|清晨|早市|早间|晨会|晨雾|早班/
            );
          }
        }
      }
    }

    // 4. Instant report (<100ms) with high transparency NEVER says "将信息透明度拉升至 80 以上"
    const wNow = engine.getWorld(world.worldId)!;
    wNow.environment.rules.informationTransparency = 94;
    const t0 = Date.now();
    const report = await oracle.generateReport(wNow);
    const elapsed = Date.now() - t0;
    expect(elapsed).toBeLessThan(100);
    expect(report.counterfactualSuggestion).not.toMatch(/拉升至\s*80/);
    expect(report.iconicQuotes.length).toBeGreaterThan(0);

    // 5. Failed mission progressPercent honestly reflects satisfied count (1/3 -> 33%, NOT 75%!)
    const testMission = structuredClone(wNow.activeMission!);
    wNow.environment.tick = wNow.environment.maxTicks;
    wNow.environment.vitals.trust = 36; // fails >= 58
    wNow.environment.vitals.panic = 62; // fails <= 44
    wNow.resolvedDilemmas = [
      { dilemmaId: 'd1', title: 't1', choiceId: 'c1', choiceLabel: 'l1', tick: 2, outcomeSummary: 's1' },
      { dilemmaId: 'd2', title: 't2', choiceId: 'c2', choiceLabel: 'l2', tick: 5, outcomeSummary: 's2' },
    ]; // satisfies dilemmas >= 2 (1 of 3)
    const evaluated = evaluateMissionProgress(wNow, testMission);
    expect(evaluated.status).toBe('failed');
    expect(evaluated.progressPercent).toBe(33);

    engine.disposeAll();
  });

  it('runs flagship ming_silk_reform with strict Ming Jiajing 40 institutional accuracy, dynamic hard ledger, 4-person roundtable, and counterfactual endings', async () => {
    const { engine, oracle } = createTestHarness();
    const ming = getScenarioById('ming_silk_reform')!;
    expect(ming).toBeDefined();

    // --- Path A: Counterfactual Reform (以粮换桑·东南暂安) as 胡宗宪 ---
    const worldA = engine.createWorldFromScenario(ming);
    expect(worldA.scenarioLedger?.length).toBe(4);
    expect(worldA.institutionalRules?.length).toBe(4);
    expect(worldA.environment.clockLabel).toContain('第一日');
    const huRole = worldA.playableRoles!.find((r) => r.npcId === 'npc_huzongxian')!;
    engine.updateSettings(worldA.worldId, {
      playMode: 'player',
      playerPersona: {
        mode: huRole.mode,
        roleId: huRole.id,
        npcId: huRole.npcId,
        roleName: huRole.roleName,
        title: huRole.title,
        goalSummary: huRole.goalSummary,
      },
    });

    // Authentic Ming official addressal: 海瑞 addresses 胡宗宪 as 胡部堂/胡大人
    const hairui = engine.getWorld(worldA.worldId)!.npcs.find((n) => n.id === 'npc_hairui')!;
    const huTalk = await oracle.interviewNpc(
      engine.getWorld(worldA.worldId)!,
      hairui,
      '新安江分水堤今夜若有异动，淳安百姓口粮和《大明律》你怎么守？'
    );
    expect(huTalk.reply).toMatch(/胡部堂|胡大人|汝贞/);
    expect(huTalk.reply).not.toMatch(/密折|西市米价|KPI|期权窗口/);

    // 4-person Ming roundtable confrontation (杨金水 × 郑泌昌 × 何茂才 × 海瑞)
    const { entry: mingRoundtable } = await engine.processGroupSpeak(
      worldA.worldId,
      ['npc_yangjinshui', 'npc_zhengmichang', 'npc_hemaocai', 'npc_hairui'],
      '今日当堂把五十万匹西洋丝绸、浙西官仓余粮与官商虚报暗账全摊在公案上对质！'
    );
    expect(mingRoundtable.reactions.length).toBe(4);
    expect(mingRoundtable.clashSummary && mingRoundtable.clashSummary.length >= 8).toBe(true);
    // All 4 speakers in roundtable must have distinct speeches, and upright 海瑞 must NOT panic as a corrupt official!
    const uniqueRoundtableSpeeches = new Set(mingRoundtable.reactions.map((r) => r.speech));
    expect(uniqueRoundtableSpeeches.size).toBe(4);
    const haiReaction = mingRoundtable.reactions.find((r) => r.npcId === 'npc_hairui')!;
    expect(haiReaction.innerThought || '').not.toContain('兜不住');

    // Play Ming fate card (借调邻省平价官粮) and verify hard ledger grain_days increases!
    const grainBeforeCard = engine
      .getWorld(worldA.worldId)!
      .scenarioLedger!.find((l) => l.id === 'grain_days')!.value;
    engine.applyIntervention(worldA.worldId, {
      kind: 'fate_card',
      cardId: 'card_ming_borrow_grain',
      message: '借调邻省平价官粮',
    });
    const grainAfterCard = engine
      .getWorld(worldA.worldId)!
      .scenarioLedger!.find((l) => l.id === 'grain_days')!.value;
    expect(grainAfterCard).toBeGreaterThan(grainBeforeCard);

    // Step through all 10 acts choosing the counterfactual "以粮换桑" path on all 3 dilemmas (ticks 2, 5, 8)
    const dilemmaTicksA: number[] = [];
    for (let t = 1; t <= 10; t++) {
      await engine.stepOnce(worldA.worldId);
      const cur = engine.getWorld(worldA.worldId)!;
      if (cur.activeDilemma) {
        dilemmaTicksA.push(cur.environment.tick);
        // Choice 0 on all 3 Ming dilemmas corresponds to: 严令护堤借粮 / 查封暗账立约换桑 / 联名题本以粮换桑
        engine.resolveDilemma(worldA.worldId, cur.activeDilemma.id, cur.activeDilemma.choices[0].id);
      }
    }
    const finishedA = engine.getWorld(worldA.worldId)!;
    expect(finishedA.status).toBe('completed');
    expect(finishedA.environment.clockLabel).toContain('第七日');
    expect(dilemmaTicksA).toEqual([2, 5, 8]);
    expect(finishedA.ending?.ending.id).toBe('ending_ming_grain_for_silk');
    expect(finishedA.ending?.ending.rank).toBe('S');
    expect(finishedA.ending?.missionCompleted).toBe(true);

    const reportA = await oracle.generateReport(finishedA);
    expect(reportA.executiveSummary).toContain('西洋丝绸进度');

    // Verify attachReport NEVER prepends static verdict onto a standalone AI zinger verdict!
    const customAiText = '你在新安江堤前硬生生勒住缰绳，借平价官粮破开硬账本死结，险中求胜。';
    const syncedAiRep = engine.attachReport(worldA.worldId, {
      ...reportA,
      executiveSummary: customAiText,
      aiVerdict: customAiText,
      engineUsed: 'gemini-4-neon-medium',
    });
    expect(syncedAiRep.aiVerdict).toBe(customAiText);
    expect(syncedAiRep.executiveSummary).toBe(customAiText);

    // --- Path B: Historical Slip / Catastrophe (堤毁民变·东南危殆) ---
    const worldB = engine.createWorldFromScenario(ming);
    const haiRole = worldB.playableRoles!.find((r) => r.npcId === 'npc_hairui')!;
    engine.updateSettings(worldB.worldId, {
      playMode: 'player',
      playerPersona: {
        mode: haiRole.mode,
        roleId: haiRole.id,
        npcId: haiRole.npcId,
        roleName: haiRole.roleName,
        title: haiRole.title,
        goalSummary: haiRole.goalSummary,
      },
    });
    const huNpcB = engine.getWorld(worldB.worldId)!.npcs.find((n) => n.id === 'npc_huzongxian')!;
    const haiTalk = await oracle.interviewNpc(
      engine.getWorld(worldB.worldId)!,
      huNpcB,
      '部堂大人，布政使司若真敢夜掘新安江分水堤，卑职拼却七品乌纱也要具疏上告！'
    );
    expect(haiTalk.reply).toMatch(/海知县|海大人|刚峰/);

    for (let t = 1; t <= 10; t++) {
      await engine.stepOnce(worldB.worldId);
      const cur = engine.getWorld(worldB.worldId)!;
      if (cur.activeDilemma) {
        // Pick the darkest / dike-breach / coverup choice (last option)
        const worstChoice = cur.activeDilemma.choices[cur.activeDilemma.choices.length - 1];
        engine.resolveDilemma(worldB.worldId, cur.activeDilemma.id, worstChoice.id);
      }
    }
    const finishedB = engine.getWorld(worldB.worldId)!;
    expect(finishedB.status).toBe('completed');
    expect(finishedB.ending?.ending.id).toBe('ending_ming_flood_mutiny');
    expect(finishedB.ending?.ending.rank).toBe('CHAOS');

    // --- Path C: Play as 杨金水 (内廷完差 · 司礼独善 S-rank eunuch ending & distinct mission!) ---
    const worldC = engine.createWorldFromScenario(ming);
    const yangRole = worldC.playableRoles!.find((r) => r.npcId === 'npc_yangjinshui')!;
    expect(yangRole).toBeDefined();
    engine.updateSettings(worldC.worldId, {
      playMode: 'player',
      playerPersona: {
        mode: yangRole.mode,
        roleId: yangRole.id,
        npcId: yangRole.npcId,
        roleName: yangRole.roleName,
        title: yangRole.title,
        goalSummary: yangRole.goalSummary,
      },
    });
    expect(engine.getWorld(worldC.worldId)!.activeMission?.id).toBe('mis_ming_eunuch_silk_grace');
    const zhengNpcC = engine.getWorld(worldC.worldId)!.npcs.find((n) => n.id === 'npc_zhengmichang')!;
    const yangTalk = await oracle.interviewNpc(
      engine.getWorld(worldC.worldId)!,
      zhengNpcC,
      '郑大人，五十万匹丝绸差事咱家只认数，外官捅出的分水堤篓子休想拖江南织造局下水！'
    );
    expect(yangTalk.reply).toContain('杨公公');

    for (let t = 1; t <= 10; t++) {
      await engine.stepOnce(worldC.worldId);
      const cur = engine.getWorld(worldC.worldId)!;
      if (cur.activeDilemma) {
        if (cur.activeDilemma.id === 'dil_ming_1_dike_order') {
          // Choice 1 (借粮缓图: silk +4, grain +14)
          engine.resolveDilemma(worldC.worldId, cur.activeDilemma.id, 'ch_ming1_borrow_grain');
        } else if (cur.activeDilemma.id === 'dil_ming_2_shen_ledger') {
          // Choice 3 (弃商保官: silk +12, court_alert -12, order +10)
          engine.resolveDilemma(worldC.worldId, cur.activeDilemma.id, 'ch_ming2_scapegoat_shen');
        } else if (cur.activeDilemma.id === 'dil_ming_3_imperial_memorial') {
          // Yang Jinshui bespoke Choice 1: 司礼切割!
          expect(cur.activeDilemma.choices[0].id).toBe('ch_ming3_eunuch_severance');
          engine.resolveDilemma(worldC.worldId, cur.activeDilemma.id, 'ch_ming3_eunuch_severance');
        }
      }
    }
    const finishedC = engine.getWorld(worldC.worldId)!;
    expect(finishedC.status).toBe('completed');
    expect(finishedC.ending?.ending.id).toBe('ending_ming_imperial_silk_grace');
    expect(finishedC.ending?.ending.rank).toBe('S');
    expect(finishedC.ending?.missionCompleted).toBe(true);

    // --- Strict Ming Historical Accuracy & Zero-Leak Guard ---
    const fullMingCorpus = [
      ming.premise,
      ming.tagline,
      ...(ming.institutionalRules || []).filter((r) => !r.includes('绝不使用清代')),
      ...(ming.initialLedger || []).map((l) => `${l.label} ${l.hint || ''}`),
      ...finishedA.posts.map((p) => `${p.content} ${p.replies.map((r) => r.content).join(' ')}`),
      ...finishedB.posts.map((p) => `${p.content} ${p.replies.map((r) => r.content).join(' ')}`),
      ...(finishedA.confrontations || []).flatMap((c) => c.exchanges.map((e) => e.speech)),
      ...(finishedB.confrontations || []).flatMap((c) => c.exchanges.map((e) => e.speech)),
      ...finishedA.events.map((e) => `${e.title} ${e.description}`),
      ...finishedB.events.map((e) => `${e.title} ${e.description}`),
      ...mingRoundtable.reactions.map((r) => `${r.speech} ${r.innerThought || ''}`),
      reportA.executiveSummary,
      reportA.counterfactualSuggestion,
      finishedA.ending?.ending.epilogue || '',
      finishedB.ending?.ending.epilogue || '',
    ].join('\n');

    // ZERO Qing Dynasty 「密折」, ZERO Tang Chang'an leaks, ZERO modern jargon, ZERO public secret confessions!
    expect(fullMingCorpus).not.toMatch(
      /密折|西市米价|一百零八坊|长安西市|西市风波|KPI|期权窗口|热搜词条|裁员大名单|带节奏|破防抉择|彻底破防|白手套|实时因果推演|分水堤一决、水淹两县/
    );
    // Role-consistency checks: peasant Qi Dazhu NEVER claims 朝廷命官/题本; upright officials NEVER defend 严府与司礼监!
    const allConfs = [...(finishedA.confrontations || []), ...(finishedB.confrontations || [])];
    for (const c of allConfs) {
      for (const ex of c.exchanges) {
        if (ex.speakerId === 'npc_qidazhu') {
          expect(ex.speech).not.toMatch(/朝廷命官|八百里加急题本/);
        }
        if (['npc_hairui', 'npc_tanlun', 'npc_huzongxian', 'npc_shenyishi'].includes(ex.speakerId)) {
          expect(ex.speech).not.toContain('严府与司礼监这本难念的经');
        }
      }
    }

    engine.disposeAll();
  });

  it('exports complete Markdown novel chapter drafts and executive situation briefings with hard ledger & subtext toggle', async () => {
    const { engine, oracle } = createTestHarness();
    const ming = getScenarioById('ming_silk_reform')!;
    const world = engine.createWorldFromScenario(ming);
    engine.updateSettings(world.worldId, {
      cognitionMode: 'local',
      playMode: 'player',
      playerPersona: {
        mode: 'role',
        roleId: 'role_ming_huzongxian',
        npcId: 'npc_huzongxian',
        roleName: '胡宗宪',
        title: '浙直总督兼浙江巡抚 · 兵部左侍郎',
        goalSummary: '守住新安江分水堤，借粮稳东南',
      },
    });

    await engine.stepOnce(world.worldId);
    await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: 'npc_hairui',
      message: '海知县，分水堤今夜不能决，但五十万匹丝绸与抗倭军饷你如何看？',
    });
    await engine.processGroupSpeak(
      world.worldId,
      ['npc_hairui', 'npc_yangjinshui', 'npc_zhengbichang'],
      '今日当堂核对银粮与分水堤实情！'
    );
    await engine.stepOnce(world.worldId); // triggers Act 2 dilemma
    const w2 = engine.getWorld(world.worldId)!;
    if (w2.activeDilemma) {
      engine.resolveDilemma(world.worldId, w2.activeDilemma.id, 'ch_ming1_save_dike');
    }
    engine.forkBranch(world.worldId, '世界线 β · 保堤缓图', '对比保堤与改桑代价');

    const latestWorld = engine.getWorld(world.worldId)!;

    // 1. Novel prose export (with psychological subtext woven naturally — ZERO game UI/list/stat noise!)
    const novelFull = await oracle.exportMarkdown(latestWorld, 'novel', {
      includeInnerThoughts: true,
      includeLedger: true,
      enhanceWithAi: false,
    });
    expect(novelFull.format).toBe('novel');
    expect(novelFull.filename).toMatch(/\.md$/);
    expect(novelFull.wordCount).toBeGreaterThan(250);
    expect(novelFull.stats.dialogues).toBeGreaterThanOrEqual(1);
    expect(novelFull.stats.groupConfrontations).toBe(1);
    expect(novelFull.stats.branches).toBe(2);
    expect(novelFull.markdown).toContain('# 改稻为桑');
    expect(novelFull.markdown).toContain('## 第一回');
    expect(novelFull.markdown).toContain('胡宗宪');
    expect(novelFull.markdown).toContain('海瑞');
    // Ruthless anti-game-log audit: a novel MUST NOT contain PRD/game UI artifacts!
    expect(novelFull.markdown).not.toMatch(
      /作者暗线注释|内心潜台词|表里不一 · 真实想法|命运卡牌触发|线索入档|紧张度|互信跌穿底线|压力\+\d|🟢|🔴|⚡|undefined|NaN/
    );
    expect(novelFull.markdown).not.toContain('#### 密谈交锋');

    // 2. Novel prose export (external narrator cut: without inner thoughts)
    const novelReader = await oracle.exportMarkdown(latestWorld, 'novel', {
      includeInnerThoughts: false,
      includeLedger: true,
      enhanceWithAi: false,
    });
    expect(novelReader.markdown).not.toContain('心底却早已转过另一层念头');
    expect(novelReader.markdown).not.toContain('心底真正算计的是');

    // 3. Executive situation analysis briefing export
    const briefing = await oracle.exportMarkdown(latestWorld, 'briefing', {
      includeInnerThoughts: true,
      includeLedger: true,
      enhanceWithAi: false,
    });
    expect(briefing.format).toBe('briefing');
    expect(briefing.filename).toContain('局势简报');
    expect(briefing.wordCount).toBeGreaterThan(400);
    expect(briefing.markdown).toContain('局势复盘与多方利益分析简报');
    expect(briefing.markdown).toContain('宏观五维态势起止对照');
    expect(briefing.markdown).toContain('硬账本约束与制度红线审计');
    expect(briefing.markdown).toContain('关键干系人利益矩阵与阵营格局');
    expect(briefing.markdown).toContain('信息隔离审计：关键证据与谣言谱系');
    expect(briefing.markdown).toContain('多世界线方案对照表');
    expect(briefing.markdown).not.toMatch(/undefined|NaN/);

    engine.disposeAll();
  });
});
