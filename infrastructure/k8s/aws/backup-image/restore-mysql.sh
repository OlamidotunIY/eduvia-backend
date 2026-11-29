#!/bin/bash
set -euo pipefail

: "${BACKUP_BUCKET:?BACKUP_BUCKET is required}"
: "${AWS_REGION:=us-east-1}"
: "${MYSQL_HOST:=mysql}"
: "${MYSQL_PORT:=3306}"
: "${MYSQL_USER:=root}"
: "${MYSQL_PASSWORD:=root}"
: "${MYSQL_DATABASE:=eduvia}"
: "${RESTORE_KEY:=latest.sql.gz}"
: "${RESTORE_IF_EMPTY_ONLY:=false}"

if [ "${RESTORE_IF_EMPTY_ONLY}" = "true" ]; then
  TABLE_COUNT=$(mysql \
    --ssl-mode=DISABLED \
    --get-server-public-key \
    -h "${MYSQL_HOST}" \
    -P "${MYSQL_PORT}" \
    -u "${MYSQL_USER}" \
    -p"${MYSQL_PASSWORD}" \
    -NBe "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${MYSQL_DATABASE}';")
  if [ "${TABLE_COUNT:-0}" -gt 0 ]; then
    echo "[restore] Database '${MYSQL_DATABASE}' already has ${TABLE_COUNT} tables; skipping automatic restore."
    exit 0
  fi
fi

if ! aws s3 ls "s3://${BACKUP_BUCKET}/${RESTORE_KEY}" --region "${AWS_REGION}" >/dev/null 2>&1; then
  echo "[restore] No S3 backup found at s3://${BACKUP_BUCKET}/${RESTORE_KEY}; skipping restore."
  exit 0
fi

TMP_FILE="/tmp/restore.sql.gz"
echo "[restore] Downloading s3://${BACKUP_BUCKET}/${RESTORE_KEY}..."
aws s3 cp "s3://${BACKUP_BUCKET}/${RESTORE_KEY}" "${TMP_FILE}" --region "${AWS_REGION}" --only-show-errors

if ! gzip -t "${TMP_FILE}"; then
  echo "[restore] ERROR: Downloaded backup failed gzip integrity check!" >&2
  rm -f "${TMP_FILE}"
  exit 1
fi

echo "[restore] Importing into ${MYSQL_DATABASE}..."
gzip -dc "${TMP_FILE}" | mysql \
  --ssl-mode=DISABLED \
  --get-server-public-key \
  -h "${MYSQL_HOST}" \
  -P "${MYSQL_PORT}" \
  -u "${MYSQL_USER}" \
  -p"${MYSQL_PASSWORD}" \
  "${MYSQL_DATABASE}"

rm -f "${TMP_FILE}"
echo "[restore] Database restore complete."
