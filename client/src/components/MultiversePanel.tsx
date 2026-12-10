import React, { useEffect, useState } from 'react';
import { ArrowRightLeft, ChevronLeft, ChevronRight, Clock, GitBranch, GitFork, Sparkles } from 'lucide-react';
import type { VitalsHistoryPoint, WorldState, WorldlineDiffReport } from '@worldloom/shared';
import { api } from '../api/client.js';

interface Props {
  world: WorldState;
  onForkBranch: (label?: string, reason?: string) => Promise<void>;
  onSwitchBranch: (branchId: string) => Promise<void>;
}

const DualCurveChart: React.FC<{
  seriesA: VitalsHistoryPoint[];
  seriesB: VitalsHistoryPoint[];
  metric: 'panic' | 'trust' | 'order';
  label: string;
}> = ({ seriesA, seriesB, metric, label }) => {
  const W = 320;
  const H = 90;
  const maxLen = Math.max(2, seriesA.length, seriesB.length);
  const toPath = (pts: VitalsHistoryPoint[]) =>
    pts
      .map((p, i) => {
        const x = 8 + (i / (maxLen - 1)) * (W - 16);
        const y = H - 10 - (p[metric] / 100) * (H - 22);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}>
        <span style={{ color: '#EDE5D2' }}>{label}轨迹对比</span>
        <span className="mono" style={{ fontSize: 10 }}>
          <span style={{ color: '#5B9BD5', marginRight: 8 }}>━ 线A</span>
          <span style={{ color: '#E8BE76' }}>━ 线B</span>
        </span>
      </div>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', background: '#0B0F17', borderRadius: 8 }}>
        {[25, 50, 75].map((g) => (
          <line
            key={g}
            x1={8}
            y1={H - 10 - (g / 100) * (H - 22)}
            x2={W - 8}
            y2={H - 10 - (g / 100) * (H - 22)}
            stroke="rgba(232,223,200,0.08)"
            strokeDasharray="3 3"
          />
        ))}
        {seriesA.length > 0 && <path d={toPath(seriesA)} fill="none" stroke="#5B9BD5" strokeWidth="2" />}
        {seriesB.length > 0 && <path d={toPath(seriesB)} fill="none" stroke="#E8BE76" strokeWidth="2.2" />}
      </svg>
    </div>
  );
};

export const MultiversePanel: React.FC<Props> = ({ world, onForkBranch, onSwitchBranch }) => {
  const [forkLabel, setForkLabel] = useState('');
  const [forkReason, setForkReason] = useState('');
  const [forking, setForking] = useState(false);

  const [branchA, setBranchA] = useState(world.branches[0]?.id || '');
  const [branchB, setBranchB] = useState(world.activeBranchId);
  const [diff, setDiff] = useState<WorldlineDiffReport | null>(null);
  const [comparing, setComparing] = useState(false);
  const [inspectTick, setInspectTick] = useState<number>(world.environment.tick);

  useEffect(() => {
    setInspectTick(world.environment.tick);
  }, [world.environment.tick, world.activeBranchId]);

  // Auto-sync branchB to newly forked/switched activeBranchId so 1-click diff works immediately
  useEffect(() => {
    setBranchB(world.activeBranchId);
    if (!branchA || branchA === world.activeBranchId) {
      const other = world.branches.find((b) => b.id !== world.activeBranchId);
      if (other) setBranchA(other.id);
    }
  }, [world.activeBranchId, world.branches, branchA]);

  const handleFork = async (e: React.FormEvent) => {
    e.preventDefault();
    setForking(true);
    try {
      await onForkBranch(forkLabel.trim() || undefined, forkReason.trim() || undefined);
      setForkLabel('');
      setForkReason('');
    } finally {
      setForking(false);
    }
  };

  const handleCompare = async () => {
    const a = branchA || world.branches[0]?.id;
    const b = branchB || world.activeBranchId;
    if (!a || !b || a === b) return;
    setComparing(true);
    try {
      const res = await api.diffBranches(world.worldId, a, b);
      setDiff(res.diff);
    } finally {
      setComparing(false);
    }
  };

  const maxTick = world.environment.tick;
  const clampedTick = Math.max(0, Math.min(maxTick, inspectTick));
  const tickSnapshot =
    world.vitalsHistory.find((v) => v.tick === clampedTick) ||
    world.vitalsHistory[world.vitalsHistory.length - 1];
  const tickEvents = world.events.filter((e) => e.tick === clampedTick);
  const tickPosts = world.posts.filter((p) => p.tick === clampedTick);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {/* Interactive Chronicle History Replay Scrubber (按刻历史推演复盘) */}
      <div className="section-card" style={{ borderColor: 'rgba(75, 163, 155, 0.42)' }}>
        <div className="section-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#8EE0D8' }}>
            <Clock size={12} />
            史记时间轴 · 历史推演逐刻回溯
          </span>
          <span className="mono" style={{ color: '#E8BE76' }}>
            第 {clampedTick} / {maxTick} 刻
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <button
            className="btn btn-sm"
            disabled={clampedTick <= 0}
            onClick={() => setInspectTick((t) => Math.max(0, t - 1))}
            style={{ padding: '3px 6px' }}
          >
            <ChevronLeft size={13} />
          </button>
          <input
            type="range"
            min={0}
            max={Math.max(0, maxTick)}
            value={clampedTick}
            onChange={(e) => setInspectTick(Number(e.target.value))}
            style={{ flex: 1, accentColor: '#D4A359' }}
          />
          <button
            className="btn btn-sm"
            disabled={clampedTick >= maxTick}
            onClick={() => setInspectTick((t) => Math.min(maxTick, t + 1))}
            style={{ padding: '3px 6px' }}
          >
            <ChevronRight size={13} />
          </button>
        </div>

        {tickSnapshot && (
          <div
            className="mono"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 10.5,
              padding: '5px 8px',
              borderRadius: 7,
              background: 'rgba(11, 15, 23, 0.72)',
              marginBottom: 8,
              color: '#C8D2E2',
            }}
          >
            <span style={{ color: '#E8BE76' }}>{tickSnapshot.clockLabel}</span>
            <span>秩序 {tickSnapshot.order}</span>
            <span>信任 {tickSnapshot.trust}</span>
            <span>资源 {tickSnapshot.resources}</span>
            <span style={{ color: tickSnapshot.panic >= 60 ? '#FF8B7B' : '#C8D2E2' }}>恐慌 {tickSnapshot.panic}</span>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
          {tickEvents.length === 0 && tickPosts.length === 0 ? (
            <div style={{ fontSize: 11.5, color: '#8F9BB0', padding: '4px 2px' }}>
              这一刻暂未留下公开大事，拖动滑块查看其他时刻或先推进推演。
            </div>
          ) : (
            <>
              {tickEvents.map((ev) => (
                <div
                  key={ev.id}
                  style={{
                    fontSize: 11.4,
                    padding: '6px 8px',
                    borderRadius: 7,
                    background: 'rgba(212, 163, 89, 0.08)',
                    borderLeft: '2px solid #D4A359',
                    lineHeight: 1.48,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#F5ECDA', marginBottom: 2 }}>{ev.title}</div>
                  <div style={{ color: '#B4BECE' }}>{ev.description}</div>
                </div>
              ))}
              {tickPosts.slice(0, 4).map((p) => (
                <div
                  key={p.id}
                  style={{
                    fontSize: 11.3,
                    padding: '6px 8px',
                    borderRadius: 7,
                    background: 'rgba(15, 21, 32, 0.72)',
                    border: '1px solid rgba(232, 223, 200, 0.08)',
                    lineHeight: 1.46,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#EDE5D2' }}>
                    {p.authorName} <span style={{ fontWeight: 400, color: '#8F9BB0', fontSize: 10.5 }}>· {p.authorRole}</span>
                  </div>
                  <div style={{ color: '#C6D0E0', marginTop: 2 }}>{p.content}</div>
                  {p.innerSubtext && (
                    <div style={{ color: '#BFAFFF', fontSize: 10.6, marginTop: 3 }}>心底真话：{p.innerSubtext}</div>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Fork Worldline Creator */}
      <div className="section-card" style={{ borderColor: 'rgba(212, 163, 89, 0.4)' }}>
        <div className="section-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <GitFork size={12} />
            蝴蝶效应 · 立即分裂平行世界线
          </span>
          <span className="mono">当前 T{world.environment.tick}</span>
        </div>
        <p style={{ margin: '0 0 8px', fontSize: 11.5, color: '#9BA4B5', lineHeight: 1.5 }}>
          将当前时刻完整快照冻结并裂变出新世界线。你可以在新世界线中注入不同卡牌、低语或规则，随后对比两条平行结局！
        </p>
        <form onSubmit={handleFork} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <input
            className="input"
            value={forkLabel}
            onChange={(e) => setForkLabel(e.target.value)}
            placeholder={`新世界线名称（留空自动命名为世界线 β/γ…）`}
          />
          <input
            className="input"
            value={forkReason}
            onChange={(e) => setForkReason(e.target.value)}
            placeholder="分叉实验假设，例如：如果此时全面公开透明会怎样？"
          />
          <button className="btn btn-primary" type="submit" disabled={forking}>
            <Sparkles size={13} />
            {forking ? '正在裂变快照…' : '在当前节点分裂新世界线'}
          </button>
        </form>
      </div>

      {/* Worldline Branch Tree */}
      <div className="section-card">
        <div className="section-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <GitBranch size={12} />
            世界线档案树 ({world.branches.length})
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {world.branches.map((b) => {
            const active = b.id === world.activeBranchId;
            return (
              <div
                key={b.id}
                onClick={() => !active && onSwitchBranch(b.id)}
                style={{
                  background: active ? 'rgba(212, 163, 89, 0.14)' : 'rgba(10, 14, 20, 0.65)',
                  border: `1px solid ${active ? '#E8BE76' : 'var(--border-subtle)'}`,
                  borderRadius: 8,
                  padding: '8px 10px',
                  cursor: active ? 'default' : 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                  <strong style={{ fontSize: 12.5, color: active ? '#F6E7C8' : '#EDE5D2' }}>{b.label}</strong>
                  <span className="mono pill" style={{ fontSize: 10 }}>
                    {active ? '推演中' : '点击切换'} · {b.currentTick}刻
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#9BA4B5', marginBottom: 4 }}>{b.forkReason}</div>
                <div className="mono" style={{ display: 'flex', gap: 8, fontSize: 10.5, color: '#B4BECE' }}>
                  <span>秩序 {Math.round(b.vitals.order)}</span>
                  <span>信任 {Math.round(b.vitals.trust)}</span>
                  <span>恐慌 {Math.round(b.vitals.panic)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Side-by-Side Diff Lab */}
      {world.branches.length >= 2 && (
        <div className="section-card">
          <div className="section-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <ArrowRightLeft size={12} />
              平行世界线对比仪 (A/B Diff)
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
            <select className="select" value={branchA} onChange={(e) => setBranchA(e.target.value)}>
              {world.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  线A: {b.label}
                </option>
              ))}
            </select>
            <select className="select" value={branchB} onChange={(e) => setBranchB(e.target.value)}>
              {world.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  线B: {b.label}
                </option>
              ))}
            </select>
          </div>

          <button
            className="btn btn-teal"
            style={{ width: '100%', marginBottom: 10 }}
            onClick={handleCompare}
            disabled={comparing || branchA === branchB}
          >
            {comparing ? '正在计算蝴蝶效应偏移…' : '对比两条世界线演化差异'}
          </button>

          {diff && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  padding: '9px 10px',
                  borderRadius: 8,
                  background: 'rgba(212, 163, 89, 0.1)',
                  border: '1px solid rgba(212, 163, 89, 0.35)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#E8BE76' }}>蝴蝶效应偏移指数</span>
                  <span className="mono" style={{ fontSize: 18, fontWeight: 800, color: '#F5ECDA' }}>
                    {diff.divergenceIndex}%
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: '#C4CDDC', lineHeight: 1.5 }}>{diff.summary}</div>
              </div>

              <DualCurveChart seriesA={diff.seriesA} seriesB={diff.seriesB} metric="panic" label="群体恐慌" />
              <DualCurveChart seriesA={diff.seriesA} seriesB={diff.seriesB} metric="trust" label="社会信任" />

              <div className="section-title" style={{ marginBottom: 2 }}>
                关键角色命运分化
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {diff.npcFateDiffs.slice(0, 6).map((d) => (
                  <div
                    key={d.npcId}
                    style={{
                      fontSize: 11.3,
                      padding: '6px 8px',
                      borderRadius: 6,
                      background: 'rgba(10, 14, 20, 0.6)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <strong style={{ color: '#EDE5D2' }}>{d.npcName}</strong>{' '}
                    <span style={{ color: '#8F9BB0' }}>({d.role})</span>
                    <div style={{ color: '#A4AEC0', marginTop: 2 }}>{d.beliefShiftSummary}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
