import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  FileText,
  MessageSquare,
  Newspaper,
  Send,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { ChatMessage, WorldState } from '@worldloom/shared';
import { api } from '../api/client.js';

interface Props {
  world: WorldState;
  initialInterviewNpcId?: string | null;
  onReportGenerated: () => void;
  onOpenPoster: () => void;
}

export const OraclePanel: React.FC<Props> = ({
  world,
  initialInterviewNpcId,
  onReportGenerated,
  onOpenPoster,
}) => {
  const [subMode, setSubMode] = useState<'report' | 'oracle_chat' | 'npc_interview'>(
    initialInterviewNpcId ? 'npc_interview' : 'report'
  );
  const [generating, setGenerating] = useState(false);

  // Oracle Q&A state
  const [oracleQ, setOracleQ] = useState('');
  const [oracleMsgs, setOracleMsgs] = useState<ChatMessage[]>([]);
  const [oracleBusy, setOracleBusy] = useState(false);

  // 1-on-1 NPC Interview state
  const [interviewNpcId, setInterviewNpcId] = useState(initialInterviewNpcId || world.npcs[0]?.id || '');
  const [interviewQ, setInterviewQ] = useState('');
  const [interviewMsgs, setInterviewMsgs] = useState<ChatMessage[]>([]);
  const [interviewBusy, setInterviewBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync whenever user clicks "深度访谈" from another NPC card
  useEffect(() => {
    if (initialInterviewNpcId) {
      setInterviewNpcId(initialInterviewNpcId);
      setSubMode('npc_interview');
      setInterviewMsgs([]);
      setErrorMsg(null);
    }
  }, [initialInterviewNpcId]);

  const selectedNpc = world.npcs.find((n) => n.id === interviewNpcId) || world.npcs[0];
  const report = world.latestReport;

  const handleGenerateReport = async () => {
    setGenerating(true);
    setErrorMsg(null);
    try {
      await api.generateReport(world.worldId);
      onReportGenerated();
    } catch (err) {
      setErrorMsg(`生成报告失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleAskOracle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oracleQ.trim()) return;
    const q = oracleQ.trim();
    setOracleQ('');
    setErrorMsg(null);
    setOracleMsgs((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', speakerName: '你', content: q, timestamp: new Date().toISOString() },
    ]);
    setOracleBusy(true);
    try {
      const res = await api.askOracle(world.worldId, q);
      setOracleMsgs((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          speakerName: '先知分析官 · ReportAgent 2.0',
          content: res.answer,
          timestamp: new Date().toISOString(),
          engineUsed: res.engineUsed,
        },
      ]);
    } catch (err) {
      setErrorMsg(`先知问答出错：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setOracleBusy(false);
    }
  };

  const handleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewQ.trim() || !selectedNpc) return;
    const q = interviewQ.trim();
    setInterviewQ('');
    setErrorMsg(null);
    setInterviewMsgs((prev) => [
      ...prev,
      { id: `iu_${Date.now()}`, role: 'user', speakerName: '特派记者（你）', content: q, timestamp: new Date().toISOString() },
    ]);
    setInterviewBusy(true);
    try {
      const res = await api.interviewNpc(world.worldId, selectedNpc.id, q);
      setInterviewMsgs((prev) => [
        ...prev,
        {
          id: `ia_${Date.now()}`,
          role: 'assistant',
          speakerName: `${selectedNpc.name}（${selectedNpc.role}）`,
          content: res.reply,
          innerThought: res.innerThought,
          timestamp: new Date().toISOString(),
          engineUsed: res.engineUsed,
        },
      ]);
    } catch (err) {
      setErrorMsg(`访谈请求失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setInterviewBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Sub-mode switcher */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5 }}>
        <button
          className={`btn btn-sm ${subMode === 'report' ? 'btn-primary' : ''}`}
          onClick={() => setSubMode('report')}
        >
          <FileText size={12} />
          先知报告
        </button>
        <button
          className={`btn btn-sm ${subMode === 'oracle_chat' ? 'btn-primary' : ''}`}
          onClick={() => setSubMode('oracle_chat')}
        >
          <Sparkles size={12} />
          先知问答
        </button>
        <button
          className={`btn btn-sm ${subMode === 'npc_interview' ? 'btn-primary' : ''}`}
          onClick={() => setSubMode('npc_interview')}
        >
          <UserCheck size={12} />
          角色访谈
        </button>
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div
          style={{
            padding: '8px 10px',
            borderRadius: 8,
            background: 'rgba(224, 90, 71, 0.14)',
            border: '1px solid rgba(224, 90, 71, 0.5)',
            color: '#FFB2A6',
            fontSize: 11.5,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <AlertTriangle size={13} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. Deep Simulation Report */}
      {subMode === 'report' && (
        <>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleGenerateReport} disabled={generating}>
              <Sparkles size={13} />
              {generating ? '先知正在综览全局…' : report ? '重新生成最新推演报告' : '立即生成深度推演报告'}
            </button>
            <button className="btn btn-teal" onClick={onOpenPoster} title="导出高传播度《时代特刊》海报">
              <Newspaper size={13} />
              特刊海报
            </button>
          </div>

          {!report ? (
            <div className="section-card" style={{ fontSize: 12, color: '#9BA4B5', lineHeight: 1.65 }}>
              告别旧版 MiroFish 必须等到 100% 结束（甚至卡死）才能看报告的痛点——在 <strong>任意推演时刻</strong>，
              点击上方按钮即可基于本地 GraphRAG、谣言谱系与全员内心独白生成深度推演研判！
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="section-card" style={{ borderColor: 'rgba(212, 163, 89, 0.5)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                  <span className="pill" style={{ borderColor: '#E8BE76', color: '#E8BE76' }}>
                    {report.archetypeBadge} · {report.archetypeTitle}
                  </span>
                  <span className="mono" style={{ fontSize: 10.5, color: '#8F9BB0' }}>
                    T{report.tick} · {report.engineUsed}
                  </span>
                </div>
                <h4 className="serif" style={{ margin: '4px 0 5px', fontSize: 16, color: '#F6EBD6', lineHeight: 1.35 }}>
                  {report.dramaticHeadline}
                </h4>
                <div style={{ fontSize: 11.5, color: '#D4A359', marginBottom: 8 }}>{report.subHeadline}</div>
                <p style={{ margin: 0, fontSize: 12, color: '#C4CDDC', lineHeight: 1.62 }}>{report.executiveSummary}</p>
              </div>

              {/* Iconic Quotes + Inner Truth Contrast */}
              {report.iconicQuotes.length > 0 && (
                <div className="section-card">
                  <div className="section-title">本局高光语录 × 真实内心独白</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {report.iconicQuotes.map((q, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: 'rgba(10, 14, 20, 0.7)',
                          borderLeft: '3px solid #D4A359',
                          fontSize: 11.8,
                        }}
                      >
                        <div style={{ fontWeight: 700, color: '#EDE5D2', marginBottom: 3 }}>
                          {q.npcName} <span style={{ fontWeight: 400, color: '#8F9BB0' }}>({q.role})</span>
                        </div>
                        <div style={{ color: '#F2E9D6', lineHeight: 1.48 }}>“{q.quote}”</div>
                        <div style={{ fontSize: 11, color: '#B5A8FF', marginTop: 4 }}>
                          💭 真实心声：{q.innerTruth}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Faction Verdicts */}
              <div className="section-card">
                <div className="section-title">阵营博弈终局判定</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {report.factionVerdicts.map((fv) => (
                    <div key={fv.factionName} style={{ fontSize: 11.8, lineHeight: 1.48 }}>
                      <strong style={{ color: fv.color }}>{fv.factionName}</strong>：{fv.outcome}
                    </div>
                  ))}
                </div>
              </div>

              {/* Forecast & Counterfactual */}
              <div className="section-card">
                <div className="section-title">未来走势预测与反事实建议</div>
                <p style={{ margin: '0 0 8px', fontSize: 12, color: '#EDE5D2', lineHeight: 1.55 }}>
                  {report.futureForecast}
                </p>
                <div
                  style={{
                    fontSize: 11.5,
                    padding: '7px 9px',
                    borderRadius: 7,
                    background: 'rgba(75, 163, 155, 0.12)',
                    border: '1px solid rgba(75, 163, 155, 0.35)',
                    color: '#A5E9E2',
                  }}
                >
                  🦋 {report.counterfactualSuggestion}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* 2. Live Oracle Q&A */}
      {subMode === 'oracle_chat' && (
        <div className="section-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div className="section-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <MessageSquare size={12} />
              向先知追问因果与未来走向
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {['现在最大的崩盘引爆点是谁？', '谣言是怎么在群体里扩散的？', '怎样干预才能达成和解结局？'].map(
              (preset) => (
                <button
                  key={preset}
                  className="btn btn-sm"
                  style={{ fontSize: 10.5 }}
                  onClick={() => setOracleQ(preset)}
                >
                  {preset}
                </button>
              )
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 340, overflowY: 'auto' }}>
            {oracleMsgs.map((m) => (
              <div
                key={m.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: m.role === 'user' ? 'rgba(212,163,89,0.12)' : 'rgba(10,14,20,0.75)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 11.8,
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.55,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontWeight: 700, fontSize: 11, color: m.role === 'user' ? '#E8BE76' : '#8EE0D8' }}>
                    {m.speakerName}
                  </span>
                  {m.engineUsed && (
                    <span className="pill mono" style={{ fontSize: 9.5, padding: '1px 6px' }}>
                      {m.engineUsed}
                    </span>
                  )}
                </div>
                {m.content}
              </div>
            ))}
            {oracleBusy && (
              <div style={{ fontSize: 11.5, color: '#E8BE76', padding: '6px 8px' }}>
                ✨ 先知分析官正在调用大脑推演回答…
              </div>
            )}
          </div>
          <form onSubmit={handleAskOracle} style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              value={oracleQ}
              onChange={(e) => setOracleQ(e.target.value)}
              placeholder="向先知提问，自动结合 GraphRAG 证据研判…"
            />
            <button className="btn btn-sm btn-primary" type="submit" disabled={oracleBusy || !oracleQ.trim()}>
              <Send size={12} />
            </button>
          </form>
        </div>
      )}

      {/* 3. Live 1-on-1 Character Interrogation */}
      {subMode === 'npc_interview' && (
        <div className="section-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div className="section-title">1 对 1 角色深度访谈（严格基于其个人记忆）</div>
          <select
            className="select"
            value={interviewNpcId}
            onChange={(e) => {
              setInterviewNpcId(e.target.value);
              setInterviewMsgs([]);
            }}
          >
            {world.npcs.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name} · {n.role}
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {['你最不信任现场的哪个人？', '你现在心里到底在盘算什么？', '你相信最近流传的那些消息吗？'].map(
              (preset) => (
                <button
                  key={preset}
                  className="btn btn-sm"
                  style={{ fontSize: 10.5 }}
                  onClick={() => setInterviewQ(preset)}
                >
                  {preset}
                </button>
              )
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 330, overflowY: 'auto' }}>
            {interviewMsgs.map((m) => (
              <div
                key={m.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: m.role === 'user' ? 'rgba(75,163,155,0.12)' : 'rgba(10,14,20,0.75)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 11.8,
                  lineHeight: 1.55,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontWeight: 700, fontSize: 11, color: m.role === 'user' ? '#8EE0D8' : '#E8BE76' }}>
                    {m.speakerName}
                  </span>
                  {m.engineUsed && (
                    <span className="pill mono" style={{ fontSize: 9.5, padding: '1px 6px' }}>
                      {m.engineUsed}
                    </span>
                  )}
                </div>
                <div>{m.content}</div>
                {m.innerThought && (
                  <div
                    style={{
                      marginTop: 5,
                      paddingTop: 5,
                      borderTop: '1px dashed rgba(139,127,214,0.35)',
                      color: '#C7BBFF',
                      fontSize: 11,
                    }}
                  >
                    💭 隐藏心声：{m.innerThought}
                  </div>
                )}
              </div>
            ))}
            {interviewBusy && (
              <div style={{ fontSize: 11.5, color: '#E8BE76', padding: '6px 8px' }}>
                💭 {selectedNpc?.name} 正在基于个人记忆思考回复…
              </div>
            )}
          </div>

          <form onSubmit={handleInterview} style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              value={interviewQ}
              onChange={(e) => setInterviewQ(e.target.value)}
              placeholder={`直接追问 ${selectedNpc?.name}…`}
            />
            <button className="btn btn-sm btn-primary" type="submit" disabled={interviewBusy || !interviewQ.trim()}>
              <Send size={12} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
