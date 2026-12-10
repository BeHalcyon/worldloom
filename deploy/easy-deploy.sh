#!/usr/bin/env bash
# ==============================================================================
# Worldloom (织世沙盘) One-Click Linux Server Deployment Script
# Reference pattern: maestro-commercialization (Docker Compose, 2H2G Friendly)
#
# Features:
#   - Auto-creates 4GB /swapfile on low-RAM VPS (2H2G) so Docker build never OOMs
#   - Auto-installs Docker Engine + Docker Compose v2 on Ubuntu / Debian
#   - Auto-generates cryptographically strong WORLDLOOM_ACCESS_KEY & SESSION_SECRET
#     so unauthorized visitors CANNOT access worlds or steal LLM API quota!
#   - Safe world-save bundle restore (--data-bundle) with UID 10001 permissions
#   - IP-direct HTTP mode (--public-url http://1.2.3.4:4321)
#   - Production Domain + Nginx + Let's Encrypt HTTPS + WebSocket mode (--domain ...)
#   - Automated post-deploy security & health smoke check (deploy/verify-deploy.sh)
# ==============================================================================
set -Eeuo pipefail

usage() {
  cat <<'EOF'
Usage:
  bash deploy/easy-deploy.sh [options]

Options:
  --public-url <url>      Public access URL (e.g. http://1.2.3.4:4321 or https://wl.example.com)
  --domain <host>         Production domain (sets https://<host>, binds 127.0.0.1:<port>)
  --email <email>         Contact email for Let's Encrypt TLS certificate (with --domain)
  --no-nginx              With --domain, skip automatic Nginx + Certbot setup
  --port <port>           Host port for Worldloom (default: 4321)
  --access-key <key>      Custom private access key (auto-generated if omitted & unset in .env)
  --data-bundle <file>    Path to worldloom-data-bundle.tar.gz (saved worlds)
  --skip-swap             Do not auto-create 4GB swapfile on low-memory hosts
  --skip-verify           Skip deploy/verify-deploy.sh check at the end
  --help, -h              Show this help
EOF
}

public_url=""
domain=""
email=""
configure_nginx=1
port="4321"
access_key=""
data_bundle=""
skip_swap=0
skip_verify=0

while (($#)); do
  case "$1" in
    --public-url) public_url="$2"; shift 2 ;;
    --domain) domain="$2"; shift 2 ;;
    --email) email="$2"; shift 2 ;;
    --no-nginx) configure_nginx=0; shift ;;
    --port) port="$2"; shift 2 ;;
    --access-key) access_key="$2"; shift 2 ;;
    --data-bundle) data_bundle="$2"; shift 2 ;;
    --skip-swap) skip_swap=1; shift ;;
    --skip-verify) skip_verify=1; shift ;;
    --help|-h) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

blue=$'\e[1;34m' green=$'\e[1;32m' yellow=$'\e[1;33m' red=$'\e[1;31m' reset=$'\e[0m'
step() { printf '\n%s==> %s%s\n' "$blue" "$*" "$reset"; }
warn() { printf '%s[warn] %s%s\n' "$yellow" "$*" "$reset"; }
fail() { printf '%s[error] %s%s\n' "$red" "$*" "$reset" >&2; exit 1; }

[[ $(uname -s) == Linux ]] || fail "Run deploy/easy-deploy.sh on your Linux server."
[[ "$port" =~ ^[1-9][0-9]{0,4}$ ]] && ((port <= 65535)) || fail "Invalid --port: $port"

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
repo="$(pwd -P)"

root=()
if ((EUID != 0)); then
  command -v sudo >/dev/null || fail "Run as root or install sudo."
  root=(sudo)
fi

# 1. Ensure Swap on low-RAM VPS (2H2G) so Docker build never OOMs
if ((skip_swap == 0)); then
  mem_mb=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
  swap_mb=$(awk '/SwapTotal/ {print int($2/1024)}' /proc/meminfo)
  if ((mem_mb < 3500 && swap_mb < 2048)); then
    step "Detected ${mem_mb}MB RAM (${swap_mb}MB swap). Creating 4GB /swapfile for safe builds..."
    if [[ ! -f /swapfile ]]; then
      "${root[@]}" fallocate -l 4G /swapfile 2>/dev/null || "${root[@]}" dd if=/dev/zero of=/swapfile bs=1M count=4096 status=progress
      "${root[@]}" chmod 600 /swapfile
      "${root[@]}" mkswap /swapfile
    fi
    "${root[@]}" swapon /swapfile || true
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' | "${root[@]}" tee -a /etc/fstab >/dev/null
    echo "${green}Swap enabled:${reset} $(free -h | awk '/Swap:/ {print $2}')"
  fi
fi

# 2. Ensure required base packages + Docker Engine + Compose v2
step "Checking prerequisites, Docker & Docker Compose"
missing_pkgs=()
command -v curl >/dev/null || missing_pkgs+=(curl ca-certificates)
command -v python3 >/dev/null || missing_pkgs+=(python3)
command -v tar >/dev/null || missing_pkgs+=(tar)
if ((${#missing_pkgs[@]})); then
  command -v apt-get >/dev/null || fail "Please install: ${missing_pkgs[*]}"
  "${root[@]}" apt-get update
  "${root[@]}" apt-get install -y --no-install-recommends "${missing_pkgs[@]}"
fi

if ! docker compose version >/dev/null 2>&1; then
  command -v apt-get >/dev/null || fail "Install Docker Engine and docker-compose-plugin for your Linux distro."
  "${root[@]}" apt-get update
  "${root[@]}" apt-get install -y --no-install-recommends ca-certificates curl
  curl -fsSL https://get.docker.com | "${root[@]}" sh
  "${root[@]}" systemctl enable --now docker
fi
docker_cmd=(docker)
if ! docker info >/dev/null 2>&1; then
  "${root[@]}" systemctl enable --now docker >/dev/null 2>&1 || true
  docker_cmd=("${root[@]}" docker)
  "${docker_cmd[@]}" info >/dev/null 2>&1 || fail "Docker daemon is not accessible."
fi

# 3. Prepare .env safely (auto-generate strong Access Key & Session Secret!)
step "Preparing .env & private Access Key protection"
[[ -f .env ]] || cp .env.example .env
if [[ -n "$domain" ]]; then
  domain="${domain,,}"
  [[ -z "$public_url" ]] && public_url="https://${domain}"
fi
if [[ -z "$public_url" ]]; then
  host_ip="$(hostname -I 2>/dev/null | awk '{print $1}' || echo '127.0.0.1')"
  if [[ "$host_ip" =~ ^(10\.|127\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.) ]]; then
    detected_pub="$(curl --disable --fail --silent --max-time 3 https://api.ipify.org 2>/dev/null || curl --disable --fail --silent --max-time 3 https://ifconfig.me 2>/dev/null || true)"
    if [[ "$detected_pub" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
      host_ip="$detected_pub"
    else
      warn "Auto-detected private IP (${host_ip}). Pass --public-url http://<YOUR_PUBLIC_IP>:${port}."
    fi
  fi
  public_url="http://${host_ip}:${port}"
fi
public_url="${public_url%/}"

bind_host="0.0.0.0"
if [[ -n "$domain" ]]; then
  bind_host="127.0.0.1"
fi

effective_key="$(python3 - "$public_url" "$access_key" <<'PY'
from pathlib import Path
import re, secrets, sys

public_url, cli_key = sys.argv[1], sys.argv[2].strip()
env_path = Path(".env")
raw_lines = env_path.read_text(encoding="utf-8-sig").splitlines()

kv = {}
order = []
assign_re = re.compile(r"^[ \t]*(?:export[ \t]+)?([A-Za-z_][A-Za-z0-9_]*)[ \t]*=(.*)$")

def unquote(v: str) -> str:
    v = v.strip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in ('"', "'"):
        return v[1:-1].strip()
    return v

out_lines = []
seen = set()
for line in raw_lines:
    m = assign_re.match(line)
    if not m:
        out_lines.append(line)
        continue
    key, raw_val = m.group(1), m.group(2)
    val = unquote(raw_val)
    kv[key] = val
    if key not in seen:
        seen.add(key)
        order.append(key)
    out_lines.append((key, val))

def set_key(k: str, v: str):
    kv[k] = v
    if k not in seen:
        seen.add(k)
        order.append(k)

set_key("HOST", "0.0.0.0")
set_key("PORT", "4321")
set_key("WORLDLOOM_DATA_DIR", "/app/data")
set_key("WORLDLOOM_PUBLIC_ORIGIN", public_url)

if cli_key:
    set_key("WORLDLOOM_ACCESS_KEY", cli_key)
elif len(kv.get("WORLDLOOM_ACCESS_KEY", "")) < 16:
    set_key("WORLDLOOM_ACCESS_KEY", "wl_" + secrets.token_urlsafe(32))

if len(kv.get("WORLDLOOM_SESSION_SECRET", "")) < 32:
    set_key("WORLDLOOM_SESSION_SECRET", secrets.token_hex(32))

rendered = []
written = set()
for item in out_lines:
    if isinstance(item, tuple):
        k, _ = item
        if k in kv and k not in written:
            rendered.append(f"{k}={kv[k]}")
            written.add(k)
    else:
        rendered.append(item)
for k in order:
    if k not in written:
        rendered.append(f"{k}={kv[k]}")
        written.add(k)

env_path.write_text("\n".join(rendered).rstrip("\n") + "\n", encoding="utf-8")
print(kv["WORLDLOOM_ACCESS_KEY"])
PY
)"
chmod 600 "$repo/.env" || true

# 4. Restore saved worlds bundle if provided
mkdir -p "$repo/data/worlds"
if [[ -n "$data_bundle" ]]; then
  [[ -f "$data_bundle" ]] || fail "Data bundle not found: $data_bundle"
  step "Restoring saved worlds from $data_bundle"
  "${docker_cmd[@]}" compose down --remove-orphans >/dev/null 2>&1 || true
  tar -xzf "$data_bundle" -C "$repo/data"
fi
"${root[@]}" chown -R 10001:10001 "$repo/data"
"${root[@]}" chmod -R u+rwX,g+rX "$repo/data"

# 5. Build and launch Docker container
export WORLDLOOM_PORT="$port"
export WORLDLOOM_BIND_HOST="$bind_host"
step "Building & starting Worldloom Docker container"
"${docker_cmd[@]}" compose up -d --build

# 6. Wait for health check
step "Waiting for Worldloom /api/health..."
deadline=$((SECONDS + 120))
until curl --disable --noproxy '*' --fail --silent --max-time 4 "http://127.0.0.1:${port}/api/health" >/dev/null 2>&1; do
  if ((SECONDS >= deadline)); then
    echo "--- Container logs ---" >&2
    "${docker_cmd[@]}" compose logs --tail=60 >&2 || true
    fail "Health check timed out."
  fi
  sleep 2
done

# 7. Optional Nginx + Let's Encrypt HTTPS setup when --domain is provided
if [[ -n "$domain" && "$configure_nginx" == "1" ]]; then
  step "Configuring Nginx reverse proxy & Let's Encrypt HTTPS for ${domain}"
  command -v apt-get >/dev/null || fail "Automatic Nginx/Certbot setup requires Debian or Ubuntu. Pass --no-nginx to use your own proxy."
  nginx_pkgs=()
  command -v nginx >/dev/null || nginx_pkgs+=(nginx)
  command -v certbot >/dev/null || nginx_pkgs+=(certbot)
  if ((${#nginx_pkgs[@]})); then
    "${root[@]}" apt-get update
    "${root[@]}" apt-get install -y --no-install-recommends "${nginx_pkgs[@]}"
  fi
  "${root[@]}" systemctl enable --now nginx
  "${root[@]}" install -d -m 0755 /var/www/certbot

  site="/etc/nginx/conf.d/worldloom.conf"
  cert_live="/etc/letsencrypt/live/${domain}/fullchain.pem"
  if ! "${root[@]}" test -f "$cert_live"; then
    tmp_http="$(mktemp)"
    cat >"$tmp_http" <<EOF
server {
    listen 80;
    server_name ${domain};
    location ^~ /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 404; }
}
EOF
    "${root[@]}" install -m 0644 "$tmp_http" "$site"
    rm -f "$tmp_http"
    "${root[@]}" nginx -t && "${root[@]}" systemctl reload nginx
    certbot_args=(certonly --webroot -w /var/www/certbot -d "$domain" --non-interactive --agree-tos)
    if [[ -n "$email" ]]; then certbot_args+=(-m "$email"); else certbot_args+=(--register-unsafely-without-email); fi
    "${root[@]}" certbot "${certbot_args[@]}"
  fi

  tmp_https="$(mktemp)"
  python3 - "$domain" "$port" >"$tmp_https" <<'PY'
from pathlib import Path
import sys
domain, port = sys.argv[1], sys.argv[2]
conf = Path("deploy/worldloom.nginx.conf").read_text(encoding="utf-8")
conf = conf.replace("worldloom.example.com", domain).replace("127.0.0.1:4321", f"127.0.0.1:{port}")
print(conf, end="")
PY
  "${root[@]}" install -m 0644 "$tmp_https" "$site"
  rm -f "$tmp_https"
  "${root[@]}" nginx -t && "${root[@]}" systemctl reload nginx
fi

# 8. Post-deploy security & health verification
if ((skip_verify == 0)) && [[ -f "$repo/deploy/verify-deploy.sh" ]]; then
  step "Running deployment & access-key security verification"
  verify_target="http://127.0.0.1:${port}"
  if [[ -n "$domain" && "$configure_nginx" == "1" ]]; then
    verify_target="$public_url"
  fi
  WORLDLOOM_ACCESS_KEY="$effective_key" bash "$repo/deploy/verify-deploy.sh" "$verify_target" || warn "Verification reported a warning — check output above."
fi

printf '\n%s============================================================%s\n' "$green" "$reset"
printf '%sWorldloom (织世沙盘) is live & key-protected!%s\n' "$green" "$reset"
printf '  Public URL:  %s\n' "$public_url"
printf '  Access Key:  %s\n' "$effective_key"
printf '  Quick Login: %s/?key=%s\n' "$public_url" "$effective_key"
printf '  (Save your Access Key safely; Quick Login auto-cleans URL!)\n'
printf '  Logs:        cd %s && docker compose logs -f\n' "$repo"
printf '%s============================================================%s\n' "$green" "$reset"
