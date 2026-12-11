import {
  buildNovelChapterDossiers,
  buildWorldMarkdownExport,
  type MarkdownExportFormat,
  type MarkdownExportOptions,
  type MarkdownExportResult,
  type NpcAgent,
  type NovelChapterDossier,
  type SimulationReport,
  type WorldState,
} from '@worldloom/shared';
import { LocalTemporalGraphRAG } from '../graph/graphRag.js';
import { resolvePlayerAddressal } from '../llm/localCognitive.js';
import type { ProviderManager } from '../llm/providerManager.js';

function classifyEndingArchetype(world: WorldState): {
  title: string;
  badge: string;
  headline: string;
  subHeadline: string;
} {
  if (world.ending) {
    const end = world.ending.ending;
    return {
      title: end.title,
      badge: `${end.rank}级结局`,
      headline: `${end.title}：《${world.title}》第 ${world.environment.tick} 幕实录`,
      subHeadline: end.verdict,
    };
  }
  const flags = new Set(world.narrativeFlags || []);
  const v = world.environment.vitals;
  if (flags.has('eunuch_clean_severance')) {
    return {
      title: '司礼独善 · 内外切割',
      badge: '内廷完差',
      headline: `五十万匹丝绸如期入宫：《${world.title}》内廷滴水不沾独保圣眷`,
      subHeadline: `秩序 ${Math.round(v.order)} · 资源 ${Math.round(v.resources)} · 外官风波尽数撇清`,
    };
  }
  if (
    flags.has('scandal_reconciled') ||
    flags.has('palace_truth_resolved') ||
    flags.has('layoff_reconciled') ||
    flags.has('ming_counterfactual_reform') ||
    flags.has('ming_expose_yan_faction')
  ) {
    return {
      title: '逆风翻盘 · 共识破局',
      badge: '反转胜局',
      headline: `绝境反杀：《${world.title}》关键和解定鼎局势`,
      subHeadline: `信任 ${Math.round(v.trust)} · 秩序 ${Math.round(v.order)} · 恐慌压至 ${Math.round(v.panic)}`,
    };
  }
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
 * Synthesizes instant (<10ms) playthrough-grounded intelligence reports (with optional
 * on-demand AI zinger polish via `{ enhanceWithAi: true }`), answers GraphRAG-grounded
 * analytical questions, and conducts in-character NPC interviews at ANY tick!
 */
export class OracleAgent {
  constructor(private readonly providerManager: ProviderManager) {}

  public async generateReport(
    world: WorldState,
    options?: { enhanceWithAi?: boolean }
  ): Promise<SimulationReport> {
    const enhanceWithAi = options?.enhanceWithAi === true;
    const branchLabel =
      world.branches.find((b) => b.id === world.activeBranchId)?.label || '世界线 α';
    const archetype = classifyEndingArchetype(world);
    const v = world.environment.vitals;
    const rules = world.environment.rules;
    const resolvedDilemmas = world.resolvedDilemmas || [];
    const groupDialogues = world.groupDialogues || [];
    const clues = world.clues || [];
    const soloChatCount = world.npcs.reduce((sum, n) => sum + (n.playerConversationHistory?.length || 0), 0);
    const roleLabel = world.playerPersona?.roleName || world.player.name;

    // 1. Key Turning Points: prioritize ACTUAL resolved dilemmas, group roundtables, confrontations & breaking points!
    const keyTurningPoints: SimulationReport['keyTurningPoints'] = [];
    const seenPointKeys = new Set<string>();
    const pushPoint = (tick: number, clockLabel: string, title: string, analysis: string) => {
      const k = `${tick}:${title.slice(0, 14)}`;
      if (seenPointKeys.has(k)) return;
      seenPointKeys.add(k);
      keyTurningPoints.push({ tick, clockLabel, title, analysis });
    };

    for (const d of resolvedDilemmas) {
      const beatClock =
        world.turnBeats?.find((b) => b.tick === d.tick)?.clockLabel || `第 ${d.tick} 幕`;
      pushPoint(
        d.tick,
        beatClock,
        `关键拍板：${d.choiceLabel.slice(0, 26)}`,
        d.outcomeSummary
      );
    }
    for (const g of groupDialogues.slice(-2)) {
      pushPoint(
        g.tick,
        g.clockLabel,
        `多人对质：${g.targetNpcNames.slice(0, 3).join(' × ')}`,
        g.clashSummary || `${g.senderName}当面质询「${g.playerText.slice(0, 32)}」`
      );
    }
    const salientEvents = world.events
      .filter(
        (e) =>
          e.kind === 'breaking_point' ||
          e.kind === 'confrontation' ||
          e.kind === 'turning_point' ||
          e.kind === 'ending' ||
          e.severity === 'critical' ||
          e.kind === 'intervention'
      )
      .slice(-6);
    for (const e of salientEvents) {
      pushPoint(e.tick, e.clockLabel, e.title, e.description);
    }
    keyTurningPoints.sort((a, b) => a.tick - b.tick);
    const topTurningPoints = keyTurningPoints.slice(-5);

    // 2. Distinct, member-grounded Faction Verdicts
    const factionVerdicts = world.factions.map((f, idx) => {
      const members = world.npcs.filter((n) => n.factionId === f.id);
      const lead = [...members].sort((a, b) => b.influence - a.influence)[0];
      const avgHope = members.reduce((s, m) => s + m.emotions.hope, 0) / Math.max(1, members.length);
      const avgAnger = members.reduce((s, m) => s + m.emotions.anger, 0) / Math.max(1, members.length);
      const avgFear = members.reduce((s, m) => s + m.emotions.fear, 0) / Math.max(1, members.length);
      const brokenMember = members.find((m) => m.breakingPointTriggered);
      const talkedMember = members.find((m) => (m.playerConversationHistory?.length || 0) > 0);

      let outcome: string;
      if (brokenMember) {
        outcome = `${brokenMember.name}率先突破心理防线触发「${brokenMember.breakingPointLabel}」，直接改写了${f.name}的走向（影响力 ${f.influence}）。`;
      } else if (f.influence >= 65 && avgHope >= 54) {
        outcome = `${lead ? `在${lead.name}带动下` : ''}稳居全场话语权高地（影响力 ${f.influence}），核心诉求已基本落地。`;
      } else if (avgAnger >= 60) {
        outcome = `${lead ? `${lead.name}等成员` : '阵营内部'}火气高涨（凝聚力 ${f.cohesion}），对立情绪随时可能再次引爆。`;
      } else if (avgFear >= 62) {
        outcome = `高压与流言令${lead ? `${lead.name}一派` : '该阵营'}陷入高度紧绷（恐惧均值 ${Math.round(avgFear)}），被迫转入全面自保。`;
      } else if (talkedMember) {
        outcome = `经由你与${talkedMember.name}的直接交锋，${f.name}正重新评估站队策略（影响力 ${f.influence} · 凝聚力 ${f.cohesion}）。`;
      } else {
        const neutralVariants = [
          `${lead ? `${lead.name}暂且按兵不动` : '整体保持克制'}，静观各方亮出最后底牌（影响力 ${f.influence}）。`,
          `内部仍在权衡利弊得失（凝聚力 ${f.cohesion}），成为决定下一阶段风向的摇摆砝码。`,
          `在风波中守住了基本盘（影响力 ${f.influence}），等待更清晰的实证或妥协信号。`,
        ];
        outcome = neutralVariants[idx % neutralVariants.length];
      }
      return {
        factionName: f.name,
        color: f.color,
        outcome,
        influenceEnd: f.influence,
      };
    });

    // 3. Rumor Autopsy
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

    // 4. Iconic Quotes: prioritize ACTUAL player dialogue & group confrontation highlights!
    const iconicQuotes: SimulationReport['iconicQuotes'] = [];
    const seenQuoteSpeakers = new Set<string>();

    // First pull from player's real 1-on-1 dialogues (most intense/recent first)
    const chattedNpcs = [...world.npcs]
      .filter((n) => (n.playerConversationHistory?.length || 0) > 0)
      .sort((a, b) => (b.playerConversationHistory?.length || 0) - (a.playerConversationHistory?.length || 0));
    for (const n of chattedNpcs) {
      if (iconicQuotes.length >= 2) break;
      const hist = n.playerConversationHistory || [];
      const bestTurn =
        [...hist].reverse().find((t) => t.moodShiftNote && /慌了|真怒|拆穿|松口/.test(t.moodShiftNote)) ||
        hist[hist.length - 1];
      if (bestTurn) {
        seenQuoteSpeakers.add(n.id);
        iconicQuotes.push({
          npcName: n.name,
          role: n.role,
          quote: bestTurn.npcReply,
          innerTruth: bestTurn.innerMonologue || n.secretAgenda,
        });
      }
    }

    // Pull standout reaction from group dialogues if available
    if (iconicQuotes.length < 3 && groupDialogues.length > 0) {
      const latestGroup = groupDialogues[groupDialogues.length - 1];
      const standout =
        latestGroup.reactions.find((r) => !seenQuoteSpeakers.has(r.npcId)) || latestGroup.reactions[0];
      if (standout) {
        seenQuoteSpeakers.add(standout.npcId);
        iconicQuotes.push({
          npcName: standout.npcName,
          role: standout.npcRole,
          quote: standout.speech,
          innerTruth: standout.innerThought || latestGroup.clashSummary || '多人对质中暗自盘算后手',
        });
      }
    }

    // Fill remaining slots from NPC thoughtHistory
    if (iconicQuotes.length < 3) {
      const quotedNpcs = [...world.npcs]
        .filter((n) => !seenQuoteSpeakers.has(n.id) && n.thoughtHistory.length > 0)
        .sort((a, b) => b.thoughtHistory.length * b.influence - a.thoughtHistory.length * a.influence);
      for (const n of quotedNpcs) {
        if (iconicQuotes.length >= 3) break;
        const best =
          [...n.thoughtHistory].reverse().find((t) => t.isDeceptive && t.publicSpeech) ||
          n.thoughtHistory[n.thoughtHistory.length - 1];
        iconicQuotes.push({
          npcName: n.name,
          role: n.role,
          quote: best?.publicSpeech || n.currentBubble?.text || '局势走到这一步，没人能置身事外。',
          innerTruth: best?.innerMonologue || n.secretAgenda,
        });
      }
    }

    // 5. Playthrough-grounded Executive Summary
    const actionBits: string[] = [];
    if (soloChatCount > 0) actionBits.push(`私下交锋 ${soloChatCount} 轮`);
    if (groupDialogues.length > 0) actionBits.push(`召集多人对质 ${groupDialogues.length} 场`);
    if (resolvedDilemmas.length > 0) {
      actionBits.push(
        `关键拍板 ${resolvedDilemmas.length} 次（${resolvedDilemmas
          .map((d) => `「${d.choiceLabel.slice(0, 14)}」`)
          .join(' → ')}）`
      );
    }
    if (clues.length > 0) actionBits.push(`查获实证 ${clues.length} 条`);

    const ledgerSummary =
      world.scenarioLedger && world.scenarioLedger.length > 0
        ? `硬账本终盘：${world.scenarioLedger.map((l) => `${l.label} ${l.value}${l.targetLabel || l.unit}`).join(' · ')}。`
        : '';

    let executiveSummary = `你以【${roleLabel}】身份在《${world.title}》（${branchLabel}）推进至第 ${world.environment.tick} 幕，${
      actionBits.length > 0 ? `先后完成${actionBits.join('、')}，` : ''
    }最终铸就「${archetype.title}」格局。${ledgerSummary}终盘态势：秩序 ${Math.round(v.order)}、信任 ${Math.round(
      v.trust
    )}、资源 ${Math.round(v.resources)}、恐慌 ${Math.round(v.panic)}。`;

    let futureForecast =
      world.ending
        ? world.ending.ending.epilogue
        : v.panic > 65
          ? `若不立即注入高透明度的破冰措施或召集核心人物当面摊牌，未来几幕内极可能触发不可逆的信任崩盘。`
          : v.trust > 60
            ? `当前理性与对话力量已占上风，只要防范极端流言二次反扑，各方有望顺利锁定体面收官。`
            : `各方仍在暗中试探底线，一场多人对质或关键抉择，就足以让局势瞬间向和解或崩盘任一方向倾覆。`;

    // 6. Dynamically Accurate Counterfactual Suggestion (NEVER asks to raise transparency > 80 if already >= 75!)
    let counterfactualSuggestion: string;
    const mostInfluential = [...world.npcs]
      .filter((n) => n.id !== world.playerPersona?.npcId)
      .sort((a, b) => b.influence - a.influence)[0];
    if (resolvedDilemmas.length > 0) {
      const lastDil = resolvedDilemmas[resolvedDilemmas.length - 1];
      counterfactualSuggestion = `本局你在「${lastDil.title.slice(0, 18)}」选择了「${lastDil.choiceLabel.slice(0, 16)}」——建议分裂新世界线或重开一局改走截然相反的拍板路线${
        groupDialogues.length === 0 ? '，并尝试把对立双方拉进「多人对质」现场施压' : ''
      }，解锁另一条平行结局！`;
    } else if (rules.informationTransparency < 75) {
      counterfactualSuggestion = `当前信息透明度仅 ${Math.round(rules.informationTransparency)}，建议分裂世界线将其拉升至 80 以上并结合线索当面质询${
        mostInfluential ? ` ${mostInfluential.name}` : ''
      }，直观验证谣言链截断后的蝴蝶效应！`;
    } else if (rules.rumorVirality > 45) {
      counterfactualSuggestion = `当前信息透明度已达 ${Math.round(rules.informationTransparency)}，真正搅动局面的是高达 ${Math.round(
        rules.rumorVirality
      )} 的流言扩散势头——建议分裂世界线压低流言传染度或召集多人圆桌当场拆穿造谣源头！`;
    } else if (v.panic > 55) {
      counterfactualSuggestion = `透明度已高达 ${Math.round(rules.informationTransparency)} 但恐慌仍居 ${Math.round(
        v.panic
      )}——建议分裂世界线把敌对核心拉入「多人对质」现场化解僵局，或改演另一位主角体验镜像视角！`;
    } else {
      counterfactualSuggestion = `当前信息高度透明（${Math.round(rules.informationTransparency)}）且局面已稳——不妨分裂一条“混沌实验线”，反向关闭信息透明或对 ${
        mostInfluential?.name || '高影响力人物'
      } 施加高压试探，看看蝴蝶效应如何彻底反转结局！`;
    }

    let engineUsed = 'Instant Local Chronicle Synthesizer';
    let aiVerdict: string | undefined;

    // Optional on-demand AI zinger polish ONLY when explicitly requested (`enhanceWithAi: true`)!
    if (enhanceWithAi && this.providerManager.canUseExternalAi()) {
      const prompt = [
        `你是升级版 MiroFish 的首席推演先知（ReportAgent 2.0）。请根据以下真实通关数据，写一段极具锐度、电影感与人物洞察的中文复盘评语（严禁照抄静态结局词，直接犀利点评玩家的真实操盘与隐患！JSON 格式：{ "executiveSummary": "65-105字犀利毒舌总评，必须点名玩家实际对话或拍板", "futureForecast": "45-85字余韵展望", "counterfactualSuggestion": "45-80字结合当前真实参数的反事实建议（严禁在透明度已>=75时建议提高透明度！）" }）：`,
        `场景：${world.title} (${branchLabel}, 第 ${world.environment.tick} 幕) | 玩家扮演：${roleLabel}`,
        `结局原型：${archetype.title}`,
        `核心指标：秩序=${Math.round(v.order)}, 信任=${Math.round(v.trust)}, 资源=${Math.round(v.resources)}, 恐慌=${Math.round(v.panic)}`,
        world.scenarioLedger?.length
          ? `硬账本实况：${world.scenarioLedger.map((l) => `${l.label}=${l.value}${l.targetLabel || l.unit}`).join('；')}`
          : '',
        `世界规则：透明度=${Math.round(rules.informationTransparency)}, 流言传染=${Math.round(rules.rumorVirality)}, 稀缺度=${Math.round(rules.resourceScarcity)}`,
        `关键转折：${topTurningPoints.map((e) => `${e.clockLabel} ${e.title}`).join('；')}`,
        `真实对话名场面：${iconicQuotes.map((q) => `${q.npcName}: ${q.quote.slice(0, 48)}`).join(' | ')}`,
      ]
        .filter(Boolean)
        .join('\n');

      const aiRes = await this.providerManager.tryExternalGenerate({
        systemPrompt: '你是顶级社会情景推演影评人与分析官，毒舌、精准、有电影感。历史场景严禁串朝代词（如明代严禁用清代「密折」）。请只输出合法 JSON。',
        userPrompt: prompt,
        jsonMode: true,
        maxTokens: 600,
        timeoutMs: 60000,
        priority: 'interactive',
      });
      if (aiRes) {
        try {
          const cleaned = aiRes.text
            .replace(/<think>[\s\S]*?<\/think>/gi, '')
            .replace(/```(?:json)?/gi, '')
            .replace(/```/g, '')
            .trim();
          const start = cleaned.indexOf('{');
          const end = cleaned.lastIndexOf('}');
          if (start !== -1 && end > start) {
            const parsed = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, string>;
            if (parsed.executiveSummary) {
              executiveSummary = parsed.executiveSummary;
              aiVerdict = parsed.executiveSummary;
            }
            if (parsed.futureForecast) futureForecast = parsed.futureForecast;
            if (parsed.counterfactualSuggestion) counterfactualSuggestion = parsed.counterfactualSuggestion;
            engineUsed = aiRes.model || aiRes.engineUsed;
          }
        } catch {
          // Keep clean instant local synthesis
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
      aiVerdict,
      keyTurningPoints: topTurningPoints,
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

      const rulesNote =
        world.institutionalRules && world.institutionalRules.length > 0
          ? ` 制度铁律：${world.institutionalRules.join(' ')}`
          : '';
      const ledgerNote =
        world.scenarioLedger && world.scenarioLedger.length > 0
          ? `当前硬账本：${world.scenarioLedger.map((l) => `${l.label}=${l.value}${l.targetLabel || l.unit}`).join('；')}`
          : '';

      const { response: aiRes, fallbackReason: extReason } = await this.providerManager.tryExternalGenerateWithMeta({
        systemPrompt: `你是《${world.title}》里的真人角色【${npc.name}】（${npc.role}）。${npc.personalStory ? `过往：${npc.personalStory}` : ''}${npc.vulnerability ? ` 软肋：${npc.vulnerability}` : ''} 说话风格：${npc.speakingStyle}。隐藏私心：${npc.secretAgenda}。${bondSummary ? `人物恩怨：${bondSummary}。` : ''}${personaPromptLine}${rulesNote} 请像真人在现场接受私下对话一样口语化作答，严禁出现系统词、数字指标、AI书面腔或“观察者/公信力/互信”，历史场景严禁串朝代用词（如明代严禁用清代“密折”），严禁机械复述对方原话。严格输出 JSON：{ "innerThought": "40-75字你心底真正没说出口的话", "reply": "60-140字鲜活口语回答" }`,
        userPrompt: [
          `眼下风声：${world.environment.headline}`,
          ledgerNote,
          `你记得的事：${npc.memories.slice(-5).map((m) => m.summary).join('；') || '暂无'}`,
          priorHistory ? `此前你们聊过：\n${priorHistory}` : '',
          `${addr.isRoleMode ? `${addr.displayIdentity}当面对你说` : '来客追问'}：${question}`,
        ]
          .filter(Boolean)
          .join('\n'),
        jsonMode: true,
        maxTokens: 600,
        timeoutMs: 60000,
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
          world.scenarioLedger?.length
            ? `硬账本：${world.scenarioLedger.map((l) => `${l.label}=${l.value}${l.targetLabel || l.unit}`).join('；')}`
            : '',
          `谣言：${world.rumors.slice(0, 4).map((r) => `${r.title}(知情${r.carrierIds.length}人)`).join('；')}`,
          `GraphRAG 命中证据：\n${graphHits.map((h) => `- ${h}`).join('\n')}`,
          `近期事件：${world.events.slice(-6).map((e) => `[${e.clockLabel}] ${e.title}`).join('；')}`,
          `用户提问：${question}`,
        ].join('\n'),
        maxTokens: 700,
        timeoutMs: 60000,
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

  public async exportMarkdown(
    world: WorldState,
    format: MarkdownExportFormat,
    options: MarkdownExportOptions & { enhanceWithAi?: boolean } = {}
  ): Promise<MarkdownExportResult> {
    const started = Date.now();
    const base = buildWorldMarkdownExport(world, format, options);
    const enhanceWithAi = Boolean(options.enhanceWithAi);

    if (!enhanceWithAi) {
      return {
        ...base,
        latencyMs: Math.max(1, Date.now() - started),
      };
    }

    if (!this.providerManager.canUseExternalAi()) {
      return {
        ...base,
        fallbackReason:
          this.providerManager.getLastFallbackReason() ||
          '当前未连接外部大模型（可连接 ACP / Ollama / OpenAI 兼容 API），已即时返回结构化完整原稿',
        latencyMs: Math.max(1, Date.now() - started),
      };
    }

    const isMing = world.scenarioId === 'ming_silk_reform';
    const isHistorical =
      world.theme === 'changan' ||
      isMing ||
      world.scenarioId === 'palace_tea' ||
      world.scenarioId === 'chibi_eve';
    const historicalGuard = isHistorical
      ? '严格遵循时代语境与官制称谓：严禁出现任何现代网络热词（如破防/甩锅/白手套/带节奏/KPI）、现代口语或串朝代词（明代严禁清代「密折」「奴才」等）。'
      : '语言克制洗练、具现实主义质感，绝不出现游戏系统词或模型自称。';

    // ---- NOVEL FORMAT: True Multi-Chapter Literary Novelist Pipeline ----
    if (format === 'novel') {
      const dossiers = buildNovelChapterDossiers(world, options);
      const includeInner = options.includeInnerThoughts !== false;
      const shortRole =
        world.playerPersona?.roleName ||
        (world.playMode === 'player' ? world.player?.name : undefined) ||
        world.npcs[0]?.name ||
        '主角';

      const styleBenchmark = isMing
        ? '对标《大明王朝1566》原著与严肃明史长篇小说：行文冷峻克制、善用风雨烛影与茶盏衣袖等白描细节，重话中有话与言外之意，人物对话保留原句风骨，绝不写浮夸网文腔或说教总结。'
        : isHistorical
          ? '对标古典严肃历史权谋小说：章回体结构典雅凝练，环境描写克制传神，人物神态与潜台词自然融于叙事。'
          : world.theme === 'frostpunk'
            ? '对标冷峻社会派硬核科幻长篇：以严寒、金属质感与群体压迫感推进节奏，人物对话干练克制。'
            : '对标严肃现实主义商战/悬疑长篇小说：镜头感强、心理张力绵密、对话精准犀利。';

      const novelSystemPrompt = [
        `你是中文出版级长篇群像小说主笔。${styleBenchmark}`,
        '【绝对铁律——违反任何一条即判废稿】',
        '1. 纯粹的小说散文正文：严格使用全角中文引号“……”，用自然段落叙述环境、动作、神态、对话与心理。',
        '2. 绝对禁止使用 Markdown 无序/有序列表（- / * / 1.）、表格、代码块、emoji、粗体剧本前缀（绝不可写「**海瑞**：」或「海瑞答道：」机械重复）、方括号标签（绝不可写「【内心潜台词】」「【表里不一】」「【作者注释】」）。',
        '3. 绝对禁止出现任何游戏/系统/引擎词汇：严禁出现「第1幕」「信任」「恐慌」「压力」「秩序」「命运卡牌」「线索入档」「生死拍板」「世界线」「评分」「系统」「触发」「推演」「实录」等字眼。',
        includeInner
          ? '4. 心理描写自然融入叙事：把素材中人物的真实想法、算盘与犹豫，通过微表情、停顿、袖底攥紧的指节与贴近第三人称限知/全知视角的自然心里活动写出来，像真正的小说一样丝滑。'
          : '4. 严格保持冷静克制的外部视角：只通过外在言行、停顿、神色与留白传达人物城府，不直接剖白反派或他人的内心独白。',
        `5. 严守事实底线：忠实保留素材里每一场核心对话与关键抉择，绝不凭空编造未发生的大反转；把硬账本约束（如余粮天数、丝绸死单、军饷）自然化入人物口吻与忧虑中。${historicalGuard}`,
        '6. 输出格式：第一行直接写本章标题（历史题材用「## 第X回　双句典雅回目」，现代/科幻题材用「## 第X章　凝练章名」），紧接着直接进入有画面感的小说正文（每章 900~1600 字），章末留足悬念或余韵。不要输出任何前言、后记或 ```markdown 代码块。',
      ].join('\n');

      const ledgerBrief =
        world.scenarioLedger && world.scenarioLedger.length > 0
          ? `本局贯穿全篇的现实硬约束（只可化进人物焦虑与台词，绝不可列数值表）：${world.scenarioLedger
              .map((l) => `${l.label}（${l.hint}，终盘约 ${Math.round(l.value)}${l.unit}）`)
              .join('；')}`
          : '';

      const castBrief = world.npcs
        .map((n) => `${n.name}（${n.role}）：${n.bio.slice(0, 68)}`)
        .join('\n');

      const formatDossierForWriter = (ch: NovelChapterDossier, prevEnding: string): string => {
        const parts: string[] = [
          `【书名】${world.title}`,
          `【主视点人物】${shortRole}${world.playerPersona?.title ? `（${world.playerPersona.title}）` : ''}`,
          `【本章序号】第 ${ch.chapterNumber} ${isHistorical ? '回' : '章'} / 共 ${dossiers.length} ${isHistorical ? '回' : '章'}`,
          `【时间范围】${ch.timeSpanLabel}`,
          `【参考氛围】${ch.atmosphereHint}`,
        ];
        if (ch.chapterNumber === 1) {
          parts.push(`【主要人物底色】\n${castBrief}`);
          if (ledgerBrief) parts.push(ledgerBrief);
        }
        if (prevEnding) {
          parts.push(`【上一章结尾衔接（请自然承接其气氛与节奏，不要重复前文）】\n${prevEnding}`);
        }
        if (ch.sceneFacts.length > 0) {
          parts.push(`【本章发生的客观情势与变故】\n${ch.sceneFacts.map((f, i) => `${i + 1}. ${f}`).join('\n')}`);
        }
        if (ch.dialogues.length > 0) {
          const dlgLines: string[] = [];
          for (const d of ch.dialogues) {
            dlgLines.push(`场景：${d.context}${d.zoneName ? `（地点：${d.zoneName}）` : ''}`);
            for (const l of d.lines) {
              dlgLines.push(
                `  ${l.speaker}说：“${l.speech}”${includeInner && l.innerThought ? `（此时内心真实想法：${l.innerThought}）` : ''}`
              );
            }
            if (d.aftermath) dlgLines.push(`  结果：${d.aftermath}`);
          }
          parts.push(`【本章真实交锋与对话原稿（务必保留核心台词风骨与人物立场，并用小说笔法展开画面、动作与心理流转）】\n${dlgLines.join('\n')}`);
        }
        if (ch.dilemmas.length > 0) {
          parts.push(
            `【本章高潮抉择（务必写足两难压迫感与落子瞬间的决绝）】\n${ch.dilemmas
              .map((d) => `困境：${d.title}｜${shortRole}的决定：${d.choiceLabel}｜直接后果：${d.outcome}`)
              .join('\n')}`
          );
        }
        if (ch.isFinalChapter) {
          if (world.ending) {
            parts.push(
              `【全篇收束定局】结局走向「${world.ending.ending.title}」——${world.ending.ending.epilogue}`
            );
          }
          if (world.latestReport?.futureForecast) {
            parts.push(`【尾声留白与冷冽余波】${world.latestReport.futureForecast}`);
          }
          parts.push('请在本章结尾写出极具余韵与历史/现实纵深感的收束，切忌喊口号或写“至此本局结束”。');
        } else {
          parts.push('请在章末留下紧绷的悬念与暗流，自然引出下一章。');
        }
        return parts.join('\n\n');
      };

      const writtenChapters: string[] = [];
      let prevEndingSnippet = '';
      let usedModelLabel = '';
      let totalLatency = 0;

      for (const ch of dossiers) {
        const aiRes = await this.providerManager.tryExternalGenerate({
          systemPrompt: novelSystemPrompt,
          userPrompt: formatDossierForWriter(ch, prevEndingSnippet),
          maxTokens: 2200,
          timeoutMs: 90000,
          priority: 'interactive',
        });

        if (!aiRes || !aiRes.text) break;

        const cleanedChapter = aiRes.text
          .replace(/<think>[\s\S]*?<\/think>/gi, '')
          .replace(/^```(?:markdown|md)?\s*\n?/i, '')
          .replace(/\n?```\s*$/i, '')
          .trim();

        if (cleanedChapter.length < 220) break;

        writtenChapters.push(cleanedChapter);
        prevEndingSnippet = cleanedChapter.slice(-180).trim();
        usedModelLabel = aiRes.model || aiRes.engineUsed;
        totalLatency += aiRes.latencyMs || 0;
      }

      if (writtenChapters.length === dossiers.length && writtenChapters.length > 0) {
        const epigraph = world.playerPersona?.goalSummary
          ? `以${shortRole}之眼入局——${world.playerPersona.goalSummary}。`
          : world.subtitle || world.environment.headline;
        const fullNovel = [
          `# ${world.title}`,
          '',
          `> *${epigraph}*`,
          '',
          writtenChapters.join('\n\n---\n\n'),
          '',
        ].join('\n');
        const cjk = (fullNovel.match(/[\u4e00-\u9fff]/g) || []).length;
        const latin = (fullNovel.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9_]+/g) || []).length;
        return {
          ...base,
          markdown: fullNovel,
          wordCount: cjk + latin,
          engineUsed: usedModelLabel || this.providerManager.getEffectiveEngineLabel(),
          isAiPolished: true,
          latencyMs: totalLatency || Math.max(1, Date.now() - started),
        };
      }

      return {
        ...base,
        fallbackReason:
          this.providerManager.getLastFallbackReason() ||
          `AI 逐回执笔在第 ${writtenChapters.length + 1} 章中断，已自动保留完整文学排版原稿`,
        latencyMs: Math.max(1, Date.now() - started),
      };
    }

    // ---- BRIEFING FORMAT: Executive Strategic Analysis Polish ----
    const briefingSystemPrompt = `你是顶级历史与商业战略首席分析官。请把给定的沙盘推演分析原稿升级为一份可直接呈报决策层或用于复盘会的高密度中文 Markdown 局势分析简报。硬性规则：1) 保留并尊重所有真实硬账本数据、五维起止数值、干系人矩阵、铁证与谣言事实，绝不篡改数字；2) 强化「利益结构拆解」「博弈均衡与脆弱点诊断」「信息隔离造成的误判」「二阶反噬预警」与「反事实备选方案对比」的洞察深度；3) 保持结构清晰的 Markdown 标题、表格与要点清单；4) ${historicalGuard} 直接输出最终 Markdown 正文，不要包在 \`\`\`markdown 代码块里。`;

    const cappedDraft =
      base.markdown.length > 9200
        ? `${base.markdown.slice(0, 7400)}\n\n[……中段详录略，以下为终局与复盘收束……]\n\n${base.markdown.slice(-1600)}`
        : base.markdown;

    const aiRes = await this.providerManager.tryExternalGenerate({
      systemPrompt: briefingSystemPrompt,
      userPrompt: `请基于以下《${world.title}》推演实录原稿，生成「深度战略局势分析简报」：\n\n${cappedDraft}`,
      maxTokens: 2400,
      timeoutMs: 90000,
      priority: 'interactive',
    });

    if (aiRes && aiRes.text) {
      const polished = aiRes.text
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/^```(?:markdown|md)?\s*\n?/i, '')
        .replace(/\n?```\s*$/i, '')
        .trim();

      if (polished.length >= 240) {
        const cjk = (polished.match(/[\u4e00-\u9fff]/g) || []).length;
        const latin = (polished.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9_]+/g) || []).length;
        return {
          ...base,
          markdown: `${polished}\n`,
          wordCount: cjk + latin,
          engineUsed: aiRes.model || aiRes.engineUsed,
          isAiPolished: true,
          latencyMs: aiRes.latencyMs || Math.max(1, Date.now() - started),
        };
      }
    }

    return {
      ...base,
      fallbackReason:
        this.providerManager.getLastFallbackReason() ||
        '外部大模型精修超时或输出不足，已自动保留完整结构化原稿',
      latencyMs: Math.max(1, Date.now() - started),
    };
  }
}
