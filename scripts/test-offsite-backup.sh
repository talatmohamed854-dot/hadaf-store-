#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
SCRIPT="$ROOT/scripts/offsite-backup.sh"
TMP=$(mktemp -d)
cleanup() { rm -rf "$TMP"; }
trap cleanup EXIT HUP INT TERM

mkdir -p "$TMP/bin" "$TMP/remote"

cat > "$TMP/bin/date" <<'MOCK_DATE'
#!/bin/sh
case "$*" in
  "-u +%Y%m%d-%H%M%S") printf '20270101-081500\n' ;;
  "-u +%Y-%m-%d") printf '2027-01-01\n' ;;
  "-u +%Y-%m") printf '2027-01\n' ;;
  "-u +%d") printf '01\n' ;;
  *) exit 2 ;;
esac
MOCK_DATE

cat > "$TMP/bin/pg_dump" <<'MOCK_PG_DUMP'
#!/bin/sh
output=""
while [ "$#" -gt 0 ]; do
  if [ "$1" = "--file" ]; then
    output="$2"
    shift 2
  else
    shift
  fi
done
[ -n "$output" ] || exit 2
printf 'synthetic PostgreSQL custom archive\n' > "$output"
MOCK_PG_DUMP

cat > "$TMP/bin/pg_restore" <<'MOCK_PG_RESTORE'
#!/bin/sh
[ "$1" = "--list" ] && [ -s "$2" ] || exit 2
printf 'mock archive table list\n'
MOCK_PG_RESTORE

cat > "$TMP/bin/age" <<'MOCK_AGE'
#!/bin/sh
output=""
input=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --output) output="$2"; shift 2 ;;
    --encrypt|--recipient) shift 2 ;;
    *) input="$1"; shift ;;
  esac
done
[ -n "$output" ] && [ -s "$input" ] || exit 2
printf 'MOCK-ENCRYPTED\n' > "$output"
cat "$input" >> "$output"
MOCK_AGE

cat > "$TMP/bin/aws" <<'MOCK_AWS'
#!/bin/sh
[ "$1" = "--endpoint-url" ] || exit 2
shift 2
if [ "$1" = "s3" ] && [ "$2" = "cp" ]; then
  source="$3"
  target="$4"
  case "$source" in
    s3://*)
      bucket=$(printf '%s' "$source" | cut -d/ -f3)
      key=$(printf '%s' "$source" | cut -d/ -f4-)
      [ -s "$MOCK_S3_ROOT/$bucket/$key" ] || exit 3
      cp "$MOCK_S3_ROOT/$bucket/$key" "$target"
      ;;
    *)
      bucket=$(printf '%s' "$target" | cut -d/ -f3)
      key=$(printf '%s' "$target" | cut -d/ -f4-)
      mkdir -p "$MOCK_S3_ROOT/$bucket/$(dirname "$key")"
      cp "$source" "$MOCK_S3_ROOT/$bucket/$key"
      ;;
  esac
  exit 0
fi
if [ "$1" = "s3api" ] && [ "$2" = "head-object" ]; then
  shift 2
  bucket=""
  key=""
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --bucket) bucket="$2"; shift 2 ;;
      --key) key="$2"; shift 2 ;;
      *) shift ;;
    esac
  done
  [ -s "$MOCK_S3_ROOT/$bucket/$key" ]
  exit $?
fi
exit 2
MOCK_AWS

chmod +x "$TMP/bin/"*

PATH="$TMP/bin:$PATH" \
MOCK_S3_ROOT="$TMP/remote" \
DATABASE_URL="postgresql://example.invalid/hadaf_staging?schema=public" \
S3_ENDPOINT="https://example-account.r2.cloudflarestorage.com" \
S3_BUCKET="hadaf-backup-test" \
AGE_RECIPIENT="age1testrecipient" \
AWS_ACCESS_KEY_ID="test-access-key" \
AWS_SECRET_ACCESS_KEY="test-secret-key" \
AWS_DEFAULT_REGION="auto" \
sh "$SCRIPT"

DAILY="$TMP/remote/hadaf-backup-test/staging/daily/2027-01-01/hadaf-db-20270101-081500.dump.age"
DAILY_SUM="$DAILY.sha256"
MONTHLY="$TMP/remote/hadaf-backup-test/staging/monthly/2027-01/hadaf-db-20270101-081500.dump.age"
MONTHLY_SUM="$MONTHLY.sha256"

[ -s "$DAILY" ] && [ -s "$DAILY_SUM" ]
[ -s "$MONTHLY" ] && [ -s "$MONTHLY_SUM" ]
cmp "$DAILY" "$MONTHLY"
cmp "$DAILY_SUM" "$MONTHLY_SUM"

echo "PASS: daily and first-of-month recovery points are uploaded"
echo "PASS: remote object bytes are downloaded and checksum-verified"
