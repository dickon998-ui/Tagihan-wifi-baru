#!/usr/bin/env bash
# Update aplikasi setelah file kode baru disalin/di-pull: backup dulu, lalu build ulang.
set -euo pipefail
cd "$(dirname "$0")"

if docker compose ps --status running | grep -q mongo; then bash backup.sh; fi
docker compose pull mongo
docker compose up -d --build
docker image prune -f
docker compose ps
