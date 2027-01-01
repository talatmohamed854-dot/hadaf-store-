#!/bin/sh
# Usage: DATABASE_URL=... sh scripts/backup.sh
# Creates a verified database dump and, when present, an archive of local files.
# Keep backups off-host; this script only creates the local backup artifacts.
set -eu

DIR="${BACKUP_DIR:-backups}"
STAMP=$(date +%Y%m%d-%H%M%S)
DB_URL="${DATABASE_URL:?DATABASE_URL is required}"
mkdir -p "$DIR"

DB_TMP=$(mktemp "$DIR/.db-$STAMP.XXXXXX.sql")
DB_GZ_TMP=$(mktemp "$DIR/.db-$STAMP.XXXXXX.sql.gz")
FILES_TMP=""
cleanup() {
  rm -f "$DB_TMP" "$DB_GZ_TMP"
  if [ -n "$FILES_TMP" ]; then rm -f "$FILES_TMP"; fi
}
trap cleanup EXIT HUP INT TERM

# Dump to a temporary file first so pg_dump failures cannot be hidden by gzip.
pg_dump "${DB_URL%%\?*}" --file="$DB_TMP"
test -s "$DB_TMP"
gzip -c "$DB_TMP" > "$DB_GZ_TMP"
gzip -t "$DB_GZ_TMP"
mv "$DB_GZ_TMP" "$DIR/db-$STAMP.sql.gz"
rm -f "$DB_TMP"

# Database backups include StoredFile records and their binary data.
# Archive legacy/local file directories only when they actually exist.
set --
for candidate in "${PRIVATE_FILES_DIR:-private-files}" "${UPLOADS_DIR:-uploads}"; do
  if [ -d "$candidate" ]; then
    set -- "$@" "$candidate"
  fi
done

if [ "$#" -gt 0 ]; then
  FILES_TMP=$(mktemp "$DIR/.files-$STAMP.XXXXXX.tar.gz")
  tar -czf "$FILES_TMP" -- "$@"
  tar -tzf "$FILES_TMP" >/dev/null
  mv "$FILES_TMP" "$DIR/files-$STAMP.tar.gz"
  FILES_TMP=""
  echo "Local files archive created and verified: $DIR/files-$STAMP.tar.gz"
else
  echo "No local file directories found; database dump contains StoredFile data."
fi

find "$DIR" -type f -mtime +14 -delete
echo "Verified database backup: $DIR/db-$STAMP.sql.gz"
echo "Copy backups off the server; a backup on the same disk is not sufficient."
