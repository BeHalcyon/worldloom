import React, { useState } from 'react';
import {
  ArrowRight,
  Compass,
  GitBranch,
  Play,
  Sparkles,
  User,
  Wand2,
  X,
} from 'lucide-react';
import type { PlayMode, WorldState } from '@worldloom/shared';
import { getScenarioGuide } from '../data/scenarioGuides.js';
import { CharacterPortrait } from './CharacterPortrait.js';

interface Props {
  world: WorldState;
  isFirstEntry?: boolean;
  onStartWithMode: (mode: PlayMode, runFirstTick: boolean) => void;
  onClose: () => void;
}

export const StoryBriefingModal: React.FC<Props> = ({
  world,
  isFirstEntry = false,
  onStartWithMode,
  onClose,
}) => {
  const [chosenMode, setChosenMode] = useState<PlayMode>(world.playMode === 'player' ? 'player' : 'god');
  const guide = getScenarioGuide(world.scenarioId, world.title);
  const castSpotlight = world.npcs.slice(0, 6);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 'min(860px, 95vw)', maxHeight: '90vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header" style={{ padding: '14px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Compass size={19} color="#E8BE76" />
            <div>
              <div className="serif" style={{ fontSize: 18, fontWeight: 900, color: '#F6EBD6' }}>
                《{world.title}》· 序幕故事与 30 秒上手指引
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA4B5' }}>
                先看懂发生了什么、会走向哪些未来，再选一个身份下场改写结局
              </div>
            </div>
          </div>
          <button className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '16px 20px' }}>
          {/* 1. Story Hook + Cast Strip */}
          <div
            className="section-card"
            style={{
              borderColor: 'rgba(212, 163, 89, 0.4)',
              background: 'linear-gradient(135deg, rgba(212,163,89,0.1), rgba(16,22,32,0.86))',
            }}
          >
            <div className="section-title" style={{ marginBottom: 6 }}>
              <span>一、这个剧本讲什么故事？</span>
              <span className="mono">{world.npcs.length} 位立体角色 · {world.zones.length} 处地标</span>
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#F5ECDA', lineHeight: 1.55, marginBottom: 6 }}>
              {guide.hookOneLiner}
            </div>
            <div style={{ fontSize: 12, color: '#B5C0D2', lineHeight: 1.58, marginBottom: 10 }}>
              <strong style={{ color: '#E8BE76' }}>局中暗战：</strong>
              {guide.conflictParties}
            </div>

            {/* Key Cast Portraits */}
            <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingTop: 4 }}>
              {castSpotlight.map((npc) => {
                const fac = world.factions.find((f) => f.id === npc.factionId);
                return (
                  <div
                    key={npc.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '5px 8px',
                      borderRadius: 8,
                      background: 'rgba(10, 14, 20, 0.65)',
                      border: '1px solid var(--border-subtle)',
                      flexShrink: 0,
                    }}
                  >
                    <CharacterPortrait
                      npc={npc}
                      theme={world.theme}
                      factionColor={fac?.color}
                      size="xs"
                      shape="circle"
                      showMoodBadge={false}
                    />
                    <div>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#EDE5D2' }}>{npc.name}</div>
                      <div style={{ fontSize: 10, color: '#8F9BB0' }}>{npc.role.slice(0, 8)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Three Possible Story Trajectories */}
          <div>
            <div className="section-title" style={{ marginBottom: 7 }}>
              <span>二、局势会怎么发展？（你的选择将把故事推向截然不同的结局）</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              {guide.trajectories.map((tr) => (
                <div
                  key={tr.title}
                  style={{
                    background: 'rgba(15, 20, 30, 0.85)',
                    border: `1px solid ${tr.color}44`,
                    borderTop: `3px solid ${tr.color}`,
                    borderRadius: 10,
                    padding: '10px 11px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 800, color: '#F5ECDA' }}>{tr.title}</span>
                    <span className="pill" style={{ borderColor: `${tr.color}66`, color: tr.color, fontSize: 10 }}>
                      {tr.tag}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.4, color: '#A4AEC0', lineHeight: 1.5 }}>{tr.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Choose Your Playstyle + 3-Step Ultra-Clear Controls */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div
              onClick={() => setChosenMode('god')}
              style={{
                cursor: 'pointer',
                padding: '12px 14px',
                borderRadius: 11,
                background: chosenMode === 'god' ? 'rgba(212, 163, 89, 0.14)' : 'rgba(14, 19, 28, 0.72)',
                border: `1.5px solid ${chosenMode === 'god' ? '#E8BE76' : 'var(--border-subtle)'}`,
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 800, fontSize: 13.5, color: '#F5ECDA' }}>
                  <Wand2 size={15} color="#E8BE76" />
                  玩法 A：幕后造物主（推荐新手）
                </span>
                {chosenMode === 'god' && (
                  <span className="pill" style={{ borderColor: '#E8BE76', color: '#E8BE76', fontSize: 10 }}>
                    已选
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11.8, color: '#AEB8C9', lineHeight: 1.55 }}>
                上帝视角偷看所有人<strong>真实内心独白</strong> → 左侧打出<strong>命运卡牌</strong>、给指定角色<strong>悄悄托梦</strong>、拉动世界法则滑块 → 拍板危机抉择看蝴蝶效应！
              </div>
            </div>

            <div
              onClick={() => setChosenMode('player')}
              style={{
                cursor: 'pointer',
                padding: '12px 14px',
                borderRadius: 11,
                background: chosenMode === 'player' ? 'rgba(75, 163, 155, 0.16)' : 'rgba(14, 19, 28, 0.72)',
                border: `1.5px solid ${chosenMode === 'player' ? '#4BA39B' : 'var(--border-subtle)'}`,
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 800, fontSize: 13.5, color: '#F5ECDA' }}>
                  <User size={15} color="#4BA39B" />
                  玩法 B：潜入调查员（角色扮演）
                </span>
                {chosenMode === 'player' && (
                  <span className="pill" style={{ borderColor: '#4BA39B', color: '#8EE0D8', fontSize: 10 }}>
                    已选
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11.8, color: '#AEB8C9', lineHeight: 1.55 }}>
                化身调查员在 2.5D 地图里走动（点击或 WASD）→ <strong>搜集隐藏线索</strong> → <strong>当面与 NPC 聊天或出示铁证质询</strong>，小心两面撒谎会被拆穿！
              </div>
            </div>
          </div>

          {/* 3-Step Visual Cheat Sheet */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'rgba(10, 14, 20, 0.72)',
              border: '1px solid var(--border-subtle)',
              fontSize: 11.5,
              color: '#C2CCE0',
            }}
          >
            <div>
              <strong style={{ color: '#E8BE76' }}>第 1 步 · 启动观察</strong>
              <div style={{ color: '#8F9BB0', marginTop: 2 }}>点顶部「推演」或「单步」，点击地图人物即可偷看 TA 的心智独白。</div>
            </div>
            <div>
              <strong style={{ color: '#8EE0D8' }}>第 2 步 · 实时改写</strong>
              <div style={{ color: '#8F9BB0', marginTop: 2 }}>左侧出牌 / 托梦 / 搜证质询，遇【危机抉择】弹窗亲自拍板。</div>
            </div>
            <div>
              <strong style={{ color: '#C7BBFF' }}>第 3 步 · 分裂与特刊</strong>
              <div style={{ color: '#8F9BB0', marginTop: 2 }}>
                <GitBranch size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                去右侧「世界线」分裂对比平行结局，点「特刊」一键导出报刊海报！
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              paddingTop: 4,
            }}
          >
            <div style={{ fontSize: 11.8, color: '#D4A359', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={13} />
              <span>{guide.firstMoveTip}</span>
            </div>

            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
              {!isFirstEntry && (
                <button className="btn" onClick={onClose}>
                  回到沙盘
                </button>
              )}
              <button
                className="btn btn-primary"
                style={{ padding: '10px 18px', fontSize: 13 }}
                onClick={() => onStartWithMode(chosenMode, isFirstEntry && world.environment.tick === 0)}
              >
                <Play size={14} />
                {isFirstEntry && world.environment.tick === 0 ? '进入沙盘并开启第 1 刻' : '按所选身份继续游玩'}
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
