#!/usr/bin/env bash
set -euo pipefail

origin="${1:-http://127.0.0.1:4321}"
origin="${origin%/}"
access_key="${WORLDLOOM_ACCESS_KEY:-}"

scratch="$(mktemp -d)"
trap 'rm -rf -- "$scratch"' EXIT
failed=0
pass() { printf 'PASS %s\n' "$*"; }
fail() { printf 'FAIL %s\n' "$*" >&2; failed=$((failed + 1)); }

req() {
  local path="$1" expected="$2"
  shift 2
  local code
  if ! code=$(curl --disable --noproxy '*' --silent --show-error --connect-timeout 8 --max-time 20 \
      -D "$scratch/headers" -o "$scratch/body" -w '%{http_code}' "$@" "$origin$path"); then
    fail "$path unreachable"
    return 1
  fi
  if [[ "$code" != "$expected" ]]; then
    fail "$path returned HTTP $code (expected $expected)"
    return 1
  fi
  pass "$path HTTP $code"
}

req "/api/health" "200"
if grep -Eiq '^x-content-type-options:[[:blank:]]*nosniff' "$scratch/headers"; then
  pass "X-Content-Type-Options: nosniff"
else
  fail "Missing X-Content-Type-Options: nosniff"
fi
if grep -Eiq '^cache-control:.*no-store' "$scratch/headers"; then
  pass "Cache-Control: no-store"
else
  fail "Missing Cache-Control: no-store"
fi

req "/api/auth/status" "200"

if [[ -n "$access_key" ]]; then
  # 1. Confirm unauthorized access is strictly blocked (HTTP 401)
  req "/api/worlds" "401"
  req "/api/providers/status" "401"

  # 2. Confirm wrong key is rejected (HTTP 401)
  req "/api/auth/login" "401" -X POST -H 'Content-Type: application/json' -d '{"key":"wrong-key-probe"}'

  # 3. Login with real key -> HttpOnly cookie + HTTP 200
  req "/api/auth/login" "200" -c "$scratch/cookies.txt" -X POST -H 'Content-Type: application/json' \
    -d "{\"key\":\"${access_key}\"}"

  # 4. Authenticated cookie unlocks API
  req "/api/scenarios" "200" -b "$scratch/cookies.txt"
  req "/api/worlds" "200" -b "$scratch/cookies.txt"

  # 5. Bearer header also works
  req "/api/providers/status" "200" -H "Authorization: Bearer ${access_key}"
else
  req "/api/scenarios" "200"
fi

if ((failed > 0)); then
  printf 'Verification failed with %d error(s).\n' "$failed" >&2
  exit 1
fi
printf 'All Worldloom deployment & security checks passed!\n'
