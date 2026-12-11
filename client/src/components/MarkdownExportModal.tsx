import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileBarChart2,
  FileText,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildWorldMarkdownExport,
  type MarkdownExportFormat,
  type MarkdownExportResult,
  type WorldState,
} from '@worldloom/shared';
import { api } from '../api/client.js';
import { soundscape } from '../audio/soundscape.js';

interface Props {
  world: WorldState;
  initialFormat?: MarkdownExportFormat;
  onClose: () => void;
}

// ============================================================================
// Lightweight, Safe React Markdown Renderer (Zero external deps / Zero innerHTML)
// Supports headings, blockquotes, tables, bullet lists, hr, bold/italic/code.
// ============================================================================

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`b_${keyIdx++}`} style={{ color: '#FAF2E1', fontWeight: 700 }}>
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`c_${keyIdx++}`}
          className="mono"
          style={{
            padding: '1px 6px',
            borderRadius: 5,
            background: 'rgba(212, 163, 89, 0.14)',
            border: '1px solid rgba(212, 163, 89, 0.28)',
            color: '#F3D28B',
            fontSize: '0.9em',
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`i_${keyIdx++}`} style={{ color: '#B7C5DB', fontStyle: 'italic' }}>
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }
  return nodes;
}

const MarkdownPreview: React.FC<{ markdown: string }> = ({ markdown }) => {
  const blocks = useMemo(() => {
    const lines = markdown.split('\n');
    const elements: React.ReactNode[] = [];
    let i = 0;
    let key = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      if (trimmed === '---' || trimmed === '***') {
        elements.push(
          <hr
            key={`hr_${key++}`}
            style={{
              border: 'none',
              borderTop: '1px solid rgba(232, 223, 200, 0.12)',
              margin: '16px 0',
            }}
          />
        );
        i++;
        continue;
      }

      // Headings
      const hMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
      if (hMatch) {
        const level = hMatch[1].length;
        const content = hMatch[2];
        const stylesByLevel: Record<number, React.CSSProperties> = {
          1: {
            fontSize: 21,
            fontWeight: 900,
            color: '#FAF1DD',
            margin: '4px 0 12px',
            lineHeight: 1.35,
            borderBottom: '1px solid rgba(212, 163, 89, 0.3)',
            paddingBottom: 8,
          },
          2: {
            fontSize: 16.5,
            fontWeight: 800,
            color: '#F1CB84',
            margin: '18px 0 9px',
            lineHeight: 1.4,
          },
          3: {
            fontSize: 14.5,
            fontWeight: 700,
            color: '#9AE3DA',
            margin: '14px 0 7px',
            lineHeight: 1.45,
          },
          4: {
            fontSize: 13.3,
            fontWeight: 700,
            color: '#E8DFCE',
            margin: '12px 0 6px',
            lineHeight: 1.45,
          },
        };
        elements.push(
          <div key={`h_${key++}`} className={level <= 2 ? 'serif' : undefined} style={stylesByLevel[level]}>
            {renderInlineMarkdown(content)}
          </div>
        );
        i++;
        continue;
      }

      // Markdown table
      if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
        const parseRow = (rowStr: string) =>
          rowStr
            .trim()
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => cell.trim());

        const headers = parseRow(trimmed);
        i += 2; // skip header & separator
        const rows: string[][] = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          rows.push(parseRow(lines[i]));
          i++;
        }

        elements.push(
          <div
            key={`tbl_${key++}`}
            style={{
              overflowX: 'auto',
              margin: '10px 0 14px',
              borderRadius: 10,
              border: '1px solid rgba(232, 223, 200, 0.12)',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.2 }}>
              <thead>
                <tr style={{ background: 'rgba(212, 163, 89, 0.1)' }}>
                  {headers.map((h, hIdx) => (
                    <th
                      key={hIdx}
                      style={{
                        textAlign: 'left',
                        padding: '8px 10px',
                        color: '#F1CB84',
                        fontWeight: 700,
                        borderBottom: '1px solid rgba(232, 223, 200, 0.14)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {renderInlineMarkdown(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, rIdx) => (
                  <tr
                    key={rIdx}
                    style={{
                      background: rIdx % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(255,255,255,0.035)',
                    }}
                  >
                    {headers.map((_, cIdx) => (
                      <td
                        key={cIdx}
                        style={{
                          padding: '7px 10px',
                          color: '#DCE3EE',
                          borderBottom: '1px solid rgba(232, 223, 200, 0.06)',
                          verticalAlign: 'top',
                          lineHeight: 1.55,
                        }}
                      >
                        {renderInlineMarkdown(r[cIdx] || '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      // Blockquote block
      if (trimmed.startsWith('>')) {
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        elements.push(
          <blockquote
            key={`q_${key++}`}
            style={{
              margin: '8px 0 11px',
              padding: '9px 13px',
              borderLeft: '3px solid rgba(212, 163, 89, 0.6)',
              background: 'rgba(212, 163, 89, 0.06)',
              borderRadius: '0 8px 8px 0',
              color: '#D9E1EE',
              fontSize: 12.6,
              lineHeight: 1.7,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            {quoteLines.map((ql, qi) => (
              <div key={qi}>{renderInlineMarkdown(ql)}</div>
            ))}
          </blockquote>
        );
        continue;
      }

      // Bullet list
      if (/^[-*]\s+/.test(trimmed)) {
        const listItems: Array<{ indent: number; text: string }> = [];
        while (i < lines.length) {
          const cur = lines[i];
          const curTrim = cur.trim();
          if (/^[-*]\s+/.test(curTrim)) {
            const leadingSpaces = cur.length - cur.trimStart().length;
            listItems.push({ indent: leadingSpaces >= 2 ? 1 : 0, text: curTrim.replace(/^[-*]\s+/, '') });
            i++;
          } else if (curTrim.startsWith('>') && listItems.length > 0) {
            listItems.push({ indent: 2, text: curTrim.replace(/^>\s?/, '') });
            i++;
          } else {
            break;
          }
        }
        elements.push(
          <ul
            key={`ul_${key++}`}
            style={{
              margin: '6px 0 12px',
              paddingLeft: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            {listItems.map((it, idx) =>
              it.indent === 2 ? (
                <li
                  key={idx}
                  style={{
                    listStyle: 'none',
                    marginLeft: 6,
                    padding: '5px 10px',
                    borderLeft: '2px solid rgba(139, 127, 214, 0.55)',
                    background: 'rgba(139, 127, 214, 0.07)',
                    borderRadius: '0 6px 6px 0',
                    fontSize: 12,
                    color: '#C8D3E6',
                    lineHeight: 1.6,
                  }}
                >
                  {renderInlineMarkdown(it.text)}
                </li>
              ) : (
                <li
                  key={idx}
                  style={{
                    marginLeft: it.indent > 0 ? 14 : 0,
                    fontSize: 12.8,
                    color: '#DCE3EE',
                    lineHeight: 1.7,
                  }}
                >
                  {renderInlineMarkdown(it.text)}
                </li>
              )
            )}
          </ul>
        );
        continue;
      }

      // Standard paragraph
      elements.push(
        <p
          key={`p_${key++}`}
          style={{
            margin: '0 0 10px',
            fontSize: 13.2,
            color: '#E5DFD2',
            lineHeight: 1.82,
          }}
        >
          {renderInlineMarkdown(trimmed)}
        </p>
      );
      i++;
    }

    return elements;
  }, [markdown]);

  return <div>{blocks}</div>;
};

// ============================================================================
// Main Creator Studio Export Modal
// ============================================================================

export const MarkdownExportModal: React.FC<Props> = ({
  world,
  initialFormat = 'novel',
  onClose,
}) => {
  const [format, setFormat] = useState<MarkdownExportFormat>(initialFormat);
  const [includeInnerThoughts, setIncludeInnerThoughts] = useState(true);
  const [previewMode, setPreviewMode] = useState<'rendered' | 'raw'>('rendered');
  const [copied, setCopied] = useState(false);

  const [polishing, setPolishing] = useState(false);
  const [polishError, setPolishError] = useState<string | null>(null);
  const [aiCache, setAiCache] = useState<Partial<Record<MarkdownExportFormat, MarkdownExportResult>>>({});
  const [useAiVersion, setUseAiVersion] = useState<Record<MarkdownExportFormat, boolean>>({
    novel: true,
    briefing: true,
  });

  const baseExport = useMemo(
    () =>
      buildWorldMarkdownExport(world, format, {
        includeInnerThoughts,
        includeLedger: true,
      }),
    [world, format, includeInnerThoughts]
  );

  const cachedAi = aiCache[format];
  const activeExport: MarkdownExportResult =
    cachedAi && cachedAi.isAiPolished && useAiVersion[format] ? cachedAi : baseExport;

  const handleDownload = () => {
    const blob = new Blob([activeExport.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeExport.filename;
    a.click();
    URL.revokeObjectURL(url);
    soundscape.cardPlay();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeExport.markdown);
      setCopied(true);
      soundscape.cardPlay();
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = activeExport.markdown;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleAiPolish = async () => {
    setPolishing(true);
    setPolishError(null);
    try {
      const res = await api.exportMarkdown(world.worldId, {
        format,
        includeInnerThoughts,
        includeLedger: true,
        enhanceWithAi: true,
      });
      if (res.result.isAiPolished) {
        setAiCache((prev) => ({ ...prev, [format]: res.result }));
        setUseAiVersion((prev) => ({ ...prev, [format]: true }));
        soundscape.fork();
      } else {
        setPolishError(
          res.result.fallbackReason || '当前未接入外部大模型，已展示完整结构化原稿。'
        );
      }
    } catch (err) {
      setPolishError(err instanceof Error ? err.message : String(err));
    } finally {
      setPolishing(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 130 }}
      onClick={onClose}
      data-testid="markdown-export-modal"
    >
      <div
        className="modal-card"
        style={{
          width: 'min(1060px, 96vw)',
          maxHeight: '93vh',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header" style={{ gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'linear-gradient(135deg, rgba(212, 163, 89, 0.25), rgba(75, 163, 155, 0.2))',
                border: '1px solid rgba(212, 163, 89, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <FileText size={17} color="#F2CC7E" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="serif" style={{ fontSize: 16.5, fontWeight: 900, color: '#FAF1DD' }}>
                创作者与局势导出工坊 · Markdown 一键直出
              </div>
              <div
                style={{
                  fontSize: 11.4,
                  color: '#9BA5B8',
                  marginTop: 2,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                将《{world.title}》一键织成「小说章回稿」或「局势分析简报」，无缝导入 Obsidian / Notion / 飞书
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className={`btn btn-sm ${format === 'novel' ? 'btn-primary' : ''}`}
              data-testid="export-tab-novel"
              onClick={() => {
                setFormat('novel');
                setPolishError(null);
              }}
              style={{ padding: '6px 11px', fontSize: 12 }}
            >
              <BookOpen size={13} />
              小说正文
            </button>
            <button
              type="button"
              className={`btn btn-sm ${format === 'briefing' ? 'btn-teal' : ''}`}
              data-testid="export-tab-briefing"
              onClick={() => {
                setFormat('briefing');
                setPolishError(null);
              }}
              style={{ padding: '6px 11px', fontSize: 12 }}
            >
              <FileBarChart2 size={13} />
              局势分析简报
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onClose} title="关闭">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body: Left Preview Pane + Right Action Rail */}
        <div
          className="modal-body"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 280px',
            gap: 16,
            minHeight: 0,
            flex: 1,
            overflow: 'hidden',
          }}
        >
          {/* Left: Live Markdown Preview */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              borderRadius: 12,
              border: '1px solid rgba(232, 223, 200, 0.14)',
              background: 'rgba(11, 15, 24, 0.88)',
              overflow: 'hidden',
            }}
          >
            {/* Preview Toolbar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '9px 13px',
                borderBottom: '1px solid rgba(232, 223, 200, 0.1)',
                background: 'rgba(18, 24, 38, 0.9)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span
                  className="pill mono"
                  style={{
                    fontSize: 10.5,
                    borderColor: activeExport.isAiPolished
                      ? 'rgba(139, 127, 214, 0.55)'
                      : 'rgba(212, 163, 89, 0.42)',
                    color: activeExport.isAiPolished ? '#D8CEFF' : '#F0CB85',
                  }}
                >
                  {activeExport.isAiPolished
                    ? `✨ AI 作家成书 (${activeExport.engineUsed})`
                    : format === 'novel'
                      ? '⚡ 纯散文直出版 (1ms)'
                      : '⚡ 结构化简报 (1ms)'}
                </span>
                <span className="mono" style={{ fontSize: 11, color: '#9BA5B8' }}>
                  约 {activeExport.wordCount.toLocaleString()} 字
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${previewMode === 'rendered' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setPreviewMode('rendered')}
                  style={{ padding: '4px 9px', fontSize: 11.2 }}
                >
                  <Eye size={12} />
                  排版预览
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${previewMode === 'raw' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setPreviewMode('raw')}
                  style={{ padding: '4px 9px', fontSize: 11.2 }}
                >
                  <Code2 size={12} />
                  Markdown 源码
                </button>
              </div>
            </div>

            {/* Preview Content */}
            <div
              data-testid="markdown-export-preview"
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: previewMode === 'rendered' ? '18px 22px' : '14px 16px',
              }}
            >
              {previewMode === 'rendered' ? (
                <MarkdownPreview markdown={activeExport.markdown} />
              ) : (
                <pre
                  className="mono"
                  style={{
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    fontSize: 12,
                    lineHeight: 1.68,
                    color: '#D8E1F0',
                  }}
                >
                  {activeExport.markdown}
                </pre>
              )}
            </div>
          </div>

          {/* Right: Controls & Action Rail */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              overflowY: 'auto',
              paddingRight: 2,
            }}
          >
            <button
              type="button"
              className="btn btn-primary"
              data-testid="export-download-md"
              style={{
                padding: '12px 14px',
                fontSize: 13.5,
                boxShadow: '0 10px 24px rgba(212, 163, 89, 0.26)',
              }}
              onClick={handleDownload}
            >
              <Download size={16} />
              下载 .md 文件
            </button>

            <button
              type="button"
              className="btn btn-teal"
              data-testid="export-copy-md"
              style={{ padding: '10px 14px', fontSize: 13 }}
              onClick={handleCopy}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? '已复制完整 Markdown！' : '一键复制全文'}
            </button>

            <button
              type="button"
              className="btn"
              data-testid="export-ai-polish"
              disabled={polishing}
              onClick={handleAiPolish}
              style={{
                padding: '10px 14px',
                fontSize: 12.6,
                borderColor: 'rgba(139, 127, 214, 0.5)',
                background: 'rgba(139, 127, 214, 0.13)',
                color: '#E0D9FF',
              }}
            >
              {polishing ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
              {polishing
                ? format === 'novel'
                  ? 'AI 作家正在逐回执笔（约 1~2 分钟）…'
                  : '正在调用大模型深化简报…'
                : format === 'novel'
                  ? 'AI 作家逐回执笔（成书级长篇）'
                  : 'AI 战略深化（决策层简报）'}
            </button>

            {cachedAi && cachedAi.isAiPolished && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: 'rgba(139, 127, 214, 0.1)',
                  border: '1px solid rgba(139, 127, 214, 0.3)',
                  fontSize: 11.4,
                  color: '#D8CEFF',
                }}
              >
                <span>已生成 AI 精修版</span>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  style={{ padding: '2px 7px', fontSize: 11, color: '#F0CB85' }}
                  onClick={() =>
                    setUseAiVersion((prev) => ({ ...prev, [format]: !prev[format] }))
                  }
                >
                  {useAiVersion[format] ? '切回结构原稿' : '切回 AI 精修'}
                </button>
              </div>
            )}

            {polishError && (
              <div
                style={{
                  fontSize: 11.4,
                  color: '#FFA596',
                  background: 'rgba(224, 90, 71, 0.1)',
                  border: '1px solid rgba(224, 90, 71, 0.3)',
                  borderRadius: 8,
                  padding: '8px 10px',
                  lineHeight: 1.5,
                }}
              >
                {polishError}
              </div>
            )}

            {/* Export Options Card */}
            <div
              style={{
                padding: '11px 12px',
                borderRadius: 10,
                background: 'rgba(14, 19, 30, 0.85)',
                border: '1px solid rgba(232, 223, 200, 0.12)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#E8BE76' }}>导出内容选项</div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  fontSize: 12,
                  color: '#DCE3EE',
                  cursor: 'pointer',
                  lineHeight: 1.45,
                }}
              >
                <input
                  type="checkbox"
                  checked={includeInnerThoughts}
                  onChange={(e) => setIncludeInnerThoughts(e.target.checked)}
                  style={{ marginTop: 3, accentColor: '#D4A359' }}
                />
                <span>
                  {format === 'novel'
                    ? '将人物隐藏心理融入叙事描写（关闭则严格保持冷静外部视角）'
                    : '暴露各干系人隐藏议程与心理软肋（上帝视角完整情资）'}
                </span>
              </label>
            </div>

            {/* Run Telemetry Extraction Digest */}
            <div
              style={{
                padding: '11px 12px',
                borderRadius: 10,
                background: 'rgba(14, 19, 30, 0.85)',
                border: '1px solid rgba(232, 223, 200, 0.12)',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#9AE3DA' }}>本次提取实录覆盖</div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 6,
                  fontSize: 11.5,
                  color: '#CFD8E6',
                }}
              >
                <div>推演幕数：<strong>{activeExport.stats.acts}</strong></div>
                <div>1v1 密谈：<strong>{activeExport.stats.dialogues}</strong></div>
                <div>多人对质：<strong>{activeExport.stats.groupConfrontations}</strong></div>
                <div>群像冲突：<strong>{activeExport.stats.npcConfrontations}</strong></div>
                <div>生死拍板：<strong>{activeExport.stats.dilemmas}</strong></div>
                <div>关键铁证：<strong>{activeExport.stats.clues}</strong></div>
                <div>谣言谱系：<strong>{activeExport.stats.rumors}</strong></div>
                <div>世界线数：<strong>{activeExport.stats.branches}</strong></div>
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: '#8D99AE',
                  borderTop: '1px solid rgba(232, 223, 200, 0.08)',
                  paddingTop: 7,
                  lineHeight: 1.5,
                }}
              >
                {format === 'novel'
                  ? '💡 已彻底剔除游戏数值、系统日志与剧本列表，按起承转合编排为纯散文章回；点击上方「AI 作家逐回执笔」可由大模型逐回写成出版级长篇小说。'
                  : '💡 适合历史考据、组织复盘与策略推演：内置五维起止表、硬账本审计、干系人矩阵与谣言溯源。'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
