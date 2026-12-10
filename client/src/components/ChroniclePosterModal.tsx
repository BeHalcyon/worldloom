import React, { useEffect, useRef, useState } from 'react';
import { Download, FileJson, Newspaper, Sparkles, X } from 'lucide-react';
import type { SimulationReport, WorldState } from '@worldloom/shared';
import { api } from '../api/client.js';
import { soundscape } from '../audio/soundscape.js';

interface Props {
  world: WorldState;
  onClose: () => void;
  onReportGenerated: () => void;
}

function drawWrapped(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  let line = '';
  let lineCount = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      if (lineCount === maxLines - 1) {
        ctx.fillText(line.slice(0, -1) + '…', x, y + lineCount * lineHeight);
        return y + maxLines * lineHeight;
      }
      ctx.fillText(line, x, y + lineCount * lineHeight);
      line = ch;
      lineCount += 1;
    } else {
      line = test;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, y + lineCount * lineHeight);
    lineCount += 1;
  }
  return y + lineCount * lineHeight;
}

/**
 * ChroniclePosterModal — High-Virality Shareable Newspaper / Dossier Generator!
 * Renders an editorial-grade 1080×1460 archival front-page poster directly on Canvas
 * for instant PNG download & social sharing (Xiaohongshu / Bilibili / WeChat / X).
 */
export const ChroniclePosterModal: React.FC<Props> = ({ world, onClose, onReportGenerated }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [report, setReport] = useState<SimulationReport | null>(world.latestReport || null);
  const [loading, setLoading] = useState(!world.latestReport);

  useEffect(() => {
    if (!world.latestReport) {
      setLoading(true);
      api
        .generateReport(world.worldId)
        .then((res) => {
          setReport(res.report);
          onReportGenerated();
        })
        .finally(() => setLoading(false));
    }
  }, [world.worldId, world.latestReport, onReportGenerated]);

  useEffect(() => {
    if (!report || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const W = 1080;
    const H = 1460;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Warm Archival Broadsheet Paper Background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#F5EFE0');
    bg.addColorStop(1, '#E9DFC8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle archival border frame
    ctx.strokeStyle = '#221E18';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(46, 46, W - 92, H - 92);

    // 2. Newspaper Masthead
    ctx.fillStyle = '#1B1712';
    ctx.font = '900 58px "Noto Serif SC", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('织 世 时 代 特 刊', W / 2, 126);

    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillStyle = '#6A5B47';
    ctx.fillText('THE WORLDLOOM CHRONICLE · COLLECTIVE FUTURE SIMULATION ARCHIVE', W / 2, 160);

    // Double editorial rule + metadata strip
    ctx.strokeStyle = '#1B1712';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(64, 180);
    ctx.lineTo(W - 64, 180);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '600 19px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#332C22';
    ctx.fillText(`世界档案：${world.title}`, 68, 212);
    ctx.textAlign = 'right';
    ctx.fillText(`${report.worldlineLabel} · 推演至第 ${report.tick} 刻 · ${world.branches.length} 条分支`, W - 68, 212);

    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(64, 228);
    ctx.lineTo(W - 64, 228);
    ctx.stroke();

    // 3. Archetype Seal Stamp (Vermilion Wax Stamp feel!)
    ctx.save();
    ctx.translate(W - 172, 304);
    ctx.rotate(-0.12);
    ctx.strokeStyle = '#B83B2A';
    ctx.lineWidth = 4;
    ctx.strokeRect(-92, -32, 184, 64);
    ctx.fillStyle = 'rgba(184, 59, 42, 0.08)';
    ctx.fillRect(-92, -32, 184, 64);
    ctx.fillStyle = '#B83B2A';
    ctx.font = '900 24px "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(`【${report.archetypeBadge}】`, 0, 9);
    ctx.restore();

    // 4. Dramatic Front-Page Headline (auto-sized so full Chinese title never clips)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#16130F';
    const hlSize = report.dramaticHeadline.length > 22 ? 34 : 40;
    ctx.font = `900 ${hlSize}px "Noto Serif SC", serif`;
    let curY = drawWrapped(ctx, report.dramaticHeadline, 68, 290, 748, hlSize + 14, 2);

    ctx.fillStyle = '#7E5722';
    ctx.font = '700 22px "Noto Sans SC", sans-serif';
    curY = drawWrapped(ctx, `${report.archetypeTitle} — ${report.subHeadline}`, 68, curY + 12, W - 140, 32, 2);

    // 5. Vitals & Trajectory Dark Obsidian Telemetry Box
    const boxY = curY + 26;
    ctx.fillStyle = '#131822';
    ctx.fillRect(68, boxY, W - 136, 240);
    ctx.strokeStyle = '#C9974B';
    ctx.lineWidth = 2;
    ctx.strokeRect(68, boxY, W - 136, 240);

    // 4 Big KPI cards inside box
    const v = world.environment.vitals;
    const kpis = [
      { label: '社会秩序 ORDER', val: Math.round(v.order), col: '#5B9BD5' },
      { label: '群体信任 TRUST', val: Math.round(v.trust), col: '#4BA39B' },
      { label: '可用资源 RESOURCE', val: Math.round(v.resources), col: '#D4A359' },
      { label: '恐慌指数 PANIC', val: Math.round(v.panic), col: '#E05A47' },
    ];
    kpis.forEach((k, idx) => {
      const kx = 96 + idx * 230;
      ctx.fillStyle = '#9BA4B5';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText(k.label, kx, boxY + 38);
      ctx.fillStyle = k.col;
      ctx.font = '800 44px "JetBrains Mono", monospace';
      ctx.fillText(String(k.val), kx, boxY + 86);
    });

    // Trajectory sparkline inside dark box
    const hist = world.vitalsHistory;
    if (hist.length >= 2) {
      const gx = 96;
      const gy = boxY + 114;
      const gw = W - 192;
      const gh = 100;
      ctx.strokeStyle = 'rgba(232,223,200,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx, gy, gw, gh);

      const drawSeries = (key: 'panic' | 'trust' | 'order', color: string) => {
        ctx.beginPath();
        hist.forEach((pt, idx) => {
          const px = gx + (idx / (hist.length - 1)) * gw;
          const py = gy + gh - (pt[key] / 100) * gh;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.stroke();
      };
      drawSeries('order', '#5B9BD5');
      drawSeries('trust', '#4BA39B');
      drawSeries('panic', '#E05A47');

      ctx.font = '600 14px "Noto Sans SC", sans-serif';
      ctx.fillStyle = '#9BA4B5';
      ctx.fillText('━ 蓝: 秩序   ━ 青: 信任   ━ 红: 恐慌   (全周期演化曲线)', gx + 8, gy + gh - 8);
    }

    // 6. Executive Summary Column
    let y = boxY + 286;
    ctx.fillStyle = '#1B1712';
    ctx.font = '800 24px "Noto Serif SC", serif';
    ctx.fillText('▍ 先知总评 · EXECUTIVE VERDICT', 68, y);
    y += 36;
    ctx.fillStyle = '#2B251D';
    ctx.font = '400 21px "Noto Sans SC", sans-serif';
    y = drawWrapped(ctx, report.executiveSummary, 68, y, W - 136, 33, 4);

    // 7. Iconic NPC Quotes vs Hidden Truths
    y += 28;
    ctx.fillStyle = '#1B1712';
    ctx.font = '800 24px "Noto Serif SC", serif';
    ctx.fillText('▍ 本局名场面 · 公开台词 × 真实内心独白', 68, y);
    y += 24;

    for (const q of report.iconicQuotes.slice(0, 3)) {
      ctx.fillStyle = 'rgba(27, 23, 18, 0.055)';
      ctx.fillRect(68, y, W - 136, 118);
      ctx.fillStyle = '#B88439';
      ctx.fillRect(68, y, 6, 118);

      ctx.fillStyle = '#1B1712';
      ctx.font = '700 20px "Noto Sans SC", sans-serif';
      ctx.fillText(`${q.npcName} · ${q.role}`, 88, y + 30);

      ctx.fillStyle = '#24201A';
      ctx.font = '500 19px "Noto Sans SC", sans-serif';
      drawWrapped(ctx, `“${q.quote}”`, 88, y + 60, W - 172, 26, 1);

      ctx.fillStyle = '#60459E';
      ctx.font = '500 17px "Noto Sans SC", sans-serif';
      drawWrapped(ctx, `💭 真实心声：${q.innerTruth}`, 88, y + 92, W - 172, 24, 1);

      y += 132;
    }

    // 8. Footer Archival Signature
    ctx.strokeStyle = '#1B1712';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(64, H - 102);
    ctx.lineTo(W - 64, H - 102);
    ctx.stroke();

    ctx.fillStyle = '#534737';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText(
      `WORLDLOOM ENGINE · GRAPH ${world.graph.nodes.length}N/${world.graph.edges.length}E · SEED #${world.worldId.slice(-8).toUpperCase()}`,
      68,
      H - 66
    );
    ctx.textAlign = 'right';
    ctx.font = '700 18px "Noto Serif SC", serif';
    ctx.fillStyle = '#1B1712';
    ctx.fillText('“每一粒微小的秘密，都能撬动整座城市的未来。”', W - 68, H - 66);
  }, [report, world]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    soundscape.shutter();
    const link = document.createElement('a');
    link.download = `Worldloom_${world.scenarioId}_T${world.environment.tick}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleExportReplay = () => {
    const blob = new Blob([JSON.stringify(world, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `Worldloom_Replay_${world.worldId}.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 'min(920px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Newspaper size={18} color="#E8BE76" />
            <div>
              <div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>
                《织世时代特刊》· 一键生成可分享世界线海报
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA4B5' }}>
                高清 1080×1460 复古报刊排版 · 适合发小红书 / B站 / 朋友圈 / X 展示你的离谱或神级推演结局
              </div>
            </div>
          </div>
          <button className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'grid', gridTemplateColumns: '1fr 260px', gap: 18, alignItems: 'start' }}>
          <div
            style={{
              background: '#080B10',
              borderRadius: 12,
              padding: 12,
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              justifyContent: 'center',
            }}
          >
            {loading ? (
              <div style={{ padding: 60, color: '#D4A359', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} />
                正在排版《织世时代特刊》…
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                style={{ width: '100%', maxWidth: 460, height: 'auto', borderRadius: 6, boxShadow: '0 14px 40px rgba(0,0,0,0.55)' }}
              />
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button className="btn btn-primary" style={{ padding: '11px 14px' }} onClick={handleDownloadPng} disabled={loading}>
              <Download size={15} />
              下载高清特刊海报 (PNG)
            </button>
            <button className="btn" style={{ padding: '10px 14px' }} onClick={handleExportReplay}>
              <FileJson size={15} />
              导出完整世界线档案 (JSON)
            </button>

            <div className="section-card" style={{ marginTop: 6, fontSize: 12, color: '#A4AEC0', lineHeight: 1.6 }}>
              <div className="section-title">传播与二创玩法建议</div>
              1. 回到推演面板点击「分裂世界线」，用同一张地图玩出 <strong>“全员和解” vs “谣言崩盘”</strong> 两个极端结局海报并排对比！<br />
              2. 试试在自定义世界工坊里粘贴热点新闻或公司故事，生成你的专属《时代特刊》！
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
