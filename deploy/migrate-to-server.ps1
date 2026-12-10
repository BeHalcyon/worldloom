<#
.SYNOPSIS
  Worldloom (织世沙盘) One-Click Server Migration Script (Windows -> Linux VPS).

.DESCRIPTION
  Modeled on maestro-commercialization's migration pipeline.
  Packs Worldloom source code + optional saved worlds with SHA-256 verification,
  uploads over SSH/SCP, builds & starts Docker Compose remotely, and automatically
  generates a strong Private Access Key to prevent unauthorized access or LLM quota theft.

.EXAMPLE
  # 1) Fastest IP-direct deployment (auto-generates Private Access Key):
  powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 -Server root@1.2.3.4

.EXAMPLE
  # 2) Domain + automatic Nginx & Let's Encrypt HTTPS + WebSocket:
  powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 -Server root@1.2.3.4 -Domain worldloom.example.com -Email ops@example.com

.EXAMPLE
  # 3) Specify custom Access Key:
  powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 -Server root@1.2.3.4 -AccessKey "my-secret-key-2026"

.EXAMPLE
  # 4) Offline pack only (no SSH upload; creates .\deploy-bundle\):
  powershell -ExecutionPolicy Bypass -File deploy\migrate-to-server.ps1 -PackOnly
#>
[CmdletBinding()]
param(
  [string]$Server = "",
  [int]$SshPort = 22,
  [string]$IdentityFile = "",
  [string]$RemoteDir = "/opt",
  [string]$PublicUrl = "",
  [string]$Domain = "",
  [string]$Email = "",
  [int]$Port = 4321,
  [string]$AccessKey = "",
  [switch]$NoNginx,
  [switch]$PackOnly,
  [switch]$SkipData,
  [switch]$KeepRemoteEnv,
  [switch]$SkipSwap,
  [string]$OutDir = "deploy-bundle"
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $NodeCmd) {
  throw "Node.js >= 20 is required in PATH."
}
$NodeExe = $NodeCmd.Source
$NodeVersion = (& $NodeExe -v).Trim()

$ScriptArgs = @(
  (Join-Path $RepoRoot "scripts\migrate-to-server.mjs"),
  "--port", "$Port",
  "--ssh-port", "$SshPort",
  "--remote-dir", $RemoteDir,
  "--out-dir", $OutDir
)

if ($PackOnly) { $ScriptArgs += "--pack-only" }
if ($Server) { $ScriptArgs += @("--server", $Server) }
if ($IdentityFile) { $ScriptArgs += @("--key", $IdentityFile) }
if ($PublicUrl) { $ScriptArgs += @("--public-url", $PublicUrl) }
if ($Domain) { $ScriptArgs += @("--domain", $Domain) }
if ($Email) { $ScriptArgs += @("--email", $Email) }
if ($AccessKey) { $ScriptArgs += @("--access-key", $AccessKey) }
if ($NoNginx) { $ScriptArgs += "--no-nginx" }
if ($SkipData) { $ScriptArgs += "--skip-data" }
if ($KeepRemoteEnv) { $ScriptArgs += "--keep-remote-env" }
if ($SkipSwap) { $ScriptArgs += "--skip-swap" }

Write-Host "Using Node $NodeVersion ($NodeExe)" -ForegroundColor Cyan
& $NodeExe @ScriptArgs
exit $LASTEXITCODE
