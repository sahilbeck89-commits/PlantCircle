"""
Live Supabase integration tests (read-only).
Loads configuration deterministically from apps/api/.env.test (if present),
apps/api/.env, and environment variables. Never uses SUPABASE_SERVICE_ROLE_KEY
and never prints passwords or tokens.
"""

import os
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.db.supabase import create_public_supabase_client
from app.main import create_app

API_ROOT = Path(__file__).resolve().parents[1]


def _load_dotenv_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        values[k.strip()] = v.strip().strip('"').strip("'")
    return values


def _get_live_config() -> tuple[dict[str, str], Settings]:
    env_main = _load_dotenv_file(API_ROOT / ".env")
    env_test = _load_dotenv_file(API_ROOT / ".env.test")
    merged = {**env_main, **env_test}

    for key in (
        "SUPABASE_URL",
        "SUPABASE_ANON_KEY",
        "LIVE_TEST_USER_EMAIL",
        "LIVE_TEST_USER_PASSWORD",
        "LIVE_TEST_QR_TOKEN",
        "RUN_LIVE_SUPABASE_TESTS",
    ):
        if os.environ.get(key):
            merged[key] = os.environ[key]

    settings = Settings(
        supabase_url=merged.get("SUPABASE_URL", ""),
        supabase_anon_key=merged.get("SUPABASE_ANON_KEY", ""),
    )
    return merged, settings


def _require_live_enabled(merged: dict[str, str], settings: Settings) -> None:
    if merged.get("RUN_LIVE_SUPABASE_TESTS") != "1":
        pytest.skip("Set RUN_LIVE_SUPABASE_TESTS=1 to run live Supabase integration tests")
    if not settings.is_supabase_configured:
        pytest.skip("SUPABASE_URL or SUPABASE_ANON_KEY is missing in apps/api/.env.test or apps/api/.env")


def _sign_in_test_user(merged: dict[str, str], settings: Settings) -> tuple[str, str]:
    email = merged.get("LIVE_TEST_USER_EMAIL", "").strip()
    password = merged.get("LIVE_TEST_USER_PASSWORD", "")
    if not email or not password:
        pytest.skip(
            "BLOCKED — Valid dedicated Supabase test credentials "
            "(LIVE_TEST_USER_EMAIL / LIVE_TEST_USER_PASSWORD in apps/api/.env.test) are unavailable."
        )

    try:
        public_client = create_public_supabase_client(settings)
        auth_res = public_client.auth.sign_in_with_password(
            {"email": email, "password": password}
        )
    except Exception as exc:
        code = getattr(exc, "code", None) or type(exc).__name__
        status = getattr(exc, "status", None)
        pytest.fail(
            f"Supabase Auth sign-in failed (status={status}, error_code={code}). "
            "Verify the test user exists and its email is confirmed."
        )

    session = getattr(auth_res, "session", None)
    user = getattr(auth_res, "user", None)
    token = str(getattr(session, "access_token", "") or "").strip()
    user_id = str(getattr(user, "id", "") or "").strip()

    assert len(token.split(".")) == 3, "Expected a 3-part JWT access_token"
    assert user_id, "Expected authenticated Supabase user ID"
    return token, user_id


def test_live_supabase_authentication(monkeypatch: pytest.MonkeyPatch) -> None:
    """Test A: Authenticate dedicated test user against real Supabase Auth."""
    merged, settings = _get_live_config()
    _require_live_enabled(merged, settings)
    monkeypatch.chdir(API_ROOT)
    get_settings.cache_clear()

    token, user_id = _sign_in_test_user(merged, settings)
    assert len(token.split(".")) == 3
    assert len(user_id) > 0


def test_live_fastapi_auth_me(monkeypatch: pytest.MonkeyPatch) -> None:
    """Test B: Verify /api/v1/auth/me accepts the real Supabase JWT and matches user ID."""
    merged, settings = _get_live_config()
    _require_live_enabled(merged, settings)
    monkeypatch.chdir(API_ROOT)
    get_settings.cache_clear()

    token, user_id = _sign_in_test_user(merged, settings)
    client = TestClient(create_app())
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["id"] == user_id


def test_live_invalid_token_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    """Test C: Verify /api/v1/auth/me rejects an invalid token against real Supabase Auth."""
    merged, settings = _get_live_config()
    _require_live_enabled(merged, settings)
    monkeypatch.chdir(API_ROOT)
    get_settings.cache_clear()

    client = TestClient(create_app())
    res = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert res.status_code == 401


def test_live_public_qr_scan_optional(monkeypatch: pytest.MonkeyPatch) -> None:
    """Test D: Optional read-only public QR scan if LIVE_TEST_QR_TOKEN is configured."""
    merged, settings = _get_live_config()
    _require_live_enabled(merged, settings)
    qr_token = merged.get("LIVE_TEST_QR_TOKEN", "").strip()
    if not qr_token:
        pytest.skip("LIVE_TEST_QR_TOKEN not configured")

    monkeypatch.chdir(API_ROOT)
    get_settings.cache_clear()
    client = TestClient(create_app())
    res = client.get(f"/api/v1/qr/{qr_token}/scan")
    assert res.status_code == 200
    body = res.json()
    assert "user_id" not in body
    assert "owner_id" not in body
