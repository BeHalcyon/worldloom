import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Clock,
  Cpu,
  FileText,
  FolderOpen,
  GitBranch,
  Layers,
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
  uiMode?: 'story' | 'director';
  onToggleUiMode?: () => void;
  onBackHome: () => void;
  onToggleRun: () => void;
  onStepOnce: () => void;
  onChangeSpeed: (ms: number) => void;
  onChangePlayMode: (mode: PlayMode) => void;
  onSwitchBranch: (branchId: string) => void;
  onOpenPoster: () => void;
  onOpenExport?: () => void;
  onOpenEndingCodex: () => void;
  onOpenSaveArchive?: () => void;
  onOpenStoryBriefing: () => void;
  onOpenProviderSettings: () => void;
  onToggleSound: () => void;
}

const VitalGauge: React.FC<{
  label: string;
  value: number;
  color: string;
  invertWarn?: boolean;
  spacious?: boolean;
}> = ({ label, value, color, invertWarn, spacious }) => {
  const rounded = Math.round(value);
  const danger = invertWarn ? rounded >= 70 : rounded <= 34;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: spacious ? 4 : 3, minWidth: spacious ? 64 : 52 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          fontSize: spacious ? 11 : 10,
        }}
      >
        <span style={{ color: '#9BA6B8' }}>{label}</span>
        <span className="mono" style={{ fontWeight: 700, color: danger ? '#FF7D6B' : '#F3EBD8' }}>
          {rounded}
        </span>
      </div>
      <div
        style={{
          height: spacious ? 5 : 4,
          borderRadius: 99,
          background: 'rgba(255,255,255,0.09)',
          overflow: 'hidden',
        }}
      >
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
  uiMode = 'story',
  onToggleUiMode,
  onBackHome,
  onToggleRun,
  onStepOnce,
  onChangeSpeed,
  onChangePlayMode,
  onSwitchBranch,
  onOpenPoster,
  onOpenExport,
  onOpenEndingCodex,
  onOpenSaveArchive,
  onOpenStoryBriefing,
  onOpenProviderSettings,
  onToggleSound,
}) => {
  const isRunning = world.status === 'running';
  const liveLocal = providerStatus?.discovery?.servers.some((s) => s.reachable && s.models.length > 0);
  const acpAuth = providerStatus?.acp.authenticated;
  const mission = world.activeMission;
  const budget = world.fateBudget;
  const unlockedCount = (world.unlockedEndingIds || []).length;
  const hasEnding = Boolean(world.ending);

  // ---- STORY MODE: Minimal 52px Cinema Header (4 Spacious Visual Groups) ----
  if (uiMode === 'story') {
    const isGodView = world.playerPersona
      ? world.playerPersona.mode === 'god'
      : world.playMode === 'god';
    const activeRoleName =
      world.playerPersona?.roleName || (world.playMode === 'player' ? world.player.name : '幕后导演');
    const actProgress = Math.max(
      0,
      Math.min(100, Math.round((world.environment.tick / Math.max(1, world.environment.maxTicks)) * 100))
    );

    return (
      <header
        className="top-bar"
        data-testid="story-top-bar"
        style={{
          height: 52,
          minHeight: 52,
          padding: '0 18px',
          gap: 14,
          overflow: 'hidden',
          background: 'rgba(12, 16, 24, 0.95)',
        }}
      >
        {/* 1. Left: Back to Lobby + Story Title + Act Progress Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flexShrink: 1 }}>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onBackHome}
            title="返回剧目大厅"
            data-testid="topbar-back-home-btn"
            style={{ flexShrink: 0, padding: '5px 8px', fontSize: 12, color: '#C2CCDC' }}
          >
            <ArrowLeft size={14} />
            大厅
          </button>

          <div
            style={{
              width: 1,
              height: 18,
              background: 'rgba(232, 223, 200, 0.14)',
              flexShrink: 0,
            }}
          />

          <span
            className="serif"
            style={{
              fontWeight: 900,
              fontSize: 14.5,
              color: '#F8F1E1',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: 190,
            }}
            title={world.title}
          >
            {world.title}
          </span>

          <div
            className="pill mono"
            style={{
              borderColor: 'rgba(212, 163, 89, 0.42)',
              background: 'rgba(212, 163, 89, 0.08)',
              color: '#E8BE76',
              fontSize: 11,
              padding: '4px 9px',
              gap: 7,
            }}
          >
            <span>
              第 {world.environment.tick}/{world.environment.maxTicks} 幕
            </span>
            <span
              style={{
                width: 36,
                height: 4,
                borderRadius: 99,
                background: 'rgba(255, 255, 255, 0.12)',
                overflow: 'hidden',
                display: 'inline-block',
              }}
            >
              <span
                style={{
                  display: 'block',
                  width: `${actProgress}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #D4A359, #F0CB85)',
                  transition: 'width 0.35s ease',
                }}
              />
            </span>
          </div>
        </div>

        {/* 2. Center-Left: Clickable Active Role Pill */}
        <button
          type="button"
          className="btn btn-sm"
          onClick={onOpenStoryBriefing}
          data-testid="topbar-role-pill"
          title="点击切换扮演身份或查看剧目简介"
          style={{
            gap: 6,
            padding: '5px 11px',
            borderRadius: 99,
            borderColor: 'rgba(212, 163, 89, 0.44)',
            color: '#F5ECDA',
            fontSize: 11.8,
            flexShrink: 0,
          }}
        >
          {isGodView ? <Wand2 size={13} color="#E8BE76" /> : <User size={13} color="#E8BE76" />}
          <span style={{ color: '#B4BFCE' }}>扮演：</span>
          <strong style={{ color: '#FAF3E3', fontWeight: 700 }}>{activeRoleName}</strong>
          <span
            style={{
              fontSize: 10,
              color: '#E8BE76',
              paddingLeft: 4,
              borderLeft: '1px solid rgba(232, 190, 118, 0.3)',
            }}
          >
            换角
          </span>
        </button>

        {/* 3. Center-Right: ONLY 3 Super-Readable Mini Gauges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 13, flexShrink: 0 }}>
          <VitalGauge label="信任" value={world.environment.vitals.trust} color="#4BA39B" spacious />
          <VitalGauge label="秩序" value={world.environment.vitals.order} color="#5B9BD5" spacious />
          <VitalGauge label="危机" value={world.environment.vitals.panic} color="#E07A5F" invertWarn spacious />
        </div>

        {/* 4. Right: Archive + Review + Chronicle Poster + Pro Sandbox Toggle + Engine + Sound */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {onOpenSaveArchive && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenSaveArchive}
              data-testid="topbar-archive-btn"
              title="查看历史推演存档、切局或删除"
              style={{
                padding: '5px 9px',
                fontSize: 11.3,
                borderColor: 'rgba(232, 223, 200, 0.22)',
                color: '#EFE6D2',
              }}
            >
              <FolderOpen size={12} color="#E8BE76" />
              存档
            </button>
          )}

          <button
            type="button"
            className={`btn btn-sm ${hasEnding ? 'btn-primary' : ''}`}
            onClick={onOpenEndingCodex}
            data-testid="topbar-review-btn"
            title="打开走势曲线、本局操盘复盘与多重结局图鉴"
            style={{
              padding: '5px 9px',
              fontSize: 11.3,
              borderColor: hasEnding ? '#F2C96B' : 'rgba(212, 163, 89, 0.42)',
            }}
          >
            <BarChart3 size={12} color={hasEnding ? '#100d08' : '#E8BE76'} />
            复盘
          </button>

          <button
            type="button"
            className="btn btn-sm btn-teal"
            onClick={onOpenPoster}
            data-testid="topbar-poster-btn"
            title="一键生成电影级分享海报"
            style={{ padding: '5px 9px', fontSize: 11.3 }}
          >
            <Newspaper size={12} />
            特刊
          </button>

          {onOpenExport && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenExport}
              data-testid="topbar-export-btn"
              title="一键导出推演记录为「小说章节」或「局势分析简报」Markdown"
              style={{
                padding: '5px 9px',
                fontSize: 11.3,
                borderColor: 'rgba(139, 127, 214, 0.48)',
                color: '#E0D9FF',
              }}
            >
              <FileText size={12} color="#B8A9FF" />
              导出
            </button>
          )}

          {onToggleUiMode && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onToggleUiMode}
              data-testid="toggle-ui-mode-btn"
              title="切换到完整导演台、关系图谱与世界线对照视图"
              style={{
                padding: '5px 9px',
                fontSize: 11.3,
                borderColor: 'rgba(232, 223, 200, 0.2)',
                color: '#E5DCCB',
              }}
            >
              <Layers size={12} color="#D4A359" />
              专业沙盘
            </button>
          )}

          <button
            type="button"
            className="btn btn-sm"
            onClick={onOpenProviderSettings}
            data-testid="topbar-engine-btn"
            title={providerStatus?.effectiveEngine || '本地大模型自动探测与引擎设置'}
            style={{
              padding: '5px 9px',
              fontSize: 11.3,
              borderColor: 'rgba(75, 163, 155, 0.48)',
            }}
          >
            <span className="live-dot" style={{ background: '#4BA39B' }} />
            {liveLocal || acpAuth ? <Sparkles size={12} color="#4BA39B" /> : <Cpu size={12} color="#4BA39B" />}
            <span>{liveLocal ? '本地模型' : acpAuth ? 'ACP' : '引擎'}</span>
          </button>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onToggleSound}
            title="切换音效"
            style={{ padding: '5px 6px' }}
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        </div>
      </header>
    );
  }

  // ---- DIRECTOR MODE: Full Rich Telemetry & Sandbox Control Bar ----
  return (
    <header className="top-bar" style={{ gap: 8, padding: '0 12px', overflow: 'hidden' }}>
      {/* Left: Brand + World Title + Clock + Branch Selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexShrink: 1 }}>
        <button
          type="button"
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
            maxWidth: 120,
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
            style={{ width: 'auto', maxWidth: 106, padding: '3px 6px', fontSize: 10.5 }}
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
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexShrink: 0 }}>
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

      {/* Right: Return to Story Mode + Mode + Playback + Ending Codex + Poster + Engine */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
        {onToggleUiMode && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={onToggleUiMode}
            data-testid="toggle-ui-mode-btn"
            title="返回简洁沉浸追剧视图"
            style={{
              padding: '4px 8px',
              fontSize: 11,
              borderColor: 'rgba(232, 190, 118, 0.55)',
              background: 'rgba(212, 163, 89, 0.14)',
              color: '#F5D692',
              fontWeight: 700,
            }}
          >
            <Sparkles size={11} color="#E8BE76" />
            返回沉浸剧情
          </button>
        )}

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
            type="button"
            className={`btn btn-sm ${world.playMode === 'god' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => onChangePlayMode('god')}
            style={{ padding: '3px 6px', fontSize: 11 }}
            title="造物主模式：干预世界法则、打出命运卡牌、向角色悄悄托梦"
          >
            <Wand2 size={11} />
            造物主
          </button>
          <button
            type="button"
            className={`btn btn-sm ${world.playMode === 'player' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => onChangePlayMode('player')}
            style={{ padding: '3px 6px', fontSize: 11 }}
            title="潜行者模式：化身调查员搜查线索、出示铁证质询并与 NPC 对话"
          >
            <User size={11} />
            潜行者
          </button>
        </div>

        {/* Simulation Playback Controls */}
        <button
          type="button"
          className={`btn btn-sm ${isRunning ? 'btn-danger' : 'btn-primary'}`}
          onClick={onToggleRun}
          style={{ padding: '4px 7px', fontSize: 11 }}
        >
          {isRunning ? <Pause size={12} /> : <Play size={12} />}
          {isRunning ? '暂停' : world.status === 'completed' ? '延长' : '推演'}
        </button>

        <button
          type="button"
          className="btn btn-sm"
          onClick={onStepOnce}
          disabled={stepping || isRunning}
          title="手动推进 1 刻"
          style={{ padding: '4px 6px', fontSize: 11 }}
        >
          <SkipForward size={12} />
          单步
        </button>

        <select
          className="select mono"
          value={world.speedMs}
          onChange={(e) => onChangeSpeed(Number(e.target.value))}
          style={{ width: 52, padding: '4px 4px', fontSize: 11 }}
          title="推演速率"
        >
          <option value={3200}>0.7x</option>
          <option value={2200}>1.0x</option>
          <option value={1200}>2.0x</option>
          <option value={650}>3.5x</option>
        </select>

        {/* Multi-Ending Trophy Codex & Review Button */}
        {onOpenSaveArchive && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={onOpenSaveArchive}
            title="打开历史存档列表"
            style={{ padding: '4px 6px', fontSize: 11 }}
            data-testid="topbar-archive-btn"
          >
            <FolderOpen size={12} color="#E8BE76" />
            <span>存档</span>
          </button>
        )}

        <button
          type="button"
          className={`btn btn-sm ${hasEnding ? 'btn-primary' : ''}`}
          onClick={onOpenEndingCodex}
          title="查看局势复盘、多重结局图鉴与当前结局评定"
          style={{
            padding: '4px 6px',
            fontSize: 11,
            borderColor: hasEnding ? '#F2C96B' : 'rgba(212, 163, 89, 0.42)',
          }}
          data-testid="topbar-ending-btn"
        >
          <Trophy size={12} color={hasEnding ? '#100d08' : '#E8BE76'} />
          <span>{unlockedCount > 0 ? `复盘 ${unlockedCount}` : '复盘'}</span>
        </button>

        {/* Viral Chronicle Newspaper Export */}
        <button
          type="button"
          className="btn btn-sm btn-teal"
          onClick={onOpenPoster}
          title="一键生成可分享的《时代特刊》世界线战报海报"
          style={{ padding: '4px 6px', fontSize: 11 }}
        >
          <Newspaper size={12} />
          特刊
        </button>

        {onOpenExport && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={onOpenExport}
            data-testid="topbar-export-btn"
            title="一键导出为小说章节 / 局势分析简报 (.md)"
            style={{
              padding: '4px 6px',
              fontSize: 11,
              borderColor: 'rgba(139, 127, 214, 0.48)',
              color: '#E0D9FF',
            }}
          >
            <FileText size={12} color="#B8A9FF" />
            导出
          </button>
        )}

        {/* Story Briefing / Role Switch Button */}
        <button
          type="button"
          className="btn btn-sm"
          onClick={onOpenStoryBriefing}
          title="切换扮演身份或查看剧本简介"
          style={{ padding: '4px 6px', fontSize: 11, borderColor: 'rgba(212,163,89,0.4)' }}
          data-testid="topbar-guide-btn"
        >
          <BookOpen size={12} color="#E8BE76" />
          <span>选角</span>
        </button>

        {/* Local Model / AI Engine Settings */}
        <button
          type="button"
          className="btn btn-sm"
          onClick={onOpenProviderSettings}
          data-testid="topbar-engine-btn"
          title={providerStatus?.effectiveEngine || '本地大模型自动探测与引擎设置'}
          style={{
            padding: '4px 6px',
            fontSize: 11,
            borderColor: 'rgba(75, 163, 155, 0.5)',
          }}
        >
          <span className="live-dot" style={{ background: '#4BA39B' }} />
          {liveLocal || acpAuth ? <Sparkles size={11} color="#4BA39B" /> : <Cpu size={11} color="#4BA39B" />}
          <span>{liveLocal ? '本地模型' : acpAuth ? 'ACP' : '引擎'}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={onToggleSound}
          title="切换音效"
          style={{ padding: '4px 5px' }}
        >
          {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
        </button>
      </div>
    </header>
  );
};
