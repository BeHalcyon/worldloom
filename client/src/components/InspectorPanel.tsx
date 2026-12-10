import React, { useState } from 'react';
import {
  Brain,
  Eye,
  GitBranch,
  MessageSquareText,
  Network,
  Sparkles,
} from 'lucide-react';
import type { WorldState } from '@worldloom/shared';
import { GraphVisualizer } from './GraphVisualizer.js';
import { MultiversePanel } from './MultiversePanel.js';
import { NpcMindCard } from './NpcMindCard.js';
import { OraclePanel } from './OraclePanel.js';

export type InspectorTab = 'feed' | 'mind' | 'graph' | 'multiverse' | 'oracle';

interface Props {
  world: WorldState;
  activeTab: InspectorTab;
  selectedNpcId: string | null;
  onTabChange: (tab: InspectorTab) => void;
  onSelectNpc: (npcId: string) => void;
  onWhisper: (npcId: string, text: string) => Promise<void>;
  onForkBranch: (label?: string, reason?: string) => Promise<void>;
  onSwitchBranch: (branchId: string) => Promise<void>;
  onReportGenerated: () => void;
  onOpenPoster: () => void;
  onWorldSync?: (world: WorldState) => void;
}

const CHANNEL_LABELS: Record<string, { label: string; color: string }> = {
  public_square: { label: '公共广场', color: '#D4A359' },
  street_gossip: { label: '暗流流言', color: '#E05A47' },
  official_bulletin: { label: '公开表态', color: '#4BA39B' },
  insider_channel: { label: '私密对话', color: '#8B7FD6' },
  player_voice: { label: '潜行者之声', color: '#E8BE76' },
};

export const InspectorPanel: React.FC<Props> = ({
  world,
  activeTab,
  selectedNpcId,
  onTabChange,
  onSelectNpc,
  onWhisper,
  onForkBranch,
  onSwitchBranch,
  onReportGenerated,
  onOpenPoster,
  onWorldSync,
}) => {
  const [revealSubtext, setRevealSubtext] = useState(true);
  const [feedSubTab, setFeedSubTab] = useState<'posts' | 'events'>('posts');
  const [interviewTargetId, setInterviewTargetId] = useState<string | null>(null);

  const selectedNpc = world.npcs.find((n) => n.id === selectedNpcId) || world.npcs[0];

  const handleOpenInterview = (npcId: string) => {
    setInterviewTargetId(npcId);
    onTabChange('oracle');
  };

  return (
    <aside className="dock-panel right">
      <div className="tab-bar">
        {(
          [
            { id: 'feed', label: '舆论场', icon: MessageSquareText },
            { id: 'mind', label: '心智', icon: Brain },
            { id: 'graph', label: '图谱', icon: Network },
            { id: 'multiverse', label: '世界线', icon: GitBranch },
            { id: 'oracle', label: '先知', icon: Sparkles },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => onTabChange(t.id)}
            >
              <Icon size={13} />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="dock-scroll">
        {/* TAB 1: Live Social Feed & Event Chronicle */}
        {activeTab === 'feed' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <div style={{ display: 'flex', gap: 5 }}>
                <button
                  className={`btn btn-sm ${feedSubTab === 'posts' ? 'btn-primary' : ''}`}
                  onClick={() => setFeedSubTab('posts')}
                >
                  舆论动态 ({world.posts.length})
                </button>
                <button
                  className={`btn btn-sm ${feedSubTab === 'events' ? 'btn-primary' : ''}`}
                  onClick={() => setFeedSubTab('events')}
                >
                  大事纪 ({world.events.length})
                </button>
              </div>
              {feedSubTab === 'posts' && (
                <button
                  className={`btn btn-sm ${revealSubtext ? 'btn-teal' : 'btn-ghost'}`}
                  onClick={() => setRevealSubtext((v) => !v)}
                  title="透视表里不一角色的真实潜台词"
                >
                  <Eye size={11} />
                  读心透视
                </button>
              )}
            </div>

            {feedSubTab === 'posts' ? (
              world.posts.length === 0 ? (
                <div className="section-card" style={{ fontSize: 12, color: '#9BA4B5', lineHeight: 1.65 }}>
                  世界刚刚启幕！点击顶部 <strong>「开始推演」</strong> 或 <strong>「单步」</strong>，
                  观察 12 位角色在 2.5D 地图中走动、交锋、私下谋划与扩散流言。
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {world.posts.slice(0, 28).map((post) => {
                    const ch = CHANNEL_LABELS[post.channel] || CHANNEL_LABELS.public_square;
                    return (
                      <div
                        key={post.id}
                        className="section-card"
                        style={{
                          padding: '10px 11px',
                          cursor: 'pointer',
                          borderColor: post.innerSubtext ? 'rgba(139,127,214,0.38)' : 'var(--border-subtle)',
                        }}
                        onClick={() => {
                          onSelectNpc(post.authorId);
                          onTabChange('mind');
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <strong style={{ fontSize: 12.5, color: '#F5ECDA' }}>{post.authorName}</strong>
                            <span style={{ fontSize: 11, color: '#8F9BB0' }}>{post.authorRole}</span>
                          </div>
                          <span className="pill" style={{ borderColor: `${ch.color}66`, color: ch.color, fontSize: 10 }}>
                            {ch.label}
                          </span>
                        </div>

                        <div style={{ fontSize: 12.2, color: '#EDE5D2', lineHeight: 1.55, marginBottom: 5 }}>
                          {post.content}
                        </div>

                        {revealSubtext && post.innerSubtext && (
                          <div
                            style={{
                              fontSize: 11,
                              color: '#C7BBFF',
                              background: 'rgba(139, 127, 214, 0.12)',
                              borderRadius: 6,
                              padding: '5px 8px',
                              marginBottom: 6,
                              lineHeight: 1.45,
                            }}
                          >
                            🎭 {post.innerSubtext}
                          </div>
                        )}

                        {post.replies.length > 0 && (
                          <div
                            style={{
                              paddingLeft: 8,
                              borderLeft: '2px solid rgba(212,163,89,0.35)',
                              marginBottom: 5,
                              fontSize: 11.3,
                              color: '#B2BCD0',
                            }}
                          >
                            <strong style={{ color: '#E8BE76' }}>{post.replies[0].authorName}：</strong>
                            {post.replies[0].content}
                          </div>
                        )}

                        <div
                          className="mono"
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 10,
                            color: '#79859B',
                          }}
                        >
                          <span>{post.clockLabel} · {post.tags.join(' · ')}</span>
                          <span>赞 {post.likes} · 转 {post.reposts}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {[...world.events].reverse().slice(0, 35).map((ev) => (
                  <div
                    key={ev.id}
                    className="section-card"
                    style={{
                      padding: '9px 10px',
                      borderLeft: `3px solid ${
                        ev.severity === 'critical'
                          ? '#E05A47'
                          : ev.severity === 'high'
                            ? '#D4A359'
                            : '#4BA39B'
                      }`,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                      <strong style={{ fontSize: 12.2, color: '#F5ECDA' }}>{ev.title}</strong>
                      <span className="mono" style={{ fontSize: 10, color: '#8F9BB0' }}>
                        {ev.clockLabel}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: '#AEB8C9', lineHeight: 1.5 }}>{ev.description}</div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* TAB 2: Deep NPC Mind Inspector */}
        {activeTab === 'mind' && selectedNpc && (
          <NpcMindCard
            world={world}
            npc={selectedNpc}
            onSelectNpc={onSelectNpc}
            onWhisper={onWhisper}
            onOpenInterview={handleOpenInterview}
            onWorldSync={onWorldSync}
          />
        )}

        {/* TAB 3: Interactive Local Temporal GraphRAG */}
        {activeTab === 'graph' && (
          <GraphVisualizer
            world={world}
            onSelectNpc={(id) => {
              onSelectNpc(id);
              onTabChange('mind');
            }}
          />
        )}

        {/* TAB 4: Multiverse Branching & Diff */}
        {activeTab === 'multiverse' && (
          <MultiversePanel
            world={world}
            onForkBranch={onForkBranch}
            onSwitchBranch={onSwitchBranch}
          />
        )}

        {/* TAB 5: Oracle ReportAgent 2.0 & 1-on-1 Interviews */}
        {activeTab === 'oracle' && (
          <OraclePanel
            world={world}
            initialInterviewNpcId={interviewTargetId}
            onReportGenerated={onReportGenerated}
            onOpenPoster={onOpenPoster}
          />
        )}
      </div>
    </aside>
  );
};
