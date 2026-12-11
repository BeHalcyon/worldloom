import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Info,
  Loader2,
  Rocket,
  Scale,
  Search,
  Sparkles,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  DOMAIN_LAW_PACKS,
  getDomainLawPack,
  inferDomainLawPackId,
  type DomainLawPackId,
  type IngestionSourceKind,
  type ManuscriptAuditCategory,
  type ManuscriptAuditReport,
  type ManuscriptAuditSeverity,
  type ThemeStyle,
  type WorldState,
} from '@worldloom/shared';
import { api } from '../api/client.js';

export interface WorldForgeModalProps {
  onCreated?: (world: WorldState) => void;
  onClose: () => void;
  onForge?: (payload: {
    title?: string;
    seedText: string;
    theme: ThemeStyle;
    agentCount: number;
    domainPackId?: DomainLawPackId;
  }) => Promise<void>;
}

const PRESET_SEEDS: Array<{
  label: string;
  theme: ThemeStyle;
  packId: DomainLawPackId;
  text: string;
}> = [
  {
    label: '历史推演：玄武门前夜（武德九年）',
    theme: 'changan',
    packId: 'ming_fiscal_court',
    text: '武德九年六月初三夜，长安太极宫暗云压城。秦王李世民得知太子李建成与齐王李元吉已密谋明晨借饯行设伏，东宫幕僚魏征连夜进言先下手为强，玄武门守将常何手握宫门钥匙左右摇摆，高祖李渊仍在湖上泛舟不知骨肉刀兵已在咫尺。',
  },
  {
    label: '历史推演：安史之乱前夕（天宝十四载）',
    theme: 'changan',
    packId: 'ming_fiscal_court',
    text: '天宝十四载深秋，长安曲江尚在歌舞升平，范阳驿卒却连夜送来“安禄山借口讨杨国忠起兵十五万南下”的密报。宰相杨国忠坚称“此乃边将吓唬朝廷”，老将哥舒翰病卧府邸，潼关守备空虚，百官与西市胡商在流言四起的长安城里各寻退路。',
  },
  {
    label: '历史推演：1929 华尔街黑色星期四',
    theme: 'corporate',
    packId: 'corporate_runway_labor',
    text: '1929年10月24日上午十点，纽约证券交易所报价纸带延误四十八分钟，保证金追缴电话打爆整条华尔街。摩根财团银行家急商联手托市，散户挤满交易所台阶，金融记者、空头大鳄与美联储官员在恐慌蔓延的三个小时里决定这场崩盘会不会吞没整个时代。',
  },
  {
    label: '高校取消保研名额风波',
    theme: 'corporate',
    packId: 'pr_virality_optics',
    text: '国内某顶尖高校人工智能学院突然发布草案，计划将传统绩点保研名额削减50%，改为综合企业实战与匿名答辩评审。消息在校园BBS与家长群瞬间引爆，保研边缘生、科研竞赛派、青年教授、教务处长与校友企业代表在教学楼、咖啡馆与匿名论坛展开激烈博弈。',
  },
  {
    label: '火星穹顶发现未知地底信号',
    theme: 'frostpunk',
    packId: 'geopolitics_supply_chain',
    text: '2038年火星第一殖民地「赫利俄斯站」钻井队在冰层下三公里处探测到规律的未知脉冲信号，同时地球补给船因太阳风暴延期40天。站长主张封锁消息防恐慌，首席地质学家坚持公开给全人类，安全官怀疑是竞争基地干扰，而居民区已经开始疯传外星微生物谣言。',
  },
];

const SOURCE_KINDS: Array<{
  id: IngestionSourceKind;
  label: string;
  desc: string;
  sampleTitle: string;
  sampleTheme: ThemeStyle;
  samplePack: DomainLawPackId;
  sampleText: string;
}> = [
  {
    id: 'novel_manuscript',
    label: '小说前几章草稿',
    desc: '检查信息差穿帮、人设防降智、硬资源漏洞，并直接开机演活续写剧情',
    sampleTitle: '《江南漕运密账》前三章草稿',
    sampleTheme: 'changan',
    samplePack: 'ming_fiscal_court',
    sampleText:
      '第一章 寒雨漕帮\n隆庆二年冬，扬州钞关灯火通明。新任漕运总督顾清晏刚下官船，便听师爷林默低声禀报：江北三处官仓实存余粮不足两成，却在呈送户部的题本里报了八成满仓。知府周文远设宴接风，席间举杯称“今岁风调雨顺，绝无亏空”，盐商沈万通则在屏风后递来三万两银票作为“河工孝敬”。\n\n第二章 暗巷密报\n子时未过，码头苦力首领陆三突然闯入行辕，开口便质问顾清晏：“大人既然在京城早已知晓周文远勾结司礼监挪用赈灾银，为何今日席上还要替沈万通说话？”顾清晏大惊，反问他如何得知京城密疏内容。与此同时，盐运使赵秉德已暗中派快马南下通知总督衙门截留所有账册。',
  },
  {
    id: 'meeting_brief',
    label: '真实会议与谈判纪要',
    desc: '识别利益方盲区与算术硬伤，生成高难红蓝对抗拷问题并模拟各方桌下反应',
    sampleTitle: 'Q4 降本增效与组织调整闭门会纪要',
    sampleTheme: 'corporate',
    samplePack: 'corporate_runway_labor',
    sampleText:
      '会议时间：周四 20:30 闭门经营会\n参会人：CEO 陈默、CFO 林岚、CTO 周屹、HRD 苏晴、大客户VP 许峰\n核心议题：\n1. CFO 林岚指出当前账面现金流跑道仅剩 9 个月，董事会在下周例会上要求立即将月度烧钱率压降 30%，否则暂停过桥融资。\n2. HRD 苏晴提出裁撤非核心研发线 25% 人员，但为节省当期现金建议采用“绩效优化+转岗”替代全额 N+1 赔偿。\n3. CTO 周屹强烈反对，警告核心算法与生产库权限高度集中在 4 位资深架构师手中，一旦补偿方案走漏风声，大客户 SLA 与交付将直接瘫痪。\n4. VP 许峰表示下月续约期临近，竞对已开始高薪接触研发骨干，要求管理层对外发布“全员稳定、绝不裁员”的内部信安抚人心。',
  },
  {
    id: 'crisis_plan',
    label: '危机公关与政策预案',
    desc: '预演史翠珊反噬、时间线打脸与金主解约红线，提前进行高危舆情压力彩排',
    sampleTitle: '核心产品安全质疑 48 小时危机公关预案',
    sampleTheme: 'corporate',
    samplePack: 'pr_virality_optics',
    sampleText:
      '事件背景：今日 14:00，某百万粉丝测评博主发布拆解视频，质疑我司旗舰款智能设备存在后台静默上传隐私日志与虚标续航问题，话题 2 小时内冲上热搜第 4。\n当前预案草案：\n1. 公关总监唐薇建议立刻联系平台撤下前排热搜，并由法务部向该博主及转发媒体发出严厉律师函，声明“一切均为竞争对手恶意抹黑”。\n2. 研发负责人顾航私下反馈：旧版固件确实存在一段未清理的调试日志上报代码，完整补丁至少需要 36 小时才能推送。\n3. 商务负责人赵琳警告：两家头部线下渠道与明星代言团队已发函要求 12 小时内给出可核验的第三方检测时间线，否则将触发合同解约条款。',
  },
];

const SEVERITY_META: Record<
  ManuscriptAuditSeverity,
  { label: string; color: string; bg: string; border: string }
> = {
  high: {
    label: '高危漏洞',
    color: '#FF9A8B',
    bg: 'rgba(224, 90, 71, 0.16)',
    border: 'rgba(224, 90, 71, 0.5)',
  },
  medium: {
    label: '中度隐患',
    color: '#F5D28B',
    bg: 'rgba(212, 163, 89, 0.15)',
    border: 'rgba(212, 163, 89, 0.45)',
  },
  low: {
    label: '优化提示',
    color: '#8EE0D8',
    bg: 'rgba(75, 163, 155, 0.14)',
    border: 'rgba(75, 163, 155, 0.42)',
  },
};

const CATEGORY_LABELS: Record<ManuscriptAuditCategory, string> = {
  epistemic_leak: '信息差穿帮',
  character_ooc: '人设防降智',
  resource_gap: '硬约束缺失',
  stakeholder_blindspot: '关键盲区',
  pacing: '冲突节奏',
};

const DomainLawPackSelector: React.FC<{
  value: DomainLawPackId;
  onChange: (packId: DomainLawPackId) => void;
  recommendedId?: DomainLawPackId;
  testIdPrefix: string;
}> = ({ value, onChange, recommendedId, testIdPrefix }) => {
  const activePack = getDomainLawPack(value);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.8, fontWeight: 700, color: '#E8BE76' }}>
          <Scale size={13} color="#E8BE76" />
          <span>挂载现实硬规律包（Domain Law Pack）</span>
        </div>
        {recommendedId && recommendedId !== 'none' && recommendedId !== value && (
          <button
            type="button"
            className="btn btn-sm btn-teal"
            style={{ padding: '2px 8px', fontSize: 10.8 }}
            onClick={() => onChange(recommendedId)}
          >
            <Sparkles size={11} />
            采用智能推荐：{getDomainLawPack(recommendedId)?.name}
          </button>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: 7,
        }}
      >
        {/* Free Sandbox (None) */}
        <button
          type="button"
          onClick={() => onChange('none')}
          data-testid={`${testIdPrefix}-pack-none`}
          style={{
            textAlign: 'left',
            padding: '8px 10px',
            borderRadius: 9,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            background:
              value === 'none'
                ? 'rgba(232, 223, 200, 0.1)'
                : 'rgba(11, 15, 22, 0.62)',
            border: `1px solid ${value === 'none' ? '#E8BE76' : 'var(--border-subtle)'}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
            <strong style={{ fontSize: 11.8, color: '#F3EBDA' }}>自由推演（不锁定）</strong>
            {value === 'none' && <Check size={12} color="#E8BE76" />}
          </div>
          <div style={{ fontSize: 10.5, color: '#8F9BB0', lineHeight: 1.4 }}>
            不挂载额外行业硬账本，沿通用社交动力学自由演化
          </div>
        </button>

        {/* Pluggable Domain Law Packs */}
        {DOMAIN_LAW_PACKS.map((pack) => {
          const active = value === pack.id;
          const isRec = recommendedId === pack.id;
          return (
            <button
              key={pack.id}
              type="button"
              onClick={() => onChange(pack.id)}
              data-testid={`${testIdPrefix}-pack-${pack.id}`}
              style={{
                textAlign: 'left',
                padding: '8px 10px',
                borderRadius: 9,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                background: active
                  ? `linear-gradient(155deg, ${pack.badgeColor}26, rgba(16, 22, 33, 0.94))`
                  : 'rgba(11, 15, 22, 0.62)',
                border: `1px solid ${active ? pack.badgeColor : 'var(--border-subtle)'}`,
                boxShadow: active ? `0 0 0 1px ${pack.badgeColor}55` : 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: pack.badgeColor,
                      flexShrink: 0,
                    }}
                  />
                  <strong
                    style={{
                      fontSize: 11.6,
                      color: '#FAF2E1',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {pack.name}
                  </strong>
                </span>
                {active ? (
                  <Check size={12} color={pack.badgeColor} style={{ flexShrink: 0 }} />
                ) : isRec ? (
                  <span
                    style={{
                      fontSize: 9.5,
                      padding: '1px 5px',
                      borderRadius: 99,
                      background: 'rgba(75, 163, 155, 0.2)',
                      color: '#8EE0D8',
                      border: '1px solid rgba(75, 163, 155, 0.45)',
                      flexShrink: 0,
                    }}
                  >
                    推荐
                  </span>
                ) : null}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {pack.initialLedger.map((item) => (
                  <span
                    key={item.id}
                    className="mono"
                    style={{
                      fontSize: 9.8,
                      padding: '1px 5px',
                      borderRadius: 4,
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(232, 223, 200, 0.1)',
                      color: item.invertTone ? '#FFABA0' : '#E7D8B7',
                    }}
                  >
                    {item.label} {item.value}
                    {item.unit}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {activePack && (
        <div
          style={{
            padding: '7px 10px',
            borderRadius: 8,
            background: `${activePack.badgeColor}14`,
            border: `1px solid ${activePack.badgeColor}42`,
            fontSize: 11.2,
            color: '#DFD6C3',
            lineHeight: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span>
            <strong style={{ color: '#FAF2E1' }}>已挂载《{activePack.name}》：</strong>
            {activePack.summary}
          </span>
          <span className="pill mono" style={{ fontSize: 10, color: '#F3D28B', borderColor: `${activePack.badgeColor}66` }}>
            {activePack.initialLedger.length} 项硬账本 + {activePack.institutionalRules.length} 条铁律
          </span>
        </div>
      )}
    </div>
  );
};

export const WorldForgeModal: React.FC<WorldForgeModalProps> = ({
  onCreated,
  onClose,
  onForge,
}) => {
  const [activeTab, setActiveTab] = useState<'seed' | 'ingest'>('seed');

  // ---- Tab 1: One-Line Seed Forge State ------------------------------------
  const [title, setTitle] = useState('');
  const [seedText, setSeedText] = useState(PRESET_SEEDS[0].text);
  const [theme, setTheme] = useState<ThemeStyle>(PRESET_SEEDS[0].theme);
  const [agentCount, setAgentCount] = useState(12);
  const [domainPackId, setDomainPackId] = useState<DomainLawPackId>(PRESET_SEEDS[0].packId);
  const [forging, setForging] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  // ---- Tab 2: Long-Text / Manuscript / Meeting Ingestion State -------------
  const [sourceKind, setSourceKind] = useState<IngestionSourceKind>('novel_manuscript');
  const [ingestTitle, setIngestTitle] = useState('');
  const [documentText, setDocumentText] = useState('');
  const [ingestTheme, setIngestTheme] = useState<ThemeStyle>('changan');
  const [ingestAgentCount, setIngestAgentCount] = useState(10);
  const [ingestDomainPackId, setIngestDomainPackId] = useState<DomainLawPackId>('ming_fiscal_court');
  const [draggingFile, setDraggingFile] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [launchingIngest, setLaunchingIngest] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [auditReport, setAuditReport] = useState<ManuscriptAuditReport | null>(null);
  const [copiedPromptIdx, setCopiedPromptIdx] = useState<number | null>(null);

  const recommendedSeedPack = useMemo(
    () => inferDomainLawPackId(seedText, theme),
    [seedText, theme]
  );
  const recommendedIngestPack = useMemo(
    () => auditReport?.recommendedPackId || inferDomainLawPackId(documentText, ingestTheme),
    [auditReport, documentText, ingestTheme]
  );

  const handleSeedFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const text = reader.result.slice(0, 3500);
        setSeedText(text);
        if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
        setDomainPackId(inferDomainLawPackId(text, theme));
      }
    };
    reader.readAsText(file);
  };

  const loadIngestFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const text = reader.result.slice(0, 18000);
        setDocumentText(text);
        if (!ingestTitle) setIngestTitle(file.name.replace(/\.[^.]+$/, ''));
        const inferred = inferDomainLawPackId(text, ingestTheme);
        if (inferred !== 'none') {
          setIngestDomainPackId(inferred);
          const pack = getDomainLawPack(inferred);
          if (pack) setIngestTheme(pack.themeHint);
        }
        setAuditReport(null);
        setIngestError(null);
      }
    };
    reader.readAsText(file);
  };

  const handleIngestFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadIngestFile(file);
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadIngestFile(file);
  };

  const handleForgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (seedText.trim().length < 10) {
      setSeedError('请输入至少 10 个字的场景设定、新闻或故事种子文本。');
      return;
    }
    setSeedError(null);
    setForging(true);
    try {
      const payload = {
        title: title.trim() || undefined,
        seedText: seedText.trim(),
        theme,
        agentCount,
        domainPackId,
      };
      if (onCreated) {
        const res = await api.forgeWorld(payload);
        onCreated(res.world);
      } else if (onForge) {
        await onForge(payload);
      } else {
        const res = await api.forgeWorld(payload);
        if (res.world) onClose();
      }
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : String(err));
      setForging(false);
    }
  };

  const handleRunAudit = async () => {
    if (documentText.trim().length < 20) {
      setIngestError('请先粘贴至少 20 字的小说草稿、会议纪要或预案文本，或拖入 .md / .txt 文档。');
      return;
    }
    setIngestError(null);
    setAuditing(true);
    try {
      const res = await api.ingestDocument({
        title: ingestTitle.trim() || undefined,
        documentText: documentText.trim(),
        sourceKind,
        theme: ingestTheme,
        domainPackId: ingestDomainPackId,
        agentCount: ingestAgentCount,
        auditOnly: true,
      });
      setAuditReport(res.audit);
      if (!ingestTitle.trim() && res.audit.detectedTitle) {
        setIngestTitle(res.audit.detectedTitle);
      }
    } catch (err) {
      setIngestError(err instanceof Error ? err.message : String(err));
    } finally {
      setAuditing(false);
    }
  };

  const handleLaunchIngestWorld = async () => {
    if (documentText.trim().length < 20) {
      setIngestError('请先粘贴至少 20 字的文本或上传 .md / .txt 文档后再开机演活。');
      return;
    }
    setIngestError(null);
    setLaunchingIngest(true);
    try {
      const res = await api.ingestDocument({
        title: ingestTitle.trim() || undefined,
        documentText: documentText.trim(),
        sourceKind,
        theme: ingestTheme,
        domainPackId: ingestDomainPackId,
        agentCount: ingestAgentCount,
        auditOnly: false,
      });
      if (res.audit) setAuditReport(res.audit);
      if (res.world) {
        if (onCreated) {
          onCreated(res.world);
        } else {
          onClose();
        }
      } else {
        setIngestError('文档解析完成，但未能生成可运行世界，请补充更多人物与冲突细节后重试。');
        setLaunchingIngest(false);
      }
    } catch (err) {
      setIngestError(err instanceof Error ? err.message : String(err));
      setLaunchingIngest(false);
    }
  };

  const handleCopyPrompt = (text: string, idx: number) => {
    try {
      void navigator.clipboard.writeText(text);
      setCopiedPromptIdx(idx);
      window.setTimeout(() => setCopiedPromptIdx((cur) => (cur === idx ? null : cur)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const activeSourceMeta = SOURCE_KINDS.find((s) => s.id === sourceKind) || SOURCE_KINDS[0];

  return (
    <div className="modal-backdrop" onClick={onClose} data-testid="world-forge-modal">
      <div
        className="modal-card"
        style={{
          width: 'min(920px, 95vw)',
          maxHeight: '90vh',
          borderColor: 'rgba(212, 163, 89, 0.52)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="modal-header"
          style={{
            padding: '14px 20px',
            background: 'linear-gradient(135deg, rgba(212, 163, 89, 0.12), rgba(75, 163, 155, 0.08) 65%, rgba(16, 22, 33, 0.5))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <Wand2 size={19} color="#E8BE76" style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div className="serif" style={{ fontSize: 17.5, fontWeight: 900, color: '#FAF3E3' }}>
                自定义世界工坊 · 锻造沙盘与长文逻辑体检
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA4B5', marginTop: 1 }}>
                一句话挂载现实硬规律包锻造世界，或直接导入小说草稿 / 会议纪要 / 危机预案做防降智体检并开机演活
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClose}
            aria-label="关闭世界工坊"
            style={{ flexShrink: 0, padding: 6 }}
          >
            <X size={16} />
          </button>
        </div>

        {/* 2 Clear Top Tabs */}
        <div className="tab-bar" style={{ padding: '4px 16px 0' }}>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'seed' ? 'active' : ''}`}
            onClick={() => setActiveTab('seed')}
            data-testid="forge-tab-seed"
            style={{ fontSize: 12.5, padding: '10px 12px', fontWeight: activeTab === 'seed' ? 700 : 500 }}
          >
            <Wand2 size={14} />
            一句话锻造世界
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'ingest' ? 'active' : ''}`}
            onClick={() => setActiveTab('ingest')}
            data-testid="forge-tab-ingest"
            style={{ fontSize: 12.5, padding: '10px 12px', fontWeight: activeTab === 'ingest' ? 700 : 500 }}
          >
            <FileText size={14} />
            导入长文 / 小说草稿 / 会议纪要（逻辑体检 + 开机演活）
          </button>
        </div>

        {/* TAB 1: One-Line Seed World Forge */}
        {activeTab === 'seed' ? (
          <form
            className="modal-body"
            onSubmit={handleForgeSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '16px 20px' }}
          >
            <div>
              <div className="section-title">快速填入高传播度种子灵感</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {PRESET_SEEDS.map((p) => (
                  <button
                    type="button"
                    key={p.label}
                    className="btn btn-sm"
                    onClick={() => {
                      setSeedText(p.text);
                      setTheme(p.theme);
                      setTitle(p.label);
                      setDomainPackId(p.packId);
                    }}
                  >
                    <Sparkles size={11} color="#D4A359" />
                    {p.label}
                  </button>
                ))}
                <label className="btn btn-sm btn-teal" style={{ cursor: 'pointer' }}>
                  <Upload size={11} />
                  上传 .txt / .md 文档
                  <input
                    type="file"
                    accept=".txt,.md,.json"
                    style={{ display: 'none' }}
                    onChange={handleSeedFileUpload}
                  />
                </label>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 190px 120px', gap: 10 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>
                  世界标题（可选）
                </label>
                <input
                  className="input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="留空将根据种子材料自动提炼"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>
                  2.5D 美术地貌
                </label>
                <select
                  className="select"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as ThemeStyle)}
                >
                  <option value="corporate">现代都市 · 霓虹写字楼</option>
                  <option value="frostpunk">科幻极地 · 封闭庇护所</option>
                  <option value="coastal">海湾小镇 · 公民社区</option>
                  <option value="changan">古典坊市 · 烟火长街</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>
                  角色数量
                </label>
                <select
                  className="select mono"
                  value={agentCount}
                  onChange={(e) => setAgentCount(Number(e.target.value))}
                >
                  <option value={8}>8 位角色</option>
                  <option value={10}>10 位角色</option>
                  <option value={12}>12 位角色</option>
                  <option value={14}>14 位角色</option>
                </select>
              </div>
            </div>

            {/* Domain Law Pack Selector */}
            <DomainLawPackSelector
              value={domainPackId}
              onChange={(packId) => {
                setDomainPackId(packId);
                const pack = getDomainLawPack(packId);
                if (pack) setTheme(pack.themeHint);
              }}
              recommendedId={recommendedSeedPack}
              testIdPrefix="forge-seed"
            />

            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>
                种子材料（新闻 / 政策 / 故事冲突 / 真实事件背景）
              </label>
              <textarea
                className="textarea"
                rows={5}
                value={seedText}
                onChange={(e) => setSeedText(e.target.value)}
                placeholder="在此输入或粘贴你想推演的任何群体场景……"
              />
            </div>

            {seedError && (
              <div
                style={{
                  fontSize: 12,
                  color: '#FF8B7B',
                  padding: '8px 10px',
                  borderRadius: 7,
                  background: 'rgba(224, 90, 71, 0.14)',
                  border: '1px solid rgba(224, 90, 71, 0.35)',
                }}
              >
                {seedError}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" onClick={onClose}>
                取消
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={forging}
                data-testid="forge-submit-btn"
                style={{ padding: '9px 20px' }}
              >
                {forging ? <Loader2 size={14} className="story-spin" /> : <Wand2 size={14} />}
                {forging ? '正在抽取本体并锻造 2.5D 世界…' : '立即锻造并进入沙盘'}
              </button>
            </div>
          </form>
        ) : (
          /* TAB 2: Long Document / Manuscript / Meeting Brief Ingestion + Logic Audit */
          <div
            className="modal-body"
            style={{ display: 'flex', flexDirection: 'column', gap: 13, padding: '16px 20px' }}
          >
            {/* Source Type Pills + 1-Click Sample */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11.5, color: '#9BA6B9', fontWeight: 700 }}>文档类型</span>
                  {SOURCE_KINDS.map((kind) => {
                    const active = sourceKind === kind.id;
                    return (
                      <button
                        key={kind.id}
                        type="button"
                        onClick={() => {
                          setSourceKind(kind.id);
                          setAuditReport(null);
                        }}
                        data-testid={`forge-source-${kind.id}`}
                        style={{
                          padding: '5px 12px',
                          borderRadius: 99,
                          fontSize: 11.8,
                          fontWeight: active ? 700 : 500,
                          cursor: 'pointer',
                          border: `1px solid ${active ? '#E8BE76' : 'rgba(232, 223, 200, 0.16)'}`,
                          background: active ? 'rgba(212, 163, 89, 0.2)' : 'rgba(255,255,255,0.03)',
                          color: active ? '#FAF2DF' : '#A4AEC0',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {kind.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setIngestTitle(activeSourceMeta.sampleTitle);
                    setDocumentText(activeSourceMeta.sampleText);
                    setIngestTheme(activeSourceMeta.sampleTheme);
                    setIngestDomainPackId(activeSourceMeta.samplePack);
                    setAuditReport(null);
                    setIngestError(null);
                  }}
                >
                  <Sparkles size={11} color="#E8BE76" />
                  填入示例「{activeSourceMeta.label}」
                </button>
              </div>
              <div style={{ fontSize: 11.2, color: '#8F9BB0' }}>{activeSourceMeta.desc}</div>
            </div>

            {/* Drag-and-Drop Upload Zone + Long Textarea */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingFile(true);
              }}
              onDragLeave={() => setDraggingFile(false)}
              onDrop={handleDropFile}
              style={{
                borderRadius: 10,
                padding: 10,
                border: `1.5px dashed ${draggingFile ? '#4BA39B' : 'rgba(212, 163, 89, 0.36)'}`,
                background: draggingFile ? 'rgba(75, 163, 155, 0.1)' : 'rgba(10, 14, 21, 0.56)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                transition: 'all 0.15s ease',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11.5, color: '#C5D0E0' }}>
                  <Upload size={13} color="#4BA39B" />
                  <span>
                    {draggingFile
                      ? '松手即可导入该 .md / .txt 文档'
                      : '拖拽 .md / .txt 长文到此处，或在下方直接粘贴稿件 / 纪要原文'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="mono" style={{ fontSize: 10.8, color: '#8F9BB0' }}>
                    {documentText.trim().length} 字
                  </span>
                  <label className="btn btn-sm btn-teal" style={{ cursor: 'pointer', padding: '4px 9px' }}>
                    <Upload size={11} />
                    选择 .md / .txt 文件
                    <input
                      type="file"
                      accept=".md,.txt,text/markdown,text/plain"
                      style={{ display: 'none' }}
                      onChange={handleIngestFileChange}
                    />
                  </label>
                </div>
              </div>

              <textarea
                className="textarea"
                rows={6}
                value={documentText}
                onChange={(e) => setDocumentText(e.target.value)}
                data-testid="forge-ingest-textarea"
                placeholder="粘贴你的小说前几章、真实项目复盘/谈判纪要，或危机公关预案全文……系统将自动抽取人物、派系、隐性利益与信息差漏洞。"
                style={{ background: 'rgba(8, 11, 16, 0.85)' }}
              />
            </div>

            {/* Metadata Controls */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 190px 120px', gap: 10 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>
                  项目 / 剧目名称（可选）
                </label>
                <input
                  className="input"
                  value={ingestTitle}
                  onChange={(e) => setIngestTitle(e.target.value)}
                  placeholder="留空将在体检或开机时自动识别标题"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>
                  沙盘地貌风格
                </label>
                <select
                  className="select"
                  value={ingestTheme}
                  onChange={(e) => setIngestTheme(e.target.value as ThemeStyle)}
                >
                  <option value="corporate">现代都市 · 霓虹写字楼</option>
                  <option value="changan">古典坊市 · 烟火长街</option>
                  <option value="coastal">海湾小镇 · 公民社区</option>
                  <option value="frostpunk">科幻极地 · 封闭庇护所</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>
                  参演角色数
                </label>
                <select
                  className="select mono"
                  value={ingestAgentCount}
                  onChange={(e) => setIngestAgentCount(Number(e.target.value))}
                >
                  <option value={8}>8 位角色</option>
                  <option value={10}>10 位角色</option>
                  <option value={12}>12 位角色</option>
                  <option value={14}>14 位角色</option>
                </select>
              </div>
            </div>

            {/* Domain Law Pack Selector */}
            <DomainLawPackSelector
              value={ingestDomainPackId}
              onChange={(packId) => {
                setIngestDomainPackId(packId);
                const pack = getDomainLawPack(packId);
                if (pack) setIngestTheme(pack.themeHint);
              }}
              recommendedId={recommendedIngestPack}
              testIdPrefix="forge-ingest"
            />

            {ingestError && (
              <div
                style={{
                  fontSize: 12,
                  color: '#FF9A8B',
                  padding: '8px 11px',
                  borderRadius: 7,
                  background: 'rgba(224, 90, 71, 0.14)',
                  border: '1px solid rgba(224, 90, 71, 0.4)',
                }}
              >
                {ingestError}
              </div>
            )}

            {/* Action Buttons: Audit First vs Launch Directly */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <button type="button" className="btn" onClick={onClose}>
                取消
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-teal"
                  disabled={auditing || launchingIngest}
                  onClick={() => void handleRunAudit()}
                  data-testid="forge-audit-btn"
                  style={{ padding: '8px 16px', fontWeight: 700 }}
                >
                  {auditing ? <Loader2 size={14} className="story-spin" /> : <Search size={14} />}
                  {auditing ? '正在深度扫描逻辑漏洞…' : '先做防降智逻辑体检'}
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={auditing || launchingIngest}
                  onClick={() => void handleLaunchIngestWorld()}
                  data-testid="forge-ingest-launch-btn"
                  style={{ padding: '8px 18px' }}
                >
                  {launchingIngest ? <Loader2 size={14} className="story-spin" /> : <Rocket size={14} />}
                  {launchingIngest ? '正在构建角色并开机演活…' : '开机演活 / 进入红蓝彩排'}
                </button>
              </div>
            </div>

            {/* ManuscriptAuditReport Card */}
            {auditReport && (
              <div
                data-testid="forge-audit-report"
                className="section-card"
                style={{
                  background: 'linear-gradient(165deg, rgba(22, 29, 43, 0.96), rgba(12, 16, 24, 0.98))',
                  borderColor: 'rgba(75, 163, 155, 0.48)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                {/* Audit Header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <CheckCircle2 size={15} color="#4BA39B" />
                      <span className="serif" style={{ fontSize: 15, fontWeight: 800, color: '#FAF2DF' }}>
                        防降智逻辑体检报告 · 《{auditReport.detectedTitle}》
                      </span>
                      <span className="pill mono" style={{ fontSize: 10.5, color: '#8EE0D8', borderColor: 'rgba(75,163,155,0.45)' }}>
                        抽取 {auditReport.extractedCharacters.length} 位人物 · 检出 {auditReport.continuityIssues.length} 项提示
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#C6D1E2', lineHeight: 1.55, marginTop: 4 }}>
                      {auditReport.summary}
                    </div>
                  </div>

                  {/* Recommended Domain Pack Badge */}
                  {(() => {
                    const recPack = getDomainLawPack(auditReport.recommendedPackId);
                    if (!recPack) return null;
                    const alreadyApplied = ingestDomainPackId === recPack.id;
                    return (
                      <div
                        style={{
                          padding: '7px 10px',
                          borderRadius: 8,
                          background: `${recPack.badgeColor}18`,
                          border: `1px solid ${recPack.badgeColor}55`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                          flexShrink: 0,
                        }}
                      >
                        <div style={{ fontSize: 10.5, color: '#A4AEC0' }}>推荐现实硬规律包</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <strong style={{ fontSize: 12, color: '#FAF2DF' }}>{recPack.name}</strong>
                          {alreadyApplied ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, color: '#8EE0D8' }}>
                              <Check size={10} />
                              已选用
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ padding: '2px 7px', fontSize: 10.5 }}
                              onClick={() => {
                                setIngestDomainPackId(recPack.id);
                                setIngestTheme(recPack.themeHint);
                              }}
                            >
                              一键挂载
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Continuity Issues */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div className="section-title" style={{ marginBottom: 0 }}>
                    <span>连续性与防降智诊断项</span>
                    <span className="mono" style={{ fontSize: 10.5, color: '#8F9BB0' }}>
                      {auditReport.continuityIssues.length} 条
                    </span>
                  </div>
                  {auditReport.continuityIssues.length === 0 ? (
                    <div style={{ fontSize: 12, color: '#8EE0D8', padding: '6px 2px' }}>
                      未发现明显硬伤，可直接点击「开机演活」让角色进场实测博弈！
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      {auditReport.continuityIssues.map((issue) => {
                        const sev = SEVERITY_META[issue.severity] || SEVERITY_META.medium;
                        return (
                          <div
                            key={issue.id}
                            style={{
                              padding: '9px 11px',
                              borderRadius: 8,
                              background: sev.bg,
                              border: `1px solid ${sev.border}`,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 4,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                              {issue.severity === 'high' ? (
                                <AlertCircle size={13} color={sev.color} />
                              ) : issue.severity === 'medium' ? (
                                <AlertTriangle size={13} color={sev.color} />
                              ) : (
                                <Info size={13} color={sev.color} />
                              )}
                              <span
                                className="pill"
                                style={{
                                  fontSize: 10,
                                  padding: '1px 6px',
                                  borderColor: sev.border,
                                  color: sev.color,
                                  background: 'rgba(0,0,0,0.22)',
                                }}
                              >
                                {sev.label}
                              </span>
                              <span className="pill" style={{ fontSize: 10, padding: '1px 6px', color: '#D3DCEB' }}>
                                {CATEGORY_LABELS[issue.category] || issue.category}
                              </span>
                              <strong style={{ fontSize: 12.2, color: '#FAF2E1' }}>{issue.title}</strong>
                            </div>
                            <div style={{ fontSize: 11.8, color: '#DCE3EF', lineHeight: 1.5 }}>{issue.detail}</div>
                            <div style={{ fontSize: 11.2, color: '#F3D28B', lineHeight: 1.45 }}>
                              <strong>修复 / 彩排建议：</strong>
                              {issue.suggestion}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Extracted Cast Chips */}
                {auditReport.extractedCharacters.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <div className="section-title" style={{ marginBottom: 0 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Users size={12.5} color="#E8BE76" />
                        已抽取关键人物与隐性议程（Cast Chips）
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
                        gap: 7,
                      }}
                    >
                      {auditReport.extractedCharacters.map((ch, i) => (
                        <div
                          key={`${ch.name}_${i}`}
                          style={{
                            padding: '7px 9px',
                            borderRadius: 8,
                            background: 'rgba(10, 14, 21, 0.72)',
                            border: '1px solid var(--border-subtle)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 3,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 5 }}>
                            <strong style={{ fontSize: 12, color: '#FAF2E1' }}>{ch.name}</strong>
                            <span
                              className="pill"
                              style={{
                                fontSize: 9.8,
                                padding: '1px 6px',
                                color: '#E8BE76',
                                borderColor: 'rgba(212,163,89,0.34)',
                              }}
                            >
                              {ch.faction}
                            </span>
                          </div>
                          <div style={{ fontSize: 10.8, color: '#9BA6B9' }}>{ch.role}</div>
                          <div style={{ fontSize: 10.8, color: '#C8D3E3', lineHeight: 1.4 }}>
                            暗线：{ch.suspectedAgenda}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3 Adversarial Red-Team Rehearsal Prompts */}
                {auditReport.rehearsalPrompts.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <div className="section-title" style={{ marginBottom: 0, color: '#FF9A8B' }}>
                      <span>红蓝对抗彩排拷问题（开机后可直接向关键人物发问）</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {auditReport.rehearsalPrompts.slice(0, 3).map((prompt, idx) => (
                        <div
                          key={idx}
                          style={{
                            padding: '8px 10px',
                            borderRadius: 8,
                            background: 'rgba(224, 90, 71, 0.08)',
                            border: '1px solid rgba(224, 90, 71, 0.3)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                          }}
                        >
                          <div style={{ fontSize: 11.8, color: '#F6E8E2', lineHeight: 1.5 }}>
                            <span className="mono" style={{ color: '#FF9A8B', fontWeight: 800, marginRight: 6 }}>
                              Q{idx + 1}.
                            </span>
                            {prompt}
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => handleCopyPrompt(prompt, idx)}
                            title="复制该拷问题"
                            style={{ flexShrink: 0, padding: '3px 7px', fontSize: 10.8 }}
                          >
                            {copiedPromptIdx === idx ? (
                              <>
                                <Check size={11} color="#8EE0D8" />
                                已复制
                              </>
                            ) : (
                              <>
                                <Copy size={11} />
                                复制
                              </>
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
