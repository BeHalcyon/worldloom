import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Eye, Flame, Loader2, Lock, Sparkles, Swords, Users, X } from 'lucide-react';
import {
  isFogOfWarActive,
  isZoneShrouded,
  type CheckpointForkPayload,
  type ConfrontationScene,
  type DomainLawPackId,
  type EvidenceConfrontationResponse,
  type GroupDialogueEntry,
  type InterventionPayload,
  type MarkdownExportFormat,
  type PlayerPersona,
  type PlayMode,
  type ProviderStatusResponse,
  type ThemeStyle,
  type Vec2,
  type WorldState,
} from '@worldloom/shared';
import { api, connectWorldWs, type SavedWorldItem, type ScenarioCardInfo } from './api/client.js';
import { MOOD_VISUALS } from './art/characterArt.js';
import { soundscape } from './audio/soundscape.js';
import { ChroniclePosterModal } from './components/ChroniclePosterModal.js';
import { DilemmaModal } from './components/DilemmaModal.js';
import { DirectorPanel } from './components/DirectorPanel.js';
import { EndingCodexModal } from './components/EndingCodexModal.js';
import { FogRevealModal } from './components/FogRevealModal.js';
import { HotSeatModal } from './components/HotSeatModal.js';
import { InspectorPanel, type InspectorTab } from './components/InspectorPanel.js';
import { MarkdownExportModal } from './components/MarkdownExportModal.js';
import { MonteCarloModal } from './components/MonteCarloModal.js';
import { ProviderSettingsModal } from './components/ProviderSettingsModal.js';
import { ReplayShowcaseModal } from './components/ReplayShowcaseModal.js';
import { SaveArchiveModal } from './components/SaveArchiveModal.js';
import { ScenarioGallery } from './components/ScenarioGallery.js';
import { StoryBriefingModal } from './components/StoryBriefingModal.js';
import { StoryStageView, type StoryDialogueResult } from './components/StoryStageView.js';
import { TopTelemetryBar } from './components/TopTelemetryBar.js';
import { WorldCanvas2D } from './components/WorldCanvas2D.js';
import { WorldForgeModal } from './components/WorldForgeModal.js';

const ACTIVE_WORLD_STORAGE_KEY = 'worldloom_active_world_id';

function persistActiveWorld(worldId: string) {
  try {
    window.localStorage.setItem(ACTIVE_WORLD_STORAGE_KEY, worldId);
  } catch {
    // ignore storage quota/privacy mode errors
  }
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('world') !== worldId) {
      url.searchParams.set('world', worldId);
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // ignore history errors
  }
}

function clearActiveWorld() {
  try {
    window.localStorage.removeItem(ACTIVE_WORLD_STORAGE_KEY);
  } catch {
    // ignore
  }
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('world')) {
      url.searchParams.delete('world');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // ignore
  }
}

function getSavedActiveWorldId(): string | null {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('world')?.trim();
    if (fromUrl) return fromUrl;
  } catch {
    // ignore
  }
  try {
    const fromStorage = window.localStorage.getItem(ACTIVE_WORLD_STORAGE_KEY)?.trim();
    if (fromStorage) return fromStorage;
  } catch {
    // ignore
  }
  return null;
}

export const App: React.FC = () => {
  const [scenarios, setScenarios] = useState<ScenarioCardInfo[]>([]);
  const [savedWorlds, setSavedWorlds] = useState<SavedWorldItem[]>([]);
  const [providerStatus, setProviderStatus] = useState<ProviderStatusResponse | null>(null);

  const [world, setWorld] = useState<WorldState | null>(null);
  const [loadingScenarioId, setLoadingScenarioId] = useState<string | null>(null);

  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('feed');
  const [uiMode, setUiMode] = useState<'story' | 'director'>('story');
  const uiModeRef = useRef(uiMode);
  uiModeRef.current = uiMode;

  const [showWorldForge, setShowWorldForge] = useState(false);
  const [showPoster, setShowPoster] = useState(false);
  const [exportModalFormat, setExportModalFormat] = useState<MarkdownExportFormat | null>(null);
  const [showEndingCodex, setShowEndingCodex] = useState(false);
  const [showMonteCarlo, setShowMonteCarlo] = useState(false);
  const [showFogReveal, setShowFogReveal] = useState(false);
  const [showHotSeat, setShowHotSeat] = useState(false);
  const [hotSeatBusy, setHotSeatBusy] = useState(false);
  const [showSaveArchive, setShowSaveArchive] = useState(false);
  const [loadingSaves, setLoadingSaves] = useState(false);
  const [restoringWorld, setRestoringWorld] = useState<boolean>(() => Boolean(getSavedActiveWorldId()));
  const [showProviderSettings, setShowProviderSettings] = useState(false);
  const [replayModalState, setReplayModalState] = useState<{
    tab?: 'runs' | 'contrast' | 'novel';
    runId?: string;
  } | null>(null);
  const [showStoryBriefing, setShowStoryBriefing] = useState(false);
  const [briefingFirstEntry, setBriefingFirstEntry] = useState(false);
  const [coachDismissed, setCoachDismissed] = useState(false);
  const [dilemmaMinimized, setDilemmaMinimized] = useState(false);

  const [stepping, setStepping] = useState(false);
  const [busyIntervene, setBusyIntervene] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [toast, setToast] = useState<{ title: string; message: string; level: string } | null>(null);
  const [liveThoughtToast, setLiveThoughtToast] = useState<{
    npcName: string;
    text: string;
    kind: 'thought' | 'message';
  } | null>(null);
  const [confrontationSpotlight, setConfrontationSpotlight] = useState<ConfrontationScene | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const thoughtTimerRef = useRef<number | null>(null);
  const confrontTimerRef = useRef<number | null>(null);
  const lastDilemmaIdRef = useRef<string | null>(null);
  const lastConfrontationIdRef = useRef<string | null>(null);
  const lastAutoEndingKeyRef = useRef<string | null>(null);
  const activeWorldIdRef = useRef<string | null>(null);

  const showNotification = useCallback((title: string, message: string, level = 'info') => {
    setToast({ title, message, level });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4400);
  }, []);

  const showConfrontationCard = useCallback((scene: ConfrontationScene) => {
    setConfrontationSpotlight(scene);
    if (confrontTimerRef.current) window.clearTimeout(confrontTimerRef.current);
    confrontTimerRef.current = window.setTimeout(() => setConfrontationSpotlight(null), 8500);
  }, []);

  // Watch world updates for brand-new Dilemmas, Confrontations, and Completed Endings
  useEffect(() => {
    if (!world) return;

    const currentDilId = world.activeDilemma?.id || null;
    if (currentDilId && currentDilId !== lastDilemmaIdRef.current) {
      lastDilemmaIdRef.current = currentDilId;
      setDilemmaMinimized(false);
      soundscape.crisis();
    } else if (!currentDilId) {
      lastDilemmaIdRef.current = null;
      setDilemmaMinimized(false);
    }

    const confrontations = world.confrontations || [];
    const latestConf = confrontations[confrontations.length - 1];
    if (latestConf && latestConf.id !== lastConfrontationIdRef.current) {
      lastConfrontationIdRef.current = latestConf.id;
      showConfrontationCard(latestConf);
    }

    if (world.status === 'completed' && world.ending) {
      const key = `${world.activeBranchId}:${world.ending.ending.id}:${world.ending.unlockedAtTick}`;
      if (key !== lastAutoEndingKeyRef.current) {
        lastAutoEndingKeyRef.current = key;
        setShowEndingCodex(true);
        soundscape.fork();
      }
    }
  }, [world, showConfrontationCard]);

  const resetTrackingRefs = useCallback((nextWorld: WorldState) => {
    lastDilemmaIdRef.current = nextWorld.activeDilemma?.id || null;
    const confs = nextWorld.confrontations || [];
    lastConfrontationIdRef.current = confs[confs.length - 1]?.id || null;
    lastAutoEndingKeyRef.current =
      nextWorld.ending
        ? `${nextWorld.activeBranchId}:${nextWorld.ending.ending.id}:${nextWorld.ending.unlockedAtTick}`
        : null;
    setConfrontationSpotlight(null);
    setDilemmaMinimized(false);
    setShowEndingCodex(false);
    setShowMonteCarlo(false);
    setShowFogReveal(false);
    setShowHotSeat(false);
  }, []);

  // Load gallery scenarios, saved worlds & local AI engine status on boot
  const refreshLobby = useCallback(async () => {
    try {
      const [scRes, wRes, pRes] = await Promise.all([
        api.getScenarios(),
        api.listWorlds(),
        api.getProviderStatus(),
      ]);
      setScenarios(scRes.scenarios);
      setSavedWorlds(wRes.worlds);
      setProviderStatus(pRes);
    } catch (err) {
      showNotification('连接引擎失败', err instanceof Error ? err.message : String(err), 'crisis');
    }
  }, [showNotification]);

  useEffect(() => {
    refreshLobby();
  }, [refreshLobby]);

  // Zero-Loss F5 Refresh: automatically restore active world from ?world=... or localStorage
  useEffect(() => {
    const savedId = getSavedActiveWorldId();
    if (!savedId) {
      setRestoringWorld(false);
      return;
    }
    let active = true;
    api
      .getWorld(savedId)
      .then((res) => {
        if (!active) return;
        resetTrackingRefs(res.world);
        activeWorldIdRef.current = res.world.worldId;
        persistActiveWorld(res.world.worldId);
        setWorld(res.world);
        setSelectedNpcId(null);
        setInspectorTab('feed');
        setShowStoryBriefing(false);
      })
      .catch(() => {
        if (!active) return;
        activeWorldIdRef.current = null;
        clearActiveWorld();
      })
      .finally(() => {
        if (active) setRestoringWorld(false);
      });
    return () => {
      active = false;
    };
  }, [resetTrackingRefs]);

  // Connect WebSocket whenever a world is open
  useEffect(() => {
    const subWorldId = world?.worldId;
    if (!subWorldId) return;
    activeWorldIdRef.current = subWorldId;
    let disposed = false;
    const disconnect = connectWorldWs(subWorldId, (msg) => {
      if (disposed || !activeWorldIdRef.current || activeWorldIdRef.current !== subWorldId) return;
      if (msg.type === 'world_state' || msg.type === 'tick_delta') {
        if (msg.payload.worldId !== activeWorldIdRef.current) return;
        setWorld(msg.payload);
        // Clear completed streaming thought overlay so it never lingers over the 2.5D map!
        setLiveThoughtToast(null);
        if (thoughtTimerRef.current) window.clearTimeout(thoughtTimerRef.current);
        if (msg.type === 'tick_delta') soundscape.tick();
      } else if (msg.type === 'thought_stream') {
        if (msg.payload.worldId !== activeWorldIdRef.current) return;
        setLiveThoughtToast((prev) => ({
          npcName: msg.payload.npcName,
          kind: msg.payload.kind,
          text: prev && prev.npcName === msg.payload.npcName ? prev.text + msg.payload.delta : msg.payload.delta,
        }));
        if (thoughtTimerRef.current) window.clearTimeout(thoughtTimerRef.current);
        thoughtTimerRef.current = window.setTimeout(() => setLiveThoughtToast(null), 2400);
      } else if (msg.type === 'confrontation_event') {
        if (msg.payload.worldId !== activeWorldIdRef.current) return;
        lastConfrontationIdRef.current = msg.payload.scene.id;
        showConfrontationCard(msg.payload.scene);
      } else if (msg.type === 'notification') {
        if (msg.payload.level === 'crisis') soundscape.crisis();
        const suppressInStory =
          uiModeRef.current === 'story' &&
          (msg.payload.level === 'crisis' ||
            /交锋|对峙|危机|抉择|冲突|崩盘|爆发/.test(msg.payload.title));
        if (!suppressInStory) {
          showNotification(msg.payload.title, msg.payload.message, msg.payload.level);
        }
      }
    });
    return () => {
      disposed = true;
      disconnect();
    };
  }, [world?.worldId, showNotification, showConfrontationCard]);

  const handleStartScenario = async (scenarioId: string) => {
    setLoadingScenarioId(scenarioId);
    try {
      const res = await api.createWorld(scenarioId);
      resetTrackingRefs(res.world);
      activeWorldIdRef.current = res.world.worldId;
      persistActiveWorld(res.world.worldId);
      setWorld(res.world);
      setSelectedNpcId(null);
      setInspectorTab('feed');
      setCoachDismissed(false);
      setBriefingFirstEntry(true);
      setShowStoryBriefing(true);
      soundscape.cardPlay();
    } finally {
      setLoadingScenarioId(null);
    }
  };

  const handleResumeWorld = async (worldId: string) => {
    const res = await api.getWorld(worldId);
    resetTrackingRefs(res.world);
    activeWorldIdRef.current = res.world.worldId;
    persistActiveWorld(res.world.worldId);
    setWorld(res.world);
    setSelectedNpcId(null);
    setInspectorTab('feed');
    setShowStoryBriefing(false);
  };

  const handleForkReplayCheckpoint = async (payload: CheckpointForkPayload) => {
    try {
      const res = await api.createWorldFromCheckpoint(payload);
      setReplayModalState(null);
      resetTrackingRefs(res.world);
      activeWorldIdRef.current = res.world.worldId;
      persistActiveWorld(res.world.worldId);
      setUiMode('story');
      setWorld(res.world);
      setSelectedNpcId(null);
      setInspectorTab('feed');
      setCoachDismissed(false);
      setBriefingFirstEntry(false);
      setShowStoryBriefing(false);
      soundscape.fork();
      showNotification(
        `已从高光战报第 ${res.world.environment.tick} 幕接管世界线！`,
        `${payload.sourceReplayTitle ? `${payload.sourceReplayTitle} · ` : ''}${res.world.environment.clockLabel}`,
        'success'
      );
    } catch (err) {
      showNotification(
        '接管世界线失败',
        err instanceof Error ? err.message : String(err),
        'crisis'
      );
      throw err;
    }
  };

  const handleOpenSaveArchive = async () => {
    setShowSaveArchive(true);
    setLoadingSaves(true);
    try {
      const wRes = await api.listWorlds();
      setSavedWorlds(wRes.worlds);
    } catch {
      // keep existing list
    } finally {
      setLoadingSaves(false);
    }
  };

  const handleOpenReviewFromArchive = async (worldId: string) => {
    if (world?.worldId === worldId) {
      setShowSaveArchive(false);
      setShowEndingCodex(true);
      return;
    }
    const res = await api.getWorld(worldId);
    resetTrackingRefs(res.world);
    activeWorldIdRef.current = res.world.worldId;
    persistActiveWorld(res.world.worldId);
    setWorld(res.world);
    setSelectedNpcId(null);
    setInspectorTab('feed');
    setShowStoryBriefing(false);
    setShowSaveArchive(false);
    setShowEndingCodex(true);
  };

  const handleDeleteSavedWorld = async (worldId: string) => {
    if (world?.worldId === worldId || activeWorldIdRef.current === worldId) {
      activeWorldIdRef.current = null;
      clearActiveWorld();
      setWorld(null);
      setShowEndingCodex(false);
      setShowMonteCarlo(false);
      setShowFogReveal(false);
      setShowHotSeat(false);
      setShowPoster(false);
      setShowStoryBriefing(false);
    }
    await api.deleteWorld(worldId);
    setSavedWorlds((prev) => prev.filter((w) => w.worldId !== worldId));
    showNotification('存档已删除', '该局推演存档已从历史列表中移除。', 'info');
  };

  const handleWorldCreated = (createdWorld: WorldState) => {
    setShowWorldForge(false);
    resetTrackingRefs(createdWorld);
    activeWorldIdRef.current = createdWorld.worldId;
    persistActiveWorld(createdWorld.worldId);
    setWorld(createdWorld);
    setSelectedNpcId(null);
    setInspectorTab('feed');
    setShowStoryBriefing(false);
    soundscape.fork();
    showNotification('世界锻造完成', `已生成并进入《${createdWorld.title}》推演沙盘！`, 'success');
  };

  const handleForgeWorld = async (payload: {
    title?: string;
    seedText: string;
    theme: ThemeStyle;
    agentCount: number;
    domainPackId?: DomainLawPackId;
  }) => {
    const res = await api.forgeWorld(payload);
    handleWorldCreated(res.world);
  };

  const handleBackHome = async () => {
    const prevId = world?.worldId || activeWorldIdRef.current;
    activeWorldIdRef.current = null;
    clearActiveWorld();
    setWorld(null);
    setShowEndingCodex(false);
    setShowMonteCarlo(false);
    setShowFogReveal(false);
    setShowHotSeat(false);
    setShowPoster(false);
    setShowStoryBriefing(false);
    if (prevId) {
      void api.pauseWorld(prevId).catch(() => {});
    }
    void refreshLobby();
  };

  const handleToggleRun = async () => {
    if (!world) return;
    const targetId = world.worldId;
    if (world.activeDilemma) {
      setDilemmaMinimized(false);
      return;
    }
    if (world.status === 'running') {
      const res = await api.pauseWorld(targetId);
      if (activeWorldIdRef.current === targetId) setWorld(res.world);
    } else {
      const res = await api.startWorld(targetId);
      if (activeWorldIdRef.current === targetId) setWorld(res.world);
    }
  };

  const handleStepOnce = async () => {
    if (!world || stepping) return;
    const targetId = world.worldId;
    setStepping(true);
    try {
      const res = await api.stepWorld(targetId);
      if (activeWorldIdRef.current === targetId) setWorld(res.world);
    } finally {
      setStepping(false);
    }
  };

  const handleIntervene = async (payload: InterventionPayload) => {
    if (!world) return;
    setBusyIntervene(true);
    try {
      if (payload.kind === 'fate_card') soundscape.cardPlay();
      if (payload.kind === 'whisper') soundscape.whisper();
      const res = await api.intervene(world.worldId, payload);
      setWorld(res.world);
      if (payload.kind !== 'rule_update') {
        showNotification('实时干预生效', res.feedback, 'success');
      }
    } catch (err) {
      showNotification('干预失败', err instanceof Error ? err.message : String(err), 'crisis');
    } finally {
      setBusyIntervene(false);
    }
  };

  const handleResolveDilemma = async (dilemmaId: string, choiceId: string) => {
    if (!world) return;
    soundscape.cardPlay();
    const res = await api.resolveDilemma(world.worldId, dilemmaId, choiceId);
    setWorld(res.world);
    setDilemmaMinimized(false);
    showNotification(
      res.grantedClue ? `抉择生效 · 获新线索《${res.grantedClue.title}》` : '危机抉择已落子',
      res.outcomeNarrative,
      'success'
    );
  };

  const handleSelectMission = async (missionId: string) => {
    if (!world) return;
    const res = await api.selectMission(world.worldId, missionId);
    setWorld(res.world);
    if (res.world.activeMission) {
      showNotification(
        `切换扮演使命：${res.world.activeMission.title}`,
        `${res.world.activeMission.roleName} — ${res.world.activeMission.description}`,
        'info'
      );
    }
  };

  const handleToggleFateMode = async (unlimitedSandbox: boolean) => {
    if (!world) return;
    const res = await api.setFateMode(world.worldId, unlimitedSandbox);
    setWorld(res.world);
    showNotification(
      unlimitedSandbox ? '无限沙盒模式已开启' : '战术命运点模式已启用',
      unlimitedSandbox
        ? '所有卡牌、托梦与自定义设定均可无限制释放！'
        : '每次干预将消耗命运点数（每推进 1 刻回复 +1 点），更具策略张力。',
      'info'
    );
  };

  const handleInvestigateClue = async (zoneId?: string) => {
    if (!world) return;
    const res = await api.investigateClue(world.worldId, zoneId);
    setWorld(res.world);
    if (res.discoveredClue) {
      soundscape.cardPlay();
      showNotification(`暗访获证：${res.discoveredClue.title}`, res.message, 'success');
    } else {
      showNotification('搜查完成', res.message, 'info');
    }
  };

  const handleConfrontEvidence = async (
    clueId: string,
    targetNpcId: string
  ): Promise<EvidenceConfrontationResponse | null> => {
    if (!world) return null;
    try {
      soundscape.crisis();
      const res = await api.confrontEvidence(world.worldId, clueId, targetNpcId);
      setWorld(res.world);
      return res;
    } catch (err) {
      showNotification('质询失败', err instanceof Error ? err.message : String(err), 'crisis');
      return null;
    }
  };

  const handleMovePlayer = useCallback(
    async (pos: Vec2) => {
      if (!world) return;
      const res = await api.movePlayer(world.worldId, { position: pos });
      setWorld(res.world);
    },
    [world]
  );

  const handleMovePlayerToZone = async (zoneId: string) => {
    if (!world) return;
    const res = await api.movePlayer(world.worldId, { zoneId });
    setWorld(res.world);
  };

  const handleForkBranch = async (label?: string, reason?: string) => {
    if (!world) return;
    soundscape.fork();
    const res = await api.forkBranch(world.worldId, { label, reason });
    setWorld(res.world);
    showNotification('世界线已分裂', '蝴蝶效应分叉点已锁定，快注入新变量对比未来结局！', 'success');
  };

  const handleSwitchBranch = async (branchId: string) => {
    if (!world) return;
    const res = await api.switchBranch(world.worldId, branchId);
    setWorld(res.world);
    showNotification('世界线已切换', `已跳转至 ${res.world.branches.find((b) => b.id === branchId)?.label || branchId}`);
  };

  const handleSpeakToNpc = async (
    npcId: string,
    text: string
  ): Promise<StoryDialogueResult | null> => {
    if (!world) return null;
    const prevNpc = world.npcs.find((n) => n.id === npcId);
    const prevTrust = prevNpc ? Math.round(prevNpc.emotions.trust) : null;
    const prevMood = prevNpc?.dominantMood;

    const res = await api.intervene(world.worldId, {
      kind: 'player_speak',
      targetNpcId: npcId,
      message: text,
    });
    setWorld(res.world);

    const nextNpc = res.world.npcs.find((n) => n.id === npcId);
    const nextTrust = nextNpc ? Math.round(nextNpc.emotions.trust) : null;
    let attitudeNote: string | undefined;
    if (prevTrust !== null && nextTrust !== null && nextTrust !== prevTrust) {
      const diff = nextTrust - prevTrust;
      attitudeNote = diff > 0 ? `态度缓和 · 信任 +${diff}` : `戒心加重 · 信任 ${diff}`;
    } else if (prevMood && nextNpc && nextNpc.dominantMood !== prevMood) {
      const mLabel = (MOOD_VISUALS[nextNpc.dominantMood] || MOOD_VISUALS.calm).label;
      attitudeNote = `情绪转为「${mLabel}」`;
    }

    if (res.discoveredClue) {
      soundscape.cardPlay();
      showNotification(`交谈获证：${res.discoveredClue.title}`, res.feedback, 'success');
    }

    if (res.npcReply) {
      return {
        reply: res.npcReply.reply,
        innerThought: res.npcReply.innerMonologue,
        isDeceptive: res.npcReply.isDeceptive,
        discoveredClueTitle: res.discoveredClue?.title,
        attitudeNote,
      };
    }

    // Fallback to interviewNpc if intervene did not return direct npcReply
    const interview = await api.interviewNpc(world.worldId, npcId, text);
    await handleRefreshWorld();
    return {
      reply: interview.reply,
      innerThought: interview.innerThought,
      attitudeNote,
    };
  };

  const handleGroupSpeak = async (
    targetNpcIds: string[],
    message: string
  ): Promise<GroupDialogueEntry | null> => {
    if (!world) return null;
    const targetId = world.worldId;
    const res = await api.groupSpeak(targetId, { targetNpcIds, message });
    if (activeWorldIdRef.current === targetId) setWorld(res.world);
    soundscape.cardPlay();
    return res.entry;
  };

  const handleRefreshWorld = useCallback(async () => {
    if (!world) return;
    const targetId = world.worldId;
    const res = await api.getWorld(targetId);
    if (activeWorldIdRef.current === targetId) setWorld(res.world);
  }, [world]);

  // V4 #1: Toggle Fog of War (or open Rashomon Reveal when already revealed)
  const handleToggleFog = async () => {
    if (!world) return;
    if (world.fogRevealed) {
      setShowFogReveal(true);
      return;
    }
    const nextEnabled = !world.fogOfWarEnabled;
    try {
      const res = await api.updateWorldSettings(world.worldId, {
        fogOfWarEnabled: nextEnabled,
        ...(nextEnabled && world.playMode !== 'player' ? { playMode: 'player' as PlayMode } : {}),
      });
      setWorld(res.world);
      soundscape.tick();
      showNotification(
        nextEnabled ? '战争迷雾已开启' : '战争迷雾已关闭',
        nextEnabled
          ? '远地场景与角色真实心声已遮蔽；抵达终局或点击「揭雾」即可一键回放幕后罗生门！'
          : '已恢复全局视野与角色内心透视。',
        'info'
      );
    } catch (err) {
      showNotification('切换迷雾失败', err instanceof Error ? err.message : String(err), 'crisis');
    }
  };

  // V4 #5: Hot-Seat Multi-Human Turn Handoff & Privacy Curtain Dismiss
  const handleHotSeatNextTurn = async () => {
    if (!world || hotSeatBusy) return;
    setHotSeatBusy(true);
    try {
      const res = await api.updateHotSeat(world.worldId, { action: 'next_seat' });
      setWorld(res.world);
      setSelectedNpcId(null);
      soundscape.cardPlay();
    } catch (err) {
      showNotification('换人交接失败', err instanceof Error ? err.message : String(err), 'crisis');
    } finally {
      setHotSeatBusy(false);
    }
  };

  const handleHotSeatDismissCurtain = async () => {
    if (!world || hotSeatBusy) return;
    setHotSeatBusy(true);
    try {
      const res = await api.updateHotSeat(world.worldId, { action: 'dismiss_curtain' });
      setWorld(res.world);
      soundscape.tick();
    } catch (err) {
      showNotification('揭开幕布失败', err instanceof Error ? err.message : String(err), 'crisis');
    } finally {
      setHotSeatBusy(false);
    }
  };

  // ---- SEAMLESS RESTORE LOADING SHELL (Zero-flash F5 reload) ----------------
  if (!world && restoringWorld) {
    return (
      <div
        className="gallery-page"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 12,
        }}
        data-testid="world-restoring-shell"
      >
        <div className="gallery-grid-bg" />
        <Sparkles size={24} color="#E8BE76" />
        <div className="serif" style={{ fontSize: 17, fontWeight: 800, color: '#FAF3E3' }}>
          正在恢复你的剧场进度…
        </div>
        <div style={{ fontSize: 12, color: '#8F9BB0' }}>所有幕次、单人私聊与多人对质记录完整保留中</div>
      </div>
    );
  }

  // ---- LOBBY / SCENARIO GALLERY VIEW ---------------------------------------
  if (!world) {
    return (
      <>
        <ScenarioGallery
          scenarios={scenarios}
          savedWorlds={savedWorlds}
          providerStatus={providerStatus}
          loadingScenarioId={loadingScenarioId}
          onStartScenario={handleStartScenario}
          onResumeWorld={handleResumeWorld}
          onOpenSaveArchive={() => void handleOpenSaveArchive()}
          onOpenWorldForge={() => setShowWorldForge(true)}
          onOpenProviderSettings={() => setShowProviderSettings(true)}
          onOpenReplayGallery={(opts) => setReplayModalState(opts || { tab: 'runs' })}
          onForkReplayCheckpoint={handleForkReplayCheckpoint}
        />
        {replayModalState && (
          <ReplayShowcaseModal
            initialTab={replayModalState.tab}
            initialRunId={replayModalState.runId}
            onClose={() => setReplayModalState(null)}
            onForkCheckpoint={handleForkReplayCheckpoint}
            onOpenProviderSettings={() => {
              setReplayModalState(null);
              setShowProviderSettings(true);
            }}
          />
        )}
        {showSaveArchive && (
          <SaveArchiveModal
            savedWorlds={savedWorlds}
            activeWorldId={null}
            loading={loadingSaves}
            onClose={() => setShowSaveArchive(false)}
            onResumeWorld={handleResumeWorld}
            onOpenReview={handleOpenReviewFromArchive}
            onDeleteWorld={handleDeleteSavedWorld}
          />
        )}
        {showWorldForge && (
          <WorldForgeModal
            onClose={() => setShowWorldForge(false)}
            onCreated={handleWorldCreated}
            onForge={handleForgeWorld}
          />
        )}
        {showProviderSettings && (
          <ProviderSettingsModal
            status={providerStatus}
            onUpdated={(s) => setProviderStatus(s)}
            onClose={() => setShowProviderSettings(false)}
          />
        )}
      </>
    );
  }

  // ---- LIVE 2.5D SANDBOX STUDIO VIEW ---------------------------------------
  const hotSeatPlayers =
    world.hotSeatPlayers && world.hotSeatPlayers.length >= 2 ? world.hotSeatPlayers : null;
  const activeSeatIdx = hotSeatPlayers
    ? Math.min(Math.max(0, world.activeSeatIndex ?? 0), hotSeatPlayers.length - 1)
    : 0;
  const activeHotSeat = hotSeatPlayers ? hotSeatPlayers[activeSeatIdx] : null;
  const showHotSeatCurtain = Boolean(hotSeatPlayers && activeHotSeat && world.hotSeatPrivacyCurtain);
  const fogActiveNow = isFogOfWarActive(world);
  const visibleConfrontationSpotlight =
    confrontationSpotlight &&
    (!fogActiveNow || !isZoneShrouded(world, confrontationSpotlight.zoneId))
      ? confrontationSpotlight
      : null;

  return (
    <div className="studio-shell">
      <TopTelemetryBar
        world={world}
        providerStatus={providerStatus}
        soundEnabled={soundEnabled}
        stepping={stepping}
        uiMode={uiMode}
        onToggleUiMode={() => setUiMode((m) => (m === 'story' ? 'director' : 'story'))}
        onBackHome={handleBackHome}
        onToggleRun={handleToggleRun}
        onStepOnce={handleStepOnce}
        onChangeSpeed={async (speedMs) => {
          const res = await api.updateWorldSettings(world.worldId, { speedMs });
          setWorld(res.world);
        }}
        onChangePlayMode={async (playMode: PlayMode) => {
          const res = await api.updateWorldSettings(world.worldId, { playMode });
          setWorld(res.world);
        }}
        onSwitchBranch={handleSwitchBranch}
        onOpenPoster={() => setShowPoster(true)}
        onOpenExport={() => setExportModalFormat('novel')}
        onOpenEndingCodex={() => setShowEndingCodex(true)}
        onOpenSaveArchive={() => void handleOpenSaveArchive()}
        onOpenStoryBriefing={() => {
          setBriefingFirstEntry(false);
          setShowStoryBriefing(true);
        }}
        onOpenProviderSettings={() => setShowProviderSettings(true)}
        onToggleSound={() => {
          const next = !soundEnabled;
          soundscape.enabled = next;
          setSoundEnabled(next);
        }}
        onToggleFog={() => void handleToggleFog()}
        onOpenFogReveal={() => setShowFogReveal(true)}
        onOpenMonteCarlo={() => setShowMonteCarlo(true)}
        onOpenHotSeat={() => setShowHotSeat(true)}
      />

      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {uiMode === 'story' ? (
        <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>
          <StoryStageView
            world={world}
            selectedNpcId={selectedNpcId}
            selectedZoneId={selectedZoneId}
            stepping={stepping}
            busyIntervene={busyIntervene}
            dilemmaMinimized={dilemmaMinimized}
            liveThoughtToast={liveThoughtToast}
            onSelectNpc={(id) => setSelectedNpcId(id)}
            onSelectZone={(zId) => setSelectedZoneId(zId)}
            onMovePlayer={handleMovePlayer}
            onStepOnce={handleStepOnce}
            onIntervene={handleIntervene}
            onSpeakToNpc={handleSpeakToNpc}
            onGroupSpeak={handleGroupSpeak}
            onInvestigateClue={handleInvestigateClue}
            onForkBranch={handleForkBranch}
            onSwitchBranch={handleSwitchBranch}
            onOpenEndingCodex={() => setShowEndingCodex(true)}
            onOpenPoster={() => setShowPoster(true)}
            onOpenStoryBriefing={() => {
              setBriefingFirstEntry(false);
              setShowStoryBriefing(true);
            }}
            onReopenDilemma={() => setDilemmaMinimized(false)}
            onOpenFogReveal={() => setShowFogReveal(true)}
            onOpenHotSeat={() => setShowHotSeat(true)}
            onHotSeatNextTurn={handleHotSeatNextTurn}
            hotSeatBusy={hotSeatBusy}
          />

          {toast && (
            <div
              className="toast-banner"
              style={{
                position: 'absolute',
                top: 56,
                left: '50%',
                right: 'auto',
                bottom: 'auto',
                transform: 'translateX(-50%)',
                maxWidth: 420,
                pointerEvents: 'none',
                borderColor: toast.level === 'crisis' ? '#E05A47' : 'var(--border-gold)',
              }}
            >
              <Sparkles size={15} color={toast.level === 'crisis' ? '#FF8B7B' : '#E8BE76'} style={{ flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 12, color: '#F5ECDA' }}>{toast.title}</div>
                <div style={{ fontSize: 11.5, color: '#A4AEC0', lineHeight: 1.45 }}>{toast.message}</div>
              </div>
            </div>
          )}
        </div>
      ) : (
      <>
      {hotSeatPlayers && activeHotSeat && (
        <div
          data-testid="hotseat-seat-bar"
          style={{
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '6px 14px',
            background:
              'linear-gradient(120deg, rgba(22, 42, 46, 0.94), rgba(24, 28, 42, 0.95) 60%, rgba(44, 34, 20, 0.92))',
            borderBottom: `1px solid ${activeHotSeat.accentColor || '#4BA39B'}77`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="pill mono"
              style={{
                fontSize: 10.5,
                borderColor: `${activeHotSeat.accentColor || '#4BA39B'}99`,
                background: `${activeHotSeat.accentColor || '#4BA39B'}24`,
                color: '#FAF3E3',
              }}
            >
              <Users size={11} />
              席位 {activeSeatIdx + 1}/{hotSeatPlayers.length}
            </span>
            <strong style={{ fontSize: 12.2, color: '#FAF3E3' }}>
              当前执子：{activeHotSeat.seatName} · {activeHotSeat.roleName}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={hotSeatBusy}
            onClick={() => void handleHotSeatNextTurn()}
            data-testid="hotseat-next-turn-btn"
            style={{ padding: '4px 10px', fontSize: 11.2, fontWeight: 800 }}
          >
            {hotSeatBusy ? <Loader2 size={11} className="story-spin" /> : null}
            换下一位玩家 →
          </button>
        </div>
      )}
      <main className="studio-body">
        {/* Left Dock: Director Deck / Protagonist Controls */}
        <DirectorPanel
          world={world}
          selectedNpcId={selectedNpcId}
          busy={busyIntervene}
          onIntervene={handleIntervene}
          onMovePlayerToZone={handleMovePlayerToZone}
          onSelectNpc={(id) => {
            setSelectedNpcId(id);
            setInspectorTab('mind');
          }}
          onSelectMission={handleSelectMission}
          onToggleFateMode={handleToggleFateMode}
          onInvestigateClue={handleInvestigateClue}
          onConfrontEvidence={handleConfrontEvidence}
          onWorldSync={(w) => setWorld(w)}
        />

        {/* Center Stage: Live Breaking Ticker + 2.5D Interactive World Canvas */}
        <section className="stage-center">
          <div className="headline-ticker">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <Flame size={14} color="#E8BE76" style={{ flexShrink: 0 }} />
              <span
                style={{
                  fontWeight: 600,
                  color: '#F4EBD7',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {world.environment.headline}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 5, flexShrink: 0, alignItems: 'center' }}>
              {world.activeDilemma && dilemmaMinimized && (
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => setDilemmaMinimized(false)}
                  style={{ padding: '2px 8px', fontSize: 10.5, fontWeight: 700 }}
                  data-testid="reopen-dilemma-btn"
                >
                  <AlertTriangle size={11} />
                  待决危机抉择（点击拍板）
                </button>
              )}
              {world.environment.activeCrisisTags.map((tag) => (
                <span
                  key={tag}
                  className="pill"
                  style={{
                    borderColor: tag === '稳态修复' ? '#4BA39B' : '#E05A47',
                    color: tag === '稳态修复' ? '#8EE0D8' : '#FF9687',
                    fontSize: 10.5,
                  }}
                >
                  <AlertTriangle size={10} />
                  {tag}
                </span>
              ))}
              <span
                className="pill mono"
                style={{ fontSize: 10.5, color: '#9BE3DC', borderColor: 'rgba(75,163,155,0.35)', cursor: 'pointer' }}
                onClick={() => setShowProviderSettings(true)}
                title="点击探测本机大模型或切换引擎"
              >
                <Sparkles size={10} color="#4BA39B" />
                {providerStatus?.effectiveEngine || world.aiStats.activeProviderLabel}
              </span>
            </div>
          </div>

          {/* Beginner Contextual Step Coach Strip (Ticks 0-4, compact & dismissible) */}
          {!coachDismissed && !showStoryBriefing && world.environment.tick <= 4 && (
            <div
              data-testid="beginner-coach-strip"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '6px 14px',
                background: 'linear-gradient(90deg, rgba(75,163,155,0.16), rgba(212,163,89,0.12))',
                borderBottom: '1px solid rgba(212,163,89,0.28)',
                fontSize: 11.8,
                color: '#F2E9D6',
                zIndex: 5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="pill" style={{ borderColor: '#E8BE76', color: '#E8BE76', fontSize: 10 }}>
                  上手指引
                </span>
                <span>
                  {world.environment.tick === 0
                    ? '第 1 步：点右上角「推演」或「单步」，让 12 位角色开始走动、密谈与博弈！'
                    : world.playMode === 'player'
                      ? '潜行者行动：点地图或按 WASD 移动，在左侧点击「搜查本区线索」收集证据，再点击「出示证据当面质询」拆穿角色！'
                      : world.environment.tick <= 2
                        ? '第 2 步：点击地图上任意角色偷看 TA 的「真实内心独白」，或在左侧打出一张命运卡牌 / 悄悄托梦！'
                        : '第 3 步：遇【危机抉择】弹窗请亲自拍板！想看另一种未来？点右侧「世界线」分裂平行分支对比！'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <button
                  className="btn btn-sm"
                  style={{ padding: '2px 8px', fontSize: 10.5 }}
                  onClick={() => {
                    setBriefingFirstEntry(false);
                    setShowStoryBriefing(true);
                  }}
                >
                  故事与玩法图解
                </button>
                <button
                  className="btn btn-sm btn-ghost"
                  style={{ padding: 2 }}
                  onClick={() => setCoachDismissed(true)}
                  title="隐藏指引"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          )}

          <WorldCanvas2D
            world={world}
            selectedNpcId={selectedNpcId}
            selectedZoneId={selectedZoneId}
            liveThoughtToast={liveThoughtToast}
            onSelectNpc={(id) => {
              setSelectedNpcId(id);
              setInspectorTab('mind');
            }}
            onSelectZone={(zId) => setSelectedZoneId(zId)}
            onMovePlayer={handleMovePlayer}
          />

          {/* Floating Toast Notification (upper-right of stage, clear of player hint & Confrontation Spotlight) */}
          {toast && (
            <div
              className="toast-banner"
              style={{
                position: 'absolute',
                top: 42,
                right: 12,
                left: 'auto',
                bottom: 'auto',
                transform: 'none',
                maxWidth: 380,
                borderColor: toast.level === 'crisis' ? '#E05A47' : 'var(--border-gold)',
              }}
            >
              <Sparkles size={15} color={toast.level === 'crisis' ? '#FF8B7B' : '#E8BE76'} style={{ flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 12, color: '#F5ECDA' }}>{toast.title}</div>
                <div style={{ fontSize: 11.5, color: '#A4AEC0', lineHeight: 1.45 }}>{toast.message}</div>
              </div>
            </div>
          )}

          {/* Live Confrontation Spotlight Card (docked cleanly above bottom-right map HUD; hidden in shrouded Fog zones) */}
          {visibleConfrontationSpotlight && (
            <div
              data-testid="confrontation-spotlight"
              style={{
                position: 'absolute',
                right: 12,
                bottom: 72,
                width: 'min(410px, calc(100% - 24px))',
                maxHeight: 238,
                overflowY: 'auto',
                background: 'rgba(15, 19, 29, 0.96)',
                border: '1px solid rgba(224, 90, 71, 0.68)',
                borderRadius: 12,
                padding: '10px 12px',
                boxShadow: '0 16px 46px rgba(0,0,0,0.68), 0 0 24px rgba(224,90,71,0.2)',
                zIndex: 45,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Swords size={14} color="#FF8E7E" />
                  <strong style={{ fontSize: 12.5, color: '#FFD8D1' }}>
                    现场正面交锋 · {visibleConfrontationSpotlight.zoneName}
                  </strong>
                </div>
                <button
                  className="btn btn-sm btn-ghost"
                  style={{ padding: 2 }}
                  onClick={() => setConfrontationSpotlight(null)}
                >
                  <X size={13} />
                </button>
              </div>

              <div style={{ fontSize: 10.8, color: '#D4A359' }}>{visibleConfrontationSpotlight.triggerReason}</div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {visibleConfrontationSpotlight.exchanges.slice(0, 3).map((ex, i) => (
                  <div
                    key={`${visibleConfrontationSpotlight.id}_${i}`}
                    style={{
                      fontSize: 11.5,
                      lineHeight: 1.5,
                      padding: '5px 8px',
                      borderRadius: 7,
                      background: i % 2 === 0 ? 'rgba(224,90,71,0.1)' : 'rgba(139,127,214,0.1)',
                      color: '#EFE6D2',
                    }}
                  >
                    <strong style={{ color: i % 2 === 0 ? '#FFAE9F' : '#CBBFFF' }}>
                      {ex.speakerName}：
                    </strong>
                    “{ex.speech}”
                  </div>
                ))}
              </div>

              <div style={{ fontSize: 10.5, color: '#9BA4B5' }}>{visibleConfrontationSpotlight.outcomeSummary}</div>
            </div>
          )}
        </section>

        {/* Right Dock: Cognitive Inspector, GraphRAG, Multiverse Diff, Oracle */}
        <InspectorPanel
          world={world}
          activeTab={inspectorTab}
          selectedNpcId={selectedNpcId}
          onTabChange={setInspectorTab}
          onSelectNpc={(id) => setSelectedNpcId(id)}
          onWhisper={async (npcId, text) => {
            await handleIntervene({ kind: 'whisper', targetNpcId: npcId, message: text });
          }}
          onForkBranch={handleForkBranch}
          onSwitchBranch={handleSwitchBranch}
          onReportGenerated={handleRefreshWorld}
          onOpenPoster={() => setShowPoster(true)}
          onWorldSync={(w) => setWorld(w)}
        />
      </main>
      </>
      )}

      {/* V4 #5 Full-Stage Hot-Seat Privacy Handoff Curtain (Obscures secrets between room-mates) */}
      {showHotSeatCurtain && activeHotSeat && hotSeatPlayers && (
        <div
          data-testid="hotseat-privacy-curtain"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 85,
            background:
              'radial-gradient(circle at 50% 32%, rgba(28, 36, 56, 0.98) 0%, rgba(9, 12, 19, 0.99) 72%)',
            backdropFilter: 'blur(18px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <div
            style={{
              width: 'min(520px, 92vw)',
              borderRadius: 18,
              padding: '28px 30px',
              background: 'linear-gradient(160deg, rgba(22, 29, 44, 0.96), rgba(12, 16, 25, 0.98))',
              border: `1.5px solid ${activeHotSeat.accentColor || '#E8BE76'}88`,
              boxShadow: '0 28px 90px rgba(0, 0, 0, 0.78), 0 0 42px rgba(212, 163, 89, 0.14)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: `${activeHotSeat.accentColor || '#D4A359'}22`,
                border: `1.5px solid ${activeHotSeat.accentColor || '#E8BE76'}88`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#F5D692',
              }}
            >
              <Lock size={24} />
            </div>

            <span
              className="pill mono"
              style={{
                fontSize: 11,
                borderColor: `${activeHotSeat.accentColor || '#4BA39B'}77`,
                background: `${activeHotSeat.accentColor || '#4BA39B'}1E`,
                color: '#EAE1CE',
              }}
            >
              <Users size={11} />
              防窥交接幕布 · 席位 {activeSeatIdx + 1} / {hotSeatPlayers.length}
            </span>

            <h2 className="serif" style={{ margin: 0, fontSize: 22, fontWeight: 900, color: '#FAF3E3', lineHeight: 1.38 }}>
              请将屏幕交给【{activeHotSeat.seatName} · {activeHotSeat.roleName}】
            </h2>

            {(activeHotSeat.title || activeHotSeat.goalSummary) && (
              <div
                style={{
                  fontSize: 12.6,
                  color: '#D7DFEC',
                  lineHeight: 1.55,
                  padding: '8px 14px',
                  borderRadius: 10,
                  background: 'rgba(10, 14, 22, 0.65)',
                  border: '1px solid rgba(232, 223, 200, 0.1)',
                  width: '100%',
                }}
              >
                {activeHotSeat.title && (
                  <div style={{ fontWeight: 700, color: '#E8BE76', marginBottom: 3 }}>
                    身份：{activeHotSeat.title}
                  </div>
                )}
                {activeHotSeat.goalSummary && <div>{activeHotSeat.goalSummary}</div>}
              </div>
            )}

            <div style={{ fontSize: 11.8, color: '#94A2B8', lineHeight: 1.55 }}>
              上一位执子玩家的密谈记录与情报视野已自动遮蔽；确认旁人移开视线后，点击下方按钮进入你的专属视角。
            </div>

            <button
              type="button"
              className="btn btn-primary"
              disabled={hotSeatBusy}
              onClick={() => void handleHotSeatDismissCurtain()}
              data-testid="hotseat-dismiss-curtain-btn"
              style={{
                marginTop: 4,
                padding: '10px 24px',
                fontSize: 14,
                fontWeight: 800,
                borderRadius: 10,
                boxShadow: '0 8px 26px rgba(212, 163, 89, 0.35)',
              }}
            >
              {hotSeatBusy ? <Loader2 size={15} className="story-spin" /> : <Eye size={15} />}
              我已就位，揭开本轮情报
            </button>
          </div>
        </div>
      )}
      </div>

      {/* Opening Story & Role Picker Briefing Modal */}
      {showStoryBriefing && (
        <StoryBriefingModal
          world={world}
          isFirstEntry={briefingFirstEntry}
          onClose={() => setShowStoryBriefing(false)}
          onStartWithMode={async (mode: PlayMode, runFirstTick: boolean, persona?: PlayerPersona) => {
            setShowStoryBriefing(false);
            if (mode !== world.playMode || persona) {
              const res = await api.updateWorldSettings(world.worldId, {
                playMode: mode,
                ...(persona ? { playerPersona: persona } : {}),
              });
              setWorld(res.world);
            }
            if (persona?.mode === 'role' && persona.npcId && selectedNpcId === persona.npcId) {
              setSelectedNpcId(null);
            }
            if (runFirstTick) {
              await handleStepOnce();
            }
          }}
        />
      )}

      {/* Crisis Dilemma Branching Decision Modal */}
      {world.activeDilemma && !dilemmaMinimized && (
        <DilemmaModal
          world={world}
          dilemma={world.activeDilemma}
          onResolve={handleResolveDilemma}
          onMinimize={() => setDilemmaMinimized(true)}
        />
      )}

      {/* Multi-Ending Completion & Trophy Codex Modal */}
      {showEndingCodex && (
        <EndingCodexModal
          world={world}
          onClose={() => setShowEndingCodex(false)}
          onOpenPoster={() => setShowPoster(true)}
          onOpenExport={(fmt) => setExportModalFormat(fmt || 'novel')}
          onOpenFogReveal={() => setShowFogReveal(true)}
          onOpenMonteCarlo={() => setShowMonteCarlo(true)}
          onForkReplay={async () => {
            await handleForkBranch(
              undefined,
              `从第${world.environment.tick}刻重开世界线以探索新结局`
            );
          }}
          onContinueSandbox={async () => {
            const res = await api.startWorld(world.worldId);
            setWorld(res.world);
          }}
          onEndingUpdated={handleRefreshWorld}
        />
      )}

      {/* V4 Breakthrough Warroom Modals: Monte Carlo Stress Test, Rashomon Fog Reveal, Hot-Seat */}
      {showMonteCarlo && (
        <MonteCarloModal
          world={world}
          onClose={() => setShowMonteCarlo(false)}
          onWorldUpdated={(nextWorld) => {
            setWorld(nextWorld);
            showNotification(
              '已切入压测世界线',
              '你已钻入压力测试推演出的分支现场，立刻开始救火扭转乾坤！',
              'success'
            );
          }}
        />
      )}
      {showFogReveal && (
        <FogRevealModal
          world={world}
          onClose={() => setShowFogReveal(false)}
          onWorldUpdated={(nextWorld) => setWorld(nextWorld)}
          onOpenExport={(fmt) => setExportModalFormat(fmt || 'novel')}
        />
      )}
      {showHotSeat && (
        <HotSeatModal
          world={world}
          onClose={() => setShowHotSeat(false)}
          onWorldUpdated={(nextWorld) => {
            setWorld(nextWorld);
            setSelectedNpcId(null);
          }}
        />
      )}

      {/* Modals */}
      {showSaveArchive && (
        <SaveArchiveModal
          savedWorlds={savedWorlds}
          activeWorldId={world.worldId}
          loading={loadingSaves}
          onClose={() => setShowSaveArchive(false)}
          onResumeWorld={handleResumeWorld}
          onOpenReview={handleOpenReviewFromArchive}
          onDeleteWorld={handleDeleteSavedWorld}
        />
      )}
      {showPoster && (
        <ChroniclePosterModal
          world={world}
          onClose={() => setShowPoster(false)}
          onReportGenerated={handleRefreshWorld}
          onOpenExport={(fmt) => setExportModalFormat(fmt || 'novel')}
        />
      )}
      {exportModalFormat && (
        <MarkdownExportModal
          world={world}
          initialFormat={exportModalFormat}
          onClose={() => setExportModalFormat(null)}
        />
      )}
      {showProviderSettings && (
        <ProviderSettingsModal
          status={providerStatus}
          onUpdated={async (s) => {
            setProviderStatus(s);
            if (world) {
              const res = await api.updateWorldSettings(world.worldId, {
                cognitionMode: s.config.cognitionMode,
              });
              setWorld(res.world);
            }
          }}
          onClose={() => setShowProviderSettings(false)}
        />
      )}
    </div>
  );
};
