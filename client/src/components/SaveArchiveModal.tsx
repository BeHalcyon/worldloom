import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Clock,
  FolderOpen,
  GitBranch,
  Loader2,
  Play,
  Trash2,
  User,
  Wand2,
  X,
} from 'lucide-react';
import type { SavedWorldItem } from '../api/client.js';

interface Props {
  savedWorlds: SavedWorldItem[];
  activeWorldId?: string | null;
  loading?: boolean;
  onClose: () => void;
  onResumeWorld: (worldId: string) => Promise<void> | void;
  onOpenReview: (worldId: string) => Promise<void> | void;
  onDeleteWorld: (worldId: string) => Promise<void>;
}

function formatArchiveTimestamp(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso || '刚刚';
  const now = Date.now();
  const diffMin = Math.floor((now - ts) / 60000);
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分钟前`;

  const d = new Date(ts);
  const nowD = new Date(now);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');

  if (
    d.getFullYear() === nowD.getFullYear() &&
    d.getMonth() === nowD.getMonth() &&
    d.getDate() === nowD.getDate()
  ) {
    return `今天 ${hh}:${mm}`;
  }
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`;
}

function getRankTone(rank?: string): { color: string; bg: string; border: string } {
  switch (rank) {
    case 'S':
      return {
        color: '#FFE299',
        bg: 'rgba(242, 201, 107, 0.2)',
        border: 'rgba(242, 201, 107, 0.55)',
      };
    case 'A':
      return {
        color: '#8EE6DC',
        bg: 'rgba(75, 163, 155, 0.2)',
        border: 'rgba(75, 163, 155, 0.55)',
      };
    case 'CHAOS':
      return {
        color: '#FF9A8B',
        bg: 'rgba(224, 90, 71, 0.2)',
        border: 'rgba(224, 90, 71, 0.55)',
      };
    default:
      return {
        color: '#D4DFEE',
        bg: 'rgba(139, 158, 183, 0.18)',
        border: 'rgba(139, 158, 183, 0.45)',
      };
  }
}

export const SaveArchiveModal: React.FC<Props> = ({
  savedWorlds,
  activeWorldId,
  loading = false,
  onClose,
  onResumeWorld,
  onOpenReview,
  onDeleteWorld,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<{
    worldId: string;
    kind: 'resume' | 'review' | 'delete';
  } | null>(null);

  const sortedWorlds = useMemo(() => {
    return [...savedWorlds].sort((a, b) => {
      const ta = Date.parse(a.updatedAt) || 0;
      const tb = Date.parse(b.updatedAt) || 0;
      return tb - ta;
    });
  }, [savedWorlds]);

  const handleResume = async (worldId: string) => {
    if (busyAction) return;
    setBusyAction({ worldId, kind: 'resume' });
    try {
      await onResumeWorld(worldId);
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  const handleReview = async (worldId: string) => {
    if (busyAction) return;
    setBusyAction({ worldId, kind: 'review' });
    try {
      await onOpenReview(worldId);
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmDelete = async (worldId: string) => {
    if (busyAction) return;
    setBusyAction({ worldId, kind: 'delete' });
    try {
      await onDeleteWorld(worldId);
      setConfirmDeleteId(null);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 120 }}
      onClick={onClose}
      data-testid="save-archive-modal"
    >
      <div
        className="modal-card save-archive-modal-card"
        style={{ width: 'min(820px, 94vw)', maxHeight: '88vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: 'rgba(212, 163, 89, 0.16)',
                border: '1px solid rgba(232, 190, 118, 0.42)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#E8BE76',
                flexShrink: 0,
              }}
            >
              <FolderOpen size={17} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h2 className="serif" style={{ margin: 0, fontSize: 18, fontWeight: 900, color: '#FAF4E6' }}>
                  历史推演存档
                </h2>
                <span
                  className="pill mono"
                  style={{
                    borderColor: 'rgba(212, 163, 89, 0.4)',
                    color: '#E8BE76',
                    fontSize: 10.5,
                  }}
                >
                  共 {sortedWorlds.length} 份
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA6B8', marginTop: 2 }}>
                每一幕变故与所有单人/多人对话均实时落盘保存，刷新页面绝不丢失进度
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClose}
            aria-label="关闭历史存档"
            style={{ padding: 6 }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {loading && sortedWorlds.length === 0 ? (
            <div
              style={{
                padding: '36px 20px',
                textAlign: 'center',
                color: '#9BA6B8',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <Loader2 size={16} className="story-spin" />
              正在读取存档列表…
            </div>
          ) : sortedWorlds.length === 0 ? (
            <div
              className="section-card"
              style={{
                padding: '36px 20px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <FolderOpen size={28} color="#7A869B" />
              <div className="serif" style={{ fontSize: 15, fontWeight: 700, color: '#E8DFC8' }}>
                暂无历史推演存档
              </div>
              <div style={{ fontSize: 12, color: '#8F9BB0' }}>
                在大厅挑一出好戏开演后，进度与对话记录会自动保存在这里
              </div>
            </div>
          ) : (
            <div className="save-archive-grid">
              {sortedWorlds.map((item) => {
                const isActive = activeWorldId === item.worldId;
                const isCompleted = item.status === 'completed' || Boolean(item.endingTitle);
                const maxTicks = item.maxTicks || 8;
                const rankTone = getRankTone(item.endingRank);
                const isConfirmingDelete = confirmDeleteId === item.worldId;
                const itemBusy = busyAction?.worldId === item.worldId ? busyAction.kind : null;
                const isDirectorRole = Boolean(item.roleName && /导演|上帝/.test(item.roleName));

                return (
                  <div
                    key={item.worldId}
                    className={`save-archive-card ${isActive ? 'save-archive-card--active' : ''}`}
                    data-testid={`save-archive-card-${item.worldId}`}
                  >
                    {/* Top Row: Title + Role + Progress + Chat Count */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', minWidth: 0 }}>
                        <strong
                          className="serif"
                          style={{ fontSize: 15, fontWeight: 800, color: '#FAF3E3' }}
                        >
                          {item.title}
                        </strong>

                        {isActive && (
                          <span
                            className="pill"
                            style={{
                              borderColor: 'rgba(75, 163, 155, 0.55)',
                              background: 'rgba(75, 163, 155, 0.18)',
                              color: '#93E8DF',
                              fontSize: 10,
                              padding: '1.5px 7px',
                            }}
                          >
                            当前所在局
                          </span>
                        )}

                        {item.roleName && (
                          <span
                            className="pill"
                            style={{
                              borderColor: 'rgba(212, 163, 89, 0.42)',
                              background: 'rgba(212, 163, 89, 0.12)',
                              color: '#F3D492',
                              fontSize: 10.5,
                              padding: '2px 8px',
                            }}
                          >
                            {isDirectorRole ? <Wand2 size={10} /> : <User size={10} />}
                            {isDirectorRole ? item.roleName : `扮演 ${item.roleName}`}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {isCompleted ? (
                          <span
                            className="pill mono"
                            style={{
                              borderColor: rankTone.border,
                              background: rankTone.bg,
                              color: rankTone.color,
                              fontSize: 10.5,
                              padding: '2px 8px',
                            }}
                          >
                            <Award size={10} />
                            已完结{item.endingRank ? ` · ${item.endingRank}级` : ''}
                          </span>
                        ) : (
                          <span
                            className="pill mono"
                            style={{
                              borderColor: 'rgba(212, 163, 89, 0.36)',
                              color: '#E8BE76',
                              fontSize: 10.5,
                              padding: '2px 8px',
                            }}
                          >
                            第 {item.tick}/{maxTicks} 幕
                          </span>
                        )}

                        {typeof item.chatCount === 'number' && (
                          <span
                            className="pill mono"
                            style={{
                              borderColor: 'rgba(75, 163, 155, 0.35)',
                              color: '#9BE3DC',
                              fontSize: 10.5,
                              padding: '2px 8px',
                            }}
                          >
                            💬 {item.chatCount} 轮
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Ending Badge if finished */}
                    {item.endingTitle && (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          alignSelf: 'flex-start',
                          fontSize: 11.8,
                          fontWeight: 700,
                          color: rankTone.color,
                          background: rankTone.bg,
                          border: `1px solid ${rankTone.border}`,
                          borderRadius: 7,
                          padding: '3px 9px',
                        }}
                      >
                        🏆 达成结局：《{item.endingTitle}》
                      </div>
                    )}

                    {/* Last Headline */}
                    <div
                      style={{
                        fontSize: 12.2,
                        color: '#B8C3D6',
                        lineHeight: 1.5,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {item.headline || '局势尚待揭晓'}
                    </div>

                    {/* Footer Row: Metadata + 3 Crisp Actions */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                        paddingTop: 6,
                        borderTop: '1px solid rgba(232, 223, 200, 0.08)',
                      }}
                    >
                      <div
                        className="mono"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          fontSize: 11,
                          color: '#7E8BA2',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={11} />
                          {formatArchiveTimestamp(item.updatedAt)}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <GitBranch size={11} />
                          {item.branchCount} 条世界线
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                        {isConfirmingDelete ? (
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '2px 6px',
                              borderRadius: 8,
                              background: 'rgba(224, 90, 71, 0.14)',
                              border: '1px solid rgba(224, 90, 71, 0.45)',
                            }}
                          >
                            <span style={{ fontSize: 11, color: '#FFB4A6', fontWeight: 600 }}>
                              确认删除？
                            </span>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              disabled={Boolean(busyAction)}
                              onClick={() => void handleConfirmDelete(item.worldId)}
                              data-testid={`save-delete-confirm-${item.worldId}`}
                              style={{ padding: '3px 8px', fontSize: 11 }}
                            >
                              {itemBusy === 'delete' ? (
                                <Loader2 size={11} className="story-spin" />
                              ) : (
                                '确认'
                              )}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              disabled={Boolean(busyAction)}
                              onClick={() => setConfirmDeleteId(null)}
                              style={{ padding: '3px 7px', fontSize: 11 }}
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              disabled={Boolean(busyAction)}
                              onClick={() => void handleResume(item.worldId)}
                              data-testid={`save-resume-btn-${item.worldId}`}
                              style={{ padding: '5px 11px' }}
                            >
                              {itemBusy === 'resume' ? (
                                <Loader2 size={12} className="story-spin" />
                              ) : (
                                <Play size={11} fill="currentColor" />
                              )}
                              {isActive ? '回到本局' : '继续推演'}
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm btn-teal"
                              disabled={Boolean(busyAction)}
                              onClick={() => void handleReview(item.worldId)}
                              data-testid={`save-review-btn-${item.worldId}`}
                              style={{ padding: '5px 10px' }}
                            >
                              {itemBusy === 'review' ? (
                                <Loader2 size={12} className="story-spin" />
                              ) : (
                                <BarChart3 size={12} />
                              )}
                              看复盘
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              disabled={Boolean(busyAction)}
                              onClick={() => setConfirmDeleteId(item.worldId)}
                              data-testid={`save-delete-btn-${item.worldId}`}
                              title="删除此存档"
                              style={{
                                padding: '5px 8px',
                                color: '#E89B8E',
                                borderColor: 'rgba(224, 90, 71, 0.24)',
                              }}
                            >
                              <Trash2 size={12} />
                              删除
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
