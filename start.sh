#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/frontend"
npm ci --no-fund
npm run lint
npm test
npm run build
exec npm run start -- --hostname "${HOSTNAME_BIND:-127.0.0.1}" --port "${PORT:-3000}"
