#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

printf '%s\n' '[1/5] Checking JavaScript syntax'
node --check traffic-generator.js

printf '%s\n' '[2/5] Checking shell scripts'
for script in scripts/*.sh; do bash -n "$script"; done

printf '%s\n' '[3/5] Checking JSON and SVG assets'
python3 - <<'PY'
import json
import xml.etree.ElementTree as ET
from pathlib import Path
for path in Path('.').rglob('*.json'):
    json.loads(path.read_text(encoding='utf-8'))
for path in Path('assets').glob('*.svg'):
    ET.parse(path)
print('JSON and SVG checks passed.')
PY

printf '%s\n' '[4/5] Checking Docker Compose configuration'
if command -v docker >/dev/null 2>&1; then
  docker compose config --quiet
else
  echo 'Docker is not installed; skipped docker compose config.'
fi

printf '%s\n' '[5/5] Checking required project entry points'
for required in README.md docker-compose.yml dashboard/package.json waf/package.json target/package.json traffic-generator.js; do
  test -s "$required" || { echo "Missing: $required" >&2; exit 1; }
done

echo 'Package validation completed.'
