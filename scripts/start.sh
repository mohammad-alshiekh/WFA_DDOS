#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ ! -f .env ]]; then
  cp .env.example .env
fi

# Replace the example password even when the user copied .env.example manually.
if grep -q 'replace-with-a-generated-secret' .env; then
  if command -v openssl >/dev/null 2>&1; then
    secret="$(openssl rand -hex 24)"
  else
    secret="$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
  fi
  sed -i "s/replace-with-a-generated-secret/${secret}/" .env
fi
chmod 600 .env

docker compose up --build -d

echo
echo "Services are starting. Check status with: ./scripts/status.sh"
echo "Dashboard:   http://127.0.0.1:3002"
echo "WAF:         http://127.0.0.1:3000"
echo "Target:      http://127.0.0.1:3001"
echo "Prometheus:  http://127.0.0.1:9090"
echo "Grafana:     http://127.0.0.1:3003"
echo "Grafana credentials are stored in the local .env file."
