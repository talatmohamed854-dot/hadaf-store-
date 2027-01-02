#!/usr/bin/env python3
import hashlib
import json
import os
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

STATE = {"folder": None, "files": {}, "pending": None, "next_id": 1, "oauth_form": None}

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def send_json(self, code, payload, headers=None):
        raw = json.dumps(payload).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length)
        if self.path == "/oauth/token":
            STATE["oauth_form"] = parse_qs(body.decode("ascii"))
            self.send_json(200, {"access_token": "test-access-token", "expires_in": 3600})
            return
        if self.path.startswith("/upload/drive/v3/files"):
            STATE["pending"] = json.loads(body.decode())
            self.send_response(200)
            self.send_header("Location", self.server.upload_location)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if self.path == "/drive/v3/files":
            metadata = json.loads(body.decode())
            if metadata.get("mimeType") == "application/vnd.google-apps.folder":
                STATE["folder"] = {"id": "folder-test", **metadata}
                self.send_json(200, STATE["folder"])
                return
        self.send_json(404, {"error": "not found"})

    def do_PUT(self):
        length = int(self.headers.get("Content-Length", "0"))
        data = self.rfile.read(length)
        file_id = f"file-{STATE['next_id']}"
        STATE["next_id"] += 1
        metadata = STATE["pending"] or {}
        item = {
            "id": file_id, "name": metadata.get("name", "unnamed"),
            "size": str(len(data)), "md5Checksum": hashlib.md5(data).hexdigest(),
            "mimeType": metadata.get("mimeType", "application/octet-stream"),
            "trashed": False, "data": data,
        }
        STATE["files"][file_id] = item
        self.send_json(200, {k: v for k, v in item.items() if k != "data"})

    def do_GET(self):
        parsed = urlsplit(self.path)
        if parsed.path == "/drive/v3/files":
            q = parse_qs(parsed.query).get("q", [""])[0]
            if "mimeType" in q:
                files = [STATE["folder"]] if STATE["folder"] else []
            else:
                files = [
                    {k: v for k, v in item.items() if k != "data"}
                    for item in STATE["files"].values()
                ]
                marker = "name = '"
                if marker in q:
                    exact_name = q.split(marker, 1)[1].split("'", 1)[0]
                    files = [item for item in files if item["name"] == exact_name]
            self.send_json(200, {"files": files})
            return
        if parsed.path.startswith("/drive/v3/files/"):
            file_id = parsed.path.rsplit("/", 1)[-1]
            item = STATE["files"].get(file_id)
            if item:
                self.send_json(200, {k: v for k, v in item.items() if k != "data"})
            elif STATE["folder"] and file_id == "folder-test":
                self.send_json(200, STATE["folder"])
            else:
                self.send_json(404, {"error": "not found"})
            return
        self.send_json(404, {"error": "not found"})

    def do_DELETE(self):
        file_id = self.path.rsplit("/", 1)[-1]
        STATE["files"].pop(file_id, None)
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self.end_headers()

def make_executable(path: Path, body: str):
    path.write_text(body)
    path.chmod(0o755)

def main():
    server = HTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    server.upload_location = f"http://127.0.0.1:{server.server_port}/upload/session/test"
    thread.start()
    try:
        with tempfile.TemporaryDirectory(prefix="hadaf-drive-test-") as temp:
            root = Path(temp)
            bin_dir = root / "bin"
            bin_dir.mkdir()
            identity_path = root / "test-age-identity.txt"
            subprocess.run(
                ["age-keygen", "-o", str(identity_path)],
                check=True, capture_output=True, text=True, timeout=30,
            )
            recipient_result = subprocess.run(
                ["age-keygen", "-y", str(identity_path)],
                check=True, capture_output=True, text=True, timeout=30,
            )
            age_recipient = recipient_result.stdout.strip()
            if not age_recipient.startswith("age1"):
                raise SystemExit("FAIL: age-keygen did not return a valid public recipient")
            make_executable(bin_dir / "pg_dump", """#!/bin/sh
out=''
while [ "$#" -gt 0 ]; do
  if [ "$1" = '--file' ]; then out="$2"; shift 2; else shift; fi
done
[ -n "$out" ] || exit 2
printf 'synthetic-hadaf-backup-archive' > "$out"
""")
            make_executable(bin_dir / "pg_restore", """#!/bin/sh
[ "$1" = '--list' ] && [ -s "$2" ] || exit 2
printf 'mock archive contents\\n'
""")
            port = server.server_port
            env = os.environ.copy()
            env.update({
                "PATH": f"{bin_dir}:{env.get('PATH', '')}",
                "DATABASE_URL": "postgresql://mock:mock@ep-lingering-poetry-bonhqy9x.c-11.us-east-2.aws.neon.tech/hadaf_staging?schema=public",
                "AGE_RECIPIENT": age_recipient,
                "GDRIVE_CLIENT_ID": "test-client-id",
                "GDRIVE_CLIENT_SECRET": "test-client-secret",
                "GDRIVE_REFRESH_TOKEN": "test-refresh-token",
                "GDRIVE_OAUTH_TOKEN_URL": f"http://127.0.0.1:{port}/oauth/token",
                "GDRIVE_API_BASE_URL": f"http://127.0.0.1:{port}/drive/v3",
                "GDRIVE_UPLOAD_BASE_URL": f"http://127.0.0.1:{port}/upload/drive/v3/files",
                "BACKUP_NOW_UTC": "2027-01-01T08:10:00Z",
            })
            script = Path(__file__).with_name("google_drive_backup.py")
            run = subprocess.run(
                ["python3", str(script)], env=env, text=True,
                capture_output=True, timeout=30,
            )
            if run.returncode != 0:
                raise SystemExit(run.stdout + run.stderr)
            if not STATE["folder"] or len(STATE["files"]) != 2:
                raise SystemExit("FAIL: expected one app folder and daily/monthly backup files")
            oauth_form = STATE.get("oauth_form") or {}
            if (
                oauth_form.get("client_id") != ["test-client-id"]
                or oauth_form.get("refresh_token") != ["test-refresh-token"]
                or oauth_form.get("grant_type") != ["refresh_token"]
                or oauth_form.get("client_secret") != ["test-client-secret"]
            ):
                raise SystemExit("FAIL: configured OAuth client secret was not included in token refresh")
            names = {item["name"] for item in STATE["files"].values()}
            expected = {
                "HADAF-Staging-Daily-2027-01-01-081000.dump.age",
                "HADAF-Staging-Monthly-2027-01.dump.age",
            }
            if names != expected:
                raise SystemExit(f"FAIL: unexpected Drive backup names: {sorted(names)}")
            archive_payload = b"synthetic-hadaf-backup-archive"
            for index, item in enumerate(STATE["files"].values()):
                encrypted = item["data"]
                if not encrypted.startswith(b"age-encryption.org/v1\n"):
                    raise SystemExit("FAIL: uploaded backup is not in the age encrypted format")
                if archive_payload in encrypted:
                    raise SystemExit("FAIL: plaintext archive content was present in the uploaded object")
                encrypted_path = root / f"uploaded-{index}.dump.age"
                decrypted_path = root / f"decrypted-{index}.dump"
                encrypted_path.write_bytes(encrypted)
                subprocess.run(
                    ["age", "--decrypt", "--identity", str(identity_path),
                     "--output", str(decrypted_path), str(encrypted_path)],
                    check=True, capture_output=True, text=True, timeout=30,
                )
                if decrypted_path.read_bytes() != archive_payload:
                    raise SystemExit("FAIL: decrypted backup did not match the original archive")

            wrong_identity = root / "wrong-age-identity.txt"
            subprocess.run(
                ["age-keygen", "-o", str(wrong_identity)],
                check=True, capture_output=True, text=True, timeout=30,
            )
            wrong_decrypt = subprocess.run(
                ["age", "--decrypt", "--identity", str(wrong_identity),
                 "--output", str(root / "wrong-decrypt.dump"),
                 str(root / "uploaded-0.dump.age")],
                capture_output=True, text=True, timeout=30,
            )
            if wrong_decrypt.returncode == 0:
                raise SystemExit("FAIL: backup decrypted with an unrelated private identity")
            print(run.stdout, end="")
            print("PASS: Google Drive OAuth refresh, folder creation, resumable upload and remote MD5 verification")
            print("PASS: daily and monthly recovery point creation")

            bad_db_env = env.copy()
            bad_db_env["DATABASE_URL"] = "postgresql://mock:mock@wrong-endpoint.invalid/hadaf_staging"
            bad_db = subprocess.run(
                ["python3", str(script)], env=bad_db_env, text=True,
                capture_output=True, timeout=30,
            )
            if bad_db.returncode == 0 or "approved HADAF staging" not in (bad_db.stdout + bad_db.stderr):
                raise SystemExit("FAIL: backup accepted a non-staging database endpoint")
            print("PASS: non-staging database endpoint is rejected before OAuth or database access")

            server.upload_location = "https://attacker.invalid/upload/session"
            existing_count = len(STATE["files"])
            bad_upload = subprocess.run(
                ["python3", str(script)], env=env, text=True,
                capture_output=True, timeout=30,
            )
            if (
                bad_upload.returncode == 0
                or "untrusted upload session URL" not in (bad_upload.stdout + bad_upload.stderr)
                or len(STATE["files"]) != existing_count
            ):
                raise SystemExit("FAIL: backup did not reject an untrusted upload session URL")
            print("PASS: untrusted upload session URLs are rejected before sending OAuth credentials")
    finally:
        server.shutdown()
        thread.join(timeout=5)

if __name__ == "__main__":
    main()
