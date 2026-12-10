# Worldloom（织世沙盘）云服务器一键迁移与密钥防护部署指南

参考 `maestro-commercialization` 的生产级部署工具链，本指南支持将 **Worldloom（织世沙盘）** 从本机 Windows 一键迁移到任意 Linux 云服务器（2H2G 即可流畅运行），并默认开启 **高强度私人访问密钥门禁**，防止陌生人扫描访问或盗刷你的大模型额度。

---

## 1. 最简方式：一条命令部署上线

### 场景 A：IP 直连快速上线（自动生成 48 位私人访问密钥）
开放服务器 `4321` 端口后，在本机 PowerShell 执行：
```powershell
powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 -Server root@<你的服务器IP>
```
部署完成后，终端会直接打印你的公网地址、随机生成的 **`Access Key`** 以及一键免密登录链接（访问后自动写入 `HttpOnly` 签名 Cookie 并清除地址栏中的密钥）。

### 场景 B：绑定正式域名 + 自动配 Nginx + HTTPS + WebSocket
将域名 A 记录解析到服务器 IP 并放行 `80/443` 端口后执行：
```powershell
powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 `
  -Server root@<你的服务器IP> `
  -Domain worldloom.example.com `
  -Email ops@example.com
```

### 场景 C：自定义访问密钥 & 日常只更新代码（不覆盖线上存档和密钥）
```powershell
# 首次部署时指定自定义密钥
powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 -Server root@<你的服务器IP> -AccessKey "你的高强度密钥"

# 后续发版更新代码（保留服务器存档和 .env）
powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 -Server root@<你的服务器IP> -SkipData -KeepRemoteEnv
```

### 场景 D：离线打包手动上传（堡垒机 / 云面板）
```powershell
powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 -PackOnly
```
会在根目录生成 `deploy-bundle/`（含 `worldloom-code-bundle.tar.gz`、`install-on-server.sh`、`SHA256SUMS.txt`），传至服务器后运行 `bash install-on-server.sh` 即可。

---

## 2. 防窃取安全机制说明

当 `.env` 中存在 `WORLDLOOM_ACCESS_KEY`（一键部署脚本默认自动生成 `wl_...` 高熵密钥）时：
1. **全量 API 门禁**：除 `/api/health` 与 `/api/auth/*` 外，所有 `/api/*` 请求未授权均直接返回 `HTTP 401`。
2. **WebSocket `/ws` 握手拦截**：未携带有效会话 Cookie 或密钥头部的 WebSocket 连接在 HTTP Upgrade 阶段直接拒绝（`401`）。
3. **防爆破限流**：同一 IP 连续输错 12 次密钥自动触发 `HTTP 429` 冷却 15 分钟。
4. **HttpOnly 签名会话**：解锁后下发 HMAC-SHA256 签名 `HttpOnly; SameSite=Lax` Cookie（HTTPS 下自动带 `Secure`），不落 `localStorage`。
5. **防搜索引擎收录**：自动附带 `X-Robots-Tag: noindex, nofollow, noarchive` 与 `X-Content-Type-Options: nosniff`、`Cache-Control: no-store`。

---

## 3. 在云服务器上接入高速大模型（推荐 1–2 秒响应）

Linux 云服务器通常没有桌面端登录态，推荐在服务器 `/opt/worldloom/.env` 中配置任意 OpenAI 兼容高速 API（如 DeepSeek / Gemini / OpenRouter / 硅基流动），重启容器即刻生效：

```env
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_API_KEY=sk-你的密钥
LLM_MODEL_NAME=deepseek-chat
WORLDLOOM_COGNITION_MODE=hybrid
```

修改后在服务器执行：
```bash
cd /opt/worldloom && docker compose up -d
```
