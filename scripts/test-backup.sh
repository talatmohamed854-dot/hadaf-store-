#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
SCRIPT="$ROOT/scripts/backup.sh"
TMP=$(mktemp -d)
cleanup() { rm -rf "$TMP"; }
trap cleanup EXIT HUP INT TERM

mkdir -p "$TMP/bin" "$TMP/private-files" "$TMP/uploads"
printf 'private test asset\n' > "$TMP/private-files/asset.txt"
printf 'upload test asset\n' > "$TMP/uploads/upload.txt"

cat > "$TMP/bin/pg_dump" <<'MOCK_PG_DUMP'
#!/bin/sh
output=""
for arg do
  case "$arg" in
    --file=*) output="${arg#--file=}" ;;
  esac
done
[ -n "$output" ] || exit 2
if [ "${PG_DUMP_FAIL:-0}" = "1" ]; then
  printf 'partial dump\n' > "$output"
  exit 23
fi
printf 'mock SQL dump\n' > "$output"
MOCK_PG_DUMP
chmod +x "$TMP/bin/pg_dump"

# Success path: database dump and local file archive must both be created and readable.
PATH="$TMP/bin:$PATH" \
DATABASE_URL="postgresql://example.invalid/hadaf" \
BACKUP_DIR="$TMP/success-backups" \
PRIVATE_FILES_DIR="$TMP/private-files" \
UPLOADS_DIR="$TMP/uploads" \
sh "$SCRIPT" >/dev/null

DB_BACKUP=$(find "$TMP/success-backups" -maxdepth 1 -name 'db-*.sql.gz' -print)
FILES_BACKUP=$(find "$TMP/success-backups" -maxdepth 1 -name 'files-*.tar.gz' -print)
[ -n "$DB_BACKUP" ] && [ -s "$DB_BACKUP" ]
[ -n "$FILES_BACKUP" ] && [ -s "$FILES_BACKUP" ]
gzip -t "$DB_BACKUP"
tar -tzf "$FILES_BACKUP" | grep -q 'asset.txt'

# pg_dump failure must fail the script and must not publish a partial DB backup.
mkdir -p "$TMP/pg-failure"
if PATH="$TMP/bin:$PATH" PG_DUMP_FAIL=1 \
  DATABASE_URL="postgresql://example.invalid/hadaf" \
  BACKUP_DIR="$TMP/pg-failure" \
  PRIVATE_FILES_DIR="$TMP/private-files" \
  UPLOADS_DIR="$TMP/uploads" \
  sh "$SCRIPT" >/dev/null 2>&1; then
  echo "FAIL: backup script hid a pg_dump failure"
  exit 1
fi
if find "$TMP/pg-failure" -type f -print | grep -q .; then
  echo "FAIL: a partial backup was published after pg_dump failed"
  exit 1
fi

# Archive verification failure must fail the script and must not publish the bad archive.
mkdir -p "$TMP/tar-failure-bin" "$TMP/tar-failure"
cat > "$TMP/tar-failure-bin/tar" <<'MOCK_TAR'
#!/bin/sh
case "$1" in
  -czf) printf 'not a valid tar archive\n' > "$2"; exit 0 ;;
  -tzf) exit 24 ;;
  *) exit 2 ;;
esac
MOCK_TAR
chmod +x "$TMP/tar-failure-bin/tar"
if PATH="$TMP/tar-failure-bin:$TMP/bin:$PATH" \
  DATABASE_URL="postgresql://example.invalid/hadaf" \
  BACKUP_DIR="$TMP/tar-failure" \
  PRIVATE_FILES_DIR="$TMP/private-files" \
  UPLOADS_DIR="$TMP/uploads" \
  sh "$SCRIPT" >/dev/null 2>&1; then
  echo "FAIL: backup script reported success after archive verification failed"
  exit 1
fi
DB_AFTER_TAR_FAILURE=$(find "$TMP/tar-failure" -maxdepth 1 -name 'db-*.sql.gz' -print)
BAD_ARCHIVE=$(find "$TMP/tar-failure" -maxdepth 1 -name 'files-*.tar.gz' -print)
[ -n "$DB_AFTER_TAR_FAILURE" ] && [ -s "$DB_AFTER_TAR_FAILURE" ]
[ -z "$BAD_ARCHIVE" ]
if find "$TMP/tar-failure" -maxdepth 1 -name '.files-*' -print | grep -q .; then
  echo "FAIL: temporary archive was not cleaned up"
  exit 1
fi

echo "PASS: verified database and local-file backups"
echo "PASS: pg_dump failures are surfaced without publishing partial files"
echo "PASS: invalid archives are rejected and temporary files are cleaned"
