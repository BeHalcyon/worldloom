import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { WorldState } from '@worldloom/shared';
import { OracleAgent } from './oracleAgent.js';
import { CausalPlotEngine } from './causalPlotEngine.js';
import { SimulationEngine } from './simulationEngine.js';
import { ProviderManager } from '../llm/providerManager.js';
import { BUILTIN_SCENARIOS, getScenarioById } from '../scenarios/index.js';
import { WorldForge } from '../scenarios/worldForge.js';

// Isolate all audit world saves into a temporary directory so npm test NEVER pollutes server/data/worlds!
const AUDIT_STORE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'worldloom-audit-test-'));
afterAll(() => {
  fs.rmSync(AUDIT_STORE_DIR, { recursive: true, force: true });
});

function createAuditHarness() {
  const providerManager = new ProviderManager();
  providerManager.updateConfig({ cognitionMode: 'local', activeProvider: 'local_cognitive' });
  const notifications: Array<{ level: string; title: string; message: string }> = [];
  const triggeredDilemmas: string[] = [];
  const confrontationEvents: string[] = [];
  const unlockedEndings: string[] = [];

  const engine = new SimulationEngine(
    providerManager,
    {
      onWorldUpdate: () => {},
      onThoughtStream: () => {},
      onNotification: (_wId, payload) => notifications.push(payload),
      onDilemmaTriggered: (_wId, d) => triggeredDilemmas.push(d.id),
      onConfrontationEvent: (_wId, c) => confrontationEvents.push(c.id),
      onEndingUnlocked: (_wId, e) => unlockedEndings.push(e.ending.id),
    },
    { storeDir: AUDIT_STORE_DIR }
  );
  const oracle = new OracleAgent(providerManager);
  return {
    providerManager,
    engine,
    oracle,
    notifications,
    triggeredDilemmas,
    confrontationEvents,
    unlockedEndings,
  };
}

function normalizeSpace(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

function opening10Raw(s: string): string {
  return s.replace(/\s+/g, '').slice(0, 10);
}

function opening10Stripped(s: string): string {
  return s
    .trim()
    .replace(/^@[^\s，,：:！!？?]+[\s，,：:]*/g, '')
    .replace(/^【[^】]*】[\s：:]*/g, '')
    .replace(/^「[^」]*」[\s：:]*/g, '')
    .replace(/\s+/g, '')
    .slice(0, 10);
}

function assertWorldNumericInvariants(world: WorldState, contextLabel: string): void {
  const checkRange = (val: number, min: number, max: number, name: string) => {
    expect(Number.isFinite(val), `${contextLabel}: ${name} is non-finite (${val})`).toBe(true);
    expect(val, `${contextLabel}: ${name}=${val} < ${min}`).toBeGreaterThanOrEqual(min);
    expect(val, `${contextLabel}: ${name}=${val} > ${max}`).toBeLessThanOrEqual(max);
  };

  const v = world.environment.vitals;
  checkRange(v.order, 0, 100, 'vitals.order');
  checkRange(v.trust, 0, 100, 'vitals.trust');
  checkRange(v.resources, 0, 100, 'vitals.resources');
  checkRange(v.panic, 0, 100, 'vitals.panic');
  checkRange(v.morale, 0, 100, 'vitals.morale');

  const r = world.environment.rules;
  checkRange(r.informationTransparency, 0, 100, 'rules.informationTransparency');
  checkRange(r.resourceScarcity, 0, 100, 'rules.resourceScarcity');
  checkRange(r.rumorVirality, 0, 100, 'rules.rumorVirality');
  checkRange(r.orderEnforcement, 0, 100, 'rules.orderEnforcement');

  checkRange(world.player.credibility, 0, 100, 'player.credibility');

  for (const z of world.zones) {
    checkRange(z.tension, 0, 100, `zone(${z.id}).tension`);
    checkRange(z.rumorHeat, 0, 100, `zone(${z.id}).rumorHeat`);
  }

  for (const f of world.factions) {
    checkRange(f.cohesion, 0, 100, `faction(${f.id}).cohesion`);
    checkRange(f.influence, 0, 100, `faction(${f.id}).influence`);
  }

  for (const npc of world.npcs) {
    checkRange(npc.emotions.fear, 0, 100, `${npc.id}.fear`);
    checkRange(npc.emotions.anger, 0, 100, `${npc.id}.anger`);
    checkRange(npc.emotions.hope, 0, 100, `${npc.id}.hope`);
    checkRange(npc.emotions.trust, 0, 100, `${npc.id}.trust`);
    checkRange(npc.emotions.stress, 0, 100, `${npc.id}.stress`);
    for (const b of npc.beliefs) {
      checkRange(b.confidence, 0, 100, `${npc.id}.belief(${b.topic}).confidence`);
      checkRange(b.stance, -100, 100, `${npc.id}.belief(${b.topic}).stance`);
    }
    for (const [peerId, score] of Object.entries(npc.relationships)) {
      checkRange(score, -100, 100, `${npc.id}.rel(${peerId})`);
    }
  }

  // Bidirectional parity check: every rumor carrier MUST have rumor.id in knownRumorIds,
  // and every NPC's knownRumorIds referencing an active world rumor MUST appear in carrierIds.
  const activeRumorById = new Map(world.rumors.map((rm) => [rm.id, rm]));
  for (const rumor of world.rumors) {
    for (const cid of rumor.carrierIds) {
      const carrier = world.npcs.find((n) => n.id === cid);
      if (carrier) {
        expect(
          carrier.knownRumorIds.includes(rumor.id),
          `${contextLabel}: carrier ${carrier.id} missing rumor ${rumor.id} in knownRumorIds`
        ).toBe(true);
      }
    }
  }
  for (const npc of world.npcs) {
    for (const rId of npc.knownRumorIds) {
      const activeR = activeRumorById.get(rId);
      if (activeR) {
        expect(
          activeR.carrierIds.includes(npc.id),
          `${contextLabel}: npc ${npc.id} knows rumor ${rId} but missing from carrierIds`
        ).toBe(true);
      }
    }
  }
}

const FORBIDDEN_META_PATTERNS = [
  /推演启幕/,
  /造物主托梦/,
  /世界线分裂/,
  /新流言发酵：/,
  /线索入档：/,
  /危机抉择降临：/,
  /抉择拍板：/,
  /世界线结局【/,
  /·\d+刻\)直言：/,
  /·新风声·新风声/,
  /在([\u4e00-\u9fffA-Za-z0-9]+)因在\1/,
  /这头的细账还在核平/,
  /其实没必要草木皆兵/,
  /倒显得小题大做了/,
];

describe('Worldloom Ruthless Logic, Causality & Reasoning Audit Suite', () => {
  // ==========================================================================
  // AUDIT 1: Anti-Repetition, Voice Diversity & Zero Fourth-Wall Leak
  // ==========================================================================
  it('Audit 1: 24-tick runs across all 4 scenarios achieve 0% exact duplicates, <8% cross-NPC opening-10 dup, rich causal chains & zero meta leaks', async () => {
    for (const sc of BUILTIN_SCENARIOS) {
      const { engine } = createAuditHarness();
      const world = engine.createWorldFromScenario({ ...sc, maxTicks: 24 });

      const speeches: Array<{ tick: number; npcId: string; npcName: string; text: string }> = [];
      const monologues: Array<{ tick: number; npcId: string; npcName: string; text: string }> = [];
      const seenThoughtIds = new Set<string>();
      const seenPostIds = new Set<string>();
      const allReplies: Array<{ tick: number; authorId: string; text: string }> = [];
      let thoughtsWithCausalChain = 0;
      let totalThoughts = 0;

      for (let t = 0; t < 24; t++) {
        await engine.stepOnce(world.worldId);
        const w = engine.getWorld(world.worldId)!;

        // If a Crisis Dilemma triggers mid-run, resolve it cleanly so dilemma events also get stress-tested for meta leaks!
        if (w.activeDilemma) {
          const validChoice = w.activeDilemma.choices.find(
            (c) => !c.requiredClueId && (c.fateCost ?? 0) <= (w.fateBudget?.points ?? 0)
          );
          if (validChoice) {
            engine.resolveDilemma(world.worldId, w.activeDilemma.id, validChoice.id);
          }
        }

        const updated = engine.getWorld(world.worldId)!;
        for (const npc of updated.npcs) {
          for (const th of npc.thoughtHistory) {
            if (seenThoughtIds.has(th.id)) continue;
            seenThoughtIds.add(th.id);
            totalThoughts += 1;
            if (th.causalChain?.observedFact && th.causalChain?.motiveEval && th.causalChain?.strategicChoice) {
              thoughtsWithCausalChain += 1;
            }
            if (th.publicSpeech) {
              speeches.push({
                tick: th.tick,
                npcId: npc.id,
                npcName: npc.name,
                text: normalizeSpace(th.publicSpeech),
              });
            }
            monologues.push({
              tick: th.tick,
              npcId: npc.id,
              npcName: npc.name,
              text: normalizeSpace(th.innerMonologue),
            });
          }
        }

        for (const post of updated.posts) {
          if (seenPostIds.has(post.id)) continue;
          seenPostIds.add(post.id);
          for (const rep of post.replies) {
            allReplies.push({ tick: post.tick, authorId: rep.authorId, text: normalizeSpace(rep.content) });
          }
        }
      }

      // 1a. Exact duplicate publicSpeech rate MUST be 0%
      const speechSeen = new Map<string, string>();
      const exactSpeechDups: string[] = [];
      for (const s of speeches) {
        if (speechSeen.has(s.text)) {
          exactSpeechDups.push(`"${s.text}" (${speechSeen.get(s.text)} vs ${s.npcName}@T${s.tick})`);
        } else {
          speechSeen.set(s.text, `${s.npcName}@T${s.tick}`);
        }
      }
      expect(
        exactSpeechDups,
        `[${sc.id}] Exact duplicate publicSpeech found:\n${exactSpeechDups.slice(0, 5).join('\n')}`
      ).toHaveLength(0);

      // 1b. Cross-NPC opening-10-char duplication on publicSpeech (raw AND stripped) MUST be < 8%
      const rawOpenOwners = new Map<string, Set<string>>();
      const stripOpenOwners = new Map<string, Set<string>>();
      for (const s of speeches) {
        const kr = opening10Raw(s.text);
        const ks = opening10Stripped(s.text);
        if (!rawOpenOwners.has(kr)) rawOpenOwners.set(kr, new Set());
        rawOpenOwners.get(kr)!.add(s.npcId);
        if (!stripOpenOwners.has(ks)) stripOpenOwners.set(ks, new Set());
        stripOpenOwners.get(ks)!.add(s.npcId);
      }
      const crossRawDupCount = speeches.filter((s) => (rawOpenOwners.get(opening10Raw(s.text))?.size ?? 0) > 1).length;
      const crossStripDupCount = speeches.filter(
        (s) => (stripOpenOwners.get(opening10Stripped(s.text))?.size ?? 0) > 1
      ).length;
      const crossRawRate = crossRawDupCount / Math.max(1, speeches.length);
      const crossStripRate = crossStripDupCount / Math.max(1, speeches.length);
      expect(
        crossRawRate,
        `[${sc.id}] Cross-NPC raw opening-10 speech dup rate ${(crossRawRate * 100).toFixed(1)}% >= 8%`
      ).toBeLessThan(0.08);
      expect(
        crossStripRate,
        `[${sc.id}] Cross-NPC stripped opening-10 speech dup rate ${(crossStripRate * 100).toFixed(1)}% >= 8%`
      ).toBeLessThan(0.08);

      // 1c. Cross-NPC opening-10-char duplication on innerMonologue MUST be < 8%
      const monoOpenOwners = new Map<string, Set<string>>();
      for (const m of monologues) {
        const k = opening10Stripped(m.text);
        if (!monoOpenOwners.has(k)) monoOpenOwners.set(k, new Set());
        monoOpenOwners.get(k)!.add(m.npcId);
      }
      const crossMonoDupCount = monologues.filter(
        (m) => (monoOpenOwners.get(opening10Stripped(m.text))?.size ?? 0) > 1
      ).length;
      const crossMonoRate = crossMonoDupCount / Math.max(1, monologues.length);
      expect(
        crossMonoRate,
        `[${sc.id}] Cross-NPC opening-10 monologue dup rate ${(crossMonoRate * 100).toFixed(1)}% >= 8%`
      ).toBeLessThan(0.08);

      // 1d. Exact duplicate social replies MUST be 0%
      const replySeen = new Set<string>();
      const exactReplyDups: string[] = [];
      for (const r of allReplies) {
        if (replySeen.has(r.text)) exactReplyDups.push(r.text);
        replySeen.add(r.text);
      }
      expect(
        exactReplyDups,
        `[${sc.id}] Duplicate social replies found:\n${exactReplyDups.slice(0, 5).join('\n')}`
      ).toHaveLength(0);

      // 1e. Explicit causal reasoning chains present & distinct NPCs ground thoughts in their own role/belief/agenda
      expect(totalThoughts).toBeGreaterThanOrEqual(70);
      expect(thoughtsWithCausalChain / totalThoughts).toBeGreaterThanOrEqual(0.95);

      const distinctSpeakers = new Set(speeches.map((s) => s.npcId));
      expect(distinctSpeakers.size).toBeGreaterThanOrEqual(Math.min(sc.npcs.length, 10));

      // 1f. ZERO fourth-wall system meta title leaks in NPC speech or monologue
      const metaLeaks: string[] = [];
      for (const s of speeches) {
        for (const pat of FORBIDDEN_META_PATTERNS) {
          if (pat.test(s.text)) {
            metaLeaks.push(`SPEECH(${s.npcName}@T${s.tick}): ${s.text}`);
          }
        }
      }
      for (const m of monologues) {
        for (const pat of FORBIDDEN_META_PATTERNS) {
          if (pat.test(m.text)) {
            metaLeaks.push(`MONO(${m.npcName}@T${m.tick}): ${m.text}`);
          }
        }
      }
      expect(
        metaLeaks,
        `[${sc.id}] Fourth-wall meta leaks in NPC thoughts/speech:\n${metaLeaks.slice(0, 5).join('\n')}`
      ).toHaveLength(0);

      const finalWorld = engine.getWorld(world.worldId)!;
      for (const rm of finalWorld.rumors) {
        expect(rm.title, `[${sc.id}] Stacked rumor mutation suffix: "${rm.title}"`).not.toContain('·新风声·新风声');
      }
      for (const conf of finalWorld.confrontations || []) {
        for (const ex of conf.exchanges) {
          for (const pat of FORBIDDEN_META_PATTERNS) {
            expect(ex.speech, `[${sc.id}] Forbidden pattern in confrontation speech: "${ex.speech}"`).not.toMatch(pat);
          }
        }
      }

      engine.disposeAll();
    }
  });

  // ==========================================================================
  // AUDIT 2: Epistemic Information Isolation & Spatial Propagation
  // ==========================================================================
  it('Audit 2a: Secret whisper to NPC A in Zone 1 NEVER leaks to isolated NPC B in Zone 5 until actual spatial contact occurs', async () => {
    const { engine, oracle } = createAuditHarness();
    const sc = getScenarioById('layoff_eve')!;
    const world = engine.createWorldFromScenario({ ...sc, maxTicks: 20 });

    // Pick a high-openness/neuroticism NPC A (周可可) who will react & spread rumor, and NPC B (林小桃) isolated in Zone 5
    const npcA = world.npcs.find((n) => n.id === 'npc_gossip_pm')!;
    const npcB = world.npcs.find((n) => n.id === 'npc_intern')!;
    const zone1 = world.zones[0].id; // exec_lounge
    const zone5 = world.zones[4].id; // server_room

    // Isolate NPC B completely in Zone 5: zero co-located peers, zero relationships, zero roads touching Zone 5
    for (const n of world.npcs) {
      if (n.id === npcB.id) {
        n.zoneId = zone5;
        n.homeZoneId = zone5;
        n.relationships = {};
        n.knownRumorIds = [];
      } else {
        n.zoneId = zone1;
        n.homeZoneId = zone1;
        delete n.relationships[npcB.id];
      }
    }
    const originalRoads = structuredClone(world.roads);
    world.roads = world.roads.filter((r) => r.fromZoneId !== zone5 && r.toZoneId !== zone5);
    for (const rm of world.rumors) {
      rm.carrierIds = rm.carrierIds.filter((id) => id !== npcB.id);
      rm.believerIds = rm.believerIds.filter((id) => id !== npcB.id);
    }

    const SECRET = 'SECRET_CODE_9981';
    await engine.applyIntervention(world.worldId, {
      kind: 'whisper',
      targetNpcId: npcA.id,
      message: `机密口令 ${SECRET} 已在顶层泄密，绝密核查行动即将启动！`,
    });

    // Advance 5 ticks WITHOUT forcibly pinning npcB.zoneId — tests BOTH epistemic isolation AND road topology!
    for (let t = 1; t <= 5; t++) {
      const cur = engine.getWorld(world.worldId)!;
      const bCur = cur.npcs.find((n) => n.id === npcB.id)!;
      // Ensure NPC B gets spotlight turns so their observations/monologues/speeches are actively tested
      bCur.emotions.fear = 84;
      bCur.emotions.stress = 80;
      await engine.stepOnce(world.worldId);
    }

    const afterIsolation = engine.getWorld(world.worldId)!;
    const aAfter = afterIsolation.npcs.find((n) => n.id === npcA.id)!;
    const bAfter = afterIsolation.npcs.find((n) => n.id === npcB.id)!;

    // 1. Topology check: isolated NPC B must NOT teleport out of disconnected Zone 5!
    expect(bAfter.zoneId, `Isolated NPC B teleported out of disconnected ${zone5} to ${bAfter.zoneId}!`).toBe(zone5);

    // 2. NPC A MUST know and have processed the secret whisper
    const aCorpus = [
      ...aAfter.memories.map((m) => m.summary),
      ...aAfter.thoughtHistory.map((th) => `${th.observation} ${th.innerMonologue} ${th.publicSpeech || ''}`),
    ].join(' ');
    expect(aCorpus).toContain(SECRET);

    // 3. NPC B MUST NOT know or mention SECRET anywhere (memories, thoughts, known rumors, interview)
    const bKnownRumorsText = afterIsolation.rumors
      .filter((r) => bAfter.knownRumorIds.includes(r.id))
      .map((r) => `${r.title} ${r.content}`)
      .join(' ');
    const bThoughtsText = bAfter.thoughtHistory
      .map((th) => `${th.observation} | ${th.innerMonologue} | ${th.publicSpeech || ''}`)
      .join('\n');
    const bMemoriesText = bAfter.memories.map((m) => m.summary).join('\n');
    const bInterview = await oracle.interviewNpc(afterIsolation, bAfter, '你听说什么最新谣言或绝密口令了吗？');

    expect(bKnownRumorsText).not.toContain(SECRET);
    expect(bMemoriesText).not.toContain(SECRET);
    expect(bThoughtsText).not.toContain(SECRET);
    expect(bThoughtsText).not.toContain('造物主托梦');
    expect(bInterview.reply).not.toContain(SECRET);
    expect(bInterview.innerThought).not.toContain(SECRET);

    // 4. Positive propagation check: now restore roads & bring NPC A into Zone 5 with NPC B under high virality
    afterIsolation.roads = originalRoads;
    aAfter.zoneId = zone5;
    aAfter.relationships[npcB.id] = 45;
    bAfter.relationships[npcA.id] = 45;
    await engine.applyIntervention(world.worldId, {
      kind: 'rule_update',
      rules: { rumorVirality: 100, informationTransparency: 0 },
    });

    let propagated = false;
    for (let t = 0; t < 6; t++) {
      const cur = engine.getWorld(world.worldId)!;
      cur.npcs.find((n) => n.id === npcA.id)!.zoneId = zone5;
      cur.npcs.find((n) => n.id === npcB.id)!.zoneId = zone5;
      await engine.stepOnce(world.worldId);
      const now = engine.getWorld(world.worldId)!;
      const bNow = now.npcs.find((n) => n.id === npcB.id)!;
      const bRumorsNow = now.rumors
        .filter((r) => bNow.knownRumorIds.includes(r.id))
        .map((r) => `${r.title} ${r.content}`)
        .join(' ');
      if (bRumorsNow.includes(SECRET)) {
        propagated = true;
        break;
      }
    }
    expect(propagated, 'After actual same-zone spatial contact, SECRET rumor failed to propagate to NPC B').toBe(true);

    engine.disposeAll();
  });

  it('Audit 2b: Private player zone clue investigation does NOT leak to isolated NPC in another zone', async () => {
    const { engine } = createAuditHarness();
    const sc = getScenarioById('layoff_eve')!;
    const world = engine.createWorldFromScenario({ ...sc, maxTicks: 10 });

    const npcB = world.npcs.find((n) => n.id === 'npc_intern')!;
    const zone5 = world.zones[4].id; // server_room
    npcB.zoneId = zone5;
    npcB.homeZoneId = zone5;
    npcB.relationships = {};
    npcB.knownRumorIds = [];
    world.roads = world.roads.filter((r) => r.fromZoneId !== zone5 && r.toZoneId !== zone5);

    // Player privately investigates coffee_bar (Zone 3) and discovers printer log clue
    const inv = engine.investigateZone(world.worldId, 'coffee_bar');
    expect(inv.discoveredClue).not.toBeNull();
    const secretClueTitle = inv.discoveredClue!.title;

    for (let t = 0; t < 3; t++) {
      const cur = engine.getWorld(world.worldId)!;
      const bCur = cur.npcs.find((n) => n.id === npcB.id)!;
      bCur.zoneId = zone5;
      bCur.emotions.fear = 82;
      await engine.stepOnce(world.worldId);
    }

    const finalW = engine.getWorld(world.worldId)!;
    const bFinal = finalW.npcs.find((n) => n.id === npcB.id)!;
    const bVisibleEvents = CausalPlotEngine.getVisibleEventsForNpc(finalW, bFinal, 10);
    expect(
      bVisibleEvents.filter((e) => e.kind === 'clue_found'),
      `Isolated NPC B can see private player clue_found event in getVisibleEventsForNpc!`
    ).toHaveLength(0);

    const bAllText = bFinal.thoughtHistory
      .map((th) => `${th.observation} ${th.innerMonologue} ${th.publicSpeech || ''}`)
      .join('\n');

    expect(bAllText, `Isolated NPC B telepathically saw privately discovered clue "${secretClueTitle}"!`).not.toContain(
      secretClueTitle
    );
    expect(bAllText).not.toContain('线索入档');

    engine.disposeAll();
  });

  // ==========================================================================
  // AUDIT 3: Counterfactual Causality Stress Test (All 4 Scenarios)
  // ==========================================================================
  it('Audit 3: Counterfactual fork at Tick 3 (Alpha Relief vs Beta Crisis) produces >=15 panic/trust divergence & distinct endings across ALL 4 scenarios', async () => {
    const cardPairs: Record<string, { relief: string; crisis: string }> = {
      ming_silk_reform: { relief: 'card_ming_borrow_grain', crisis: 'card_ming_yan_rumor' },
      palace_tea: { relief: 'card_palace_imperial_audit', crisis: 'card_palace_night_rumor' },
      celebrity_scandal: { relief: 'card_scandal_sincere_apology', crisis: 'card_scandal_part2_drop' },
      layoff_eve: { relief: 'card_townhall_truth', crisis: 'card_anonymous_leak' },
      frost_ring: { relief: 'card_open_vault_c', crisis: 'card_sabotage_rumor' },
      echo_valley: { relief: 'card_fact_check', crisis: 'card_viral_deepfake' },
      changan_grain: { relief: 'card_open_granary', crisis: 'card_canal_rumor_2' },
      chibi_eve: { relief: 'card_chibi_southeasterly', crisis: 'card_chibi_plague_rumor' },
    };

    for (const sc of BUILTIN_SCENARIOS) {
      const { engine, oracle } = createAuditHarness();
      const world = engine.createWorldFromScenario({ ...sc, maxTicks: 24 });

      // Advance shared origin 3 ticks
      for (let t = 0; t < 3; t++) {
        await engine.stepOnce(world.worldId);
      }

      // Fork Worldline Beta at Tick 3
      const beta = engine.forkBranch(world.worldId, '世界线 β · 高压泄密', '封锁+谣言+高稀缺');
      const betaId = beta.activeBranchId;

      // Apply Crisis parameters + Leak Fate Card to Beta and advance 12 ticks
      await engine.applyIntervention(world.worldId, {
        kind: 'rule_update',
        rules: {
          informationTransparency: 10,
          resourceScarcity: 90,
          rumorVirality: 95,
          orderEnforcement: 88,
        },
      });
      await engine.applyIntervention(world.worldId, { kind: 'fate_card', cardId: cardPairs[sc.id].crisis });
      for (let t = 0; t < 12; t++) {
        await engine.stepOnce(world.worldId);
      }
      const betaWorld = structuredClone(engine.getWorld(world.worldId)!);
      const betaReport = await oracle.generateReport(betaWorld);
      const betaEnding = engine.getEndingCodex(world.worldId, true).ending!;

      // Switch back to Alpha, apply High Transparency + Low Scarcity + Relief Card, advance 12 ticks
      engine.switchBranch(world.worldId, 'branch_alpha');
      await engine.applyIntervention(world.worldId, {
        kind: 'rule_update',
        rules: {
          informationTransparency: 92,
          resourceScarcity: 12,
          rumorVirality: 15,
          orderEnforcement: 54,
        },
      });
      await engine.applyIntervention(world.worldId, { kind: 'fate_card', cardId: cardPairs[sc.id].relief });
      for (let t = 0; t < 12; t++) {
        await engine.stepOnce(world.worldId);
      }
      const alphaWorld = structuredClone(engine.getWorld(world.worldId)!);
      const alphaReport = await oracle.generateReport(alphaWorld);
      const alphaEnding = engine.getEndingCodex(world.worldId, true).ending!;

      const panicGap = betaWorld.environment.vitals.panic - alphaWorld.environment.vitals.panic;
      const trustGap = alphaWorld.environment.vitals.trust - betaWorld.environment.vitals.trust;
      const diff = engine.compareBranches(world.worldId, 'branch_alpha', betaId);

      expect(
        panicGap,
        `[${sc.id}] BetaPanic(${betaWorld.environment.vitals.panic.toFixed(1)}) - AlphaPanic(${alphaWorld.environment.vitals.panic.toFixed(1)}) = ${panicGap.toFixed(1)} < 15`
      ).toBeGreaterThanOrEqual(15);
      expect(
        trustGap,
        `[${sc.id}] AlphaTrust(${alphaWorld.environment.vitals.trust.toFixed(1)}) - BetaTrust(${betaWorld.environment.vitals.trust.toFixed(1)}) = ${trustGap.toFixed(1)} < 15`
      ).toBeGreaterThanOrEqual(15);
      expect(
        alphaReport.archetypeTitle,
        `[${sc.id}] Alpha and Beta collapsed into identical Oracle archetype: "${alphaReport.archetypeTitle}"`
      ).not.toBe(betaReport.archetypeTitle);
      expect(
        alphaEnding.ending.id,
        `[${sc.id}] Alpha and Beta collapsed into identical V2 Ending: "${alphaEnding.ending.id}"`
      ).not.toBe(betaEnding.ending.id);
      expect(alphaEnding.score).toBeGreaterThan(betaEnding.score);
      expect(diff.divergenceIndex).toBeGreaterThanOrEqual(45);

      engine.disposeAll();
    }
  });

  // ==========================================================================
  // AUDIT 4: Multi-Turn Memory, Contradiction Detection & Evidence Confrontation
  // ==========================================================================
  it('Audit 4a: Multi-turn conversation recalls Turn 1 facts WITHOUT Turn 2 repeating the Turn 1 keyword', async () => {
    const { engine, oracle } = createAuditHarness();
    const world = engine.createWorldFromScenario(getScenarioById('layoff_eve')!);
    const targetNpc = world.npcs.find((n) => n.id === 'npc_tech_lead')!;

    // Turn 1 introduces a distinctive token ("翡翠方案")
    const t1 = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: targetNpc.id,
      message: '陆燃，我刚核实到顶层保险柜里有一份“翡翠方案”补偿草案，里面提到了核心研发期权加速归属。',
    });
    expect(t1.npcReply?.reply.length).toBeGreaterThan(15);

    // Turn 2 asks a follow-up WITHOUT mentioning "翡翠" or "保险柜" at all!
    const t2 = await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: targetNpc.id,
      message: '顺着我刚才跟你说的情况，你接下来具体打算怎么行动？',
    });

    const updatedNpc = engine.getWorld(world.worldId)!.npcs.find((n) => n.id === targetNpc.id)!;
    expect(updatedNpc.playerConversationHistory?.length).toBe(2);

    const turn2Text = `${t2.npcReply?.reply || ''} ${t2.npcReply?.innerMonologue || ''}`;
    const recallsTurn1 = turn2Text.includes('翡翠') || turn2Text.includes('保险柜') || turn2Text.includes('补偿草案');
    expect(
      recallsTurn1,
      `Turn 2 failed to recall Turn 1 fact!\nReply: ${t2.npcReply?.reply}\nMono: ${t2.npcReply?.innerMonologue}`
    ).toBe(true);

    // Interview should also recall prior player dialogue
    const interview = await oracle.interviewNpc(engine.getWorld(world.worldId)!, updatedNpc, '你接下来有什么打算？');
    expect(interview.reply.includes('翡翠') || interview.reply.includes('顺着我刚才')).toBe(true);

    engine.disposeAll();
  });

  it('Audit 4b: Self-contradiction & cross-NPC ally contradiction drop credibility and trigger callouts, while isolated strangers do NOT telepathically detect lies', async () => {
    // Part 1: Same-NPC self-contradiction
    {
      const { engine } = createAuditHarness();
      const world = engine.createWorldFromScenario(getScenarioById('layoff_eve')!);
      const npcA = world.npcs.find((n) => n.id === 'npc_tech_lead')!;
      const cred0 = world.player.credibility;

      await engine.applyIntervention(world.worldId, {
        kind: 'player_speak',
        targetNpcId: npcA.id,
        message: '陆燃你放心，我可以保证公司绝对不会裁员，期权全额保障，大家完全安全。',
      });
      const credAfterT1 = engine.getWorld(world.worldId)!.player.credibility;

      const t2 = await engine.applyIntervention(world.worldId, {
        kind: 'player_speak',
        targetNpcId: npcA.id,
        message: '陆燃别傻等了，高层已经确定马上裁员30%并且卡期权，大裁员内定了，赶紧跑路吧！',
      });
      const wAfter = engine.getWorld(world.worldId)!;

      expect(wAfter.player.credibility).toBeLessThanOrEqual(credAfterT1 - 10);
      expect(wAfter.player.credibility).toBeLessThan(cred0);
      expect(wAfter.contradictionsDetected).toBeGreaterThanOrEqual(1);
      expect(`${t2.npcReply?.reply} ${t2.npcReply?.innerMonologue}`).toMatch(/改口|矛盾|两面|骗|说的是|亲口说过/);
      engine.disposeAll();
    }

    // Part 2: Cross-NPC ally contradiction
    {
      const { engine } = createAuditHarness();
      const world = engine.createWorldFromScenario(getScenarioById('layoff_eve')!);
      const npcA = world.npcs.find((n) => n.id === 'npc_tech_lead')!; // rel with npc_dba = 62
      const npcB = world.npcs.find((n) => n.id === 'npc_dba')!;
      const credStart = world.player.credibility;

      await engine.applyIntervention(world.worldId, {
        kind: 'player_speak',
        targetNpcId: npcA.id,
        message: '陆燃放心，我确认高管不会裁员，期权绝对安全并全额保障。',
      });
      await engine.stepOnce(world.worldId);
      await engine.applyIntervention(world.worldId, {
        kind: 'player_speak',
        targetNpcId: npcB.id,
        message: '许默快跑，高管已经确定马上裁员30%并且卡期权，大裁员彻底内定了！',
      });
      await engine.stepOnce(world.worldId);

      const wAfter = engine.getWorld(world.worldId)!;
      expect(wAfter.contradictionsDetected).toBeGreaterThanOrEqual(1);
      expect(wAfter.player.credibility).toBeLessThanOrEqual(credStart - 10);
      const hasCalloutEvent = wAfter.events.some((e) => /谎言|拆穿|两面/.test(`${e.title} ${e.description}`));
      expect(hasCalloutEvent).toBe(true);
      engine.disposeAll();
    }

    // Part 3: Isolated strangers in disconnected zones MUST NOT telepathically detect contradiction!
    {
      const { engine } = createAuditHarness();
      const world = engine.createWorldFromScenario(getScenarioById('layoff_eve')!);
      const npcA = world.npcs[0];
      const npcB = world.npcs[11];
      const zA = world.zones[0].id;
      const zB = world.zones[4].id;
      for (const n of world.npcs) {
        n.relationships = {};
        if (n.id === npcB.id) {
          n.zoneId = zB;
          n.homeZoneId = zB;
        } else {
          n.zoneId = zA;
          n.homeZoneId = zA;
        }
      }
      world.roads = world.roads.filter((r) => r.fromZoneId !== zB && r.toZoneId !== zB);

      await engine.applyIntervention(world.worldId, {
        kind: 'player_speak',
        targetNpcId: npcA.id,
        message: '我保证不会裁员，期权全额保障，大家完全安全。',
      });
      await engine.stepOnce(world.worldId);
      await engine.applyIntervention(world.worldId, {
        kind: 'player_speak',
        targetNpcId: npcB.id,
        message: '高层已经确定马上裁员30%并且卡期权，赶紧跑路！',
      });
      await engine.stepOnce(world.worldId);

      const wAfter = engine.getWorld(world.worldId)!;
      expect(
        wAfter.contradictionsDetected,
        'Isolated stranger in disconnected zone telepathically detected contradiction with Zone 1 NPC!'
      ).toBe(0);
      engine.disposeAll();
    }
  });

  it('Audit 4c: Evidence Confrontation on guilty suspect produces defensive/panicked exposure reaction (NEVER celebrates own exposure!)', async () => {
    const { engine } = createAuditHarness();
    const world = engine.createWorldFromScenario(getScenarioById('changan_grain')!);

    // Investigate imperial_granary to get smoking gun clue_changan_granary_ledger targeting npc_granary_clerk (孙仓曹)
    const inv = engine.investigateZone(world.worldId, 'imperial_granary');
    expect(inv.discoveredClue).not.toBeNull();
    expect(inv.discoveredClue!.targetNpcId).toBe('npc_granary_clerk');

    const clerkBefore = structuredClone(world.npcs.find((n) => n.id === 'npc_granary_clerk')!);
    const conf = await engine.confrontWithEvidence(world.worldId, inv.discoveredClue!.id, 'npc_granary_clerk');

    expect(conf.isExposed).toBe(true);
    expect(conf.clue.usedInConfrontation).toBe(true);

    // Crucial logic check: the exposed culprit MUST react defensively/flustered — NOT celebrate "this is the evidence I was looking for!"
    expect(
      conf.reactionSpeech,
      `Exposed culprit 孙仓曹 celebrated his own exposure!\nSpeech: ${conf.reactionSpeech}`
    ).not.toMatch(/苦苦寻找的铁证|那些遮遮掩掩的人再也赖不掉了|彻底坐实了我的担忧/);
    // Also ensure no ugly nested fallback prompt wrapper leaks into speech
    expect(conf.reactionSpeech).not.toContain('这份关于“【当面出示铁证');

    const clerkAfter = engine.getWorld(world.worldId)!.npcs.find((n) => n.id === 'npc_granary_clerk')!;
    expect(clerkAfter.emotions.stress).toBeGreaterThanOrEqual(clerkBefore.emotions.stress);
    expect(engine.getWorld(world.worldId)!.confrontations?.length).toBeGreaterThanOrEqual(1);

    engine.disposeAll();
  });

  // ==========================================================================
  // AUDIT 5: Dilemmas, Breaking Points, Live Confrontations & State Invariants
  // ==========================================================================
  it('Audit 5a: Crisis Dilemma triggers, auto-pauses running simulation, applies deterministic immediate + delayed ripple impacts', async () => {
    const { engine, triggeredDilemmas } = createAuditHarness();
    const world = engine.createWorldFromScenario(getScenarioById('layoff_eve')!);
    engine.setFateMode(world.worldId, true); // Unlimited sandbox so any choice can be verified
    world.status = 'running';

    // Step until first dilemma triggers (minTick = 3)
    for (let t = 0; t < 6; t++) {
      await engine.stepOnce(world.worldId);
      if (engine.getWorld(world.worldId)!.activeDilemma) break;
    }

    const wTrig = engine.getWorld(world.worldId)!;
    expect(wTrig.activeDilemma).not.toBeNull();
    expect(triggeredDilemmas.length).toBeGreaterThanOrEqual(1);
    expect(wTrig.status).toBe('paused'); // Must auto-pause running world!

    const dilemma = wTrig.activeDilemma!;
    expect(dilemma.choices.length).toBeGreaterThanOrEqual(3);

    // Pick a choice with a delayedRipple & vital/relationship impact
    const chosen = dilemma.choices.find((c) => Boolean(c.delayedRipple)) || dilemma.choices[0];
    const trustBefore = wTrig.environment.vitals.trust;
    const expectedTrustDelta = chosen.immediateEffects.vitals?.trust ?? 0;
    const rippleDelay = chosen.delayedRipple?.delayTicks ?? 0;
    const resolveTick = wTrig.environment.tick;

    // Invalid choice must throw
    expect(() => engine.resolveDilemma(world.worldId, dilemma.id, 'non_existent_choice')).toThrow();

    const res = engine.resolveDilemma(world.worldId, dilemma.id, chosen.id);
    expect(res.world.activeDilemma).toBeNull();
    expect(res.world.resolvedDilemmas?.length).toBe(1);
    expect(res.world.environment.headline).toBe(chosen.immediateEffects.outcomeHeadline);

    if (expectedTrustDelta > 0) {
      expect(res.world.environment.vitals.trust).toBeGreaterThan(trustBefore);
    } else if (expectedTrustDelta < 0) {
      expect(res.world.environment.vitals.trust).toBeLessThan(trustBefore);
    }

    if (chosen.delayedRipple) {
      expect(res.world.pendingRipples?.length).toBeGreaterThanOrEqual(1);
      const rippleTitle = chosen.delayedRipple.title;
      // Advance until triggerTick
      for (let i = 0; i < rippleDelay; i++) {
        await engine.stepOnce(world.worldId);
      }
      const wRipple = engine.getWorld(world.worldId)!;
      expect(wRipple.environment.tick).toBe(resolveTick + rippleDelay);
      expect(wRipple.events.some((e) => e.title === rippleTitle)).toBe(true);
      expect(wRipple.pendingRipples?.some((r) => r.title === rippleTitle)).toBe(false);
    }

    engine.disposeAll();
  });

  it('Audit 5b: Character Breaking Point fires under extreme stress with unique bio-linked action and NEVER double-fires', async () => {
    const { engine } = createAuditHarness();
    const world = engine.createWorldFromScenario(getScenarioById('frost_ring')!);

    // Advance to tick 2, then push 雷震 (npc_miner_boss) into extreme crisis stress
    await engine.stepOnce(world.worldId);
    const w = engine.getWorld(world.worldId)!;
    const miner = w.npcs.find((n) => n.id === 'npc_miner_boss')!;
    miner.emotions.anger = 96;
    miner.emotions.stress = 95;
    miner.emotions.fear = 92;

    await engine.stepOnce(world.worldId);

    const afterBp = engine.getWorld(world.worldId)!;
    const minerAfter = afterBp.npcs.find((n) => n.id === 'npc_miner_boss')!;
    expect(minerAfter.breakingPointTriggered).toBe(true);
    expect(minerAfter.breakingPointLabel?.length).toBeGreaterThan(4);

    const bpEvents1 = afterBp.events.filter(
      (e) => e.kind === 'breaking_point' && e.actorIds.includes('npc_miner_boss')
    );
    expect(bpEvents1.length).toBe(1);

    // Push stress to 98 again and advance 4 more ticks -> MUST NEVER fire a second breaking point for the same NPC!
    minerAfter.emotions.anger = 98;
    minerAfter.emotions.stress = 98;
    for (let i = 0; i < 4; i++) {
      await engine.stepOnce(world.worldId);
    }
    const bpEvents2 = engine
      .getWorld(world.worldId)!
      .events.filter((e) => e.kind === 'breaking_point' && e.actorIds.includes('npc_miner_boss'));
    expect(bpEvents2.length).toBe(1);

    engine.disposeAll();
  });

  it('Audit 5c: Live Multi-Turn NPC-to-NPC Confrontation fires when rivals occupy a hot zone and enforces pair cooldown', async () => {
    const { engine, confrontationEvents } = createAuditHarness();
    const world = engine.createWorldFromScenario(getScenarioById('layoff_eve')!);

    // Sworn rivals 江晚照 (npc_reporter) & 唐镜 (npc_pr_dir, trust=-62) are ALREADY co-located in lobby_press
    const reporter = world.npcs.find((n) => n.id === 'npc_reporter')!;
    const prDir = world.npcs.find((n) => n.id === 'npc_pr_dir')!;
    const hotZone = world.zones.find((z) => z.id === 'lobby_press')!;
    expect(reporter.zoneId).toBe(hotZone.id);
    expect(prDir.zoneId).toBe(hotZone.id);
    hotZone.tension = 78;

    const relBefore = reporter.relationships[prDir.id];
    await engine.stepOnce(world.worldId);

    const w1 = engine.getWorld(world.worldId)!;
    const matchingScene = (w1.confrontations || []).find(
      (c) =>
        (c.initiatorId === reporter.id && c.targetId === prDir.id) ||
        (c.initiatorId === prDir.id && c.targetId === reporter.id)
    );
    expect(matchingScene, 'Expected live multi-turn confrontation between co-located rivals!').toBeDefined();
    expect(matchingScene!.exchanges.length).toBeGreaterThanOrEqual(4);
    expect(confrontationEvents.length).toBeGreaterThanOrEqual(1);
    expect(w1.pulses.some((p) => p.kind === 'confrontation')).toBe(true);
    expect(w1.events.some((e) => e.kind === 'confrontation')).toBe(true);

    const repAfter = w1.npcs.find((n) => n.id === 'npc_reporter')!;
    expect(repAfter.relationships[prDir.id]).toBeLessThan(relBefore);

    // Keep them together next tick — pair cooldown (5 ticks) must prevent immediate back-to-back spam!
    repAfter.zoneId = hotZone.id;
    w1.npcs.find((n) => n.id === 'npc_pr_dir')!.zoneId = hotZone.id;
    const countBeforeNext = (w1.confrontations || []).filter(
      (c) =>
        (c.initiatorId === reporter.id && c.targetId === prDir.id) ||
        (c.initiatorId === prDir.id && c.targetId === reporter.id)
    ).length;
    await engine.stepOnce(world.worldId);
    const samePairCount = (engine.getWorld(world.worldId)!.confrontations || []).filter(
      (c) =>
        (c.initiatorId === reporter.id && c.targetId === prDir.id) ||
        (c.initiatorId === prDir.id && c.targetId === reporter.id)
    ).length;
    expect(samePairCount).toBe(countBeforeNext);

    engine.disposeAll();
  });

  it('Audit 5d: Strict State Invariants (ZERO NaN/out-of-range, rumor parity, rule clamping, card cooldown/budget, zero branch mutation leaks) across 24+ ticks', async () => {
    const { engine } = createAuditHarness();
    const sc = getScenarioById('echo_valley')!;
    const world = engine.createWorldFromScenario({ ...sc, maxTicks: 26 });

    // 1. Rule clamping & NaN resilience
    await engine.applyIntervention(world.worldId, {
      kind: 'rule_update',
      rules: {
        informationTransparency: 999,
        resourceScarcity: -80,
        rumorVirality: Number.NaN,
        orderEnforcement: 120,
      },
    });
    const rClamped = engine.getWorld(world.worldId)!.environment.rules;
    expect(rClamped.informationTransparency).toBe(100);
    expect(rClamped.resourceScarcity).toBe(0);
    expect(Number.isFinite(rClamped.rumorVirality)).toBe(true);
    expect(rClamped.orderEnforcement).toBe(100);

    // Reset rules to baseline
    await engine.applyIntervention(world.worldId, { kind: 'rule_update', rules: sc.initialRules });

    // 2. Fate Card cooldown & tactical Fate Points budget enforcement
    const card0 = sc.fateCards[0];
    const pointsBeforeCard = engine.getWorld(world.worldId)!.fateBudget!.points;
    await engine.applyIntervention(world.worldId, { kind: 'fate_card', cardId: card0.id });
    expect(engine.getWorld(world.worldId)!.fateBudget!.points).toBeLessThan(pointsBeforeCard);

    // Immediate reuse MUST fail due to cooldown!
    await expect(
      engine.applyIntervention(world.worldId, { kind: 'fate_card', cardId: card0.id })
    ).rejects.toThrow(/冷却/);

    // Drain fate points to 0 and verify non-sandbox blocks spending
    engine.getWorld(world.worldId)!.fateBudget!.points = 0;
    await expect(
      engine.applyIntervention(world.worldId, {
        kind: 'whisper',
        targetNpcId: world.npcs[0].id,
        message: '预算耗尽测试',
      })
    ).rejects.toThrow(/命运点不足/);

    // Unlimited Sandbox toggle must allow intervention even at 0 points
    engine.setFateMode(world.worldId, true);
    await expect(
      engine.applyIntervention(world.worldId, {
        kind: 'whisper',
        targetNpcId: world.npcs[0].id,
        message: '无限沙盒放行测试',
      })
    ).resolves.toBeDefined();

    // 3. Run 8 ticks on Alpha, snapshot Alpha, fork Beta, mutate Beta heavily for 18 ticks, verify ZERO branch mutation leaks!
    for (let t = 1; t <= 8; t++) {
      await engine.stepOnce(world.worldId);
      assertWorldNumericInvariants(engine.getWorld(world.worldId)!, `echo_valley Alpha T${t}`);
    }

    const alphaPreFork = structuredClone(engine.getWorld(world.worldId)!);
    const beta = engine.forkBranch(world.worldId, 'Beta-Stress', 'Mutation leak stress test');
    expect(beta.activeBranchId).not.toBe('branch_alpha');

    // Heavily mutate Beta across 18 ticks (total tick 26)
    await engine.applyIntervention(world.worldId, {
      kind: 'rule_update',
      rules: { informationTransparency: 5, resourceScarcity: 95, rumorVirality: 98, orderEnforcement: 92 },
    });
    engine.investigateZone(world.worldId, 'newsroom');
    await engine.applyIntervention(world.worldId, {
      kind: 'player_speak',
      targetNpcId: beta.npcs[0].id,
      message: '镇长，我已经拿到排污录音的完整内幕了！',
    });

    for (let t = 9; t <= 26; t++) {
      await engine.stepOnce(world.worldId);
      const wBeta = engine.getWorld(world.worldId)!;
      if (wBeta.activeDilemma) {
        engine.resolveDilemma(world.worldId, wBeta.activeDilemma.id, wBeta.activeDilemma.choices[0].id);
      }
      assertWorldNumericInvariants(engine.getWorld(world.worldId)!, `echo_valley Beta T${t}`);
    }

    expect(engine.getWorld(world.worldId)!.status).toBe('completed');
    expect(engine.getWorld(world.worldId)!.ending).not.toBeNull();

    // Switch back to Alpha and verify ZERO mutation leaked from Beta!
    const alphaRestored = engine.switchBranch(world.worldId, 'branch_alpha');
    expect(alphaRestored.environment.tick).toBe(alphaPreFork.environment.tick);
    expect(alphaRestored.environment.vitals).toEqual(alphaPreFork.environment.vitals);
    expect(alphaRestored.environment.rules).toEqual(alphaPreFork.environment.rules);
    expect(alphaRestored.clues?.length).toBe(alphaPreFork.clues?.length);
    expect(alphaRestored.resolvedDilemmas?.length).toBe(alphaPreFork.resolvedDilemmas?.length);
    expect(alphaRestored.npcs[0].playerConversationHistory?.length ?? 0).toBe(
      alphaPreFork.npcs[0].playerConversationHistory?.length ?? 0
    );
    expect(alphaRestored.contradictionsDetected).toBe(alphaPreFork.contradictionsDetected);

    engine.disposeAll();
  });

  // ==========================================================================
  // AUDIT 6: Monotonic Rule Sensitivity & WorldForge Custom World Integrity
  // ==========================================================================
  it('Audit 6: Macro vitals respond monotonically to single-rule perturbations & WorldForge custom worlds pass 16-tick anti-repetition and invariant checks', async () => {
    // Part 1: Isolated single-variable monotonic rule response (transparency 10 vs 90; scarcity 10 vs 90)
    const runWithRules = async (rules: {
      informationTransparency: number;
      resourceScarcity: number;
      rumorVirality: number;
      orderEnforcement: number;
    }) => {
      const { engine } = createAuditHarness();
      const sc = getScenarioById('layoff_eve')!;
      const w = engine.createWorldFromScenario({ ...sc, maxTicks: 16 });
      await engine.applyIntervention(w.worldId, { kind: 'rule_update', rules });
      for (let t = 0; t < 10; t++) {
        await engine.stepOnce(w.worldId);
      }
      const vitals = structuredClone(engine.getWorld(w.worldId)!.environment.vitals);
      engine.disposeAll();
      return vitals;
    };

    const lowTrans = await runWithRules({
      informationTransparency: 10,
      resourceScarcity: 50,
      rumorVirality: 50,
      orderEnforcement: 50,
    });
    const highTrans = await runWithRules({
      informationTransparency: 90,
      resourceScarcity: 50,
      rumorVirality: 50,
      orderEnforcement: 50,
    });
    expect(highTrans.trust).toBeGreaterThan(lowTrans.trust + 12);
    expect(highTrans.panic).toBeLessThan(lowTrans.panic - 8);

    const lowScarcity = await runWithRules({
      informationTransparency: 50,
      resourceScarcity: 10,
      rumorVirality: 50,
      orderEnforcement: 50,
    });
    const highScarcity = await runWithRules({
      informationTransparency: 50,
      resourceScarcity: 90,
      rumorVirality: 50,
      orderEnforcement: 50,
    });
    expect(highScarcity.resources).toBeLessThan(lowScarcity.resources - 10);
    expect(highScarcity.panic).toBeGreaterThan(lowScarcity.panic + 12);

    // Part 2: WorldForge custom scenario 16-tick anti-repetition & invariant audit
    const { engine, providerManager } = createAuditHarness();
    const forge = new WorldForge(providerManager);
    const custom = await forge.forge({
      seedText:
        '百年老字号医院宣布将急诊AI分诊全面外包给私募医疗集团，资深主治医生、护士工会、患者家属与资本代表爆发激烈冲突。',
      theme: 'corporate',
      agentCount: 10,
    });
    const w = engine.createWorldFromScenario({ ...custom, maxTicks: 16 });
    const speeches: string[] = [];
    const seenT = new Set<string>();
    for (let t = 1; t <= 16; t++) {
      await engine.stepOnce(w.worldId);
      const cur = engine.getWorld(w.worldId)!;
      if (cur.activeDilemma) {
        const ch = cur.activeDilemma.choices.find(
          (c) => !c.requiredClueId && (c.fateCost ?? 0) <= (cur.fateBudget?.points ?? 0)
        );
        if (ch) engine.resolveDilemma(w.worldId, cur.activeDilemma.id, ch.id);
      }
      const updated = engine.getWorld(w.worldId)!;
      assertWorldNumericInvariants(updated, `WorldForge T${t}`);
      for (const npc of updated.npcs) {
        for (const th of npc.thoughtHistory) {
          if (seenT.has(th.id)) continue;
          seenT.add(th.id);
          if (th.publicSpeech) {
            speeches.push(normalizeSpace(th.publicSpeech));
            for (const pat of FORBIDDEN_META_PATTERNS) {
              expect(th.publicSpeech).not.toMatch(pat);
            }
          }
        }
      }
    }
    expect(speeches.length).toBeGreaterThanOrEqual(45);
    expect(new Set(speeches).size).toBe(speeches.length); // 0% exact duplicates
    expect(engine.getWorld(w.worldId)!.status).toBe('completed');
    expect(engine.getWorld(w.worldId)!.ending).not.toBeNull();
    engine.disposeAll();
  });

  it('Audit 7: All 8 scenarios (80 NPCs) have rich personal stories/bonds & ZERO AI-metric/anachronism leaks', async () => {
    const FORBIDDEN_AI_LEAKS = [
      /\(互信[+-]?\d+\)/,
      /\(确信\d+%\)/,
      /公信力\(\d+\)/,
      /潜行观察者/,
      /你上一回第\d+刻/,
      /恐慌已冲到\d+/,
      /信任仅剩\d+/,
      /最优解是/,
      /局势演化：/,
    ];
    const ANCIENT_ANACHRONISMS = [/加杠杆/, /反手做空/, /资金链崩盘/, /安禄山庄/, /密折/];

    expect(BUILTIN_SCENARIOS.length).toBe(8);
    const { engine } = createAuditHarness();

    for (const sc of BUILTIN_SCENARIOS) {
      const world = engine.createWorldFromScenario({ ...sc, maxTicks: 12 });
      expect(world.player.name, `${sc.id} player should have grounded in-world persona`).not.toBe('潜行观察者');
      const expectedNpcCount = sc.id === 'ming_silk_reform' ? 8 : sc.isQuickStarter ? 6 : 12;
      expect(world.npcs.length).toBe(expectedNpcCount);

      for (const npc of world.npcs) {
        expect(npc.personalStory && npc.personalStory.length >= 20, `${npc.id} missing personalStory`).toBe(true);
        expect(npc.vulnerability && npc.vulnerability.length >= 12, `${npc.id} missing vulnerability`).toBe(true);
        expect((npc.bonds || []).length, `${npc.id} should have >=3 named bonds`).toBeGreaterThanOrEqual(3);
      }

      // Run 6 ticks + 2 turns of direct dialogue with NPC[0]
      for (let t = 0; t < 6; t++) {
        await engine.stepOnce(world.worldId);
        const cur = engine.getWorld(world.worldId)!;
        if (cur.activeDilemma) {
          const ch = cur.activeDilemma.choices.find(
            (c) => !c.requiredClueId && (c.fateCost ?? 0) <= (cur.fateBudget?.points ?? 0)
          );
          if (ch) engine.resolveDilemma(world.worldId, cur.activeDilemma.id, ch.id);
        }
      }

      const targetNpc = world.npcs[0];
      await engine.applyIntervention(world.worldId, {
        kind: 'player_speak',
        targetNpcId: targetNpc.id,
        message: '眼下局势僵持，你心里到底打算怎么走下一步？',
      });
      await engine.applyIntervention(world.worldId, {
        kind: 'player_speak',
        targetNpcId: targetNpc.id,
        message: '若是对方先翻脸，你手头真有后手吗？',
      });

      const finalW = engine.getWorld(world.worldId)!;
      for (const npc of finalW.npcs) {
        for (const th of npc.thoughtHistory) {
          const combined = `${th.innerMonologue} ${th.publicSpeech || ''}`;
          for (const pat of FORBIDDEN_AI_LEAKS) {
            expect(combined, `${sc.id}/${npc.name} leaked AI/system phrase ${pat}: ${combined}`).not.toMatch(pat);
          }
          if (sc.theme === 'changan') {
            for (const ana of ANCIENT_ANACHRONISMS) {
              expect(combined, `${sc.id}/${npc.name} had ancient anachronism ${ana}: ${combined}`).not.toMatch(ana);
            }
          }
        }
      }
    }

    engine.disposeAll();
  });
});
