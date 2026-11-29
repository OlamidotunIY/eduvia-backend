#!/bin/bash
set -euo pipefail

: "${BACKUP_BUCKET:?BACKUP_BUCKET is required}"
: "${AWS_REGION:=us-east-1}"
: "${MYSQL_HOST:=mysql}"
: "${MYSQL_PORT:=3306}"
: "${MYSQL_USER:=root}"
: "${MYSQL_PASSWORD:=root}"
: "${MYSQL_DATABASE:=eduvia}"

STAMP="$(date -u +%Y%m%d-%H%M%S)"
TMP_FILE="/tmp/eduvia-${STAMP}.sql.gz"

echo "[backup] Dumping ${MYSQL_DATABASE} from ${MYSQL_HOST}:${MYSQL_PORT}..."
mysqldump \
  --single-transaction \
  --routines \
  --triggers \
  --no-tablespaces \
  --ssl-mode=DISABLED \
  --get-server-public-key \
  -h "${MYSQL_HOST}" \
  -P "${MYSQL_PORT}" \
  -u "${MYSQL_USER}" \
  -p"${MYSQL_PASSWORD}" \
  "${MYSQL_DATABASE}" | gzip -c > "${TMP_FILE}"

if [ ! -s "${TMP_FILE}" ]; then
  echo "[backup] ERROR: Backup file is empty!" >&2
  rm -f "${TMP_FILE}"
  exit 1
fi

if ! gzip -t "${TMP_FILE}"; then
  echo "[backup] ERROR: Backup gzip integrity check failed!" >&2
  rm -f "${TMP_FILE}"
  exit 1
fi

if ! zgrep -q "Dump completed" "${TMP_FILE}"; then
  echo "[backup] ERROR: mysqldump did not complete cleanly (missing 'Dump completed' marker)!" >&2
  rm -f "${TMP_FILE}"
  exit 1
fi

SIZE_BYTES="$(wc -c < "${TMP_FILE}")"
echo "[backup] Verified gzip dump (${SIZE_BYTES} bytes). Uploading to s3://${BACKUP_BUCKET}..."

aws s3 cp "${TMP_FILE}" "s3://${BACKUP_BUCKET}/history/eduvia-${STAMP}.sql.gz" --region "${AWS_REGION}" --only-show-errors
aws s3 cp "${TMP_FILE}" "s3://${BACKUP_BUCKET}/latest.sql.gz" --region "${AWS_REGION}" --only-show-errors

rm -f "${TMP_FILE}"
echo "[backup] Successfully backed up to s3://${BACKUP_BUCKET}/latest.sql.gz"
