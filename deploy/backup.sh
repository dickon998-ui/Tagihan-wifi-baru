#!/usr/bin/env bash
# Backup database ke deploy/backups/ (simpan 14 file terakhir).
# Jalankan manual: bash backup.sh   |  otomatis tiap malam via crontab (lihat README-DEPLOY.md)
set -euo pipefail
cd "$(dirname "$0")"

DB_NAME=$(grep -E '^DB_NAME=' .env 2>/dev/null | cut -d= -f2 || true)
DB_NAME=${DB_NAME:-tagihan_wifi}
mkdir -p backups
FILE="backups/tagihan-$(date +%Y%m%d-%H%M%S).archive.gz"

docker compose exec -T mongo mongodump --db "$DB_NAME" --archive --gzip > "$FILE"
echo "Backup tersimpan: $FILE"

ls -1t backups/*.archive.gz | tail -n +15 | xargs -r rm --
