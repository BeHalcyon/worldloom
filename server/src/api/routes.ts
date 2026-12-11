import { Router, type Request, type Response } from 'express';
import {
  DOMAIN_LAW_PACKS,
  type CheckpointForkPayload,
  type CognitionMode,
  type DomainLawPackId,
  type HotSeatPlayer,
  type IngestionSourceKind,
  type InterventionPayload,
  type MarkdownExportFormat,
  type MonteCarloPolicyPreset,
  type PlayMode,
  type PlayerPersona,
  type ProviderConfig,
  type ThemeStyle,
  type Vec2,
  type WorldEnvironment,
} from '@worldloom/shared';
import {
  reproduceAndForkStressRun,
  runMonteCarloStressTest,
} from '../engine/monteCarloEngine.js';
import type { OracleAgent } from '../engine/oracleAgent.js';
import { buildDefaultRolesForScenario, type SimulationEngine } from '../engine/simulationEngine.js';
import { LocalTemporalGraphRAG } from '../graph/graphRag.js';
import type { ProviderManager } from '../llm/providerManager.js';
import { BUILTIN_SCENARIOS, getScenarioById } from '../scenarios/index.js';
import { WorldForge } from '../scenarios/worldForge.js';

export function createApiRouter(deps: {
  engine: SimulationEngine;
  oracle: OracleAgent;
  providerManager: ProviderManager;
}) {
  const router = Router();
  const { engine, oracle, providerManager } = deps;
  const worldForge = new WorldForge(providerManager);

  // ---- Health & Provider (Antigravity ACP / CLI / OpenAI / Local) ----------

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      name: 'Worldloom Cognitive Engine',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/providers/status', async (_req, res) => {
    const status = providerManager.getStatus();
    if (status.discovery.servers.length === 0) {
      await providerManager.scanLocalOnly();
    }
    res.json(providerManager.getStatus());
  });

  router.post('/providers/discover', async (_req, res) => {
    await providerManager.probeAcp();
    res.json(providerManager.getStatus());
  });

  router.post('/providers/probe', async (_req, res) => {
    await providerManager.probeAcp();
    res.json(providerManager.getStatus());
  });

  router.post('/providers/config', async (req, res) => {
    const patch = req.body as Partial<ProviderConfig>;
    providerManager.updateConfig(patch);
    if (patch.activeProvider === 'antigravity_acp' || patch.antigravity) {
      await providerManager.probeAcp();
    }
    res.json(providerManager.getStatus());
  });

  router.post('/providers/acp/authenticate', async (req, res) => {
    const methodId = String(req.body?.methodId || 'oauth-personal');
    const result = await providerManager.authenticateAcp(methodId);
    res.json({ ...result, status: providerManager.getStatus() });
  });

  router.post('/providers/acp/login/submit', async (req, res) => {
    const codeOrUrl = String(req.body?.codeOrUrl || '');
    const result = await providerManager.submitAcpLoginCode(codeOrUrl);
    res.json({ ...result, status: providerManager.getStatus() });
  });

  router.post('/providers/acp/login/terminal', (_req, res) => {
    const result = providerManager.launchAcpTerminalLogin();
    res.json({ ...result, status: providerManager.getStatus() });
  });

  router.post('/providers/test', async (_req, res) => {
    const started = Date.now();
    try {
      const aiRes = await providerManager.tryExternalGenerate({
        systemPrompt: '你是 Worldloom 沙盘连接探针，请用一句简短中文（20字以内）确认已就绪。',
        userPrompt: '回复“织世大脑已连通”并附带一句古风或科幻风格问候。',
        maxTokens: 80,
        timeoutMs: 18000,
        priority: 'interactive',
      });
      if (aiRes) {
        res.json({
          ok: true,
          latencyMs: aiRes.latencyMs,
          model: aiRes.model || providerManager.getEffectiveEngineLabel(),
          sample: aiRes.text.slice(0, 120),
          thoughts: aiRes.thoughts?.slice(0, 120),
        });
      } else {
        res.json({
          ok: true,
          latencyMs: Date.now() - started,
          model: '本地 BDI-OCEAN 引擎',
          sample: '当前使用零延迟内置本地因果引擎（未启用外部大模型或外部模型自动降级）。',
        });
      }
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ---- Scenarios & Custom World Forge (MiroFish 2.0) -----------------------

  router.get('/scenarios', (_req, res) => {
    res.json({
      scenarios: BUILTIN_SCENARIOS.map((s) => ({
        id: s.id,
        title: s.title,
        subtitle: s.subtitle,
        tagline: s.tagline,
        theme: s.theme,
        difficulty: s.difficulty,
        durationLabel: s.durationLabel,
        coverAccent: s.coverAccent,
        premise: s.premise,
        isQuickStarter: Boolean(s.isQuickStarter),
        maxTicks: s.maxTicks,
        playableRoles: buildDefaultRolesForScenario(s),
        npcCount: s.npcs.length,
        zoneCount: s.zones.length,
        factionCount: s.factions.length,
        factions: s.factions.map((f) => ({ name: f.name, color: f.color })),
        castPreview: s.npcs.slice(0, s.isQuickStarter ? 8 : 6).map((n) => ({
          id: n.id,
          name: n.name,
          role: n.role,
          avatarColor: n.avatarColor,
          avatarSeed: n.avatarSeed,
          dominantMood: n.dominantMood,
          factionId: n.factionId,
        })),
      })),
    });
  });

  router.get('/domain-packs', (_req, res) => {
    res.json({ packs: DOMAIN_LAW_PACKS });
  });

  router.post('/worlds/forge', async (req, res) => {
    try {
      const seedText = String(req.body?.seedText || '').trim();
      if (seedText.length < 10) {
        res.status(400).json({ error: '请输入至少 10 个字的场景描述、新闻或故事种子文本。' });
        return;
      }
      const rawPackId = req.body?.domainPackId;
      const domainPackId =
        typeof rawPackId === 'string' && rawPackId.trim()
          ? (rawPackId.trim() as DomainLawPackId)
          : undefined;
      const scenario = await worldForge.forge({
        title: req.body?.title ? String(req.body.title) : undefined,
        seedText,
        theme: (req.body?.theme as ThemeStyle) || 'corporate',
        agentCount: Number(req.body?.agentCount) || 12,
        domainPackId,
      });
      const world = engine.createWorldFromScenario(scenario);
      res.json({ world });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/ingest', async (req, res) => {
    try {
      const documentText = String(req.body?.documentText || '').trim();
      if (documentText.length < 20) {
        res.status(400).json({ error: '请输入至少 20 字的小说草稿、会议纪要或危机预案文本。' });
        return;
      }
      const rawKind = String(req.body?.sourceKind || 'novel_manuscript');
      const sourceKind: IngestionSourceKind =
        rawKind === 'meeting_brief' || rawKind === 'crisis_plan' ? rawKind : 'novel_manuscript';
      const rawPackId = req.body?.domainPackId;
      const domainPackId =
        typeof rawPackId === 'string' && rawPackId.trim()
          ? (rawPackId.trim() as DomainLawPackId)
          : undefined;
      const theme = req.body?.theme ? (String(req.body.theme) as ThemeStyle) : undefined;
      const agentCount = req.body?.agentCount ? Number(req.body.agentCount) : undefined;
      const title = req.body?.title ? String(req.body.title) : undefined;
      const auditOnly = Boolean(req.body?.auditOnly);

      if (auditOnly) {
        const audit = worldForge.auditDocument({
          title,
          documentText,
          sourceKind,
          theme,
          domainPackId,
          agentCount,
        });
        res.json({ audit });
        return;
      }

      const { audit, scenario } = await worldForge.auditAndIngestDocument({
        title,
        documentText,
        sourceKind,
        theme,
        domainPackId,
        agentCount,
      });
      const world = engine.createWorldFromScenario(scenario);
      res.json({ audit, world });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ---- Worlds Lifecycle ----------------------------------------------------

  router.get('/worlds', (_req, res) => {
    res.json({ worlds: engine.listSavedWorlds() });
  });

  router.post('/worlds', (req, res) => {
    const scenarioId = String(req.body?.scenarioId || 'layoff_eve');
    const scenario = getScenarioById(scenarioId);
    if (!scenario) {
      res.status(404).json({ error: `Scenario '${scenarioId}' not found` });
      return;
    }
    const world = engine.createWorldFromScenario(scenario);
    res.json({ world });
  });

  router.post('/worlds/from-checkpoint', (req, res) => {
    try {
      const payload = req.body as CheckpointForkPayload;
      if (!payload || !payload.scenarioId) {
        res.status(400).json({ error: 'scenarioId is required' });
        return;
      }
      const world = engine.createWorldFromCheckpoint(payload);
      res.json({ world });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.get('/worlds/:worldId', (req, res) => {
    const world = engine.getWorld(req.params.worldId);
    if (!world) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    res.json({ world });
  });

  router.delete('/worlds/:worldId', (req, res) => {
    const ok = engine.deleteWorld(req.params.worldId);
    res.json({ ok });
  });

  router.post('/worlds/:worldId/start', (req, res) => {
    const world = engine.start(req.params.worldId);
    if (!world) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    res.json({ world });
  });

  router.post('/worlds/:worldId/pause', (req, res) => {
    const world = engine.pause(req.params.worldId);
    if (!world) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    res.json({ world });
  });

  router.post('/worlds/:worldId/step', async (req, res) => {
    try {
      const world = await engine.stepOnce(req.params.worldId);
      if (!world) {
        res.status(404).json({ error: 'World not found' });
        return;
      }
      res.json({ world });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  const handleUpdateSettings = (req: Request, res: Response) => {
    const worldId = String(req.params.worldId || '');
    const { playMode, cognitionMode, speedMs, rules, playerPersona, fogOfWarEnabled, domainPackId } =
      req.body as {
        playMode?: PlayMode;
        cognitionMode?: CognitionMode;
        speedMs?: number;
        rules?: Partial<WorldEnvironment['rules']>;
        playerPersona?: PlayerPersona | null;
        fogOfWarEnabled?: boolean;
        domainPackId?: DomainLawPackId;
      };
    const world = engine.updateSettings(worldId, {
      playMode,
      cognitionMode,
      speedMs,
      rules,
      playerPersona,
      fogOfWarEnabled,
      domainPackId,
    });
    if (!world) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    res.json({ world });
  };
  router.post('/worlds/:worldId/settings', handleUpdateSettings);
  router.patch('/worlds/:worldId/settings', handleUpdateSettings);

  // ---- V4 Breakthroughs: Monte Carlo Stress Test, Fog Reveal & Hot-Seat ----

  router.post('/worlds/:worldId/stress-test', async (req, res) => {
    try {
      const world = engine.getWorld(req.params.worldId);
      if (!world) {
        res.status(404).json({ error: 'World not found' });
        return;
      }
      const runCount =
        req.body?.runCount !== undefined ? Number(req.body.runCount) : undefined;
      const policyPreset = req.body?.policyPreset as MonteCarloPolicyPreset | undefined;
      const maxHorizonTicks =
        req.body?.maxHorizonTicks !== undefined ? Number(req.body.maxHorizonTicks) : undefined;

      const report = await runMonteCarloStressTest(world, {
        runCount,
        policyPreset,
        maxHorizonTicks,
      });
      res.json({ report });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/stress-test/jump', async (req, res) => {
    try {
      const seed = Number(req.body?.seed);
      if (!Number.isFinite(seed)) {
        res.status(400).json({ error: 'seed is required and must be a finite number' });
        return;
      }
      const policyPreset = (req.body?.policyPreset as MonteCarloPolicyPreset) || 'baseline';
      const label = req.body?.label ? String(req.body.label) : undefined;
      const maxHorizonTicks =
        req.body?.maxHorizonTicks !== undefined ? Number(req.body.maxHorizonTicks) : undefined;

      const world = await reproduceAndForkStressRun(
        engine,
        req.params.worldId,
        seed,
        policyPreset,
        label,
        maxHorizonTicks
      );
      res.json({ world });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/fog/reveal', (req, res) => {
    try {
      const result = engine.revealFog(req.params.worldId);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/hot-seat', (req, res) => {
    try {
      const worldId = req.params.worldId;
      const action = String(req.body?.action || '');
      let world;
      if (action === 'configure') {
        const seats = Array.isArray(req.body?.seats)
          ? (req.body.seats as HotSeatPlayer[])
          : [];
        if (seats.length < 2) {
          res.status(400).json({ error: '多人同屏热座模式至少需要配置 2 位席位角色。' });
          return;
        }
        const enableCurtain = req.body?.enableCurtain !== false;
        world = engine.configureHotSeat(worldId, seats, enableCurtain);
      } else if (action === 'next_seat') {
        world = engine.advanceHotSeatTurn(worldId);
      } else if (action === 'dismiss_curtain') {
        world = engine.dismissHotSeatCurtain(worldId);
      } else if (action === 'disable') {
        world = engine.disableHotSeat(worldId);
      } else {
        res.status(400).json({ error: `Unsupported hot-seat action '${action}'` });
        return;
      }
      res.json({ world });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ---- Real-Time Player & God Interventions --------------------------------

  router.post('/worlds/:worldId/intervene', async (req, res) => {
    try {
      const payload = req.body as InterventionPayload;
      const result = await engine.applyIntervention(req.params.worldId, payload);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/group-speak', async (req, res) => {
    try {
      const targetNpcIds = Array.isArray(req.body?.targetNpcIds)
        ? req.body.targetNpcIds.map((x: unknown) => String(x))
        : [];
      const message = String(req.body?.message || '').trim();
      const result = await engine.processGroupSpeak(req.params.worldId, targetNpcIds, message);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/player/move', (req, res) => {
    const { position, zoneId } = req.body as { position?: Vec2; zoneId?: string };
    const world = engine.movePlayer(req.params.worldId, position, zoneId);
    if (!world) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    res.json({ world });
  });

  // ---- V2 Gameplay Loop: Dilemmas, Missions, Fate Budget, Clues & Endings --

  router.post('/worlds/:worldId/dilemma/resolve', (req, res) => {
    try {
      const dilemmaId = String(req.body?.dilemmaId || '');
      const choiceId = String(req.body?.choiceId || '');
      if (!dilemmaId || !choiceId) {
        res.status(400).json({ error: 'dilemmaId and choiceId are required' });
        return;
      }
      const result = engine.resolveDilemma(req.params.worldId, dilemmaId, choiceId);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/mission', (req, res) => {
    try {
      const missionId = String(req.body?.missionId || '');
      if (!missionId) {
        res.status(400).json({ error: 'missionId is required' });
        return;
      }
      const world = engine.selectMission(req.params.worldId, missionId);
      res.json({ world });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/fate-mode', (req, res) => {
    try {
      const unlimitedSandbox = Boolean(req.body?.unlimitedSandbox);
      const world = engine.setFateMode(req.params.worldId, unlimitedSandbox);
      res.json({ world });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.get('/worlds/:worldId/clues', (req, res) => {
    try {
      const result = engine.getClueStatus(req.params.worldId);
      res.json(result);
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/clues/investigate', (req, res) => {
    try {
      const zoneId = req.body?.zoneId ? String(req.body.zoneId) : undefined;
      const result = engine.investigateZone(req.params.worldId, zoneId);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/confront-evidence', async (req, res) => {
    try {
      const clueId = String(req.body?.clueId || '');
      const targetNpcId = String(req.body?.targetNpcId || '');
      if (!clueId || !targetNpcId) {
        res.status(400).json({ error: 'clueId and targetNpcId are required' });
        return;
      }
      const result = await engine.confrontWithEvidence(req.params.worldId, clueId, targetNpcId);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.get('/worlds/:worldId/ending', (req, res) => {
    try {
      const result = engine.getEndingCodex(req.params.worldId, false);
      res.json(result);
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/ending', (req, res) => {
    try {
      const result = engine.getEndingCodex(req.params.worldId, true);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ---- Multiverse Worldline Branching & Diff -------------------------------

  router.post('/worlds/:worldId/branches/fork', (req, res) => {
    try {
      const { label, reason } = req.body as { label?: string; reason?: string };
      const world = engine.forkBranch(req.params.worldId, label, reason);
      res.json({ world });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/branches/switch', (req, res) => {
    try {
      const branchId = String(req.body?.branchId || '');
      const world = engine.switchBranch(req.params.worldId, branchId);
      res.json({ world });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.get('/worlds/:worldId/branches/diff', (req, res) => {
    try {
      const branchA = String(req.query.branchA || '');
      const branchB = String(req.query.branchB || '');
      const diff = engine.compareBranches(req.params.worldId, branchA, branchB);
      res.json({ diff });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ---- GraphRAG Query, Oracle ReportAgent 2.0 & Live NPC Interview ---------

  router.get('/worlds/:worldId/graph/query', (req, res) => {
    const world = engine.getWorld(req.params.worldId);
    if (!world) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    const q = String(req.query.q || '');
    const focus = req.query.focus ? String(req.query.focus) : undefined;
    const snippets = LocalTemporalGraphRAG.retrieve(world.graph, q, focus, 8);
    res.json({ snippets, nodeCount: world.graph.nodes.length, edgeCount: world.graph.edges.length });
  });

  router.post('/worlds/:worldId/oracle/report', async (req, res) => {
    try {
      const world = engine.getWorld(req.params.worldId);
      if (!world) {
        res.status(404).json({ error: 'World not found' });
        return;
      }
      const enhanceWithAi =
        req.query.ai === '1' ||
        req.query.ai === 'true' ||
        Boolean(req.body?.enhanceWithAi);
      const report = await oracle.generateReport(world, { enhanceWithAi });
      const syncedReport = engine.attachReport(world.worldId, report);
      res.json({ report: syncedReport });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/oracle/ask', async (req, res) => {
    try {
      const world = engine.getWorld(req.params.worldId);
      if (!world) {
        res.status(404).json({ error: 'World not found' });
        return;
      }
      const question = String(req.body?.question || '').trim();
      if (!question) {
        res.status(400).json({ error: 'Question is required' });
        return;
      }
      const result = await oracle.queryOracle(world, question);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/npcs/:npcId/interview', async (req, res) => {
    try {
      const world = engine.getWorld(req.params.worldId);
      if (!world) {
        res.status(404).json({ error: 'World not found' });
        return;
      }
      const npc = world.npcs.find((n) => n.id === req.params.npcId);
      if (!npc) {
        res.status(404).json({ error: 'NPC not found' });
        return;
      }
      const question = String(req.body?.question || '').trim();
      if (!question) {
        res.status(400).json({ error: 'Question is required' });
        return;
      }
      const result = await oracle.interviewNpc(world, npc, question);
      engine.recordInterviewDialogue(
        world.worldId,
        npc.id,
        question,
        result.reply,
        result.innerThought,
        result.engineUsed,
        {
          fallbackReason: result.fallbackReason,
          latencyMs: result.latencyMs,
          moodShiftNote: result.moodShiftNote,
        }
      );
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.post('/worlds/:worldId/export/markdown', async (req, res) => {
    try {
      const world = engine.getWorld(req.params.worldId);
      if (!world) {
        res.status(404).json({ error: 'World not found' });
        return;
      }
      const rawFormat = String(req.body?.format || req.query.format || 'novel').toLowerCase();
      const format: MarkdownExportFormat = rawFormat === 'briefing' ? 'briefing' : 'novel';
      const includeInnerThoughts = req.body?.includeInnerThoughts !== false;
      const includeLedger = req.body?.includeLedger !== false;
      const enhanceWithAi =
        req.query.ai === '1' ||
        req.query.ai === 'true' ||
        Boolean(req.body?.enhanceWithAi);
      const chapterIndex =
        typeof req.body?.chapterIndex === 'number' && req.body.chapterIndex >= 1
          ? Math.floor(req.body.chapterIndex)
          : undefined;

      const result = await oracle.exportMarkdown(world, format, {
        includeInnerThoughts,
        includeLedger,
        chapterIndex,
        enhanceWithAi,
      });
      res.json({ result });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  router.get('/worlds/:worldId/export/markdown', async (req, res) => {
    try {
      const world = engine.getWorld(req.params.worldId);
      if (!world) {
        res.status(404).json({ error: 'World not found' });
        return;
      }
      const rawFormat = String(req.query.format || 'novel').toLowerCase();
      const format: MarkdownExportFormat = rawFormat === 'briefing' ? 'briefing' : 'novel';
      const includeInnerThoughts = req.query.inner !== '0';
      const result = await oracle.exportMarkdown(world, format, {
        includeInnerThoughts,
        includeLedger: true,
        enhanceWithAi: false,
      });
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(result.filename)}`
      );
      res.send(result.markdown);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  return router;
}
