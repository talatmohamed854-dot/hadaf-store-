#!/usr/bin/env python3
"""One-time local OAuth consent helper for HADAF Google Drive backups.

Run locally on the same device as the browser. Uses the installed-app PKCE flow;
desktop clients use PKCE. A client secret is entered through a hidden local prompt
because this project's token endpoint returned 'client_secret is missing'. Neither
credential is printed or written to disk. The refresh token is printed once.
"""
from __future__ import annotations

import base64
import hashlib
import getpass
import html
import json
import re
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer


AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
SCOPE = "https://www.googleapis.com/auth/drive.file"


def create_pkce_pair() -> tuple[str, str]:
    """Return a high-entropy PKCE verifier and its S256 challenge."""
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(
        hashlib.sha256(verifier.encode("ascii")).digest()
    ).rstrip(b"=").decode("ascii")
    return verifier, challenge


def build_authorization_url(
    client_id: str, redirect_uri: str, oauth_state: str, code_challenge: str
) -> str:
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": SCOPE,
        "access_type": "offline",
        "prompt": "consent",
        "state": oauth_state,
        "include_granted_scopes": "false",
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
    }
    return AUTH_URL + "?" + urllib.parse.urlencode(params)


def format_token_http_error(exc: urllib.error.HTTPError) -> str:
    """Return Google's symbolic OAuth error without exposing request credentials."""
    error_code = "unknown"
    description = ""
    try:
        payload = json.loads(exc.read(16384).decode("utf-8"))
        if isinstance(payload, dict):
            candidate = payload.get("error")
            if isinstance(candidate, str) and re.fullmatch(r"[A-Za-z0-9_.-]{1,80}", candidate):
                error_code = candidate
            detail = payload.get("error_description")
            if isinstance(detail, str):
                # Google descriptions are diagnostic text; strip controls and cap output.
                description = " ".join("".join(ch for ch in detail if ch.isprintable()).split())[:240]
    except (UnicodeDecodeError, json.JSONDecodeError, OSError):
        pass

    suffix = f": {description}" if description else ""
    return f"Token exchange failed (HTTP {exc.code}; {error_code}){suffix}."


def exchange_authorization_code(
    code: str, client_id: str, client_secret: str, redirect_uri: str, code_verifier: str
) -> dict:
    """Exchange the callback code using PKCE and the configured client secret."""
    form = urllib.parse.urlencode({
        "code": code,
        "client_id": client_id,
        "client_secret": client_secret,
        "code_verifier": code_verifier,
        "redirect_uri": redirect_uri,
        "grant_type": "authorization_code",
    }).encode("ascii")
    request = urllib.request.Request(
        TOKEN_URL,
        data=form,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.loads(response.read().decode("utf-8"))


class CallbackHandler(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def respond(self, status: int, message: str):
        body = (
            "<!doctype html><html><meta charset='utf-8'>"
            "<title>HADAF Google Drive authorization</title>"
            f"<body style='font-family:sans-serif;padding:2rem'><h2>{html.escape(message)}</h2>"
            "<p>You may return to the terminal.</p></body></html>"
        ).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        query = urllib.parse.parse_qs(parsed.query)
        if parsed.path not in ("", "/"):
            self.respond(404, "Unexpected callback path.")
            return
        if query.get("state", [""])[0] != self.server.oauth_state:
            self.server.oauth_error = "OAuth state did not match. Restart the setup helper."
            self.respond(400, "Authorization state check failed.")
            return
        if query.get("error"):
            self.server.oauth_error = "Google returned an authorization error: " + query["error"][0]
            self.respond(400, "Google did not authorize the backup app.")
            return

        code = query.get("code", [""])[0]
        if not code:
            self.server.oauth_error = "Google returned no authorization code."
            self.respond(400, "No authorization code was returned.")
            return

        try:
            token_data = exchange_authorization_code(
                code,
                self.server.client_id,
                self.server.client_secret,
                self.server.redirect_uri,
                self.server.code_verifier,
            )
            refresh_token = token_data.get("refresh_token")
            if not refresh_token:
                self.server.oauth_error = (
                    "Google returned no refresh token. Revoke the prior grant if appropriate, "
                    "then restart with prompt=consent."
                )
                self.respond(400, "No refresh token was returned. Check the terminal.")
                return
            granted_scopes = token_data.get("scope", "").split()
            if granted_scopes != [SCOPE]:
                self.server.oauth_error = "Google did not grant only the requested drive.file scope."
                self.respond(400, "The requested Drive permission was not granted.")
                return
            self.server.refresh_token = refresh_token
            self.server.oauth_error = None
            self.respond(200, "HADAF backup authorization completed.")
        except urllib.error.HTTPError as exc:
            self.server.oauth_error = format_token_http_error(exc)
            self.respond(500, "Token exchange failed. Check the terminal.")
        except Exception as exc:
            self.server.oauth_error = f"Token exchange failed: {type(exc).__name__}."
            self.respond(500, "Token exchange failed. Check the terminal.")


def main() -> int:
    client_id = input("Google OAuth Client ID: ").strip()
    if not client_id:
        print("A Google OAuth Client ID is required.")
        return 2

    client_secret = getpass.getpass("Google OAuth Client Secret (input hidden): ").strip()
    if not client_secret:
        print("A Google OAuth Client Secret is required for this configured token endpoint.")
        return 2

    code_verifier, code_challenge = create_pkce_pair()
    server = HTTPServer(("127.0.0.1", 0), CallbackHandler)
    server.timeout = 1
    server.client_id = client_id
    server.client_secret = client_secret
    server.code_verifier = code_verifier
    server.oauth_state = secrets.token_urlsafe(24)
    server.redirect_uri = f"http://127.0.0.1:{server.server_port}"

    authorization_url = build_authorization_url(
        client_id, server.redirect_uri, server.oauth_state, code_challenge
    )
    print("1. Open this URL in the same device's browser and authorize HADAF Backup:")
    print(authorization_url)
    print()
    print("2. Keep this terminal open. Google will redirect to this device's local callback.")
    print("3. The refresh token will be printed here once. Do not send it in chat or write it to the repository.")
    print("4. PKCE is enabled. The Client Secret was entered locally and will not be printed or saved.")
    deadline = time.monotonic() + 600

    try:
        while time.monotonic() < deadline and not hasattr(server, "refresh_token") and not getattr(server, "oauth_error", None):
            server.handle_request()
    except KeyboardInterrupt:
        print("\nAuthorization cancelled.")
        return 130
    finally:
        server.server_close()

    error = getattr(server, "oauth_error", None)
    if error:
        print("ERROR:", error)
        return 1
    refresh_token = getattr(server, "refresh_token", None)
    if not refresh_token:
        print("ERROR: No callback received within 10 minutes.")
        return 1

    print()
    print("Authorization succeeded. Store the following value directly in GitHub Actions Secrets as HADAF_GOOGLE_REFRESH_TOKEN:")
    print(refresh_token)
    print()
    print("Do not paste this token into ChatGPT, GitHub source code, issues, or pull requests.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
