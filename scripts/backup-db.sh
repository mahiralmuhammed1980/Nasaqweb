#!/usr/bin/env bash
# نسخة احتياطية كاملة لقاعدة البيانات بصيغة pg_dump المضغوطة. الاستعمال:
#   DIRECT_URL=postgresql://... ./scripts/backup-db.sh [المجلد]
# تحتاج أداة pg_dump (حزمة postgresql-client). لا تضع الملف الناتج في git: يحوي بيانات الزبائن.
set -euo pipefail
url="${DIRECT_URL:-${DATABASE_URL:-}}"
if [ -z "$url" ]; then
  echo "عيّن DIRECT_URL (أو DATABASE_URL) أولاً" >&2
  exit 1
fi
dir="${1:-backups}"
mkdir -p "$dir"
file="$dir/nasaq-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --no-owner --no-privileges --file="$file" "$url"
chmod 600 "$file"
echo "تم: $file"
