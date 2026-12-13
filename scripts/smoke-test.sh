#!/usr/bin/env bash
set -euo pipefail

check() {
  local name="$1" url="$2"
  printf '%-24s' "$name"
  if curl --silent --show-error --fail --max-time 5 "$url" >/dev/null; then
    echo "OK"
  else
    echo "FAILED"
    return 1
  fi
}

check "WAF health" "http://127.0.0.1:3000/health"
check "Target health" "http://127.0.0.1:3001/health"
check "WAF metrics" "http://127.0.0.1:3000/metrics"
check "Target metrics" "http://127.0.0.1:3001/metrics"
check "Prometheus ready" "http://127.0.0.1:9090/-/ready"
check "Dashboard" "http://127.0.0.1:3002"

echo
echo "Basic service checks passed. This does not constitute a security or load test."
