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
  it('loads all 4 built-in rich scenarios with 12 unique NPCs and 7 zones each', () => {
    expect(BUILTIN_SCENARIOS.length).toBe(4);
    for (const sc of BUILTIN_SCENARIOS) {
      expect(sc.zones.length).toBeGreaterThanOrEqual(7);
      expect(sc.npcs.length).toBe(12);
      expect(sc.fateCards.length).toBeGreaterThanOrEqual(4);
    }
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
