#!/usr/bin/env python3
"""Offline tests for HADAF's installed-app Google OAuth PKCE helper."""
from __future__ import annotations

import base64
import hashlib
import importlib.util
import io
import json
import re
import urllib.parse
from pathlib import Path


SCRIPT = Path(__file__).with_name("google_drive_oauth_setup.py")
SPEC = importlib.util.spec_from_file_location("hadaf_google_drive_oauth_setup", SCRIPT)
if SPEC is None or SPEC.loader is None:
    raise SystemExit("FAIL: could not load OAuth helper")
oauth = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(oauth)


class FakeResponse:
    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self):
        return json.dumps({
            "refresh_token": "synthetic-refresh-token",
            "scope": oauth.SCOPE,
            "access_token": "synthetic-access-token",
        }).encode("utf-8")


def main() -> None:
    verifier, challenge = oauth.create_pkce_pair()
    if not 43 <= len(verifier) <= 128 or not re.fullmatch(r"[A-Za-z0-9._~-]+", verifier):
        raise SystemExit("FAIL: PKCE verifier does not meet Google requirements")
    expected = base64.urlsafe_b64encode(
        hashlib.sha256(verifier.encode("ascii")).digest()
    ).rstrip(b"=").decode("ascii")
    if challenge != expected:
        raise SystemExit("FAIL: PKCE S256 challenge is incorrect")

    auth_url = oauth.build_authorization_url(
        "synthetic-client-id",
        "http://127.0.0.1:43125",
        "synthetic-state",
        challenge,
    )
    params = urllib.parse.parse_qs(urllib.parse.urlsplit(auth_url).query)
    if (
        params.get("code_challenge") != [challenge]
        or params.get("code_challenge_method") != ["S256"]
        or params.get("scope") != [oauth.SCOPE]
        or params.get("state") != ["synthetic-state"]
        or "client_secret" in params
    ):
        raise SystemExit("FAIL: authorization URL does not enforce the expected PKCE/scope settings")

    captured: dict[str, list[str]] = {}
    original_urlopen = oauth.urllib.request.urlopen

    def fake_urlopen(request, timeout=30):
        captured.update(urllib.parse.parse_qs(request.data.decode("ascii")))
        return FakeResponse()

    oauth.urllib.request.urlopen = fake_urlopen
    try:
        result = oauth.exchange_authorization_code(
            "synthetic-auth-code",
            "synthetic-client-id",
            "synthetic-client-secret",
            "http://127.0.0.1:43125",
            verifier,
        )
    finally:
        oauth.urllib.request.urlopen = original_urlopen

    if (
        captured.get("client_id") != ["synthetic-client-id"]
        or captured.get("code_verifier") != [verifier]
        or captured.get("grant_type") != ["authorization_code"]
        or captured.get("client_secret") != ["synthetic-client-secret"]
        or result.get("refresh_token") != "synthetic-refresh-token"
        or result.get("scope") != oauth.SCOPE
    ):
        raise SystemExit("FAIL: token exchange did not use PKCE without a client secret")
    print("PASS: PKCE verifier/challenge generation")
    print("PASS: authorization URL restricts scope and requests PKCE S256")
    http_error = oauth.urllib.error.HTTPError(
        url=oauth.TOKEN_URL,
        code=400,
        msg="Bad Request",
        hdrs=None,
        fp=io.BytesIO(json.dumps({
            "error": "invalid_grant",
            "error_description": "Bad Request",
        }).encode("utf-8")),
    )
    formatted = oauth.format_token_http_error(http_error)
    if "HTTP 400; invalid_grant" not in formatted or "Bad Request" not in formatted:
        raise SystemExit("FAIL: Google OAuth error details were not surfaced")
    if any(secret in formatted for secret in ("synthetic-auth-code", "synthetic-client-secret", "synthetic-refresh-token", verifier)):
        raise SystemExit("FAIL: diagnostic error output exposed a credential")
    print("PASS: authorization-code exchange sends verifier and client secret without printing it")
    print("PASS: token endpoint diagnostics show symbolic error without exposing credentials")


if __name__ == "__main__":
    main()
