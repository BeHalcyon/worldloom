import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Clock,
  Cpu,
  Eye,
  EyeOff,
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
  Users,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  isFogOfWarActive,
  type PlayMode,
  type ProviderStatusResponse,
  type WorldState,
} from '@worldloom/shared';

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
  onToggleFog?: () => void;
  onOpenFogReveal?: () => void;
  onOpenMonteCarlo?: () => void;
  onOpenHotSeat?: () => void;
}

const VitalGauge: React.FC<{
  label: string;
  value: number;
  color: string;
  invertWarn?: boolean;
  spacious?: boolean;
  compact?: boolean;
}> = ({ label, value, color, invertWarn, spacious, compact }) => {
  const rounded = Math.round(value);
  const danger = invertWarn ? rounded >= 70 : rounded <= 34;
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: spacious ? 3.5 : 2.5,
        minWidth: compact ? 42 : spacious ? 50 : 48,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          fontSize: compact ? 9.5 : spacious ? 10.5 : 10,
        }}
      >
        <span style={{ color: '#9BA6B8' }}>{label}</span>
        <span className="mono" style={{ fontWeight: 700, color: danger ? '#FF7D6B' : '#F3EBD8' }}>
          {rounded}
        </span>
      </div>
      <div
        style={{
          height: spacious ? 4.5 : 4,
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
  onToggleFog,
  onOpenFogReveal,
  onOpenMonteCarlo,
  onOpenHotSeat,
}) => {
  const isRunning = world.status === 'running';
  const liveLocal = providerStatus?.discovery?.servers.some((s) => s.reachable && s.models.length > 0);
  const acpAuth = providerStatus?.acp.authenticated;
  const mission = world.activeMission;
  const budget = world.fateBudget;
  const unlockedCount = (world.unlockedEndingIds || []).length;
  const hasEnding = Boolean(world.ending);

  // V4 Breakthrough states (Fog of War, Monte Carlo, Hot-Seat)
  const fogEnabled = Boolean(world.fogOfWarEnabled);
  const fogRevealed = Boolean(world.fogRevealed);
  const fogActive = isFogOfWarActive(world);
  const hotSeatCount = world.hotSeatPlayers?.length ?? 0;
  const isHotSeatActive = hotSeatCount >= 2;
  const currentSeatNumber = Math.min(hotSeatCount, Math.max(1, (world.activeSeatIndex ?? 0) + 1));

  const handleFogButtonClick = () => {
    if (fogRevealed) {
      onOpenFogReveal?.();
    } else {
      onToggleFog?.();
    }
  };

  // ---- STORY MODE: Minimal 52px Cinema Header (Spacious, Zero Horizontal Overflow @ 1440x900) ----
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
          padding: '0 12px',
          gap: 9,
          overflow: 'hidden',
          background: 'rgba(12, 16, 24, 0.95)',
        }}
      >
        {/* 1. Left: Back to Lobby + Story Title + Act Progress Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flexShrink: 1 }}>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onBackHome}
            title="返回剧目大厅"
            data-testid="topbar-back-home-btn"
            style={{ flexShrink: 0, padding: '4px 7px', fontSize: 11.5, color: '#C2CCDC' }}
          >
            <ArrowLeft size={13} />
            大厅
          </button>

          <div
            style={{
              width: 1,
              height: 16,
              background: 'rgba(232, 223, 200, 0.14)',
              flexShrink: 0,
            }}
          />

          <span
            className="serif"
            style={{
              fontWeight: 900,
              fontSize: 13.8,
              color: '#F8F1E1',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: 144,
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
              fontSize: 10.6,
              padding: '3px 7px',
              gap: 6,
            }}
          >
            <span>
              第 {world.environment.tick}/{world.environment.maxTicks} 幕
            </span>
            <span
              style={{
                width: 26,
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
            gap: 5,
            padding: '4px 9px',
            borderRadius: 99,
            borderColor: 'rgba(212, 163, 89, 0.44)',
            color: '#F5ECDA',
            fontSize: 11.2,
            flexShrink: 0,
          }}
        >
          {isGodView ? <Wand2 size={12} color="#E8BE76" /> : <User size={12} color="#E8BE76" />}
          <span style={{ color: '#B4BFCE' }}>扮演：</span>
          <strong
            style={{
              color: '#FAF3E3',
              fontWeight: 700,
              maxWidth: 78,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {activeRoleName}
          </strong>
          <span
            style={{
              fontSize: 9.8,
              color: '#E8BE76',
              paddingLeft: 4,
              borderLeft: '1px solid rgba(232, 190, 118, 0.3)',
            }}
          >
            换角
          </span>
        </button>

        {/* 3. Center-Right: ONLY 3 Super-Readable Mini Gauges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexShrink: 0 }}>
          <VitalGauge label="信任" value={world.environment.vitals.trust} color="#4BA39B" spacious />
          <VitalGauge label="秩序" value={world.environment.vitals.order} color="#5B9BD5" spacious />
          <VitalGauge label="危机" value={world.environment.vitals.panic} color="#E07A5F" invertWarn spacious />
        </div>

        {/* 4. Right: V4 Warroom Triggers + Archive + Review + Poster + Export + Director + Engine + Sound */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4.5, flexShrink: 0 }}>
          {/* V4 #1 Fog of War Toggle / Rashomon Reveal Pill */}
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleFogButtonClick}
            data-testid="topbar-fog-btn"
            aria-pressed={fogEnabled && !fogRevealed}
            title={
              fogRevealed
                ? '战争迷雾已揭开：点击打开幕后罗生门真相回放'
                : fogActive || fogEnabled
                  ? '迷雾模式已开启：遮蔽远地动态与NPC真实内心（再次点击关闭）'
                  : '开启战争迷雾模式：隐藏远地角色与真实心声，终局可一键揭雾回放'
            }
            style={{
              padding: '4px 7px',
              fontSize: 10.8,
              borderRadius: 99,
              borderColor: fogRevealed
                ? 'rgba(232, 190, 118, 0.62)'
                : fogActive || fogEnabled
                  ? 'rgba(167, 148, 252, 0.78)'
                  : 'rgba(139, 127, 214, 0.3)',
              background: fogRevealed
                ? 'rgba(139, 127, 214, 0.22)'
                : fogActive || fogEnabled
                  ? 'rgba(139, 127, 214, 0.26)'
                  : 'rgba(23, 30, 43, 0.8)',
              color: fogRevealed ? '#F6E0A8' : fogActive || fogEnabled ? '#ECE6FF' : '#B8C1D6',
              boxShadow: fogActive || fogEnabled ? '0 0 10px rgba(139, 127, 214, 0.3)' : undefined,
              gap: 4,
            }}
          >
            {fogRevealed ? (
              <Eye size={11.5} color="#F2CE82" />
            ) : fogActive || fogEnabled ? (
              <EyeOff size={11.5} color="#C7B8FF" />
            ) : (
              <EyeOff size={11.5} color="#8E9AB4" />
            )}
            <span>{fogRevealed ? '揭雾' : fogActive || fogEnabled ? '迷雾开' : '迷雾'}</span>
          </button>

          {/* V4 #3 Monte Carlo Stress Test Button */}
          <button
            type="button"
            className="btn btn-sm"
            onClick={onOpenMonteCarlo}
            data-testid="topbar-montecarlo-btn"
            title="启动 20 路蒙特卡洛压力测试（Pre-Mortem）：预测崩盘率并钻入最惨世界线救火"
            style={{
              padding: '4px 7px',
              fontSize: 10.8,
              borderColor: 'rgba(232, 146, 79, 0.48)',
              background: 'rgba(224, 122, 71, 0.12)',
              color: '#FAD3A8',
              gap: 3.5,
            }}
          >
            <Zap size={11.5} color="#F2B463" />
            <span>压测</span>
          </button>

          {/* V4 #5 Hot-Seat Multi-Human / Multi-POV Button */}
          <button
            type="button"
            className="btn btn-sm"
            onClick={onOpenHotSeat}
            data-testid="topbar-hotseat-btn"
            title={
              isHotSeatActive
                ? `多人同屏混战进行中（当前席位 ${currentSeatNumber}/${hotSeatCount}）· 点击配置席位或查看换魂轨迹`
                : '配置多人同屏混战（Hot-Seat × AI）或查看多视角换魂轨迹'
            }
            style={{
              padding: '4px 7px',
              fontSize: 10.8,
              borderColor: isHotSeatActive
                ? 'rgba(75, 163, 155, 0.7)'
                : 'rgba(232, 223, 200, 0.22)',
              background: isHotSeatActive ? 'rgba(75, 163, 155, 0.22)' : undefined,
              color: isHotSeatActive ? '#9BECE4' : '#E7DEC9',
              gap: 3.5,
            }}
          >
            <Users size={11.5} color={isHotSeatActive ? '#7DE4D9' : '#D4A359'} />
            <span className={isHotSeatActive ? 'mono' : undefined}>
              {isHotSeatActive ? `席位 ${currentSeatNumber}/${hotSeatCount}` : '多人'}
            </span>
          </button>

          <div
            style={{
              width: 1,
              height: 16,
              background: 'rgba(232, 223, 200, 0.14)',
              flexShrink: 0,
            }}
          />

          {onOpenSaveArchive && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenSaveArchive}
              data-testid="topbar-archive-btn"
              title="查看历史推演存档、切局或删除"
              style={{
                padding: '4px 7px',
                fontSize: 10.8,
                borderColor: 'rgba(232, 223, 200, 0.22)',
                color: '#EFE6D2',
                gap: 4,
              }}
            >
              <FolderOpen size={11.5} color="#E8BE76" />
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
              padding: '4px 7px',
              fontSize: 10.8,
              borderColor: hasEnding ? '#F2C96B' : 'rgba(212, 163, 89, 0.42)',
              gap: 4,
            }}
          >
            <BarChart3 size={11.5} color={hasEnding ? '#100d08' : '#E8BE76'} />
            复盘
          </button>

          <button
            type="button"
            className="btn btn-sm btn-teal"
            onClick={onOpenPoster}
            data-testid="topbar-poster-btn"
            title="一键生成电影级分享海报"
            style={{ padding: '4px 7px', fontSize: 10.8, gap: 4 }}
          >
            <Newspaper size={11.5} />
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
                padding: '4px 7px',
                fontSize: 10.8,
                borderColor: 'rgba(139, 127, 214, 0.48)',
                color: '#E0D9FF',
                gap: 4,
              }}
            >
              <FileText size={11.5} color="#B8A9FF" />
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
                padding: '4px 7px',
                fontSize: 10.8,
                borderColor: 'rgba(232, 223, 200, 0.2)',
                color: '#E5DCCB',
                gap: 4,
              }}
            >
              <Layers size={11.5} color="#D4A359" />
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
              padding: '4px 7px',
              fontSize: 10.8,
              borderColor: 'rgba(75, 163, 155, 0.48)',
              gap: 4,
            }}
          >
            <span className="live-dot" style={{ background: '#4BA39B' }} />
            {liveLocal || acpAuth ? <Sparkles size={11} color="#4BA39B" /> : <Cpu size={11} color="#4BA39B" />}
            <span>{liveLocal ? '本地' : acpAuth ? 'ACP' : '引擎'}</span>
          </button>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onToggleSound}
            title="切换音效"
            style={{ padding: '4px 5px' }}
          >
            {soundEnabled ? <Volume2 size={13.5} /> : <VolumeX size={13.5} />}
          </button>
        </div>
      </header>
    );
  }

  // ---- DIRECTOR MODE: Full Rich Telemetry & Sandbox Control Bar (Zero Overflow @ 1440x900) ----
  return (
    <header className="top-bar" style={{ gap: 6, padding: '0 10px', overflow: 'hidden' }}>
      {/* Left: Brand + World Title + Clock + Branch Selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, flexShrink: 1 }}>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={onBackHome}
          title="返回场景大厅"
          style={{ flexShrink: 0, padding: '4px 5px' }}
        >
          <ArrowLeft size={13.5} />
        </button>

        <span
          className="serif"
          style={{
            fontWeight: 800,
            fontSize: 13,
            color: '#EDE5D2',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: 96,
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
            fontSize: 10,
            padding: '2px 6px',
          }}
        >
          <Clock size={10} />
          {world.environment.tick}/{world.environment.maxTicks}幕
        </span>

        {/* Worldline quick dropdown */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
          <GitBranch size={11} color="#D4A359" />
          <select
            className="select"
            value={world.activeBranchId}
            onChange={(e) => onSwitchBranch(e.target.value)}
            style={{ width: 'auto', maxWidth: 88, padding: '2.5px 5px', fontSize: 10 }}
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
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <VitalGauge label="秩序" value={world.environment.vitals.order} color="#5B9BD5" compact />
        <VitalGauge label="信任" value={world.environment.vitals.trust} color="#4BA39B" compact />
        <VitalGauge label="资源" value={world.environment.vitals.resources} color="#D4A359" compact />
        <VitalGauge label="恐慌" value={world.environment.vitals.panic} color="#E07A5F" invertWarn compact />

        {mission && (
          <span
            className="pill mono"
            title={`当前使命：${mission.title}（${mission.roleName}）· 进度 ${mission.progressPercent}%`}
            style={{
              borderColor: mission.status === 'completed' ? '#4BA39B' : 'rgba(212,163,89,0.35)',
              color: mission.status === 'completed' ? '#8EE0D8' : '#E8D8B5',
              fontSize: 10,
              padding: '2px 5px',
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
              fontSize: 10,
              padding: '2px 5px',
            }}
            data-testid="topbar-fate-pill"
          >
            <Sparkles size={10} />
            {budget.unlimitedSandbox ? '∞' : `${budget.points}/${budget.maxPoints}`}
          </span>
        )}
      </div>

      {/* Right: Return to Story Mode + Mode + Playback + V4 Tools + Archive/Codex/Poster/Export + Engine */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 3.5, flexShrink: 0 }}>
        {onToggleUiMode && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={onToggleUiMode}
            data-testid="toggle-ui-mode-btn"
            title="返回简洁沉浸追剧视图"
            style={{
              padding: '3.5px 6px',
              fontSize: 10.4,
              borderColor: 'rgba(232, 190, 118, 0.55)',
              background: 'rgba(212, 163, 89, 0.14)',
              color: '#F5D692',
              fontWeight: 700,
              gap: 3,
            }}
          >
            <Sparkles size={10.5} color="#E8BE76" />
            沉浸剧情
          </button>
        )}

        {/* Mode Switcher */}
        <div
          style={{
            display: 'flex',
            background: 'rgba(8, 11, 16, 0.72)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 6,
            padding: 1.5,
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${world.playMode === 'god' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => onChangePlayMode('god')}
            style={{ padding: '2.5px 5px', fontSize: 10.4, gap: 2.5 }}
            title="造物主模式：干预世界法则、打出命运卡牌、向角色悄悄托梦"
          >
            <Wand2 size={10.5} />
            造物主
          </button>
          <button
            type="button"
            className={`btn btn-sm ${world.playMode === 'player' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => onChangePlayMode('player')}
            style={{ padding: '2.5px 5px', fontSize: 10.4, gap: 2.5 }}
            title="潜行者模式：化身调查员搜查线索、出示铁证质询并与 NPC 对话"
          >
            <User size={10.5} />
            潜行者
          </button>
        </div>

        {/* Simulation Playback Controls */}
        <button
          type="button"
          className={`btn btn-sm ${isRunning ? 'btn-danger' : 'btn-primary'}`}
          onClick={onToggleRun}
          style={{ padding: '3.5px 6px', fontSize: 10.4, gap: 3 }}
        >
          {isRunning ? <Pause size={11} /> : <Play size={11} />}
          {isRunning ? '暂停' : world.status === 'completed' ? '延长' : '推演'}
        </button>

        <button
          type="button"
          className="btn btn-sm"
          onClick={onStepOnce}
          disabled={stepping || isRunning}
          title="手动推进 1 刻"
          style={{ padding: '3.5px 5px', fontSize: 10.4, gap: 2.5 }}
        >
          <SkipForward size={11} />
          单步
        </button>

        <select
          className="select mono"
          value={world.speedMs}
          onChange={(e) => onChangeSpeed(Number(e.target.value))}
          style={{ width: 46, padding: '3px 3px', fontSize: 10.2 }}
          title="推演速率"
        >
          <option value={3200}>0.7x</option>
          <option value={2200}>1.0x</option>
          <option value={1200}>2.0x</option>
          <option value={650}>3.5x</option>
        </select>

        {/* V4 #1 Fog of War Toggle / Rashomon Reveal */}
        <button
          type="button"
          className="btn btn-sm"
          onClick={handleFogButtonClick}
          data-testid="topbar-fog-btn"
          aria-pressed={fogEnabled && !fogRevealed}
          title={
            fogRevealed
              ? '战争迷雾已揭开：点击打开罗生门幕后真相回放'
              : fogActive || fogEnabled
                ? '战争迷雾已开启（点击关闭）'
                : '开启战争迷雾模式'
          }
          style={{
            padding: '3.5px 5.5px',
            fontSize: 10.4,
            borderRadius: 99,
            borderColor: fogRevealed
              ? 'rgba(232, 190, 118, 0.6)'
              : fogActive || fogEnabled
                ? 'rgba(167, 148, 252, 0.78)'
                : 'rgba(139, 127, 214, 0.3)',
            background: fogRevealed || fogActive || fogEnabled ? 'rgba(139, 127, 214, 0.24)' : undefined,
            color: fogRevealed ? '#F6E0A8' : fogActive || fogEnabled ? '#ECE6FF' : '#B8C1D6',
            gap: 3,
          }}
        >
          {fogRevealed ? <Eye size={11} color="#F2CE82" /> : <EyeOff size={11} color="#C7B8FF" />}
          <span>{fogRevealed ? '揭雾' : '迷雾'}</span>
        </button>

        {/* V4 #3 Monte Carlo Stress Test */}
        <button
          type="button"
          className="btn btn-sm"
          onClick={onOpenMonteCarlo}
          data-testid="topbar-montecarlo-btn"
          title="20 路蒙特卡洛压力测试"
          style={{
            padding: '3.5px 5.5px',
            fontSize: 10.4,
            borderColor: 'rgba(232, 146, 79, 0.48)',
            background: 'rgba(224, 122, 71, 0.12)',
            color: '#FAD3A8',
            gap: 2.5,
          }}
        >
          <Zap size={11} color="#F2B463" />
          <span>压测</span>
        </button>

        {/* V4 #5 Hot-Seat Multi-Human */}
        <button
          type="button"
          className="btn btn-sm"
          onClick={onOpenHotSeat}
          data-testid="topbar-hotseat-btn"
          title="多人同屏混战 / 多视角换魂配置"
          style={{
            padding: '3.5px 5.5px',
            fontSize: 10.4,
            borderColor: isHotSeatActive ? 'rgba(75, 163, 155, 0.7)' : 'rgba(232, 223, 200, 0.2)',
            background: isHotSeatActive ? 'rgba(75, 163, 155, 0.22)' : undefined,
            color: isHotSeatActive ? '#9BECE4' : '#E7DEC9',
            gap: 2.5,
          }}
        >
          <Users size={11} color={isHotSeatActive ? '#7DE4D9' : '#D4A359'} />
          <span className={isHotSeatActive ? 'mono' : undefined}>
            {isHotSeatActive ? `席位 ${currentSeatNumber}/${hotSeatCount}` : '多人'}
          </span>
        </button>

        {/* Multi-Ending Trophy Codex & Review Button */}
        {onOpenSaveArchive && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={onOpenSaveArchive}
            title="打开历史存档列表"
            style={{ padding: '3.5px 5px', fontSize: 10.4, gap: 2.5 }}
            data-testid="topbar-archive-btn"
          >
            <FolderOpen size={11} color="#E8BE76" />
            <span>存档</span>
          </button>
        )}

        <button
          type="button"
          className={`btn btn-sm ${hasEnding ? 'btn-primary' : ''}`}
          onClick={onOpenEndingCodex}
          title="查看局势复盘、多重结局图鉴与当前结局评定"
          style={{
            padding: '3.5px 5px',
            fontSize: 10.4,
            gap: 2.5,
            borderColor: hasEnding ? '#F2C96B' : 'rgba(212, 163, 89, 0.42)',
          }}
          data-testid="topbar-ending-btn"
        >
          <Trophy size={11} color={hasEnding ? '#100d08' : '#E8BE76'} />
          <span>{unlockedCount > 0 ? `复盘 ${unlockedCount}` : '复盘'}</span>
        </button>

        {/* Viral Chronicle Newspaper Export */}
        <button
          type="button"
          className="btn btn-sm btn-teal"
          onClick={onOpenPoster}
          title="一键生成可分享的《时代特刊》世界线战报海报"
          style={{ padding: '3.5px 5px', fontSize: 10.4, gap: 2.5 }}
        >
          <Newspaper size={11} />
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
              padding: '3.5px 5px',
              fontSize: 10.4,
              gap: 2.5,
              borderColor: 'rgba(139, 127, 214, 0.48)',
              color: '#E0D9FF',
            }}
          >
            <FileText size={11} color="#B8A9FF" />
            导出
          </button>
        )}

        {/* Story Briefing / Role Switch Button */}
        <button
          type="button"
          className="btn btn-sm"
          onClick={onOpenStoryBriefing}
          title="切换扮演身份或查看剧本简介"
          style={{ padding: '3.5px 5px', fontSize: 10.4, gap: 2.5, borderColor: 'rgba(212,163,89,0.4)' }}
          data-testid="topbar-guide-btn"
        >
          <BookOpen size={11} color="#E8BE76" />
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
            padding: '3.5px 5px',
            fontSize: 10.4,
            gap: 2.5,
            borderColor: 'rgba(75, 163, 155, 0.5)',
          }}
        >
          <span className="live-dot" style={{ background: '#4BA39B' }} />
          {liveLocal || acpAuth ? <Sparkles size={10.5} color="#4BA39B" /> : <Cpu size={10.5} color="#4BA39B" />}
          <span>{liveLocal ? '本地' : acpAuth ? 'ACP' : '引擎'}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={onToggleSound}
          title="切换音效"
          style={{ padding: '3.5px 4px' }}
        >
          {soundEnabled ? <Volume2 size={12.5} /> : <VolumeX size={12.5} />}
        </button>
      </div>
    </header>
  );
};
