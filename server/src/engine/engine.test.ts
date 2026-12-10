import { describe, expect, it } from 'vitest';
import { OracleAgent } from './oracleAgent.js';
import { SimulationEngine } from './simulationEngine.js';
import { LocalTemporalGraphRAG } from '../graph/graphRag.js';
import { ProviderManager } from '../llm/providerManager.js';
import { BUILTIN_SCENARIOS, getScenarioById } from '../scenarios/index.js';
import { WorldForge } from '../scenarios/worldForge.js';

function createTestHarness() {
  const providerManager = new ProviderManager();
  providerManager.updateConfig({ cognitionMode: 'local', activeProvider: 'local_cognitive' });
  const notifications: string[] = [];
  const engine = new SimulationEngine(providerManager, {
    onWorldUpdate: () => {},
    onThoughtStream: () => {},
    onNotification: (_wId, payload) => notifications.push(payload.title),
  });
  const oracle = new OracleAgent(providerManager);
  const forge = new WorldForge(providerManager);
  return { providerManager, engine, oracle, forge, notifications };
}

describe('Worldloom Core Cognitive & Simulation Engine', () => {
  it('loads all 7 built-in scenarios (2 quick-starters with 6 NPCs/4 zones + 5 classic epics with 12 NPCs/7 zones)', () => {
    expect(BUILTIN_SCENARIOS.length).toBe(7);
    expect(BUILTIN_SCENARIOS[0].id).toBe('palace_tea');
    expect(BUILTIN_SCENARIOS[1].id).toBe('celebrity_scandal');
    for (const sc of BUILTIN_SCENARIOS) {
      if (sc.isQuickStarter) {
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

    // Interview 周济川 as 沈昭华 -> he addresses you as 皇后娘娘 and dialogue is recorded in posts & events!
    const physician = updatedSettings.npcs.find((n) => n.id === 'npc_physician')!;
    const intRes = await oracle.interviewNpc(updatedSettings, physician, '昨夜御药房到底动过谁的茶盏，你心里真没数？');
    expect(intRes.reply).toContain('皇后娘娘');
    engine.recordInterviewDialogue(
      world.worldId,
      physician.id,
      '昨夜御药房到底动过谁的茶盏，你心里真没数？',
      intRes.reply,
      intRes.innerThought,
      intRes.engineUsed
    );
    const afterInterview = engine.getWorld(world.worldId)!;
    expect(afterInterview.posts.some((p) => p.channel === 'player_voice' && p.authorName === '沈昭华')).toBe(true);
    expect(afterInterview.posts.some((p) => p.authorId === 'npc_physician' && p.content === intRes.reply)).toBe(true);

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
  });
});
