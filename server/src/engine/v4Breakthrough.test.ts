import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  DOMAIN_LAW_PACKS,
  buildNovelChapterMarkdown,
  buildRashomonRevealTimeline,
  buildSituationBriefingMarkdown,
  getDomainLawPack,
  getPlayerCurrentZoneId,
  getPlayerVisibleZoneIds,
  inferDomainLawPackId,
  isFogOfWarActive,
  isNpcVisibleToPlayer,
  isZoneShrouded,
  type DomainLawPackId,
  type HotSeatPlayer,
  type WorldState,
} from '@worldloom/shared';
import { ProviderManager } from '../llm/providerManager.js';
import { getScenarioById } from '../scenarios/index.js';
import { WorldForge, auditAndIngestDocument } from '../scenarios/worldForge.js';
import {
  reproduceAndForkStressRun,
  runMonteCarloStressTest,
} from './monteCarloEngine.js';
import { extractPlayerPromise } from './promiseTracker.js';
import { SimulationEngine } from './simulationEngine.js';

// Isolate all Vitest world saves into a temporary directory so npm test NEVER pollutes server/data/worlds!
const V4_TEST_STORE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'worldloom-v4-test-'));
afterAll(() => {
  fs.rmSync(V4_TEST_STORE_DIR, { recursive: true, force: true });
});

function createV4Harness() {
  const providerManager = new ProviderManager();
  providerManager.updateConfig({ cognitionMode: 'local', activeProvider: 'local_cognitive' });
  const notifications: Array<{ level: string; title: string; message: string }> = [];
  const engine = new SimulationEngine(
    providerManager,
    {
      onWorldUpdate: () => {},
      onThoughtStream: () => {},
      onNotification: (_wId, payload) => notifications.push(payload),
    },
    { storeDir: V4_TEST_STORE_DIR }
  );
  const forge = new WorldForge(providerManager);
  return { providerManager, engine, forge, notifications };
}

function assertLedgerBoundedNoNaN(world: WorldState, contextLabel: string): void {
  expect(world.scenarioLedger && world.scenarioLedger.length > 0, `${contextLabel}: missing scenarioLedger`).toBe(true);
  for (const item of world.scenarioLedger || []) {
    const min = item.min ?? 0;
    const max = item.max ?? 100;
    expect(Number.isFinite(item.value), `${contextLabel}: ledger ${item.id} is NaN/non-finite`).toBe(true);
    expect(item.value, `${contextLabel}: ledger ${item.id} (${item.value}) < min (${min})`).toBeGreaterThanOrEqual(
      min
    );
    expect(item.value, `${contextLabel}: ledger ${item.id} (${item.value}) > max (${max})`).toBeLessThanOrEqual(
      max
    );
  }
  const v = world.environment.vitals;
  for (const [k, val] of Object.entries(v)) {
    expect(Number.isFinite(val), `${contextLabel}: vital ${k} is non-finite`).toBe(true);
    expect(val, `${contextLabel}: vital ${k} out of 0..100`).toBeGreaterThanOrEqual(0);
    expect(val, `${contextLabel}: vital ${k} out of 0..100`).toBeLessThanOrEqual(100);
  }
}

describe('Worldloom V4 Breakthrough Verification Suite (All 6 Breakthroughs)', () => {
  // ==========================================================================
  // #1: Epistemic Fog of War, Distant Intel Logging & Rashomon Truth Reveal
  // ==========================================================================
  it('#1 Fog of War: enforces zone/NPC visibility, logs distant epistemic intel, reveals Rashomon timeline & appends Rashomon chapter in novel export', async () => {
    const { engine } = createV4Harness();
    const ming = getScenarioById('ming_silk_reform')!;
    const world = engine.createWorldFromScenario(ming);

    // Initially Fog of War is disabled
    expect(world.fogOfWarEnabled).toBe(false);
    expect(world.fogRevealed).toBe(false);
    expect(isFogOfWarActive(world)).toBe(false);
    for (const z of world.zones) {
      expect(isZoneShrouded(world, z.id)).toBe(false);
    }

    // Even if fogOfWarEnabled=true in God mode, Fog of War MUST remain inactive (God sees all)
    const godFog = engine.updateSettings(world.worldId, {
      playMode: 'god',
      fogOfWarEnabled: true,
    })!;
    expect(godFog.fogOfWarEnabled).toBe(true);
    expect(isFogOfWarActive(godFog)).toBe(false);
    expect(getPlayerVisibleZoneIds(godFog).size).toBe(godFog.zones.length);

    // Switch to role persona 胡宗宪 (player mode) with Fog of War enabled
    const huRole = godFog.playableRoles!.find((r) => r.npcId === 'npc_huzongxian')!;
    const fogWorld = engine.updateSettings(world.worldId, {
      playMode: 'player',
      fogOfWarEnabled: true,
      playerPersona: {
        mode: huRole.mode,
        roleId: huRole.id,
        npcId: huRole.npcId,
        roleName: huRole.roleName,
        title: huRole.title,
        goalSummary: huRole.goalSummary,
      },
    })!;

    expect(isFogOfWarActive(fogWorld)).toBe(true);
    const playerZoneId = getPlayerCurrentZoneId(fogWorld);
    expect(playerZoneId).toBeTruthy();
    expect(isZoneShrouded(fogWorld, playerZoneId)).toBe(false);
    expect(getPlayerVisibleZoneIds(fogWorld).size).toBe(1);
    expect(getPlayerVisibleZoneIds(fogWorld).has(playerZoneId)).toBe(true);

    const distantZones = fogWorld.zones.filter((z) => z.id !== playerZoneId);
    expect(distantZones.length).toBeGreaterThanOrEqual(3);
    for (const dz of distantZones) {
      expect(isZoneShrouded(fogWorld, dz.id)).toBe(true);
    }

    // Verify NPC visibility matches zone shrouding
    for (const npc of fogWorld.npcs) {
      expect(isNpcVisibleToPlayer(fogWorld, npc)).toBe(npc.zoneId === playerZoneId);
    }

    // Engineer high tension & rival co-location in a DISTANT zone so distant confrontation/breaking point/rumor events fire
    const distantZone = distantZones[0];
    const zheng = fogWorld.npcs.find((n) => n.id === 'npc_zhengmichang')!;
    const hairui = fogWorld.npcs.find((n) => n.id === 'npc_hairui')!;
    zheng.zoneId = distantZone.id;
    hairui.zoneId = distantZone.id;
    zheng.relationships[hairui.id] = -75;
    hairui.relationships[zheng.id] = -75;
    zheng.emotions.stress = 88;
    zheng.emotions.anger = 86;
    hairui.emotions.stress = 84;
    hairui.emotions.anger = 82;
    distantZone.tension = 88;
    distantZone.rumorHeat = 85;

    // Also do a 1v1 chat in player's zone so direct dialogue innerMonologue enters Rashomon timeline
    const sameZoneNpc = fogWorld.npcs.find((n) => n.id !== 'npc_huzongxian' && n.zoneId === playerZoneId) || fogWorld.npcs[1];
    await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: sameZoneNpc.id,
      message: '眼下浙西暗流汹涌，织造局和布政使司究竟在背后藏了什么账本？',
    });

    // Pin player back to Hu's home zone & advance 3 ticks to accumulate distant epistemic intel
    engine.movePlayer(world.worldId, undefined, playerZoneId);
    for (let t = 0; t < 3; t += 1) {
      const cur = engine.getWorld(world.worldId)!;
      if (cur.activeDilemma) {
        engine.resolveDilemma(world.worldId, cur.activeDilemma.id, cur.activeDilemma.choices[0].id);
      }
      engine.movePlayer(world.worldId, undefined, playerZoneId);
      await engine.stepOnce(world.worldId);
    }

    const beforeReveal = engine.getWorld(world.worldId)!;
    expect(isFogOfWarActive(beforeReveal)).toBe(true);
    expect(beforeReveal.epistemicIntelLog && beforeReveal.epistemicIntelLog.length > 0).toBe(true);
    for (const intel of beforeReveal.epistemicIntelLog || []) {
      expect(intel.zoneId).not.toBe(playerZoneId);
      expect(intel.publicRumoredVersion.length).toBeGreaterThan(8);
      expect(intel.hiddenReality.length).toBeGreaterThan(8);
      expect(intel.publicRumoredVersion).not.toBe(intel.hiddenReality);
      expect(['rumor', 'distorted', 'intercepted', 'witnessed']).toContain(intel.reliability);
    }

    // Novel export WITH fogOfWarEnabled MUST contain the literary Rashomon appendix
    const novelWithFog = buildNovelChapterMarkdown(beforeReveal);
    expect(novelWithFog.markdown).toContain('## 番外　拨云见日（幕后罗生门）');

    // Novel export WITHOUT fogOfWarEnabled MUST NOT append the Rashomon appendix
    const noFogCopy: WorldState = { ...structuredClone(beforeReveal), fogOfWarEnabled: false };
    const novelWithoutFog = buildNovelChapterMarkdown(noFogCopy);
    expect(novelWithoutFog.markdown).not.toContain('## 番外　拨云见日（幕后罗生门）');

    // Reveal Fog -> lifts shroud & returns chronological Rashomon timeline
    const revealed = engine.revealFog(world.worldId);
    expect(revealed.world.fogRevealed).toBe(true);
    expect(isFogOfWarActive(revealed.world)).toBe(false);
    for (const z of revealed.world.zones) {
      expect(isZoneShrouded(revealed.world, z.id)).toBe(false);
    }
    expect(revealed.timeline.length).toBeGreaterThanOrEqual(2);

    // Check chronological ordering and structure of Rashomon items
    for (let i = 0; i < revealed.timeline.length; i += 1) {
      const item = revealed.timeline[i];
      expect(item.whatYouSaw.length).toBeGreaterThan(4);
      expect(item.whatActuallyHappened.length).toBeGreaterThan(4);
      expect(item.involvedNpcs.length).toBeGreaterThanOrEqual(1);
      expect(['bombshell', 'high', 'medium']).toContain(item.shockLevel);
      if (i > 0) {
        expect(item.tick).toBeGreaterThanOrEqual(revealed.timeline[i - 1].tick);
      }
    }

    // Pure buildRashomonRevealTimeline matches engine.revealFog output cleanly
    const pureTimeline = buildRashomonRevealTimeline(revealed.world);
    expect(pureTimeline.length).toBe(revealed.timeline.length);

    engine.disposeAll();
  });

  // ==========================================================================
  // #2: Player Promise Ledger & Cross-Audience Hypocrisy Contradiction Engine
  // ==========================================================================
  it('#2 Promise & Hypocrisy Engine: extracts promises, catches opposing cross-audience lies, drops credibility/trust, calls out verbatim in local reply, and exports hypocrisy audit table', async () => {
    const { engine, notifications } = createV4Harness();
    const ming = getScenarioById('ming_silk_reform')!;
    const world = engine.createWorldFromScenario(ming);

    // Play as 胡宗宪
    const huRole = world.playableRoles!.find((r) => r.npcId === 'npc_huzongxian')!;
    engine.updateSettings(world.worldId, {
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

    const w0 = engine.getWorld(world.worldId)!;

    // Pure extractor edge cases: pure question ignored; negated coverup resolves to pro_expose (not pro_coverup)
    expect(extractPlayerPromise(w0, '现在情况怎么样了？', ['npc_hairui'])).toBeNull();
    const negatedCoverup = extractPlayerPromise(
      w0,
      '我保证绝不封锁消息，必须把暗账全部公开真相查到底！',
      ['npc_hairui']
    );
    expect(negatedCoverup).not.toBeNull();
    expect(negatedCoverup!.stance).toBe('pro_expose');

    // English promise extraction works too
    const enPromise = extractPlayerPromise(
      w0,
      'I swear I will protect the peasants and save the dike.',
      ['npc_hairui']
    );
    expect(enPromise).not.toBeNull();
    expect(enPromise!.stance).toBe('pro_relief');

    // Step 1: Make a clear pro_relief promise to 海瑞
    const earlierQuote = '海知县你放心，我发誓绝不毁堤淹田，一定开仓放粮保住淳安百姓！';
    const r1 = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: 'npc_hairui',
      message: earlierQuote,
    });
    expect(r1.npcReply?.reply.length).toBeGreaterThan(10);

    const wAfterFirst = engine.getWorld(world.worldId)!;
    expect(wAfterFirst.playerPromises?.length).toBe(1);
    expect(wAfterFirst.playerPromises![0].stance).toBe('pro_relief');
    expect(wAfterFirst.playerPromises![0].status).toBe('active');
    expect(wAfterFirst.playerPromises![0].audienceNpcIds).toContain('npc_hairui');
    expect(wAfterFirst.hypocrisyExposures?.length ?? 0).toBe(0);

    const credBeforeContradiction = wAfterFirst.player.credibility;
    const zhengBefore = structuredClone(wAfterFirst.npcs.find((n) => n.id === 'npc_zhengmichang')!);
    // Give Zheng enough trust headroom so we can measure the exact drop cleanly
    wAfterFirst.npcs.find((n) => n.id === 'npc_zhengmichang')!.emotions.trust = 50;
    const zhengTrustBefore = 50;

    // Step 2: Make a directly contradicting pro_coverup promise to rival audience 郑泌昌
    const laterQuote = '郑大人别声张，我保证封锁消息按下去，先压着绝不让外头知道半点风声！';
    const r2 = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: 'npc_zhengmichang',
      message: laterQuote,
    });

    const wAfterHypocrisy = engine.getWorld(world.worldId)!;
    expect(wAfterHypocrisy.playerPromises?.length).toBe(2);
    expect(wAfterHypocrisy.playerPromises![0].status).toBe('exposed');
    expect(wAfterHypocrisy.playerPromises![0].exposedByNpcId).toBe('npc_zhengmichang');
    expect(wAfterHypocrisy.playerPromises![1].status).toBe('contradicted');

    // HypocrisyExposureEvent recorded cleanly
    expect(wAfterHypocrisy.hypocrisyExposures?.length).toBe(1);
    const exp = wAfterHypocrisy.hypocrisyExposures![0];
    expect(exp.exposerNpcId).toBe('npc_zhengmichang');
    expect(exp.exposerNpcName).toBe(zhengBefore.name);
    expect(exp.earlierAudience).toContain('海瑞');
    expect(exp.earlierPromiseQuote).toBe(earlierQuote);
    expect(exp.laterContradictionQuote).toBe(laterQuote);
    expect(exp.credibilityPenalty).toBe(12);
    expect(exp.confrontationLine).toContain('海瑞');

    // Credibility dropped by 12 and target NPC trust dropped by at least 10
    expect(wAfterHypocrisy.player.credibility).toBe(Math.max(0, credBeforeContradiction - 12));
    const zhengTrustAfter = wAfterHypocrisy.npcs.find((n) => n.id === 'npc_zhengmichang')!.emotions.trust;
    expect(zhengTrustAfter).toBeLessThanOrEqual(zhengTrustBefore - 10);

    // Local NPC response calls out the earlier promise & audience VERBATIM!
    const npcCalloutReply = r2.npcReply?.reply || '';
    expect(npcCalloutReply).toContain('海瑞');
    expect(npcCalloutReply).toContain('绝不毁堤淹田');
    expect(notifications.some((n) => n.title.includes('言行反噬'))).toBe(true);

    // Briefing export MUST include the Hypocrisy Audit table and exposure record
    const briefing = buildSituationBriefingMarkdown(wAfterHypocrisy);
    expect(briefing.markdown).toContain('### 玩家言行反噬与信用审计');
    expect(briefing.markdown).toContain('🔴 当场拆穿');
    expect(briefing.markdown).toContain('🟠 口径冲突');
    expect(briefing.markdown).toContain('绝不毁堤淹田');
    expect(briefing.markdown).toContain('封锁消息按下去');
    expect(briefing.markdown).toContain('当场揭穿与言行反噬实录');

    // Roundtable hypocrisy check: make another opposing promise in group-speak
    // Record a fresh active pro_expose promise to 沈一石
    await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: 'npc_shenyishi',
      message: '沈一石，我保证全部公开真相，把暗账公之于众查到底！',
    });
    const groupRes = await engine.processGroupSpeak(
      world.worldId,
      ['npc_yangjinshui', 'npc_hemaocai'],
      '二位放心，我答应立刻封锁消息压下去，绝不让暗账外泄半个字！'
    );
    expect(groupRes.world.hypocrisyExposures!.length).toBeGreaterThanOrEqual(2);
    const exposerReaction = groupRes.entry.reactions.find((rx) =>
      rx.speech.includes('沈一石')
    );
    expect(exposerReaction).toBeDefined();
    expect(exposerReaction!.speech).toMatch(/公之于众|公开真相/);

    engine.disposeAll();
  });

  // ==========================================================================
  // #3: Monte Carlo Pre-Mortem Stress-Test & Live Rescue Branch Forking
  // ==========================================================================
  it('#3 Monte Carlo Pre-Mortem: executes 12 deterministic parallel runs, sums rates to 100%, ranks top risk NPCs, and forks a live playable rescue branch with runway', async () => {
    const { engine } = createV4Harness();
    const ming = getScenarioById('ming_silk_reform')!;
    const world = engine.createWorldFromScenario(ming);

    // Advance 1 tick so world has rich state & vitals history
    await engine.stepOnce(world.worldId);
    const liveWorld = engine.getWorld(world.worldId)!;

    // Run 12-run baseline twice to prove 100% deterministic reproducibility
    const reportA = await runMonteCarloStressTest(liveWorld, {
      runCount: 12,
      policyPreset: 'baseline',
      maxHorizonTicks: 8,
    });
    const reportB = await runMonteCarloStressTest(liveWorld, {
      runCount: 12,
      policyPreset: 'baseline',
      maxHorizonTicks: 8,
    });

    expect(reportA.runCount).toBe(12);
    expect(reportA.samples.length).toBe(12);
    expect(reportA.survivalRate + reportA.collapseRate + reportA.chaosRate).toBe(100);
    expect(reportA.survivalRate).toBeGreaterThanOrEqual(0);
    expect(reportA.collapseRate).toBeGreaterThanOrEqual(0);
    expect(reportA.chaosRate).toBeGreaterThanOrEqual(0);

    // Strict determinism check across identical runs
    expect(reportB.survivalRate).toBe(reportA.survivalRate);
    expect(reportB.collapseRate).toBe(reportA.collapseRate);
    expect(reportB.chaosRate).toBe(reportA.chaosRate);
    expect(reportB.avgScore).toBe(reportA.avgScore);
    expect(reportB.worstRun.seed).toBe(reportA.worstRun.seed);
    expect(reportB.bestRun.seed).toBe(reportA.bestRun.seed);
    expect(reportB.samples.map((s) => ({ seed: s.seed, score: s.score, endingId: s.endingId }))).toEqual(
      reportA.samples.map((s) => ({ seed: s.seed, score: s.score, endingId: s.endingId }))
    );

    // Ending distribution sums exactly to runCount
    expect(reportA.endingDistribution.length).toBeGreaterThanOrEqual(1);
    const totalEndingCount = reportA.endingDistribution.reduce((sum, e) => sum + e.count, 0);
    expect(totalEndingCount).toBe(12);

    // Top Risk NPCs & avgFinalLedger populated with finite bounded numbers
    expect(reportA.topRiskNpcs.length).toBeGreaterThanOrEqual(3);
    for (const riskNpc of reportA.topRiskNpcs) {
      expect(riskNpc.npcId).toBeTruthy();
      expect(riskNpc.npcName).toBeTruthy();
      expect(riskNpc.breakingPointRate).toBeGreaterThanOrEqual(0);
      expect(riskNpc.breakingPointRate).toBeLessThanOrEqual(100);
      expect(riskNpc.avgEndStress).toBeGreaterThanOrEqual(0);
      expect(riskNpc.avgEndStress).toBeLessThanOrEqual(100);
      expect(riskNpc.avgEndTrust).toBeGreaterThanOrEqual(0);
      expect(riskNpc.avgEndTrust).toBeLessThanOrEqual(100);
    }
    expect(reportA.avgFinalLedger && reportA.avgFinalLedger.length === 4).toBe(true);
    expect(reportA.executiveVerdict.length).toBeGreaterThan(20);
    expect(reportA.bestRun.score).toBeGreaterThanOrEqual(reportA.worstRun.score);

    // Also verify contrasting policy presets execute cleanly with 10-run horizon
    const reliefReport = await runMonteCarloStressTest(liveWorld, {
      runCount: 10,
      policyPreset: 'transparent_relief',
      maxHorizonTicks: 8,
    });
    const crackdownReport = await runMonteCarloStressTest(liveWorld, {
      runCount: 10,
      policyPreset: 'iron_crackdown',
      maxHorizonTicks: 8,
    });
    expect(reliefReport.survivalRate + reliefReport.collapseRate + reliefReport.chaosRate).toBe(100);
    expect(crackdownReport.survivalRate + crackdownReport.collapseRate + crackdownReport.chaosRate).toBe(100);
    expect(reliefReport.policyPreset).toBe('transparent_relief');
    expect(crackdownReport.policyPreset).toBe('iron_crackdown');

    // Jump into worst run -> creates live rescue branch with >= 4 ticks runway!
    const branchesBefore = liveWorld.branches.length;
    const prevBranchId = liveWorld.activeBranchId;
    const rescuedWorld = await reproduceAndForkStressRun(
      engine,
      world.worldId,
      reportA.worstRun.seed,
      reportA.policyPreset,
      '压测最惨分支救火测试',
      8
    );

    expect(rescuedWorld.branches.length).toBe(branchesBefore + 1);
    expect(rescuedWorld.activeBranchId).not.toBe(prevBranchId);
    expect(rescuedWorld.status).toBe('paused');
    expect(rescuedWorld.ending).toBeNull();
    expect(rescuedWorld.environment.maxTicks - rescuedWorld.environment.tick).toBeGreaterThanOrEqual(4);
    expect(rescuedWorld.environment.headline).toContain('压测救火切入');

    // Live playability verification: stepping the forked rescue branch advances cleanly without NaNs
    const tickAtJump = rescuedWorld.environment.tick;
    const afterRescueStep = (await engine.stepOnce(world.worldId))!;
    expect(afterRescueStep.environment.tick).toBe(tickAtJump + 1);
    assertLedgerBoundedNoNaN(afterRescueStep, 'MonteCarlo-Rescue-Step');

    engine.disposeAll();
  });

  // ==========================================================================
  // #4: Manuscript & Meeting Brief Ingestion + Logic Audit + Playable World
  // ==========================================================================
  it('#4 Document Ingestion & Logic Audit: flags epistemic leak + missing hard resource constraint, generates 3 tailored rehearsal prompts, and mounts Domain Law Pack onto playable world', async () => {
    const { engine } = createV4Harness();

    // 4a. Novel manuscript with deliberate epistemic leak + missing numeric/hard resource constraints
    const leakyManuscript = [
      '第一章 密室暗账',
      '隆庆三年冬夜，总督沈崇光与师爷林默在书房闭门密谈，私下定下「毁堤暗账」秘密协议，打算瞒天过海。沈崇光笑道，只要上面不追查，此事便能立刻解决、顺利摆平。',
      '',
      '第二章 公堂突发',
      '次日清晨，知县海清并未见过沈崇光，也未见过林默，却突然拍案而起，当堂喝道：「沈崇光的毁堤暗账已经瞒不住了，今日务必全部安抚！」在场众人面面相觑。',
    ].join('\n');

    const { audit: novelAudit, scenario: novelScenario } = await auditAndIngestDocument({
      title: '江南暗账测试稿',
      documentText: leakyManuscript,
      sourceKind: 'novel_manuscript',
    });

    expect(novelAudit.sourceKind).toBe('novel_manuscript');
    expect(novelAudit.detectedTitle).toBe('江南暗账测试稿');
    expect(novelAudit.recommendedPackId).toBe('ming_fiscal_court');
    expect(novelAudit.extractedCharacters.length).toBeGreaterThanOrEqual(4);
    expect(novelAudit.extractedCharacters.some((c) => c.name === '沈崇光')).toBe(true);
    expect(novelAudit.extractedCharacters.some((c) => c.name === '海清')).toBe(true);

    // Must flag BOTH epistemic_leak AND resource_gap!
    const hasEpistemicLeak = novelAudit.continuityIssues.some((i) => i.category === 'epistemic_leak');
    const hasResourceGap = novelAudit.continuityIssues.some((i) => i.category === 'resource_gap');
    expect(hasEpistemicLeak, `Expected epistemic_leak in issues: ${JSON.stringify(novelAudit.continuityIssues)}`).toBe(
      true
    );
    expect(hasResourceGap, `Expected resource_gap in issues: ${JSON.stringify(novelAudit.continuityIssues)}`).toBe(
      true
    );

    // Must generate exactly 3 tailored rehearsal prompts referencing extracted cast
    expect(novelAudit.rehearsalPrompts.length).toBe(3);
    expect(novelAudit.rehearsalPrompts.join('\n')).toMatch(/沈崇光|海清|林默/);

    // Forged playable scenario mounts ming_fiscal_court Domain Law Pack cleanly
    expect(novelScenario.domainPackId).toBe('ming_fiscal_court');
    expect(novelScenario.initialLedger?.length).toBe(4);
    expect(novelScenario.institutionalRules?.length).toBe(4);
    expect(novelScenario.npcs.length).toBeGreaterThanOrEqual(8);
    expect(novelScenario.playableRoles && novelScenario.playableRoles.length >= 3).toBe(true);

    // Boot live world from ingested manuscript and advance 3 ticks cleanly
    const liveNovelWorld = engine.createWorldFromScenario(novelScenario);
    expect(liveNovelWorld.domainPackId).toBe('ming_fiscal_court');
    for (let t = 0; t < 3; t += 1) {
      await engine.stepOnce(liveNovelWorld.worldId);
    }
    const steppedNovel = engine.getWorld(liveNovelWorld.worldId)!;
    expect(steppedNovel.environment.tick).toBe(3);
    assertLedgerBoundedNoNaN(steppedNovel, 'Ingested-Novel-World');

    // 4b. Meeting Brief Ingestion -> recommends corporate_runway_labor & mounts corporate ledger/rules
    const meetingBrief = [
      '议题一：现金流与人员调整',
      'CEO 陈默主持闭门会，主张对外立刻安抚全员绝不裁员，同时要求HRD苏晴私下推进组织瘦身。',
      '议题二：研发核心权限风险',
      'CTO 周屹警告核心架构师掌握生产库与大客户交付，一旦黑箱操作走漏风声必将引发劳动仲裁与断供危机。',
    ].join('\n');

    const { audit: meetingAudit, scenario: meetingScenario } = await auditAndIngestDocument({
      documentText: meetingBrief,
      sourceKind: 'meeting_brief',
    });

    expect(meetingAudit.sourceKind).toBe('meeting_brief');
    expect(meetingAudit.recommendedPackId).toBe('corporate_runway_labor');
    expect(meetingAudit.rehearsalPrompts.length).toBe(3);
    expect(meetingAudit.continuityIssues.some((i) => i.category === 'resource_gap')).toBe(true);
    expect(meetingScenario.domainPackId).toBe('corporate_runway_labor');
    expect(meetingScenario.initialLedger?.map((l) => l.id)).toEqual([
      'cash_runway',
      'prod_stability',
      'board_confidence',
      'labor_compliance_risk',
    ]);

    const liveMeetingWorld = engine.createWorldFromScenario(meetingScenario);
    await engine.stepOnce(liveMeetingWorld.worldId);
    assertLedgerBoundedNoNaN(engine.getWorld(liveMeetingWorld.worldId)!, 'Ingested-Meeting-World');

    engine.disposeAll();
  });

  // ==========================================================================
  // #5: Multi-POV Role Relay & Hot-Seat Multi-Human Hybrid + Multi-POV Export
  // ==========================================================================
  it('#5 Multi-POV Role Relay & Hot-Seat Hybrid: tracks povTimeline, cycles seats with privacy curtain, disables cleanly, and exports multi-POV novel prose', async () => {
    const { engine } = createV4Harness();
    const ming = getScenarioById('ming_silk_reform')!;
    const world = engine.createWorldFromScenario(ming);

    const seats: HotSeatPlayer[] = [
      {
        id: 'seat_hu',
        seatName: '玩家 1',
        npcId: 'npc_huzongxian',
        roleName: '胡宗宪',
        title: '浙直总督',
        goalSummary: '保民田筹军饷',
        accentColor: '#E8BE76',
      },
      {
        id: 'seat_hai',
        seatName: '玩家 2',
        npcId: 'npc_hairui',
        roleName: '海瑞',
        title: '淳安知县',
        goalSummary: '护堤守律反兼并',
        accentColor: '#4BA39B',
      },
    ];

    // Configure 2-seat Hot-Seat with privacy curtain enabled
    const configured = engine.configureHotSeat(world.worldId, seats, true);
    expect(configured.hotSeatPlayers?.length).toBe(2);
    expect(configured.activeSeatIndex).toBe(0);
    expect(configured.hotSeatPrivacyCurtain).toBe(true);
    expect(configured.playMode).toBe('player');
    expect(configured.playerPersona?.npcId).toBe('npc_huzongxian');
    expect(configured.player.name).toBe('胡宗宪');
    const huNpcAfterConfig = configured.npcs.find((n) => n.id === 'npc_huzongxian')!;
    expect(huNpcAfterConfig.currentActivity).toBe('由你亲自掌控行动');
    expect(configured.player.zoneId).toBe(huNpcAfterConfig.zoneId);

    // Dismiss privacy curtain for Seat 1
    const afterDismiss1 = engine.dismissHotSeatCurtain(world.worldId);
    expect(afterDismiss1.hotSeatPrivacyCurtain).toBe(false);

    // Seat 1 (胡宗宪) speaks & steps 2 ticks
    await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: 'npc_yangjinshui',
      message: '杨公公，眼下淳安余粮告急，军饷与织造两头都压在浙西肩上。',
    });
    await engine.stepOnce(world.worldId);
    const wTick1 = engine.getWorld(world.worldId)!;
    if (wTick1.activeDilemma) {
      engine.resolveDilemma(world.worldId, wTick1.activeDilemma.id, wTick1.activeDilemma.choices[0].id);
    }
    await engine.stepOnce(world.worldId);
    const wTick2 = engine.getWorld(world.worldId)!;
    if (wTick2.activeDilemma) {
      engine.resolveDilemma(world.worldId, wTick2.activeDilemma.id, wTick2.activeDilemma.choices[0].id);
    }

    // Advance Hot-Seat turn -> switches to Seat 2 (海瑞) & raises privacy curtain!
    const seat2World = engine.advanceHotSeatTurn(world.worldId);
    expect(seat2World.activeSeatIndex).toBe(1);
    expect(seat2World.hotSeatPrivacyCurtain).toBe(true);
    expect(seat2World.playerPersona?.npcId).toBe('npc_hairui');
    expect(seat2World.player.name).toBe('海瑞');

    const huAfterHandoff = seat2World.npcs.find((n) => n.id === 'npc_huzongxian')!;
    const haiAfterHandoff = seat2World.npcs.find((n) => n.id === 'npc_hairui')!;
    expect(huAfterHandoff.currentActivity).not.toBe('由你亲自掌控行动');
    expect(haiAfterHandoff.currentActivity).toBe('由你亲自掌控行动');
    expect(seat2World.player.zoneId).toBe(haiAfterHandoff.zoneId);

    // Verify povTimeline recorded transition cleanly
    expect(seat2World.povTimeline && seat2World.povTimeline.length >= 2).toBe(true);
    const huPov = seat2World.povTimeline!.find((p) => p.npcId === 'npc_huzongxian');
    const haiPov = seat2World.povTimeline!.find((p) => p.npcId === 'npc_hairui');
    expect(huPov).toBeDefined();
    expect(huPov!.seatName).toBe('玩家 1');
    expect(huPov!.toTick).toBe(seat2World.environment.tick);
    expect(haiPov).toBeDefined();
    expect(haiPov!.seatName).toBe('玩家 2');
    expect(haiPov!.fromTick).toBe(seat2World.environment.tick);
    expect(haiPov!.toTick).toBeUndefined();

    // Dismiss curtain for Seat 2, speak & step 2 more ticks (reaching tick 4 so novel spans >= 2 chapters!)
    engine.dismissHotSeatCurtain(world.worldId);
    await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: 'npc_zhengmichang',
      message: '郑大人，分水堤关乎万户农桑，照《大明律》绝不容私自掘堤！',
    });
    await engine.stepOnce(world.worldId);
    const wTick3 = engine.getWorld(world.worldId)!;
    if (wTick3.activeDilemma) {
      engine.resolveDilemma(world.worldId, wTick3.activeDilemma.id, wTick3.activeDilemma.choices[0].id);
    }
    await engine.stepOnce(world.worldId);

    // Advance Hot-Seat wraps back around to Seat 0 cleanly
    const wrappedWorld = engine.advanceHotSeatTurn(world.worldId);
    expect(wrappedWorld.activeSeatIndex).toBe(0);
    expect(wrappedWorld.playerPersona?.npcId).toBe('npc_huzongxian');
    expect(wrappedWorld.hotSeatPrivacyCurtain).toBe(true);

    // Disable Hot-Seat cleanly without erasing povTimeline history
    const disabledWorld = engine.disableHotSeat(world.worldId);
    expect(disabledWorld.hotSeatPlayers).toEqual([]);
    expect(disabledWorld.activeSeatIndex).toBeUndefined();
    expect(disabledWorld.hotSeatPrivacyCurtain).toBe(false);
    expect(disabledWorld.povTimeline!.length).toBeGreaterThanOrEqual(3);

    // Multi-POV novel export MUST render both protagonists and POV transition prose!
    const novel = buildNovelChapterMarkdown(disabledWorld);
    expect(novel.markdown).toContain('胡宗宪');
    expect(novel.markdown).toContain('海瑞');
    expect(novel.markdown).toMatch(/笔锋一转，且将目光移至|眼中所见落笔/);

    engine.disposeAll();
  });

  // ==========================================================================
  // #6: Pluggable Domain Law Packs (4 Packs, Auto-Hydration & Bounded Drift)
  // ==========================================================================
  it('#6 Domain Law Packs: hydrates all 4 packs, auto-binds layoff_eve & celebrity_scandal, and keeps multi-tick ledger drift strictly bounded with zero NaN', async () => {
    const { engine, forge } = createV4Harness();

    // 6a. Validate catalog integrity across all 4 pluggable Domain Law Packs
    expect(DOMAIN_LAW_PACKS.length).toBe(4);
    const expectedPackIds: Exclude<DomainLawPackId, 'none'>[] = [
      'ming_fiscal_court',
      'corporate_runway_labor',
      'pr_virality_optics',
      'geopolitics_supply_chain',
    ];
    expect(DOMAIN_LAW_PACKS.map((p) => p.id)).toEqual(expectedPackIds);

    for (const pack of DOMAIN_LAW_PACKS) {
      expect(getDomainLawPack(pack.id)).toBeDefined();
      expect(pack.initialLedger.length).toBe(4);
      expect(pack.institutionalRules.length).toBe(4);
      expect(pack.promptGuidance.length).toBeGreaterThan(20);
      for (const item of pack.initialLedger) {
        const min = item.min ?? 0;
        const max = item.max ?? 100;
        expect(Number.isFinite(item.value)).toBe(true);
        expect(item.value).toBeGreaterThanOrEqual(min);
        expect(item.value).toBeLessThanOrEqual(max);
      }
    }

    // Keyword inference check for all 4 packs
    expect(inferDomainLawPackId('嘉靖年间浙江改稻为桑太仓白银军饷')).toBe('ming_fiscal_court');
    expect(inferDomainLawPackId('独角兽裁员N+1现金流跑道董事会期权')).toBe('corporate_runway_labor');
    expect(inferDomainLawPackId('顶流塌房热搜公关律师函品牌代言解约')).toBe('pr_virality_optics');
    expect(inferDomainLawPackId('芯片晶圆禁运海峡封锁供应链二级制裁')).toBe('geopolitics_supply_chain');

    // 6b. Built-in scenario auto-hydration: layoff_eve -> corporate_runway_labor, celebrity_scandal -> pr_virality_optics
    const layoffWorld = engine.createWorldFromScenario(getScenarioById('layoff_eve')!);
    expect(layoffWorld.domainPackId).toBe('corporate_runway_labor');
    expect(layoffWorld.scenarioLedger?.map((l) => l.id)).toEqual([
      'cash_runway',
      'prod_stability',
      'board_confidence',
      'labor_compliance_risk',
    ]);
    expect(layoffWorld.institutionalRules?.length).toBe(4);

    const scandalWorld = engine.createWorldFromScenario(getScenarioById('celebrity_scandal')!);
    expect(scandalWorld.domainPackId).toBe('pr_virality_optics');
    expect(scandalWorld.scenarioLedger?.map((l) => l.id)).toEqual([
      'brand_retention',
      'public_credibility',
      'pr_warchest',
      'backlash_heat',
    ]);
    expect(scandalWorld.institutionalRules?.length).toBe(4);

    const mingWorld = engine.createWorldFromScenario(getScenarioById('ming_silk_reform')!);
    expect(mingWorld.domainPackId).toBe('ming_fiscal_court');
    expect(mingWorld.scenarioLedger?.length).toBe(4);

    // 6c. Forge & step ALL 4 Domain Law Packs under extreme crisis pressure -> strictly bounded, zero NaN, non-static drift!
    for (const packId of expectedPackIds) {
      const pack = getDomainLawPack(packId)!;
      const forgedScenario = await forge.forge({
        title: `律包压测_${packId}`,
        seedText: `围绕${pack.name}展开的一场高烈度多方博弈，各方在硬账本与制度红线之间激烈角力。`,
        theme: pack.themeHint,
        agentCount: 8,
        domainPackId: packId,
      });

      expect(forgedScenario.domainPackId).toBe(packId);
      expect(forgedScenario.initialLedger?.length).toBe(4);
      expect(forgedScenario.institutionalRules?.length).toBe(4);

      const w = engine.createWorldFromScenario({ ...forgedScenario, maxTicks: 10 });
      const initialLedgerSnapshot = (w.scenarioLedger || []).map((l) => l.value);

      // Push stressful rules to trigger strong multi-tick drift
      engine.updateSettings(w.worldId, {
        rules: {
          informationTransparency: 18,
          resourceScarcity: 82,
          rumorVirality: 86,
          orderEnforcement: 76,
        },
      });

      for (let t = 0; t < 5; t += 1) {
        const cur = engine.getWorld(w.worldId)!;
        if (cur.activeDilemma) {
          engine.resolveDilemma(w.worldId, cur.activeDilemma.id, cur.activeDilemma.choices[0].id);
        }
        await engine.stepOnce(w.worldId);
        assertLedgerBoundedNoNaN(engine.getWorld(w.worldId)!, `${packId}@T${t + 1}`);
      }

      const finalWorld = engine.getWorld(w.worldId)!;
      const finalLedgerSnapshot = (finalWorld.scenarioLedger || []).map((l) => l.value);
      const changedCount = finalLedgerSnapshot.filter((val, idx) => val !== initialLedgerSnapshot[idx]).length;
      expect(
        changedCount,
        `Domain pack ${packId} ledger did not drift after 5 ticks (${JSON.stringify(initialLedgerSnapshot)} -> ${JSON.stringify(finalLedgerSnapshot)})`
      ).toBeGreaterThanOrEqual(2);
    }

    // Dynamic updateSettings switching to 'none' clears ledger & rules cleanly
    const cleared = engine.updateSettings(layoffWorld.worldId, { domainPackId: 'none' })!;
    expect(cleared.domainPackId).toBe('none');
    expect(cleared.scenarioLedger).toBeUndefined();
    expect(cleared.institutionalRules).toBeUndefined();

    engine.disposeAll();
  });
});
