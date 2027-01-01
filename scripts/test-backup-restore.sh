#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
BACKUP_SCRIPT="$ROOT/scripts/backup.sh"
: "${DATABASE_URL:?DATABASE_URL is required}"
: "${PGHOST:?PGHOST is required}"
: "${PGPORT:?PGPORT is required}"
: "${PGUSER:?PGUSER is required}"
: "${PGPASSWORD:?PGPASSWORD is required}"
DB_URL="${DATABASE_URL%%\?*}"

TMP=$(mktemp -d)
RESTORE_DB="hadaf_backup_restore_$(date +%s)_$$"
FIXTURE_FILE_ID="backup-restore-qa-file"
FIXTURE_PRODUCT_ID="backup-restore-qa-product"
EXPECTED_HEX="0001feff4841444146"

cleanup() {
  dropdb --if-exists "$RESTORE_DB" >/dev/null 2>&1 || true
  psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c \
    "DELETE FROM \"Product\" WHERE \"id\"='$FIXTURE_PRODUCT_ID'; DELETE FROM \"StoredFile\" WHERE \"id\"='$FIXTURE_FILE_ID';" \
    >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT HUP INT TERM

# The workflow supplies a fresh, disposable PostgreSQL database with the full Prisma schema.
# Add a synthetic private file and a product pointer to prove binary data and references survive.
psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO "StoredFile" ("id", "kind", "name", "mime", "size", "data")
VALUES ('backup-restore-qa-file', 'file', 'backup-restore-qa-fixture.bin', 'application/octet-stream', 9, decode('0001feff4841444146', 'hex'))
ON CONFLICT ("id") DO UPDATE SET
  "kind" = EXCLUDED."kind",
  "name" = EXCLUDED."name",
  "mime" = EXCLUDED."mime",
  "size" = EXCLUDED."size",
  "data" = EXCLUDED."data";

INSERT INTO "Product" (
  "id", "slug", "name", "nameAr", "description", "descriptionAr",
  "priceCents", "currency", "category", "fileKey"
)
VALUES (
  'backup-restore-qa-product', 'backup-restore-qa-product',
  'Backup Restore QA Fixture', 'عنصر اختبار النسخ الاحتياطي',
  'Synthetic row used only by the disposable CI restore test.',
  'سجل اصطناعي لاختبار الاستعادة في بيئة CI المؤقتة.',
  0, 'USD', 'QA', 'db:backup-restore-qa-file'
)
ON CONFLICT ("id") DO UPDATE SET
  "fileKey" = EXCLUDED."fileKey";
SQL

# Create a real PostgreSQL dump through the project's backup script.
DATABASE_URL="$DATABASE_URL" \
BACKUP_DIR="$TMP/backups" \
PRIVATE_FILES_DIR="$TMP/no-private-files" \
UPLOADS_DIR="$TMP/no-uploads" \
sh "$BACKUP_SCRIPT" > "$TMP/backup.log"

BACKUP_FILE=$(find "$TMP/backups" -maxdepth 1 -type f -name 'db-*.sql.gz' -print -quit)
[ -n "$BACKUP_FILE" ] && [ -s "$BACKUP_FILE" ]
gzip -t "$BACKUP_FILE"

# Restore into a second, empty database rather than the source database.
createdb "$RESTORE_DB"
gzip -dc "$BACKUP_FILE" | psql -d "$RESTORE_DB" -X -v ON_ERROR_STOP=1 >/dev/null

RESTORED=$(psql -d "$RESTORE_DB" -X -A -t -v ON_ERROR_STOP=1 -c \
  "SELECT p.\"fileKey\" || '|' || sf.\"kind\" || '|' || sf.\"size\"::text || '|' || encode(sf.\"data\", 'hex') FROM \"Product\" p JOIN \"StoredFile\" sf ON p.\"fileKey\" = 'db:' || sf.\"id\" WHERE p.\"id\"='$FIXTURE_PRODUCT_ID';")
EXPECTED="db:$FIXTURE_FILE_ID|file|9|$EXPECTED_HEX"
[ "$RESTORED" = "$EXPECTED" ] || {
  echo "FAIL: restored private file bytes or product reference did not match"
  exit 1
}

TABLES=$(psql -d "$RESTORE_DB" -X -A -t -v ON_ERROR_STOP=1 -c \
  "SELECT count(*) FROM pg_catalog.pg_tables WHERE schemaname='public' AND tablename IN ('Product','Order','DownloadToken','Workspace','StoredFile');")
[ "$TABLES" = "5" ] || {
  echo "FAIL: restored schema is incomplete (expected core HADAF tables)"
  exit 1
}

echo "PASS: created and verified a real compressed PostgreSQL backup"
echo "PASS: restored the full HADAF schema into a separate empty database"
echo "PASS: restored Product.fileKey still resolves to the exact StoredFile binary data"
