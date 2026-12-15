#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"

FILE="${BACKUP_DIR}/taskflow_${TIMESTAMP}.sql.gz"
docker compose exec -T postgres pg_dump -U "${POSTGRES_USER:-taskflow}" -d "${POSTGRES_DB:-taskflow}" --clean --if-exists | gzip > "$FILE"

echo "Backup salvo em: $FILE"
