#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 2 || "$2" != "--confirm-restore" ]]; then
  echo "Usage: $0 <path-to-dump-file> --confirm-restore"
  exit 1
fi

DUMP_FILE="$1"
SHA_FILE="${DUMP_FILE}.sha256"
CONTAINER_NAME="${POSTGRES_CONTAINER:-fluency-postgres}"
DB_NAME="${POSTGRES_DB:-fluency_activator}"
DB_USER="${POSTGRES_USER:-fluency}"

if [[ ! -f "$DUMP_FILE" ]]; then
  echo "[restore] Dump file not found: $DUMP_FILE"
  exit 1
fi

if [[ -f "$SHA_FILE" ]]; then
  echo "[restore] Verifying SHA-256 checksum..."
  sha256sum -c "$SHA_FILE"
fi

echo "[restore] Restoring $DUMP_FILE into $CONTAINER_NAME ($DB_NAME)..."
cat "$DUMP_FILE" | docker exec -i "$CONTAINER_NAME" pg_restore -U "$DB_USER" -d "$DB_NAME" --clean --if-exists --no-owner --single-transaction

echo "[restore] Verifying row counts..."
docker exec "$CONTAINER_NAME" psql -U "$DB_USER" -d "$DB_NAME" -c 'SELECT count(*) AS users FROM "User"; SELECT count(*) AS exercises FROM "Exercise";'
echo "[restore] Restore completed."
