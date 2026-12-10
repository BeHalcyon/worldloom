import type { NpcAgent, SimulationReport, WorldState } from '@worldloom/shared';
import { LocalTemporalGraphRAG } from '../graph/graphRag.js';
import { resolvePlayerAddressal } from '../llm/localCognitive.js';
import type { ProviderManager } from '../llm/providerManager.js';

function classifyEndingArchetype(world: WorldState): {
  title: string;
  badge: string;
  headline: string;
  subHeadline: string;
} {
  const v = world.environment.vitals;
  if (v.panic >= 72 && v.order <= 42) {
    return {
      title: '谣言雪崩 · 失控狂潮',
      badge: '级联失控',
      headline: `《${world.title}》跌入恐慌漩涡：谣言撕裂最后防线`,
      subHeadline: `秩序降至 ${Math.round(v.order)}、恐慌高达 ${Math.round(v.panic)}，群体情绪彻底接管局面`,
    };
  }
  if (v.trust >= 64 && v.order >= 60 && v.panic <= 42) {
    return {
      title: '暗流和解 · 理性软着陆',
      badge: '共识重塑',
      headline: `跨越猜忌高墙：《${world.title}》奇迹般稳住局面`,
      subHeadline: `信任回升至 ${Math.round(v.trust)}，关键斡旋者成功截断谣言级联`,
    };
  }
  if (v.order >= 68 && v.trust <= 44) {
    return {
      title: '铁腕稳态 · 沉默高压',
      badge: '高压秩序',
      headline: `表面风平浪静下的暗涌：秩序压倒信任的代价`,
      subHeadline: `秩序维持 ${Math.round(v.order)}，但信任仅剩 ${Math.round(v.trust)}，地下不满持续积蓄`,
    };
  }
  if (v.resources <= 34) {
    return {
      title: '资源绝境 · 生存博弈',
      badge: '稀缺危机',
      headline: `库存告急引发抢兑潮：《${world.title}》进入零和时刻`,
      subHeadline: `资源跌至 ${Math.round(v.resources)}，自保与囤积压倒一切理想主义`,
    };
  }
  return {
    title: '脆弱平衡 · 悬崖对峙',
    badge: '多方角力',
    headline: `风暴眼中的拉锯战：《${world.title}》尚未尘埃落定`,
    subHeadline: `秩序 ${Math.round(v.order)} / 信任 ${Math.round(v.trust)} / 恐慌 ${Math.round(v.panic)}，下一枚筹码将决定结局`,
  };
}

/**
 * OracleAgent (MiroFish ReportAgent 2.0)
 *
 * Synthesizes multi-dimensional predictive intelligence reports, answers
 * GraphRAG-grounded analytical questions, and conducts in-character NPC interviews
 * at ANY tick of the simulation (not blocked on end-of-run deadlock!).
 */
export class OracleAgent {
  constructor(private readonly providerManager: ProviderManager) {}

  public async generateReport(world: WorldState): Promise<SimulationReport> {
    const branchLabel =
      world.branches.find((b) => b.id === world.activeBranchId)?.label || '世界线 α';
    const archetype = classifyEndingArchetype(world);
    const v = world.environment.vitals;

    const topTurning = world.events
      .filter((e) => e.severity === 'critical' || e.severity === 'high' || e.kind === 'intervention')
      .slice(-5);

    const factionVerdicts = world.factions.map((f) => {
      const members = world.npcs.filter((n) => n.factionId === f.id);
      const avgHope = members.reduce((s, m) => s + m.emotions.hope, 0) / Math.max(1, members.length);
      const avgAnger = members.reduce((s, m) => s + m.emotions.anger, 0) / Math.max(1, members.length);
      const outcome =
        f.influence >= 65
          ? `占据话语权高地（影响力 ${f.influence}），成功将核心议程推向全场焦点。`
          : avgAnger > 60
            ? `情绪激烈反弹（凝聚力 ${f.cohesion}），正在酝酿更具对抗性的下一步行动。`
            : avgHope > 58
              ? `保持审慎乐观，成为跨阵营沟通与温和妥协的潜在桥梁。`
              : `陷入防御性观望，内部意见出现分化迹象。`;
      return {
        factionName: f.name,
        color: f.color,
        outcome,
        influenceEnd: f.influence,
      };
    });

    const rumorAutopsy = world.rumors.slice(0, 4).map((r) => {
      const reachPercent = Math.round((r.carrierIds.length / Math.max(1, world.npcs.length)) * 100);
      return {
        rumorTitle: r.title,
        reachPercent,
        truthfulness: r.truthfulness,
        verdict:
          reachPercent >= 60
            ? `形成现象级传播（渗透 ${reachPercent}%），实质改变了群体心理预期。`
            : reachPercent >= 30
              ? `在小圈层与特定区域内持续发酵（渗透 ${reachPercent}%），催化局部猜忌。`
              : `传播受限于信息透明或阵营壁垒（渗透 ${reachPercent}%），尚未破圈。`,
      };
    });

    // Pick 3 vivid iconic quotes paired with the speaker's hidden inner monologue!
    const quotedNpcs = [...world.npcs]
      .filter((n) => n.thoughtHistory.length > 0)
      .sort((a, b) => b.thoughtHistory.length * b.influence - a.thoughtHistory.length * a.influence)
      .slice(0, 3);

    const iconicQuotes = quotedNpcs.map((n) => {
      const best =
        [...n.thoughtHistory].reverse().find((t) => t.isDeceptive && t.publicSpeech) ||
        n.thoughtHistory[n.thoughtHistory.length - 1];
      return {
        npcName: n.name,
        role: n.role,
        quote: best?.publicSpeech || n.currentBubble?.text || '局势走到这一步，没人能置身事外。',
        innerTruth: best?.innerMonologue || n.secretAgenda,
      };
    });

    let executiveSummary = `经过 ${world.environment.tick} 刻群体自主演化与空间博弈，【${branchLabel}】呈现出「${archetype.title}」的宏观形态。当前秩序 ${Math.round(
      v.order
    )}、信任 ${Math.round(v.trust)}、资源 ${Math.round(v.resources)}、恐慌 ${Math.round(
      v.panic
    )}。本地时序知识图谱共记录 ${world.graph.nodes.length} 个核心实体与 ${
      world.graph.edges.length
    } 条动态关系演化轨迹。`;

    let futureForecast =
      v.panic > 65
        ? `若不立即注入高透明度的破冰措施或实质资源兜底，未来 12 小时内极可能发生核心人物公开决裂与不可逆的秩序崩塌。`
        : v.trust > 60
          ? `当前理性与对话力量已占上风，只要防范极端流言二次反扑，各方有望在下一阶段达成脆弱但可执行的妥协方案。`
          : `各方仍在暗中试探底线，一位高影响力枢纽人物的倒戈，就足以让局势瞬间向失控或和解任一方向倾覆。`;

    let counterfactualSuggestion = `建议立即点击「分裂世界线」，回到当前节点对最具影响力的角色执行“悄悄托梦”，或将“信息透明度”拉升至 80 以上再推进 8 刻，直观验证蝴蝶效应分叉！`;
    let engineUsed = 'Local Oracle Synthesizer';

    // Enhance Executive Summary & Forecast via Antigravity ACP / LLM if live!
    if (this.providerManager.canUseExternalAi()) {
      const prompt = [
        `你是升级版 MiroFish 的首席推演先知（ReportAgent 2.0）。请根据以下群体模拟数据，输出一段凝练、犀利、有电影感与社会心理学洞察的中文推演综述（JSON 格式：{ "executiveSummary": "...", "futureForecast": "...", "counterfactualSuggestion": "..." }）：`,
        `场景：${world.title} (${branchLabel}, Tick ${world.environment.tick})`,
        `结局原型：${archetype.title}`,
        `核心指标：秩序=${Math.round(v.order)}, 信任=${Math.round(v.trust)}, 资源=${Math.round(v.resources)}, 恐慌=${Math.round(v.panic)}`,
        `关键事件：${topTurning.map((e) => `${e.clockLabel} ${e.title}`).join('；')}`,
        `主流谣言：${rumorAutopsy.map((r) => `${r.rumorTitle}(渗透${r.reachPercent}%)`).join('；')}`,
        `人物名言：${iconicQuotes.map((q) => `${q.npcName}: ${q.quote}`).join(' | ')}`,
      ].join('\n');

      const aiRes = await this.providerManager.tryExternalGenerate({
        systemPrompt: '你是顶级社会情景推演分析官，善于提炼涌现规律与因果链。请只输出合法 JSON。',
        userPrompt: prompt,
        jsonMode: true,
        maxTokens: 600,
        timeoutMs: 22000,
        priority: 'interactive',
      });
      if (aiRes) {
        try {
          const cleaned = aiRes.text.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
          const start = cleaned.indexOf('{');
          const end = cleaned.lastIndexOf('}');
          if (start !== -1 && end > start) {
            const parsed = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, string>;
            if (parsed.executiveSummary) executiveSummary = parsed.executiveSummary;
            if (parsed.futureForecast) futureForecast = parsed.futureForecast;
            if (parsed.counterfactualSuggestion) counterfactualSuggestion = parsed.counterfactualSuggestion;
            engineUsed = aiRes.model || aiRes.engineUsed;
          }
        } catch {
          // Keep clean local synthesis
        }
      }
    }

    return {
      id: `rep_${world.worldId}_${world.environment.tick}_${Date.now().toString(36)}`,
      generatedAt: new Date().toISOString(),
      tick: world.environment.tick,
      worldlineLabel: branchLabel,
      archetypeTitle: archetype.title,
      archetypeBadge: archetype.badge,
      dramaticHeadline: archetype.headline,
      subHeadline: archetype.subHeadline,
      executiveSummary,
      keyTurningPoints: topTurning.map((e) => ({
        tick: e.tick,
        clockLabel: e.clockLabel,
        title: e.title,
        analysis: e.description,
      })),
      factionVerdicts,
      rumorAutopsy,
      iconicQuotes,
      futureForecast,
      counterfactualSuggestion,
      engineUsed,
    };
  }

  public async interviewNpc(
    world: WorldState,
    npc: NpcAgent,
    question: string
  ): Promise<{
    reply: string;
    innerThought: string;
    engineUsed: string;
    fallbackReason?: string;
    latencyMs?: number;
    moodShiftNote?: string;
  }> {
    const addr = resolvePlayerAddressal(world, npc);
    let fallbackReason: string | undefined;

    if (this.providerManager.canUseExternalAi()) {
      const bondSummary = (npc.bonds || [])
        .map((b) => `${b.targetName || b.targetId}（${b.relationTag}）：${b.story}`)
        .join('；');
      const personaPromptLine = addr.isRoleMode
        ? `此刻当面与你交谈的人正是【${addr.displayIdentity}】！请务必完全入戏，以你对TA的身份关系自然称呼对方（如「${addr.addressal}」）${
            addr.bondStory ? `，并牢记你与TA之间的恩怨羁绊（${addr.relationTag}：${addr.bondStory}）` : ''
          }。`
        : '';
      const priorHistory = (npc.playerConversationHistory || [])
        .slice(-6)
        .map(
          (t, idx) =>
            `第${idx + 1}回对方说：“${t.playerText.slice(0, 140)}” -> 你当时答：“${t.npcReply.slice(0, 140)}”`
        )
        .join('\n');

      const { response: aiRes, fallbackReason: extReason } = await this.providerManager.tryExternalGenerateWithMeta({
        systemPrompt: `你是《${world.title}》里的真人角色【${npc.name}】（${npc.role}）。${npc.personalStory ? `过往：${npc.personalStory}` : ''}${npc.vulnerability ? ` 软肋：${npc.vulnerability}` : ''} 说话风格：${npc.speakingStyle}。隐藏私心：${npc.secretAgenda}。${bondSummary ? `人物恩怨：${bondSummary}。` : ''}${personaPromptLine} 请像真人在现场接受私下对话一样口语化作答，严禁出现系统词、数字指标、AI书面腔或“观察者/公信力/互信”，严禁机械复述对方原话。严格输出 JSON：{ "innerThought": "40-75字你心底真正没说出口的话", "reply": "60-140字鲜活口语回答" }`,
        userPrompt: [
          `眼下风声：${world.environment.headline}`,
          `你记得的事：${npc.memories.slice(-5).map((m) => m.summary).join('；') || '暂无'}`,
          priorHistory ? `此前你们聊过：\n${priorHistory}` : '',
          `${addr.isRoleMode ? `${addr.displayIdentity}当面对你说` : '来客追问'}：${question}`,
        ]
          .filter(Boolean)
          .join('\n'),
        jsonMode: true,
        maxTokens: 600,
        timeoutMs: 45000,
        priority: 'interactive',
        sessionKey: `interview:${npc.id}`,
      });

      if (aiRes) {
        const cleaned = aiRes.text
          .replace(/<think>[\s\S]*?<\/think>/gi, '')
          .replace(/```(?:json)?/gi, '')
          .replace(/```/g, '')
          .trim();
        let parsedReply = '';
        let parsedInner = '';
        const s = cleaned.indexOf('{');
        const e = cleaned.lastIndexOf('}');
        if (s !== -1 && e > s) {
          const slice = cleaned.slice(s, e + 1);
          try {
            const parsed = JSON.parse(slice) as Record<string, string>;
            parsedReply = String(parsed.reply || parsed.publicSpeech || '').trim();
            parsedInner = String(parsed.innerThought || parsed.innerMonologue || '').trim();
          } catch {
            const rMatch = slice.match(/"(?:reply|publicSpeech)"\s*:\s*"([\s\S]*?)"(?=\s*,|\s*\})/);
            const iMatch = slice.match(/"(?:innerThought|innerMonologue)"\s*:\s*"([\s\S]*?)"(?=\s*,|\s*\})/);
            if (rMatch?.[1]) parsedReply = rMatch[1].replace(/\\"/g, '"').trim();
            if (iMatch?.[1]) parsedInner = iMatch[1].replace(/\\"/g, '"').trim();
          }
        }
        // Plain-text rescue if external LLM returned a clean in-character reply directly
        if (!parsedReply && cleaned.length >= 12 && !/^\s*\{[\s\S]*"(?:reply|innerThought)"/.test(cleaned)) {
          parsedReply = cleaned.slice(0, 260);
        }
        if (parsedReply.length >= 8) {
          return {
            reply: parsedReply,
            innerThought: parsedInner || aiRes.thoughts?.trim().slice(0, 140) || npc.secretAgenda,
            engineUsed: aiRes.engineUsed,
            latencyMs: aiRes.latencyMs,
            moodShiftNote: `${npc.name}已把你的追问记入心底`,
          };
        }
        fallbackReason = '外部大模型输出格式解析失败，已由本地引擎兜底';
      } else {
        fallbackReason =
          extReason ||
          this.providerManager.getLastFallbackReason() ||
          '外部大模型暂未响应，调用失败并已切换本地兜底';
      }
    } else {
      fallbackReason = this.providerManager.getLastFallbackReason() || '未配置外部大模型，当前为本地离线推演';
    }

    const started = Date.now();
    const local = this.providerManager.localEngine.answerInterview(world, npc, question);
    return {
      ...local,
      engineUsed: 'system2_local',
      fallbackReason,
      latencyMs: Math.max(1, Date.now() - started),
      moodShiftNote: `${npc.name}记下了你的追问 · 下一幕行动将受此影响`,
    };
  }

  public async queryOracle(world: WorldState, question: string): Promise<{ answer: string; engineUsed: string }> {
    const graphHits = LocalTemporalGraphRAG.retrieve(world.graph, question, undefined, 6);

    if (this.providerManager.canUseExternalAi()) {
      const v = world.environment.vitals;
      const aiRes = await this.providerManager.tryExternalGenerate({
        systemPrompt:
          '你是 Worldloom 先知分析官（升级版 MiroFish ReportAgent）。请基于给定沙盘状态、GraphRAG 证据与群体行为，用中文 Markdown 给出深刻、有理有据且含反事实推演建议的回答。',
        userPrompt: [
          `世界：《${world.title}》（Tick ${world.environment.tick}）`,
          `指标：秩序=${Math.round(v.order)}, 信任=${Math.round(v.trust)}, 资源=${Math.round(v.resources)}, 恐慌=${Math.round(v.panic)}`,
          `谣言：${world.rumors.slice(0, 4).map((r) => `${r.title}(知情${r.carrierIds.length}人)`).join('；')}`,
          `GraphRAG 命中证据：\n${graphHits.map((h) => `- ${h}`).join('\n')}`,
          `近期事件：${world.events.slice(-6).map((e) => `[${e.clockLabel}] ${e.title}`).join('；')}`,
          `用户提问：${question}`,
        ].join('\n'),
        maxTokens: 700,
        timeoutMs: 22000,
        priority: 'interactive',
      });

      if (aiRes && aiRes.text) {
        return { answer: aiRes.text, engineUsed: aiRes.model || aiRes.engineUsed };
      }
    }

    return {
      answer: this.providerManager.localEngine.answerOracleQuestion(world, question, graphHits),
      engineUsed: 'Local GraphRAG Oracle',
    };
  }
}
