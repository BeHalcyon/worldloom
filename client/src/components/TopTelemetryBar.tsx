import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Cpu,
  GitBranch,
  Lock,
  Newspaper,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  Target,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type { PlayMode, ProviderStatusResponse, WorldState } from '@worldloom/shared';

interface Props {
  world: WorldState;
  providerStatus: ProviderStatusResponse | null;
  soundEnabled: boolean;
  stepping: boolean;
  onBackHome: () => void;
  onToggleRun: () => void;
  onStepOnce: () => void;
  onChangeSpeed: (ms: number) => void;
  onChangePlayMode: (mode: PlayMode) => void;
  onSwitchBranch: (branchId: string) => void;
  onOpenPoster: () => void;
  onOpenEndingCodex: () => void;
  onOpenStoryBriefing: () => void;
  onOpenProviderSettings: () => void;
  onToggleSound: () => void;
  authProtected?: boolean;
  onLogout?: () => void;
}

const VitalGauge: React.FC<{ label: string; value: number; color: string; invertWarn?: boolean }> = ({
  label,
  value,
  color,
  invertWarn,
}) => {
  const rounded = Math.round(value);
  const danger = invertWarn ? rounded >= 70 : rounded <= 34;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 52 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 10 }}>
        <span style={{ color: '#9BA4B5' }}>{label}</span>
        <span className="mono" style={{ fontWeight: 700, color: danger ? '#FF7D6B' : '#EDE5D2' }}>
          {rounded}
        </span>
      </div>
      <div style={{ height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.09)', overflow: 'hidden' }}>
        <div
          style={{
            width: `${Math.max(4, Math.min(100, rounded))}%`,
            height: '100%',
            background: danger ? '#E05A47' : color,
            transition: 'width 0.35s ease',
          }}
        />
      </div>
    </div>
  );
};

export const TopTelemetryBar: React.FC<Props> = ({
  world,
  providerStatus,
  soundEnabled,
  stepping,
  onBackHome,
  onToggleRun,
  onStepOnce,
  onChangeSpeed,
  onChangePlayMode,
  onSwitchBranch,
  onOpenPoster,
  onOpenEndingCodex,
  onOpenStoryBriefing,
  onOpenProviderSettings,
  onToggleSound,
  authProtected,
  onLogout,
}) => {
  const isRunning = world.status === 'running';
  const liveLocal = providerStatus?.discovery?.servers.some((s) => s.reachable && s.models.length > 0);
  const acpAuth = providerStatus?.acp.authenticated;
  const mission = world.activeMission;
  const budget = world.fateBudget;
  const unlockedCount = (world.unlockedEndingIds || []).length;
  const hasEnding = Boolean(world.ending);

  return (
    <header className="top-bar" style={{ gap: 8, padding: '0 12px', overflow: 'hidden' }}>
      {/* Left: Brand + World Title + Clock + Branch Selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexShrink: 1 }}>
        <button
          className="btn btn-sm btn-ghost"
          onClick={onBackHome}
          title="返回场景大厅"
          style={{ flexShrink: 0, padding: '4px 6px' }}
        >
          <ArrowLeft size={14} />
        </button>

        <span
          className="serif"
          style={{
            fontWeight: 800,
            fontSize: 13.5,
            color: '#EDE5D2',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: 136,
          }}
          title={world.title}
        >
          {world.title}
        </span>

        <span
          className="pill mono"
          style={{
            borderColor: 'rgba(212,163,89,0.42)',
            color: '#E8BE76',
            fontSize: 10.5,
            padding: '2px 7px',
          }}
        >
          <Clock size={10} />
          {world.environment.clockLabel} · {world.environment.tick}/{world.environment.maxTicks}
        </span>

        {/* Worldline quick dropdown */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
          <GitBranch size={11} color="#D4A359" />
          <select
            className="select"
            value={world.activeBranchId}
            onChange={(e) => onSwitchBranch(e.target.value)}
            style={{ width: 'auto', maxWidth: 112, padding: '3px 6px', fontSize: 10.5 }}
          >
            {world.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label} ({b.currentTick}刻)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Center: 4 Core Macro Vital Gauges + Compact Mission & Fate Badges */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        <VitalGauge label="秩序" value={world.environment.vitals.order} color="#5B9BD5" />
        <VitalGauge label="信任" value={world.environment.vitals.trust} color="#4BA39B" />
        <VitalGauge label="资源" value={world.environment.vitals.resources} color="#D4A359" />
        <VitalGauge label="恐慌" value={world.environment.vitals.panic} color="#E07A5F" invertWarn />

        {mission && (
          <span
            className="pill mono"
            title={`当前使命：${mission.title}（${mission.roleName}）· 进度 ${mission.progressPercent}%`}
            style={{
              borderColor: mission.status === 'completed' ? '#4BA39B' : 'rgba(212,163,89,0.35)',
              color: mission.status === 'completed' ? '#8EE0D8' : '#E8D8B5',
              fontSize: 10.5,
              padding: '2px 7px',
            }}
            data-testid="topbar-mission-pill"
          >
            <Target size={10} color={mission.status === 'completed' ? '#4BA39B' : '#D4A359'} />
            {mission.status === 'completed' ? '达成' : `${mission.progressPercent}%`}
          </span>
        )}

        {budget && (
          <span
            className="pill mono"
            title={
              budget.unlimitedSandbox
                ? '命运点无限沙盒模式已开启'
                : `战术命运点：${budget.points}/${budget.maxPoints}（每刻回复 +${budget.regenPerTick}）`
            }
            style={{
              borderColor: budget.unlimitedSandbox ? 'rgba(75,163,155,0.5)' : 'rgba(212,163,89,0.45)',
              color: budget.unlimitedSandbox ? '#8EE0D8' : '#F2C96B',
              fontSize: 10.5,
              padding: '2px 7px',
            }}
            data-testid="topbar-fate-pill"
          >
            <Sparkles size={10} />
            {budget.unlimitedSandbox ? '∞' : `${budget.points}/${budget.maxPoints}`}
          </span>
        )}
      </div>

      {/* Right: Mode + Playback + Ending Codex + Poster + Engine */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
        {/* Mode Switcher */}
        <div
          style={{
            display: 'flex',
            background: 'rgba(8, 11, 16, 0.72)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 7,
            padding: 2,
          }}
        >
          <button
            className={`btn btn-sm ${world.playMode === 'god' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => onChangePlayMode('god')}
            style={{ padding: '3px 7px', fontSize: 11 }}
            title="造物主模式：干预世界法则、打出命运卡牌、向角色悄悄托梦"
          >
            <Wand2 size={11} />
            造物主
          </button>
          <button
            className={`btn btn-sm ${world.playMode === 'player' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => onChangePlayMode('player')}
            style={{ padding: '3px 7px', fontSize: 11 }}
            title="潜行者模式：化身调查员搜查线索、出示铁证质询并与 NPC 对话"
          >
            <User size={11} />
            潜行者
          </button>
        </div>

        {/* Simulation Playback Controls */}
        <button
          className={`btn btn-sm ${isRunning ? 'btn-danger' : 'btn-primary'}`}
          onClick={onToggleRun}
          style={{ padding: '4px 8px', fontSize: 11 }}
        >
          {isRunning ? <Pause size={12} /> : <Play size={12} />}
          {isRunning ? '暂停' : world.status === 'completed' ? '延长' : '推演'}
        </button>

        <button
          className="btn btn-sm"
          onClick={onStepOnce}
          disabled={stepping || isRunning}
          title="手动推进 1 刻"
          style={{ padding: '4px 7px', fontSize: 11 }}
        >
          <SkipForward size={12} />
          单步
        </button>

        <select
          className="select mono"
          value={world.speedMs}
          onChange={(e) => onChangeSpeed(Number(e.target.value))}
          style={{ width: 54, padding: '4px 4px', fontSize: 11 }}
          title="推演速率"
        >
          <option value={3200}>0.7x</option>
          <option value={2200}>1.0x</option>
          <option value={1200}>2.0x</option>
          <option value={650}>3.5x</option>
        </select>

        {/* Multi-Ending Trophy Codex Button */}
        <button
          className={`btn btn-sm ${hasEnding ? 'btn-primary' : ''}`}
          onClick={onOpenEndingCodex}
          title="查看多重结局图鉴与当前结局评定"
          style={{
            padding: '4px 7px',
            fontSize: 11,
            borderColor: hasEnding ? '#F2C96B' : 'rgba(212, 163, 89, 0.42)',
          }}
          data-testid="topbar-ending-btn"
        >
          <Trophy size={12} color={hasEnding ? '#100d08' : '#E8BE76'} />
          <span>{unlockedCount > 0 ? `结局 ${unlockedCount}` : '结局'}</span>
        </button>

        {/* Viral Chronicle Newspaper Export */}
        <button
          className="btn btn-sm btn-teal"
          onClick={onOpenPoster}
          title="一键生成可分享的《时代特刊》世界线战报海报"
          style={{ padding: '4px 7px', fontSize: 11 }}
        >
          <Newspaper size={12} />
          特刊
        </button>

        {/* Story Briefing & How-To-Play Guide Button */}
        <button
          className="btn btn-sm"
          onClick={onOpenStoryBriefing}
          title="查看本剧本故事背景、可能发展走向与新手玩法指南"
          style={{ padding: '4px 7px', fontSize: 11, borderColor: 'rgba(212,163,89,0.4)' }}
          data-testid="topbar-guide-btn"
        >
          <BookOpen size={12} color="#E8BE76" />
          <span>指南</span>
        </button>

        {/* Local Model / AI Engine Settings */}
        <button
          className="btn btn-sm"
          onClick={onOpenProviderSettings}
          title={providerStatus?.effectiveEngine || '本地大模型自动探测与引擎设置'}
          style={{
            padding: '4px 7px',
            fontSize: 11,
            borderColor: 'rgba(75, 163, 155, 0.5)',
          }}
        >
          <span className="live-dot" style={{ background: '#4BA39B' }} />
          {liveLocal || acpAuth ? <Sparkles size={11} color="#4BA39B" /> : <Cpu size={11} color="#4BA39B" />}
          <span>{liveLocal ? '本地模型' : acpAuth ? 'ACP' : '引擎'}</span>
        </button>

        <button
          className="btn btn-sm btn-ghost"
          onClick={onToggleSound}
          title="切换音效"
          style={{ padding: '4px 5px' }}
        >
          {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
        </button>

        {authProtected && onLogout && (
          <button
            className="btn btn-sm btn-ghost"
            onClick={onLogout}
            title="锁定并退出当前密钥会话"
            style={{ padding: '4px 6px', color: '#E8BE76' }}
          >
            <Lock size={12} />
          </button>
        )}
      </div>
    </header>
  );
};
