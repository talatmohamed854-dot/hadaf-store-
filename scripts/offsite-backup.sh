#!/bin/sh
# Staging-only encrypted off-host backup to an S3-compatible object store.
# Required: DATABASE_URL, S3_ENDPOINT, S3_BUCKET, AGE_RECIPIENT,
#           AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY.
set -eu
umask 077

test -n "$DATABASE_URL" || { echo "ERROR: DATABASE_URL is required" >&2; exit 2; }
test -n "$S3_ENDPOINT" || { echo "ERROR: S3_ENDPOINT is required" >&2; exit 2; }
test -n "$S3_BUCKET" || { echo "ERROR: S3_BUCKET is required" >&2; exit 2; }
test -n "$AGE_RECIPIENT" || { echo "ERROR: AGE_RECIPIENT is required" >&2; exit 2; }
test -n "$AWS_ACCESS_KEY_ID" || { echo "ERROR: AWS_ACCESS_KEY_ID is required" >&2; exit 2; }
test -n "$AWS_SECRET_ACCESS_KEY" || { echo "ERROR: AWS_SECRET_ACCESS_KEY is required" >&2; exit 2; }

case "$S3_ENDPOINT" in
  https://*) ;;
  *) echo "ERROR: S3_ENDPOINT must use HTTPS" >&2; exit 2 ;;
esac

for command_name in pg_dump pg_restore age aws sha256sum; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "ERROR: required command not found: $command_name" >&2
    exit 2
  fi
done

# Prisma may append ?schema=public; libpq receives a plain connection URL.
DB_URL=$(printf '%s' "$DATABASE_URL" | sed 's/[?].*$//')
STAMP=$(date -u +%Y%m%d-%H%M%S)
BACKUP_DATE=$(date -u +%Y-%m-%d)
BACKUP_MONTH=$(date -u +%Y-%m)
BACKUP_DAY=$(date -u +%d)

WORK_DIR=$(mktemp -d)
cleanup() {
  rm -rf "$WORK_DIR"
}
trap cleanup EXIT HUP INT TERM

DUMP_FILE="$WORK_DIR/hadaf-db-$STAMP.dump"
ENCRYPTED_FILE="$DUMP_FILE.age"
CHECKSUM_FILE="$ENCRYPTED_FILE.sha256"

# Custom format supports archive inspection and pg_restore.
# Omitting ownership/ACLs allows restore into a separate empty database.
pg_dump --format=custom --no-owner --no-privileges --file "$DUMP_FILE" "$DB_URL"
test -s "$DUMP_FILE"
pg_restore --list "$DUMP_FILE" > "$WORK_DIR/archive-list.txt"
test -s "$WORK_DIR/archive-list.txt"

# Encrypt before the database dump leaves the ephemeral runner.
age --encrypt --recipient "$AGE_RECIPIENT" --output "$ENCRYPTED_FILE" "$DUMP_FILE"
test -s "$ENCRYPTED_FILE"
sha256sum "$ENCRYPTED_FILE" | awk -v name="$(basename "$ENCRYPTED_FILE")" '{print $1 "  " name}' > "$CHECKSUM_FILE"

verify_uploaded_object() {
  object_key="$1"
  label="$2"
  remote_file="$WORK_DIR/remote-$label.dump.age"

  aws --endpoint-url "$S3_ENDPOINT" s3 cp \
    "$ENCRYPTED_FILE" "s3://$S3_BUCKET/$object_key" --only-show-errors
  aws --endpoint-url "$S3_ENDPOINT" s3 cp \
    "$CHECKSUM_FILE" "s3://$S3_BUCKET/$object_key.sha256" --only-show-errors
  aws --endpoint-url "$S3_ENDPOINT" s3api head-object \
    --bucket "$S3_BUCKET" --key "$object_key" >/dev/null
  aws --endpoint-url "$S3_ENDPOINT" s3 cp \
    "s3://$S3_BUCKET/$object_key" "$remote_file" --only-show-errors

  expected_sha=$(cat "$CHECKSUM_FILE")
  actual_sha=$(sha256sum "$remote_file" | awk '{print $1}')
  if [ "$actual_sha" != "$expected_sha" ]; then
    echo "ERROR: remote checksum verification failed for $label" >&2
    exit 1
  fi
  echo "PASS: uploaded and re-downloaded checksum-verified $label backup"
}

DAILY_KEY="staging/daily/$BACKUP_DATE/hadaf-db-$STAMP.dump.age"
verify_uploaded_object "$DAILY_KEY" daily

# Keep one monthly recovery point on the first UTC day of each month.
if [ "$BACKUP_DAY" = "01" ]; then
  MONTHLY_KEY="staging/monthly/$BACKUP_MONTH/hadaf-db-$STAMP.dump.age"
  verify_uploaded_object "$MONTHLY_KEY" monthly
fi

echo "Backup completed for the staging database."
