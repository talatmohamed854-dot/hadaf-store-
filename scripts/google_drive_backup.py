#!/usr/bin/env python3
"""Create an encrypted HADAF staging PostgreSQL backup in the owner's Google Drive."""
from __future__ import annotations
import datetime as dt
import hashlib
import http.client
import ipaddress
import json
import os
import subprocess
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

DRIVE_API = os.environ.get("GDRIVE_API_BASE_URL", "https://www.googleapis.com/drive/v3")
DRIVE_UPLOAD = os.environ.get("GDRIVE_UPLOAD_BASE_URL", "https://www.googleapis.com/upload/drive/v3/files")
OAUTH_TOKEN_URL = os.environ.get("GDRIVE_OAUTH_TOKEN_URL", "https://oauth2.googleapis.com/token")
FOLDER_NAME = "HADAF Backups"
MIME_BINARY = "application/octet-stream"
EXPECTED_STAGING_DATABASE = "hadaf_staging"
EXPECTED_STAGING_HOST = "ep-lingering-poetry-bonhqy9x.c-11.us-east-2.aws.neon.tech"

class BackupError(RuntimeError):
    pass

def required_env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise BackupError(f"Required environment variable is missing: {name}")
    return value

def read_json_response(response) -> dict:
    raw = response.read()
    return json.loads(raw.decode("utf-8")) if raw else {}

def verify_staging_target(database_url: str) -> None:
    parsed = urllib.parse.urlsplit(database_url)
    database_name = urllib.parse.unquote(parsed.path.lstrip("/"))
    host = (parsed.hostname or "").lower()
    if (
        parsed.scheme not in ("postgres", "postgresql")
        or database_name != EXPECTED_STAGING_DATABASE
        or host != EXPECTED_STAGING_HOST
    ):
        raise BackupError(
            "DATABASE_URL does not point to the approved HADAF staging Neon database and endpoint."
        )

def get_access_token() -> str:
    form_fields = {
        "client_id": required_env("GDRIVE_CLIENT_ID"),
        "refresh_token": required_env("GDRIVE_REFRESH_TOKEN"),
        "grant_type": "refresh_token",
    }
    # Optional per Google's published refresh-token parameters; include it when configured.
    client_secret = os.environ.get("GDRIVE_CLIENT_SECRET", "").strip()
    if client_secret:
        form_fields["client_secret"] = client_secret
    form = urllib.parse.urlencode(form_fields).encode("ascii")
    request = urllib.request.Request(
        OAUTH_TOKEN_URL, data=form,
        headers={"Content-Type": "application/x-www-form-urlencoded"}, method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            token_data = read_json_response(response)
    except urllib.error.HTTPError as exc:
        raise BackupError(f"Google OAuth token refresh failed (HTTP {exc.code}). Check the GitHub secrets and OAuth consent status.") from None
    except Exception as exc:
        raise BackupError(f"Google OAuth token refresh failed: {type(exc).__name__}") from None
    token = token_data.get("access_token")
    if not token:
        raise BackupError("Google OAuth did not return an access token.")
    return token

def api_request(token: str, method: str, path: str, *, params: dict | None = None, body: dict | None = None):
    url = DRIVE_API.rstrip("/") + path
    if params:
        url += "?" + urllib.parse.urlencode(params, doseq=True)
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Authorization": f"Bearer {token}"}
    if body is not None:
        headers["Content-Type"] = "application/json; charset=UTF-8"
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            return read_json_response(response)
    except urllib.error.HTTPError as exc:
        raise BackupError(f"Google Drive API request failed (HTTP {exc.code}) for {method} {path}.") from None
    except Exception as exc:
        raise BackupError(f"Google Drive API request failed: {type(exc).__name__}") from None

def list_files(token: str, query: str) -> list[dict]:
    files: list[dict] = []
    page_token = None
    while True:
        params = {
            "q": query, "spaces": "drive", "pageSize": 1000,
            "fields": "nextPageToken,files(id,name,size,mimeType,md5Checksum,createdTime)",
        }
        if page_token:
            params["pageToken"] = page_token
        result = api_request(token, "GET", "/files", params=params)
        files.extend(result.get("files", []))
        page_token = result.get("nextPageToken")
        if not page_token:
            return files

def get_backup_folder(token: str) -> str:
    configured_id = os.environ.get("GDRIVE_FOLDER_ID", "").strip()
    if configured_id:
        return configured_id
    query = "name = 'HADAF Backups' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
    existing = list_files(token, query)
    if existing:
        return existing[0]["id"]
    created = api_request(token, "POST", "/files", body={
        "name": FOLDER_NAME, "mimeType": "application/vnd.google-apps.folder",
    })
    folder_id = created.get("id")
    if not folder_id:
        raise BackupError("Google Drive did not return an ID for the backup folder.")
    return folder_id

def md5_file(path: Path) -> str:
    digest = hashlib.md5()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

def is_loopback_host(host: str | None) -> bool:
    if not host:
        return False
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return host.lower() == "localhost"

def validate_upload_session_url(session_url: str):
    parsed = urllib.parse.urlsplit(session_url)
    try:
        port = parsed.port
    except ValueError:
        raise BackupError("Google Drive returned an invalid resumable upload URL.") from None
    if parsed.username or parsed.password or parsed.fragment or not parsed.hostname or not parsed.path:
        raise BackupError("Google Drive returned an invalid resumable upload URL.")
    local_api = is_loopback_host(urllib.parse.urlsplit(DRIVE_API).hostname)
    local_session = is_loopback_host(parsed.hostname)
    trusted_google = (
        parsed.scheme == "https"
        and parsed.hostname.lower() == "www.googleapis.com"
        and port in (None, 443)
    )
    local_mock = local_api and local_session and parsed.scheme == "http"
    if not (trusted_google or local_mock):
        raise BackupError("Google Drive returned an untrusted upload session URL.")
    return parsed

def upload_resumable(token: str, folder_id: str, path: Path, remote_name: str) -> dict:
    size = path.stat().st_size
    metadata = {
        "name": remote_name, "mimeType": MIME_BINARY, "parents": [folder_id],
        "description": "Encrypted HADAF staging PostgreSQL backup. Private; created by HADAF GitHub Actions.",
    }
    params = urllib.parse.urlencode({"uploadType": "resumable", "fields": "id,name,size,md5Checksum"})
    request = urllib.request.Request(
        f"{DRIVE_UPLOAD}?{params}", data=json.dumps(metadata).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Type": MIME_BINARY,
            "X-Upload-Content-Length": str(size),
        }, method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            session_url = response.headers.get("Location")
    except urllib.error.HTTPError as exc:
        raise BackupError(f"Could not start Google Drive upload (HTTP {exc.code}).") from None
    except Exception as exc:
        raise BackupError(f"Could not start Google Drive upload: {type(exc).__name__}") from None
    if not session_url:
        raise BackupError("Google Drive did not return a resumable upload URL.")
    parsed = validate_upload_session_url(session_url)
    connection_class = http.client.HTTPSConnection if parsed.scheme == "https" else http.client.HTTPConnection
    connection = connection_class(parsed.hostname, parsed.port, timeout=180)
    target = urllib.parse.urlunsplit(("", "", parsed.path, parsed.query, ""))
    try:
        connection.putrequest("PUT", target)
        connection.putheader("Authorization", f"Bearer {token}")
        connection.putheader("Content-Type", MIME_BINARY)
        connection.putheader("Content-Length", str(size))
        connection.endheaders()
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                connection.send(chunk)
        response = connection.getresponse()
        result = json.loads(response.read().decode("utf-8") or "{}")
        if response.status not in (200, 201):
            raise BackupError(f"Google Drive upload did not complete (HTTP {response.status}).")
        return result
    except BackupError:
        raise
    except Exception as exc:
        raise BackupError(f"Google Drive file transfer failed: {type(exc).__name__}") from None
    finally:
        connection.close()

def upload_and_verify(token: str, folder_id: str, path: Path, remote_name: str) -> dict:
    uploaded = upload_resumable(token, folder_id, path, remote_name)
    file_id = uploaded.get("id")
    if not file_id:
        raise BackupError(f"Google Drive did not return a file ID for {remote_name}.")
    verified = api_request(
        token, "GET", f"/files/{urllib.parse.quote(file_id, safe='')}",
        params={"fields": "id,name,size,md5Checksum,mimeType,trashed"},
    )
    expected_md5 = md5_file(path)
    expected_size = path.stat().st_size
    if (
        verified.get("id") != file_id
        or int(verified.get("size", -1)) != expected_size
        or verified.get("md5Checksum") != expected_md5
        or verified.get("trashed") is True
    ):
        raise BackupError(f"Remote verification failed for {remote_name}.")
    print(f"PASS: uploaded and verified {remote_name} ({expected_size} bytes)")
    return verified

def prune_old_backups(token: str, folder_id: str, now: dt.datetime) -> None:
    files = list_files(token, f"'{folder_id}' in parents and trashed = false")
    daily_cutoff = now.date() - dt.timedelta(days=35)
    monthly_cutoff = now.date() - dt.timedelta(days=400)
    for item in files:
        name = item.get("name", "")
        if name.startswith("HADAF-Staging-Daily-"):
            date_text = "-".join(name.split("-")[3:6])
            try:
                backup_date = dt.date.fromisoformat(date_text)
            except ValueError:
                continue
            if backup_date < daily_cutoff:
                api_request(token, "DELETE", f"/files/{urllib.parse.quote(item['id'], safe='')}")
                print(f"Removed expired daily backup: {name}")
        elif name.startswith("HADAF-Staging-Monthly-"):
            month_text = "-".join(name.split("-")[3:5]).split(".", 1)[0]
            try:
                backup_month = dt.date.fromisoformat(month_text + "-01")
            except ValueError:
                continue
            if backup_month < monthly_cutoff.replace(day=1):
                api_request(token, "DELETE", f"/files/{urllib.parse.quote(item['id'], safe='')}")
                print(f"Removed expired monthly backup: {name}")

def main() -> int:
    database_url = required_env("DATABASE_URL").split("?", 1)[0]
    verify_staging_target(database_url)
    age_recipient = required_env("AGE_RECIPIENT")
    token = get_access_token()
    folder_id = get_backup_folder(token)
    now_value = os.environ.get("BACKUP_NOW_UTC")
    now = (
        dt.datetime.fromisoformat(now_value.replace("Z", "+00:00"))
        if now_value else dt.datetime.now(dt.timezone.utc)
    )
    if now.tzinfo is None:
        now = now.replace(tzinfo=dt.timezone.utc)
    now = now.astimezone(dt.timezone.utc)
    stamp = now.strftime("%Y-%m-%d-%H%M%S")
    with tempfile.TemporaryDirectory(prefix="hadaf-backup-") as work:
        dump_path = Path(work) / f"hadaf-staging-{stamp}.dump"
        encrypted_path = Path(work) / f"hadaf-staging-{stamp}.dump.age"
        subprocess.run([
            "pg_dump", "--format=custom", "--no-owner", "--no-privileges",
            "--file", str(dump_path), database_url,
        ], check=True)
        if not dump_path.is_file() or dump_path.stat().st_size == 0:
            raise BackupError("pg_dump did not create a non-empty backup.")
        archive_listing = subprocess.run(
            ["pg_restore", "--list", str(dump_path)],
            check=True, capture_output=True, text=True,
        )
        if not archive_listing.stdout.strip():
            raise BackupError("pg_restore could not inspect the PostgreSQL archive.")
        subprocess.run([
            "age", "--encrypt", "--recipient", age_recipient,
            "--output", str(encrypted_path), str(dump_path),
        ], check=True)
        if not encrypted_path.is_file() or encrypted_path.stat().st_size == 0:
            raise BackupError("age did not create a non-empty encrypted backup.")
        daily_name = f"HADAF-Staging-Daily-{now.strftime('%Y-%m-%d-%H%M%S')}.dump.age"
        upload_and_verify(token, folder_id, encrypted_path, daily_name)
        if now.day == 1:
            monthly_name = f"HADAF-Staging-Monthly-{now.strftime('%Y-%m')}.dump.age"
            already_saved = list_files(
                token, f"'{folder_id}' in parents and name = '{monthly_name}' and trashed = false",
            )
            if not already_saved:
                upload_and_verify(token, folder_id, encrypted_path, monthly_name)
            else:
                print(f"Monthly recovery point already exists for {now.strftime('%Y-%m')}; skipping duplicate.")
    prune_old_backups(token, folder_id, now)
    print("PASS: encrypted HADAF staging backup completed in Google Drive.")
    return 0

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except subprocess.CalledProcessError as exc:
        print(f"ERROR: backup command failed: {exc.cmd[0]}", flush=True)
        raise SystemExit(1)
    except BackupError as exc:
        print(f"ERROR: {exc}", flush=True)
        raise SystemExit(1)
    except Exception as exc:
        print(f"ERROR: unexpected backup failure: {type(exc).__name__}", flush=True)
        raise SystemExit(1)
