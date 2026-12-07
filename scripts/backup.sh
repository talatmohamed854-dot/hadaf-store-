#!/bin/sh
# Usage: DATABASE_URL=... sh scripts/backup.sh   (run daily, e.g. cron "0 3 * * *")
# Makes a compressed database dump + an archive of product files/images, keeps 14 days, and prints the paths.
set -eu
DIR="${BACKUP_DIR:-backups}"; STAMP=$(date +%Y%m%d-%H%M%S)
mkdir -p "$DIR"
pg_dump "${DATABASE_URL%%\?*}" | gzip > "$DIR/db-$STAMP.sql.gz"
tar -czf "$DIR/files-$STAMP.tar.gz" "${PRIVATE_FILES_DIR:-private-files}" "${UPLOADS_DIR:-uploads}" 2>/dev/null || true
find "$DIR" -type f -mtime +14 -delete
echo "Backup written: $DIR/db-$STAMP.sql.gz and $DIR/files-$STAMP.tar.gz"
echo "Copy these off the server (another cloud drive or your own computer) — a backup on the same disk is not enough."
