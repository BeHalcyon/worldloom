<div align="center">

**English** | [中文](./README.md)

# Worldloom

**More than a sandbox game — a local-first multi-agent institutional simulation, living story engine & strategic war-room.**

*Drop a historical deadlock, an ensemble novel outline, or a real-world organizational dilemma into a living 2.5D sandbox. Let autonomous agents with private motives, emotional vulnerabilities, spatial information blind spots, and hard resource ledgers collide across branching timelines — and export the result straight into serialized novel chapters or executive situation briefings.*

[![Live Demo](https://img.shields.io/badge/Live_Demo-Try_in_Browser-f59e0b?style=for-the-badge)](https://behalcyon.github.io/worldloom/)
[![Scenarios](https://img.shields.io/badge/Built--in-8_Worlds_·_80_Characters_·_23_Endings-38bdf8?style=for-the-badge)](#worlds)
[![Logic Audits](https://img.shields.io/badge/Logic_Audits-36%2F36_Passing-10b981?style=for-the-badge)](#architecture)
[![License: MIT](https://img.shields.io/badge/License-MIT-a855f7?style=for-the-badge)](./LICENSE)

<br />

![Worldloom Scenario Lobby](./docs/screenshots/01-gallery.png)

> **Zero-Backend Live Demo**: 👉 **[https://behalcyon.github.io/worldloom/](https://behalcyon.github.io/worldloom/)** (browse the zero-barrier **Featured Real-LLM Replay Gallery** & take over any act in 1 click; runs out-of-the-box with a built-in local BDI-OCEAN engine, or plug in 6 1-click fast provider presets like DeepSeek / SiliconFlow / Gemini 2.5 Flash anytime)

</div>

---

## 🧭 Why Worldloom Is Not "Just Another AI Chat Game"

Most "AI roleplay" tools fall apart after ten minutes: NPCs sycophantically bend to the player, forget who was actually in the room, invent magical resources out of thin air, and collapse into polite generic chatter.

**Worldloom is an auditable multi-agent causal simulation engine.** Once every character carries a hard fiscal/resource ledger, named grudges, epistemic blind spots, and non-negotiable institutional rules, the sandbox becomes far more valuable than a game:

| Who You Are | The Problem You Face | What Worldloom Unlocks |
|---|---|---|
| **✍️ Novelists, Screenwriters & Worldbuilders** | Writing tight ensemble fiction without forcing characters to act stupid just to move the plot — or losing track of multi-branch logic. | Put characters' ambitions, leverage, vulnerabilities, and constraints on the board. Let them scheme, bluff, ally, and clash in **multi-party roundtables**; fork **parallel worldlines (α / β / γ)** to test alternate arcs; then **1-click export the run into a structured Markdown novel chapter draft** (with optional subtext/inner-monologue annotations & AI literary polish). |
| **📜 Historians & Counterfactual Thinkers** | Historical "what-ifs" usually devolve into armchair wishful thinking that ignores grain logistics, fiscal deficits, and court politics. | **Hard Institutional Ledgers** (e.g., 500k bolts of imperial silk, days of county grain reserves, military payroll, imperial court alertness) and era rules are injected into every LLM step. Stress-test real deadlocks: *"If we refuse to flood the rice fields in 1561 Ming Zhejiang, can the southeast actually survive?"* |
| **♟️ Strategists, PMs & Policy / Crisis Analysts** | Organizational layoffs, PR meltdowns, cross-team politics, and policy rollouts involve 6–12 stakeholders with misaligned incentives that spreadsheets cannot model. | Use **WorldForge** to turn any 3-sentence brief into a playable stakeholder map with hidden agendas and rumor contagion. Pull rival factions into live roundtables, test interventions, and **1-click export an Executive Situation & Stakeholder Analysis Briefing (`.md`)** ready for Notion, Obsidian, or team post-mortems. |
| **🎭 Strategy & Interactive Drama Players** | Static branching narratives feel rail-roaded and shallow once you see the decision tree. | Re-enter the exact same crisis as a completely different character — titles, trust, loyalties, and exclusive Act-8 dilemmas reshape immediately. Generate a **1080×1600 cinema-grade shareable worldline poster in 1ms** plus an unsparing real-LLM verdict. |

---

## 🔥 Real-LLM Proof Beats Feature Buzzwords

> Every quote, hard ledger figure, ending, and AI critique below comes directly from **three complete 10-act playthroughs** of our flagship historical institutional scenario ***Silk Over Rice: Seven Days in Ming Zhejiang (1561)*** (`ming_silk_reform`) running live on **`Antigravity ACP · gemini-4-neon-medium`** — zero hand-editing.
>
> 💡 **Zero-Barrier Replay Gallery & 1-Click Act Takeover**: No API key required to experience the real-LLM magic — open the **Featured Real-LLM Replay Gallery** directly from the Lobby or [GitHub Pages Demo](https://behalcyon.github.io/worldloom/) to inspect all 3 `gemini-4-neon-medium` playthroughs, the **Two-Faces Contrast**, and **AI-authored novel Chapters 1–2**, then click **"Take Over From Act X" (`从第 X 幕接管世界线`)** on any milestone to drop straight into the live sandbox with that exact ledger state!

### 1. Same Room, Same Officials — Change Your Identity, Watch Everyone's Mask Flip

In Act 1 of the 1561 Ming fiscal crisis, we confronted the exact same officials twice: once as **County Magistrate Hai Rui (Rank 7, penniless upright jurist)** and once as **Imperial Eunuch Yang Jinshui (Directorate of Ceremonial emissary overseeing the Silk Bureau)**. Both their **public mask** and **private inner monologue** transformed completely:

| NPC Confronted | Playing as **Hai Rui** (Rank-7 Magistrate · Rule-of-Law Purist) | Playing as **Yang Jinshui** (Palace Eunuch · Inner Court Emissary) |
|---|---|---|
| **Zheng Bichang**<br>Provincial Treasurer (Rank 2b) | **【Public · Pulling Rank】** *"Hai Rui, stop chasing rumors! Sending river crews to the dike is routine spring flood control… If your reckless memorial ruins the 500,000-bolt silk quota, can a Rank-7 magistrate shoulder that crime?"*<br>**【Inner Monologue】** *"How did this lunatic get wind of the dike plan? Push the blame onto the Provincial Judge and crush him with the imperial silk quota!"* | **【Public · Obsequious Deflection】** *"Eunuch Yang, you flatter your humble subordinate. Spring floods are Heaven's whim — who would dare touch the dike? Everything we planned is for the 500,000 bolts and the Inner Court's face. We're in the same boat here."*<br>**【Inner Monologue】** *"What a ruthless eunuch — flipping faster than a page! Trying to wash your hands clean? Without Chunan's flooded fields turned to mulberry, where will you get your 500,000 bolts?"* |
| **Hu Zongxian**<br>Supreme Commander & Governor | **【Public · Quiet Backing】** *(sighs, lowers voice)* *"Magistrate Hai, watch your words. The Xin'an River dike must not be breached — I will hold back the provincial officials. Return to Chunan and steady the people; I will borrow grain from neighboring provinces."*<br>**【Inner Monologue】** *"Hai Gangfeng is unbendable iron… I cannot let him flip the table while 30,000 troops wait for anti-pirate payroll."* | **【Public · Diplomatic Stonewalling】** *"I thank Eunuch Yang for his concern over coastal defense. Yet West Zhejiang's granaries are nearly empty — I can restrain Magistrate Hai, not starving peasants. Grant us a few days for outside grain to arrive…"*<br>**【Inner Monologue】** *"Slick tongue — invoking the palace to make me muzzle Hai Rui so his cronies can squeeze Chunan. I can't break with Beijing while troops need pay; stall him with the famine."* |
| **Shen Yishi**<br>Imperial Silk Merchant | **【Public · Testing for Survival】** *"Magistrate Hai, my family is just a hollowed-out shell. Yet if your law can truly protect my household's lives, my private rice barges on the canal can dock at dawn to relieve Chunan."* | **【Public · Cornered Counter-Leverage】** *"Eunuch Yang, the Silk Bureau still hasn't settled years of procurement silver owed to my house. Seal my doors if you must — I accept my fate. Just ask yourself who fills the 500,000-bolt hole afterward."* |

#### Hard-Ledger Conservation in Action (2-Turn Multi-Turn Memory Check)

> **Player (as Governor Hu Zongxian · Turn 1)**: *"Zheng Bichang claims breaching the dike is standard spring flood control. If I block them, will you cover the 500,000-bolt silk deficit and anti-pirate military pay?"*  
> **Hai Rui (reads live Hard Ledger automatically)**: *"Commander Hu, spring floods haven't arrived — what precedent is this? **Chunan has only 17 days of grain left.** Under the Great Ming Code, intentionally breaching a state dike equals treason! If famine sparks rebellion, neither silk nor military pay will survive."*
>
> **Player (Turn 2 — pinning down fiscal reality)**: *"Fine. If I send my guard to seal the dike tonight, where does the silver to buy outside grain come from? We can't conjure it from thin air."*  
> **Hai Rui (Public)**: *"The silver is right in front of us — **requisition as collateral the cash reserves Shen Yishi and the provincial treasurers hoarded to buy flooded land**, plus Silk Bureau procurement funds, to procure parity-priced grain on credit from Jiangxi!"*  
> **Hai Rui (Inner Monologue)**: *"Silver is the chokepoint — **a Rank-7 magistrate with 17 days of grain can't squeeze out half a tael.** The only play is turning their own land-grabbing war chest against them."*

---

### 2. Three Roles, Three Divergent Historical Worldlines (10-Act Live Runs)

| Dimension | **Hu Zongxian** (Pragmatic Commander) | **Hai Rui** (Upright Jurist) | **Yang Jinshui** (Palace Eunuch) |
|---|---|---|---|
| **Core Objective** | Walk the tightrope: save the dike, secure grain & military payroll without triggering court wrath | Defend the Ming Code & county rations; strike the Yan clique with airtight evidence | Deliver all 500k silk bolts, keep West Park calm, and sever ties before scandal hits |
| **Unlocked Ending** | **`[S] Grain for Silk · Southeast Secured`** | **`[S] Direct Memorial · Court Shockwave`** | **`[S] Imperial Quota Met · Clean Severance`** |
| **Final Hard Ledger** | Silk `50/50` · Grain `60d` · Payroll `79%` · Court Alert `55°` | Silk `44/50` · Grain `42d` · Payroll `42%` · Court Alert **`100°`** | Silk **`50/50`** · Grain `82d` · Payroll **`38%`** · Court Alert **`9°`** |
| **Live AI Forecast (Translated Verbatim)** | *"You forced Hai Rui, Yang Jinshui, and Zheng Bichang into one room and balanced the court with phased silk-for-grain reform — turning political tightrope-walking into art. Yet beneath full warehouses, this peace is thin frost over a powder keg."* | *"Imperial alertness has hit 100. The Emperor won't applaud your solitude — he resents Zhejiang tearing off the treasury's fig leaf. With 60,000 bolts missing and army pay at 42%, the southeast hangs on mutiny's edge."* | *"500,000 bolts delivered, court alert at 9° — textbook palace bookkeeping… Yet the warning gongs in the Xin'an River rain won't vanish into vermilion ink. A 38% military payroll deficit invites mutiny; the cleaner your books look today, the sharper tomorrow's reckoning."* |

#### Live UI & 3-Perspective Cinema Posters

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/08-ming-4roles.png" alt="4-Role Selector & Worldview Briefing" />
      <p align="center"><b>1. Four Perspectives</b>: Hu Zongxian / Hai Rui / Yang Jinshui / Historical Director + 3-pillar crisis brief</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/09-ming-stage-ledger.png" alt="Live Sandbox & Hard Institutional Ledger" />
      <p align="center"><b>2. Live Stage + Hard Ledger</b>: Causal beat chain, 4 hard constraints & 5 connected Zhejiang zones</p>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="33.3%">
      <img src="./docs/screenshots/11-poster-hu.png" alt="Hu Zongxian S-Rank Poster" />
      <p align="center"><b>Hu Zongxian</b> · <code>[S] Grain for Silk</code></p>
    </td>
    <td width="33.3%">
      <img src="./docs/screenshots/12-poster-hairui.png" alt="Hai Rui S-Rank Poster" />
      <p align="center"><b>Hai Rui</b> · <code>[S] Direct Memorial</code></p>
    </td>
    <td width="33.3%">
      <img src="./docs/screenshots/13-poster-yang.png" alt="Yang Jinshui S-Rank Poster" />
      <p align="center"><b>Yang Jinshui</b> · <code>[S] Clean Severance</code></p>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/10-ming-ending-trend.png" alt="Ending Trend Curve & Branching" />
      <p align="center"><b>3. Ending Analytics & Branching</b>: Trust/Order/Crisis trend curve, multiverse fork & +16-tick extension</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/14-multiverse-diff.png" alt="Parallel Worldline A/B Diff" />
      <p align="center"><b>4. Multiverse A/B Diff Lab</b>: Quantify Butterfly-Effect divergence between Worldline α and β</p>
    </td>
  </tr>
</table>

---

## ✍️ 1-Click Creator & Analyst Export Studio (`.md`)

Turn any live or completed simulation — at **any act**, mid-run or post-ending — directly into publication-ready or boardroom-ready Markdown files (available from the top bar, Ending Review modal, and Poster modal, in both local mode and zero-backend GitHub Pages!):

- **📖 Serialized Novel Chapter Draft (`.md`)**: Weaves the world premise, cast dossiers (bonds & vulnerabilities), act-by-act chronological pacing, verbatim 1v1 interrogations, multi-NPC roundtables, crisis decisions, and sequel/branch hooks into an editable chapter draft — with a toggle to include or hide **inner-monologue subtext notes** (*Director's Cut vs. Reader Cut*). Runs with **Multi-POV Relay** or **Fog of War** automatically structure chapters along the POV timeline and append a **Rashomon Behind-the-Scenes Appendix** (`罗生门幕后番外`) revealing every hidden scheme and locked inner monologue you missed in the fog.
- **📊 Executive Situation & Stakeholder Analysis Briefing (`.md`)**: Generates a structured decision memo containing executive verdict, macro 5-vital start-to-end delta table, Hard Institutional Ledger risk audit, full Stakeholder Power/Stress/Hidden-Agenda matrix, key decision tree, clue & rumor contagion autopsy, a **Player Promise Credit & Hypocrisy Audit**, multiverse branch table, and second-order risk forecast — ready for **Obsidian, Notion, Feishu/Lark, or GitHub**.
- **✨ Optional AI Deep Polish**: Instant **1ms deterministic export** works offline with zero tokens; when connected to a real LLM, click **AI Deep Polish** to elevate the chapter into publication-grade prose or deepen the strategic briefing while keeping every real quote and ledger figure intact.

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/16-export-novel.png" alt="1-Click Novel Chapter Draft Export" />
      <p align="center"><b>Novel Chapter Draft (<code>.md</code>)</b>: 1ms synthesis of ledgers, cast stakes, subtext & act-by-act drama</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/17-export-briefing.png" alt="1-Click Executive Situation Briefing Export" />
      <p align="center"><b>Executive Situation Briefing (<code>.md</code>)</b>: 5-vital deltas, ledger audit, stakeholder matrix & rumor autopsy</p>
    </td>
  </tr>
</table>

---

## 🚀 Worldloom V4: Six Breakthrough Capabilities

Building on the V3 causal engine and export studio, **Worldloom V4** ships six deep-simulation breakthroughs — running natively in both the local full-stack studio and the zero-backend GitHub Pages edition:

1. **True Fog of War & Endgame Rashomon Reveal**  
   Toggle Fog of War to shroud distant zones on the 2.5D map and lock every NPC's private inner monologue; off-stage crises reach you only as fragmented rumor dispatches. At the endgame, trigger **Rashomon Reveal** for a side-by-side timeline contrasting *what you believed in the fog* against *what actually unfolded behind closed doors*.
2. **Player Promise & Hypocrisy Engine**  
   End the "amnesiac sycophantic AI" trope for good — Worldloom tracks every promise and commitment *you* make across different audiences. Promise opposite outcomes to rival factions, and informed NPCs will **quote your own contradictory words verbatim to your face**, tanking your credibility and triggering immediate fallout.
3. **20-Run Monte Carlo Pre-Mortem War-Room + Jump Into Worst-Case Rescue**  
   Fan out 10–20 parallel stochastic simulations from your live state (across selectable policy hypotheses: *Baseline*, *Full Transparency*, *Iron-Fist Lockdown*, *Backroom Deal*) to inspect survival/collapse probabilities, ending distributions, and Top Risk NPCs — then **1-click reproduce and jump straight into the worst-case collapse branch** to try rescuing it live.
4. **Document & Manuscript Ingestion + Continuity Logic Audit & Red/Blue Rehearsal**  
   Paste novel manuscript drafts, executive meeting minutes, or crisis playbooks directly into WorldForge. Worldloom extracts named cast members and secrets, runs an automated **Anti-Plot-Hole Logic Audit** (flagging epistemic leaks, missing hard resource budgets, omitted veto stakeholders, and flat motivations), and boots a playable rehearsal sandbox with tailored stress-test prompts.
5. **Multi-POV Role Relay & 2–4 Player Hot-Seat × AI Hybrid**  
   Switch control to any character mid-run with an automatic `POV Timeline` — or launch **2–4 Human Hot-Seat × AI Hybrid** mode where multiple human players take turns piloting rival faction leaders inside a living AI ecosystem, protected by a full-screen **Opaque Privacy Handoff Curtain** between turns.
6. **Four Pluggable Domain Law Packs**  
   Mount realistic institutional physics in one click — **Ming Fiscal & Court Law** (`大明财政与官场铁律`), **Corporate Runway & Labor Law** (`科技企业现金流与劳动合规律`), **PR Virality & Optics Law** (`舆情裂变与公关攻防律`), and **Geopolitics & Supply Chain Law** (`地缘制裁与供应链硬约束律`) — now auto-mounted on *Silk Over Rice*, *Eve of Layoffs*, *48-Hour Celebrity PR Meltdown*, and attachable to any WorldForge or ingested scenario.

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/18-v4-fog-hypocrisy.png" alt="Fog of War and Player Promise Hypocrisy Confrontation" />
      <p align="center"><b>1. Fog of War + Promise Hypocrisy</b>: Shrouded zones & locked inner thoughts while Zheng Bichang quotes your contradicting promises verbatim</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/19-v4-montecarlo.png" alt="Monte Carlo Pre-Mortem War-Room Dashboard" />
      <p align="center"><b>2. Monte Carlo War-Room</b>: Parallel survival/collapse odds, Top Risk NPCs & 1-click jump into the worst collapse branch</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/20-v4-ingest-audit.png" alt="Manuscript Ingestion Logic Audit and Domain Law Packs" />
      <p align="center"><b>3. Manuscript Audit + Domain Law Packs</b>: Extract cast, flag plot-hole & budget blind spots, and mount institutional law packs</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/21-v4-hotseat.png" alt="Hot-Seat Multi-Human Hybrid and Multi-POV Console" />
      <p align="center"><b>4. 2–4 Human × AI Hot-Seat & Multi-POV</b>: Turn-based rival seats, privacy handoff curtain & full POV Timeline</p>
    </td>
  </tr>
</table>

---

## ⚙️ Six Core Engine Mechanisms That Prevent "Polite AI Repetition"

```mermaid
flowchart LR
    U["Creator / Strategist / Player<br/>Roleplay · Roundtables · Interventions"] --> E["Causal Sandbox Engine<br/>Simulation + Causal Plot"]
    R["Hard Institutional Ledger & Rules<br/>Resource Conservation · Era Guard"] --> E
    S["Spatial Epistemic Isolation<br/>Zone-Bound Memory & Lies"] --> C["Dual-Process Cognitive Core<br/>System 1 BDI-OCEAN + System 2 LLM"]
    E --> S
    C --> G["Local Temporal GraphRAG<br/>Zero-Cloud Causal Graph"]
    G --> C
    E --> M["Multiverse Worldline Tree<br/>α / β / γ Snapshot Fork & A/B Diff"]
    E --> P["Creator Outputs<br/>1ms 1080×1600 Poster · Novel / Briefing .md"]
```

1. **Hard Institutional Ledger & Era Rules**: Real fiscal/supply counters and historical rules are injected directly into prompts and local evaluators — preventing resource hallucination and era anachronisms.
2. **Spatial Epistemic Isolation & Cross-NPC Lie Detection**: Characters only know what happened in their zone or reached them via rumors. Extract testimony from NPC A, confront NPC B, and watch lies fracture in real time.
3. **Dual-Track BDI-OCEAN Cognition (Public Mask × Inner Subtext)**: Every character maintains OCEAN personality traits, BDI beliefs, personal history, named bonds, and psychological breaking points, outputting both `publicSpeech` and `innerMonologue`.
4. **2–6 Person Live Roundtables**: Pull multiple stakeholders into the same room at once. Agents respond not only to you, but react to, interrupt, scapegoat, and undercut each other mid-scene.
5. **Multiverse Forking & Butterfly-Effect A/B Diff**: Snapshot any tick into a parallel branch (`β / γ`), inject a different policy or rumor, quantify divergence, or extend the sandbox (`+16 ticks`) to grow long-form narratives.
6. **Zero-Cloud Local Temporal GraphRAG + Persistent Local Saves**: Full entity/rumor/event causal graph built locally with zero external vector/graph database required; automatic local persistence survives browser refreshes cleanly.

---

<a id="worlds"></a>

## 🌍 8 Built-in Living Worlds + WorldForge One-Sentence Creation

Ships with **8 handcrafted scenarios, 80 distinct characters (bespoke vector portraits, backstories & named bonds), and 23 unlockable endings** — now featuring **3 full Hard-Ledger flagship scenarios** (*Silk Over Rice*, *Eve of Layoffs*, and *48-Hour Celebrity PR Meltdown*):

| Tier | Scenario | Scale & Pace | Highlights |
|---|---|---|---|
| **👑 Flagship Hard-Ledger** | **Silk Over Rice: 1561 Ming Zhejiang** (`改稻为桑`) | 8 NPCs · 5 Zones · 10 Acts · **4 Roles** | Hu Zongxian / Hai Rui / Yang Jinshui / Director; **Ming Fiscal & Court Hard Ledger** (silk, grain, payroll, imperial alert) |
| **💼 Flagship Hard-Ledger Epic** | **Eve of Layoffs: Nebula Tower 36h** (`裁员前夜`) | 12 NPCs · 7 Zones · 24 Ticks · **4 Roles** | Shen Zhiyuan (Strategy & Ops VP) / Lu Ran (Chief Architect) / Su Wan (Sr. HRBP) / Director; **Corporate Runway & Labor Hard Ledger** |
| **⚡ Fast Hard-Ledger Flagship** | **48-Hour Celebrity PR Meltdown** (`顶流塌房 48 小时`) | 6 NPCs · 4 Zones · 8 Acts · **3 Roles** | Cheng Lan (Crisis PR Strategist) / Lin Chuxia (Ex-Partner with Receipts) / Director; **PR Virality & Optics Hard Ledger** |
| **⚡ High-Tension Fast Run** | **Poisoned Tea in Fengyi Palace** (`深宫毒茶`) | 6 NPCs · 4 Zones · 8 Acts · **3 Roles** | Empress / Consort / Imperial Physician; palace intrigue, clue-gathering & courtroom showdowns |
| **🏛️ 12-NPC Epic** | **Eve of Red Cliffs (208 AD)** (`赤壁前夜`) | 12 NPCs · 7 Zones · 24 Ticks | War vs. surrender factions in Jiangdong before the Battle of Red Cliffs |
| **🏛️ 12-NPC Epic** | **Chang'an Grain Market Crisis** (`长安米市`) | 12 NPCs · 7 Zones · 24 Ticks | Merchant hoarding, street rumor contagion & Tang dynasty market stabilization |
| **❄️ 12-NPC Epic** | **Frost Ring Seven: Polar Shelter** (`霜环七号`) | 12 NPCs · 7 Zones · 24 Ticks | Sub-zero dome rationing, secret vault rumors, miners' guild & survival dilemmas |
| **🗳️ 12-NPC Epic** | **Echo Valley: Election Rumor Storm** (`回声谷`) | 12 NPCs · 7 Zones · 24 Ticks | Pre-election misinformation cascades, anonymous leaks & polarized coalitions |

### 🛠️ WorldForge: Forge Any Custom Scenario From One Paragraph

Paste a novel premise, real business conflict, historical episode, or policy dilemma into **WorldForge** — Worldloom synthesizes factions, named stakeholders, secret agendas, zones, and intervention cards on the spot:

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/15-worldforge-custom.png" alt="WorldForge Custom Scenario Creation" />
      <p align="center"><b>WorldForge</b>: Generate an interactive multi-faction sandbox from a single text seed</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/05-frost-ring-graph.png" alt="Local Temporal GraphRAG" />
      <p align="center"><b>Local Temporal GraphRAG</b>: Inspect causal entity triplets & rumor lineage in real time</p>
    </td>
  </tr>
</table>

---

## ⚡ 30-Second Quick Start

### Option 1: Zero-Install Browser Demo (GitHub Pages)

Open 👉 **[https://behalcyon.github.io/worldloom/](https://behalcyon.github.io/worldloom/)**  
Runs entirely client-side with zero backend — jump straight into the **Featured Real-LLM Replay Gallery** (explore 3 live `gemini-4-neon-medium` runs and click **"从第 X 幕接管世界线"** to take over any act immediately), or click **Engine Settings** in the top bar to pick from **6 1-click fast & affordable provider presets** (DeepSeek `~¥0.15/run`, SiliconFlow free tier, Gemini 2.5 Flash free tier, Zhipu GLM Flash, OpenRouter; API keys stay strictly in browser `localStorage`).

### Option 2: Full Local Studio (Recommended — Auto-Discovers Local LLMs & Persistent Saves)

**Prerequisite**: Node.js `20+`

```bash
git clone https://github.com/BeHalcyon/worldloom.git
cd worldloom
npm install
npm run build
npm start
```

Open **`http://127.0.0.1:4321`**  
> 💡 **Windows users** can also double-click `start-worldloom.bat` in the repo root; for dev hot-reload run `npm run dev`.

---

## 🧠 Multi-Model Brain Matrix & V4.5 Speed & Conversion Breakthroughs

Worldloom pairs **System 1 (fast local BDI-OCEAN simulation)** with **System 2 (deep LLM reasoning)**. **V4.5** delivers three major conversion and speed upgrades so anyone can experience real-LLM narrative depth in seconds:

1. **⚡ 3x Faster Dual-Speed Parallel LLM Engine (`fastSimulation: true`)**  
   Background acts parallelize NPC deliberation and World Director macro events via `Promise.all` and route them to fast models / low reasoning effort (~3–10s/act), while high-craft **1v1 interrogations, multi-NPC roundtables, AI endgame verdicts, and AI novel chapter polishing** stay pinned to your deep model.
2. **🔌 6 1-Click Fast & Affordable Provider Presets + Live Latency & CORS Diagnostics**  
   Pre-configured 1-click cards for **DeepSeek (`~¥0.15/run`)**, **SiliconFlow (free tier)**, **Gemini 2.5 Flash (free tier)**, **Zhipu GLM Flash**, **OpenRouter**, and **Local Ollama** — auto-filling Base URL, deep model, and fast act model with an instant connectivity/latency probe and clear CORS/auth diagnostics.
3. **🎬 Zero-Barrier Featured Real-LLM Replay Gallery + 1-Click Takeover From Any Act**  
   Available right on the Lobby and GitHub Pages demo with zero API key needed — browse real `gemini-4-neon-medium` 3-line runs, side-by-side **Two-Faces Contrast**, and **AI-authored novel Chapters 1–2**, then click **"从第 X 幕接管世界线" (Take Over From Act X)** to jump straight into the live simulation from that exact checkpoint!

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/22-replay-gallery.png" alt="Featured Real-LLM Replay Gallery and Two-Faces Contrast" />
      <p align="center"><b>1. Featured Real-LLM Replay Gallery & Act Takeover</b>: Browse real <code>gemini-4-neon-medium</code> 3-line runs, Two-Faces contrast & AI novel Chapters 1–2, then take over from any act in 1 click</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/23-fast-provider-presets.png" alt="Dual-Speed Parallel Routing and 6 Fast Provider Presets" />
      <p align="center"><b>2. 3x Dual-Speed Routing + 6 Fast Provider Presets</b>: Parallel fast-model act routing with 1-click presets for DeepSeek (~¥0.15/run), SiliconFlow, Gemini 2.5 Flash, Zhipu GLM Flash, OpenRouter & Ollama</p>
    </td>
  </tr>
</table>

At local startup, Worldloom also automatically discovers installed engines on your machine:

| Provider | Discovery / Setup | Best For |
|---|---|---|
| **Built-in Local BDI Engine** | Zero config, built in | Instant 1ms prototyping, offline branch exploration, zero token cost |
| **Antigravity ACP Bridge** | Auto-detected locally (defaults to `gemini-4-neon-medium`) | **Flagship narrative depth** — live hard-ledger dialogue, roundtables & AI polish |
| **6 1-Click Fast API Presets** | 1-click in-UI presets or `.env` | **DeepSeek (`~¥0.15/run`)**, **SiliconFlow (free tier)**, **Gemini 2.5 Flash (free tier)**, **Zhipu GLM Flash**, **OpenRouter** with dual-speed model split & instant latency test |
| **Local Open-Weight Servers** | Auto-detects `Ollama` / `LM Studio` / `vLLM` / `LocalAI` | 100% private local novel & strategy simulation with deep + fast model split |
| **Local Agent CLIs** | Auto-detects `Claude CLI` / `Codex CLI` | Reusing existing local CLI subscriptions |

<details>
<summary><b>Optional <code>.env</code> Configuration (Zero-Config Works Out of the Box)</b></summary>

```env
PORT=4321
HOST=127.0.0.1

# Optional: any OpenAI-compatible API (DeepSeek / OpenRouter / OpenAI / Ollama)
# LLM_BASE_URL=https://api.deepseek.com/v1
# LLM_API_KEY=your-api-key
# LLM_MODEL_NAME=deepseek-chat

# Optional: Antigravity ACP bridge (auto-detected when `agy` is installed & logged in)
# AGY_BINARY_PATH=agy
# AGY_MODEL=gemini-4-neon-medium
# AGY_EFFORT=medium

# Optional: custom local save folder (defaults to server/data/worlds)
# WORLDLOOM_DATA_DIR=
```

Binds strictly to `127.0.0.1` loopback by default so your private creative drafts and strategic analyses stay on your machine.

</details>

---

<a id="architecture"></a>

## 🧪 Engineering Architecture & Automated Logic Audits

```text
worldloom/
├── shared/                     # Shared domain types + 4 Domain Law Packs + Fog rules + Novel & Briefing Markdown engine
├── server/
│   ├── src/engine/             # Cognitive core, causal plot, Promise Hypocrisy, Monte Carlo, OracleAgent, 36 Vitest audits
│   ├── src/graph/              # Local Temporal GraphRAG (zero external cloud DB dependency)
│   ├── src/llm/                # Antigravity ACP / Local CLI / Ollama / OpenAI-compat router & graceful fallback
│   ├── src/scenarios/          # 8 original scenarios (80 characters · 23 endings) + WorldForge & Manuscript Audit ingestion
│   ├── src/storage/            # Local JSON world persistence (refresh-safe)
│   └── src/security/           # Local env loader (127.0.0.1 loopback default)
├── client/                     # React + Vite + 2.5D Canvas + V4 War-Room Modals + Cinema Poster + Pages runtime
└── docs/screenshots/           # Verified live UI screenshots
```

We enforce simulation rigor with **36 automated logic, causality, V4 breakthrough & V4.5 fast-routing audits** (`engine.test.ts` 13 + `logicAudit.test.ts` 13 + `v4Breakthrough.test.ts` 10):

```bash
npm run typecheck   # Full strict TypeScript check across shared / server / client
npm test            # Run all 36 core engine, ruthless logic audit, V4 & V4.5 breakthrough tests (Vitest)
npm run build       # Build production full-stack bundle
npm run build:pages # Build zero-backend GitHub Pages static bundle
```

---

## 🤝 Contributing & License

Issues and PRs are warmly welcome — especially new **Hard-Ledger historical or business scenarios**, **local small-model prompt tuning**, and **creator export templates**.

Released under the **[MIT License](./LICENSE)**. If Worldloom helped you untangle a stubborn plotline, stress-test a real-world deadlock, or sparked an unforgettable playthrough, consider leaving a **Star ⭐**!
