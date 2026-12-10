# Worldloom · 织世沙盘

> **集体未来情景推演引擎 × 2.5D 实时互动多智能体沙盘游戏**  
> 深度重构并全面升级自 [666ghj/MiroFish](https://github.com/666ghj/MiroFish) —— 原生桥接 **Antigravity ACP** 与高速 OpenAI 兼容大模型，内置零依赖本地时序 GraphRAG、严格信息隔离与反模板去重因果大脑、48 位专属插画人物立绘、平行世界线分叉对比与一键云服务器密钥部署工具链。

---

## 核心特色

- **双系统多智能体认知引擎（System 1 + System 2 + 异步 LLM 世界导演）**
  - **System 1（毫秒级群体社会物理）**：12 位角色实时移动、情绪传染、有界信任观点分化、谣言 SIR 扩散、谎言穿帮检测与宏观指标闭环。
  - **System 2（深度因果心智推演）**：每位角色拥有 OCEAN 人格、专属说话指纹与隐藏私心；显式四步因果思考并输出「表里不一」的公开台词与真实内心独白。
  - **异步 LLM World Director**：不阻塞单刻推演速度，后台根据角色真实言行持续生成紧扣因果的 `【AI演化】` 头条与连锁事件。
- **双重视角高可玩性闭环**
  - **造物主模式**：打命运干预卡、调世界物理规则、对任意角色「直接对话」或「悄悄托梦」、开启平行世界线分叉并 A/B 对比结局差异。
  - **潜行者模式**：亲自进入 2.5D 地图走动、搜集现场线索、当面出示证据质询拆穿谎言、触发危机抉择与角色心理临界点破防。
  - **4 套高张力原创剧本 + 万物成界锻造炉（World Forge）**：《裁员前夜：星云大厦36小时》《霜环七号：极夜庇护所》《回声谷：选前谣言风暴》《长安米市：三日风波》，也可粘贴任意新闻/小说文本 3 秒生成可玩沙盘。
  - **12 种命名结局图鉴 & 一键生成《织世特刊》战报海报（1080×1460 PNG）**。
- **多引擎大脑无缝切换**
  - **Antigravity ACP 原生协议**（支持在线拉取全部可用模型列表 + `Low / Medium / High` 思考深度 + 双通道交互隔离）
  - **OpenAI 兼容云端/本地模型**（DeepSeek / OpenRouter / Gemini / SiliconFlow / Ollama / LM Studio / vLLM）
  - **内置零延迟本地 BDI-OCEAN 因果引擎**（离线可玩、零报错降级）
- **生产级云服务器一键部署 + 私人密钥防护**
  - 内置 `WORLDLOOM_ACCESS_KEY` 服务端门禁（保护全部 `/api/*` 与 WebSocket `/ws`，防爆破限流、`HttpOnly` 签名会话与 `?key=` 一键净链登录）。
  - 提供完整 `Dockerfile`、`docker-compose.yml`、Nginx WebSocket 反代、`deploy/migrate-to-server.ps1` 一键 Windows → Linux 迁移脚本。

---

## 快速开始（本机）

```bash
# 1. 安装依赖并构建
npm install
npm run build

# 2. 启动服务（默认 http://127.0.0.1:4321）
npm start
```
Windows 用户也可直接双击根目录 **[start-worldloom.bat](start-worldloom.bat)** 一键启动并打开浏览器。

---

## 一键部署到 Linux 云服务器（带私人访问密钥）

详见 [docs/easy-deploy-guide.md](docs/easy-deploy-guide.md)：

```powershell
# IP 直连极速部署（自动创建 Swap、安装 Docker、自动生成 48 位 Access Key）
powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 -Server root@<你的服务器IP>

# 绑定正式域名 + 自动配 Nginx + HTTPS + WebSocket
powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 -Server root@<你的服务器IP> -Domain worldloom.example.com -Email ops@example.com
```

---

## 工程结构

```text
worldloom/
├── shared/        # @worldloom/shared — 共享领域模型与 WebSocket 契约
├── server/        # @worldloom/server — 推演引擎、Local GraphRAG、ACP/LLM 适配器、密钥门禁
├── client/        # @worldloom/client — React 19 + 2.5D Canvas 沙盘、48 位绘像、特刊海报生成器
├── deploy/        # Linux 一键部署脚本、安全验收脚本、Nginx 配置与 PowerShell 迁移入口
├── scripts/       # 跨平台打包与 SHA-256 校验迁移脚本
├── Dockerfile     # 多阶段生产容器构建（UID 10001 非 root + tini + healthcheck）
└── docker-compose.yml
```
