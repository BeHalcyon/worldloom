import React, { useEffect, useRef, useState } from 'react';
import { Network, Search } from 'lucide-react';
import type { GraphNodeType, WorldState } from '@worldloom/shared';
import { api } from '../api/client.js';

interface Props {
  world: WorldState;
  onSelectNpc: (npcId: string) => void;
}

interface SimNode {
  id: string;
  label: string;
  type: GraphNodeType;
  color: string;
  weight: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export const GraphVisualizer: React.FC<Props> = ({ world, onSelectNpc }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [filterType, setFilterType] = useState<'all' | GraphNodeType>('all');
  const [query, setQuery] = useState('');
  const [snippets, setSnippets] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);

  const nodesRef = useRef<SimNode[]>([]);

  useEffect(() => {
    const existing = new Map(nodesRef.current.map((n) => [n.id, n]));
    const filteredNodes =
      filterType === 'all' ? world.graph.nodes : world.graph.nodes.filter((n) => n.type === filterType || n.type === 'npc');

    const w = 340;
    const h = 300;
    nodesRef.current = filteredNodes.map((n, idx) => {
      const prev = existing.get(n.id);
      if (prev) {
        prev.label = n.label;
        prev.weight = n.weight;
        return prev;
      }
      const angle = (idx / Math.max(1, filteredNodes.length)) * Math.PI * 2;
      const rad = 70 + (idx % 3) * 34;
      return {
        id: n.id,
        label: n.label,
        type: n.type,
        color: n.color,
        weight: n.weight,
        x: w / 2 + Math.cos(angle) * rad,
        y: h / 2 + Math.sin(angle) * rad,
        vx: 0,
        vy: 0,
      };
    });
  }, [world.graph.nodes, filterType]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;

    const tickSim = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const W = 356;
      const H = 304;
      if (canvas.width !== W * dpr) {
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        canvas.style.width = `${W}px`;
        canvas.style.height = `${H}px`;
      }

      const nodes = nodesRef.current;
      const nodeMap = new Map(nodes.map((n) => [n.id, n]));

      // Airy force-directed spring layout with higher repulsion for crisp readability
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.vx += (W / 2 - a.x) * 0.0022;
        a.vy += (H / 2 - a.y) * 0.0022;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist2 = dx * dx + dy * dy + 28;
          const force = 520 / dist2;
          const dist = Math.sqrt(dist2);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        }
      }

      for (const edge of world.graph.edges) {
        const s = nodeMap.get(edge.source);
        const t = nodeMap.get(edge.target);
        if (!s || !t) continue;
        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const dist = Math.hypot(dx, dy) + 0.1;
        const targetLen = 78;
        const pull = (dist - targetLen) * 0.0055;
        const fx = (dx / dist) * pull;
        const fy = (dy / dist) * pull;
        s.vx += fx;
        s.vy += fy;
        t.vx -= fx;
        t.vy -= fy;
      }

      for (const n of nodes) {
        n.vx *= 0.82;
        n.vy *= 0.82;
        n.x = Math.max(28, Math.min(W - 28, n.x + n.vx));
        n.y = Math.max(22, Math.min(H - 24, n.y + n.vy));
      }

      // Render Graph
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#0B0F17';
      ctx.fillRect(0, 0, W, H);

      // Edges
      for (const edge of world.graph.edges) {
        const s = nodeMap.get(edge.source);
        const t = nodeMap.get(edge.target);
        if (!s || !t) continue;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(t.x, t.y);
        ctx.strokeStyle =
          edge.polarity === 'positive'
            ? 'rgba(75, 163, 155, 0.4)'
            : edge.polarity === 'negative'
              ? 'rgba(224, 90, 71, 0.44)'
              : 'rgba(232, 223, 200, 0.1)';
        ctx.lineWidth = 0.75 + edge.weight * 0.9;
        ctx.stroke();
      }

      // Nodes
      for (const n of nodes) {
        const r = n.type === 'faction' ? 8 : n.type === 'rumor' ? 7 : n.type === 'event' ? 6.2 : 5;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.fill();
        ctx.strokeStyle = '#0A0D12';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Keep labels crisp by prioritizing key entities (factions, rumors, high-influence NPCs)
        const showLabel = n.type === 'faction' || n.type === 'rumor' || n.type === 'npc' || n.weight >= 1.5;
        if (showLabel) {
          ctx.fillStyle = n.type === 'faction' ? '#F5ECDA' : 'rgba(225, 217, 200, 0.8)';
          ctx.font = n.type === 'faction' ? '700 9.5px "Noto Sans SC", sans-serif' : '500 8px "Noto Sans SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(n.label.slice(0, 6), n.x, n.y + r + 9);
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(tickSim);
    };

    rafId = requestAnimationFrame(tickSim);
    return () => cancelAnimationFrame(rafId);
  }, [world.graph.edges]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const hit = nodesRef.current.find((n) => Math.hypot(mx - n.x, my - n.y) < 14);
    if (hit && hit.id.startsWith('npc:')) {
      onSelectNpc(hit.id.replace('npc:', ''));
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await api.queryGraph(world.worldId, query.trim());
      setSnippets(res.snippets);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="section-card">
        <div className="section-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Network size={12} />
            本地时序知识图谱 (GraphRAG)
          </span>
          <span className="mono">
            {world.graph.nodes.length} 节点 · {world.graph.edges.length} 边
          </span>
        </div>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
          {(
            [
              { id: 'all', label: '全量图谱' },
              { id: 'rumor', label: '谣言链' },
              { id: 'faction', label: '阵营网' },
              { id: 'event', label: '重大事件' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              className={`btn btn-sm ${filterType === f.id ? 'btn-primary' : ''}`}
              style={{ padding: '3px 8px', fontSize: 10.5 }}
              onClick={() => setFilterType(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            style={{ display: 'block', width: '100%', cursor: 'pointer' }}
          />
        </div>

        <div style={{ fontSize: 11, color: '#8F9BB0', marginTop: 6, lineHeight: 1.45 }}>
          {world.graph.ontologySummary}
        </div>
      </div>

      {/* Live 2-Hop Spreading Activation GraphRAG Query */}
      <div className="section-card">
        <div className="section-title">两跳扩散激活 · 图谱语义检索</div>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          <input
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="输入人物名、谣言或议题检索因果三元组…"
          />
          <button className="btn btn-sm btn-primary" type="submit" disabled={searching || !query.trim()}>
            <Search size={12} />
          </button>
        </form>

        {snippets.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {snippets.map((s, idx) => (
              <div
                key={idx}
                className="mono"
                style={{
                  fontSize: 11,
                  padding: '6px 8px',
                  borderRadius: 6,
                  background: 'rgba(10, 14, 20, 0.7)',
                  border: '1px solid rgba(212, 163, 89, 0.25)',
                  color: '#EDE5D2',
                }}
              >
                {s}
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 11.5, color: '#7D899E' }}>
            点击图谱中任意角色圆点可直达其心智档案；或在上方输入关键词检索本地时序图谱证据（已彻底移除 MiroFish 外部 Zep Cloud 依赖）。
          </div>
        )}
      </div>

      {/* Active Rumors Lineage List */}
      <div className="section-card">
        <div className="section-title">活跃谣言传播谱系 ({world.rumors.length})</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {world.rumors.map((r) => {
            const pct = Math.round((r.carrierIds.length / Math.max(1, world.npcs.length)) * 100);
            return (
              <div
                key={r.id}
                style={{
                  background: 'rgba(10, 14, 20, 0.65)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  padding: '8px 9px',
                  fontSize: 11.5,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                  <strong style={{ color: '#E8BE76' }}>{r.title}</strong>
                  <span className="mono" style={{ color: pct >= 60 ? '#FF8B7B' : '#9BA4B5' }}>
                    渗透 {pct}% · 真实 {r.truthfulness}%
                  </span>
                </div>
                <div style={{ color: '#AEB8C9', lineHeight: 1.45 }}>{r.content}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
