#!/usr/bin/env bash
# Pulihkan database dari file backup.  PERINGATAN: data saat ini akan ditimpa.
# Jalankan: bash restore.sh backups/tagihan-YYYYMMDD-HHMMSS.archive.gz
set -euo pipefail
cd "$(dirname "$0")"

FILE=${1:?Contoh: bash restore.sh backups/tagihan-20260101-020000.archive.gz}
read -r -p "Data sekarang akan DITIMPA dengan $FILE. Lanjut? (ketik ya) " ok
[ "$ok" = "ya" ] || { echo "Dibatalkan"; exit 1; }

docker compose exec -T mongo mongorestore --drop --archive --gzip < "$FILE"
echo "Restore selesai."
