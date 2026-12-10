import React, { useState } from 'react';
import { Sparkles, Upload, Wand2, X } from 'lucide-react';
import type { ThemeStyle } from '@worldloom/shared';

interface Props {
  onClose: () => void;
  onForge: (payload: { title?: string; seedText: string; theme: ThemeStyle; agentCount: number }) => Promise<void>;
}

const PRESET_SEEDS = [
  {
    label: '历史推演：玄武门前夜（武德九年）',
    theme: 'changan' as ThemeStyle,
    text: '武德九年六月初三夜，长安太极宫暗云压城。秦王李世民得知太子李建成与齐王李元吉已密谋明晨借饯行设伏，东宫幕僚魏征连夜进言先下手为强，玄武门守将常何手握宫门钥匙左右摇摆，高祖李渊仍在湖上泛舟不知骨肉刀兵已在咫尺。',
  },
  {
    label: '历史推演：安史之乱前夕（天宝十四载）',
    theme: 'changan' as ThemeStyle,
    text: '天宝十四载深秋，长安曲江尚在歌舞升平，范阳驿卒却连夜送来“安禄山借口讨杨国忠起兵十五万南下”的密报。宰相杨国忠坚称“此乃边将吓唬朝廷”，老将哥舒翰病卧府邸，潼关守备空虚，百官与西市胡商在流言四起的长安城里各寻退路。',
  },
  {
    label: '历史推演：1929 华尔街黑色星期四',
    theme: 'corporate' as ThemeStyle,
    text: '1929年10月24日上午十点，纽约证券交易所报价纸带延误四十八分钟，保证金追缴电话打爆整条华尔街。摩根财团银行家急商联手托市，散户挤满交易所台阶，金融记者、空头大鳄与美联储官员在恐慌蔓延的三个小时里决定这场崩盘会不会吞没整个时代。',
  },
  {
    label: '高校取消保研名额风波',
    theme: 'corporate' as ThemeStyle,
    text: '国内某顶尖高校人工智能学院突然发布草案，计划将传统绩点保研名额削减50%，改为综合企业实战与匿名答辩评审。消息在校园BBS与家长群瞬间引爆，保研边缘生、科研竞赛派、青年教授、教务处长与校友企业代表在教学楼、咖啡馆与匿名论坛展开激烈博弈。',
  },
  {
    label: '火星穹顶发现未知地底信号',
    theme: 'frostpunk' as ThemeStyle,
    text: '2038年火星第一殖民地「赫利俄斯站」钻井队在冰层下三公里处探测到规律的未知脉冲信号，同时地球补给船因太阳风暴延期40天。站长主张封锁消息防恐慌，首席地质学家坚持公开给全人类，安全官怀疑是竞争基地干扰，而居民区已经开始疯传外星微生物谣言。',
  },
];

export const WorldForgeModal: React.FC<Props> = ({ onClose, onForge }) => {
  const [title, setTitle] = useState('');
  const [seedText, setSeedText] = useState(PRESET_SEEDS[0].text);
  const [theme, setTheme] = useState<ThemeStyle>('corporate');
  const [agentCount, setAgentCount] = useState(12);
  const [forging, setForging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSeedText(reader.result.slice(0, 3500));
        if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    };
    reader.readAsText(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (seedText.trim().length < 10) {
      setError('请输入至少 10 个字的场景设定、新闻或故事种子文本。');
      return;
    }
    setError(null);
    setForging(true);
    try {
      await onForge({ title: title.trim() || undefined, seedText: seedText.trim(), theme, agentCount });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setForging(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ width: 'min(760px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Wand2 size={18} color="#E8BE76" />
            <div>
              <div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>
                自定义世界工坊 · 写下任意故事或历史节点
              </div>
              <div style={{ fontSize: 11.5, color: '#9BA4B5' }}>
                粘贴一段真实历史、热点新闻或你写了一半的小说设定，几秒钟长出一张住着 12 位活角色的新沙盘
              </div>
            </div>
          </div>
          <button className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
                  }}
                >
                  <Sparkles size={11} color="#D4A359" />
                  {p.label}
                </button>
              ))}
              <label className="btn btn-sm btn-teal" style={{ cursor: 'pointer' }}>
                <Upload size={11} />
                上传 .txt / .md 文档
                <input type="file" accept=".txt,.md,.json" style={{ display: 'none' }} onChange={handleFileUpload} />
              </label>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 180px 120px', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>世界标题（可选）</label>
              <input
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="留空将根据种子材料自动提炼"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>2.5D 美术地貌</label>
              <select className="select" value={theme} onChange={(e) => setTheme(e.target.value as ThemeStyle)}>
                <option value="corporate">现代都市 · 霓虹写字楼</option>
                <option value="frostpunk">科幻极地 · 封闭庇护所</option>
                <option value="coastal">海湾小镇 · 公民社区</option>
                <option value="changan">古典坊市 · 烟火长街</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>角色数量</label>
              <select className="select mono" value={agentCount} onChange={(e) => setAgentCount(Number(e.target.value))}>
                <option value={8}>8 位角色</option>
                <option value={10}>10 位角色</option>
                <option value={12}>12 位角色</option>
                <option value={14}>14 位角色</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 11.5, color: '#A4AEC0', marginBottom: 4 }}>
              种子材料（新闻 / 政策 / 故事冲突 / 真实事件背景）
            </label>
            <textarea
              className="textarea"
              rows={6}
              value={seedText}
              onChange={(e) => setSeedText(e.target.value)}
              placeholder="在此输入或粘贴你想推演的任何群体场景……"
            />
          </div>

          {error && <div style={{ fontSize: 12, color: '#FF8B7B' }}>{error}</div>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={forging} style={{ padding: '9px 20px' }}>
              <Wand2 size={14} />
              {forging ? '正在抽取本体并锻造 2.5D 世界…' : '立即锻造并进入沙盘'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
