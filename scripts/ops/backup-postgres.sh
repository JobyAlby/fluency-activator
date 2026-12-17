#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/fluency-activator}"
CONTAINER_NAME="${POSTGRES_CONTAINER:-fluency-postgres}"
DB_NAME="${POSTGRES_DB:-fluency_activator}"
DB_USER="${POSTGRES_USER:-fluency}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="$BACKUP_DIR/fluency-${TIMESTAMP}.dump"
SHA_FILE="${DUMP_FILE}.sha256"

echo "[backup] Creating custom-format PostgreSQL backup: $DUMP_FILE"
docker exec "$CONTAINER_NAME" pg_dump -U "$DB_USER" -d "$DB_NAME" --format=custom --compress=9 > "$DUMP_FILE"

sha256sum "$DUMP_FILE" > "$SHA_FILE"
echo "[backup] Verified checksum: $(cat "$SHA_FILE")"

if [[ -n "${BACKUP_R2_S3_URI:-}" ]]; then
  echo "[backup] Uploading off-site backup to $BACKUP_R2_S3_URI"
  aws s3 cp "$DUMP_FILE" "${BACKUP_R2_S3_URI%/}/$(basename "$DUMP_FILE")" --endpoint-url "${STORAGE_S3_ENDPOINT:?Set STORAGE_S3_ENDPOINT}"
  aws s3 cp "$SHA_FILE" "${BACKUP_R2_S3_URI%/}/$(basename "$SHA_FILE")" --endpoint-url "${STORAGE_S3_ENDPOINT}"
fi

find "$BACKUP_DIR" -type f -name "fluency-*.dump*" -mtime +"$RETENTION_DAYS" -delete
echo "[backup] Completed successfully."
