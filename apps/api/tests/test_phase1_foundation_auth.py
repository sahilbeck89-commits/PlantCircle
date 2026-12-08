from dataclasses import dataclass
from types import SimpleNamespace
from typing import Any

from fastapi.testclient import TestClient
import pytest

from app.core.config import Settings
from app.core.dependencies import get_current_user, get_optional_user
from app.main import create_app


@dataclass
class FakeExecuteResult:
    data: Any


class FakeProfilesQuery:
    def __init__(self, profiles: dict[str, dict[str, Any]], fail_mode: str | None = None):
        self.profiles = profiles
        self.fail_mode = fail_mode
        self._op = "select"
        self._target_id: str | None = None
        self._updates: dict[str, Any] = {}

    def select(self, *_args: Any, **_kwargs: Any) -> "FakeProfilesQuery":
        self._op = "select"
        return self

    def update(self, payload: dict[str, Any]) -> "FakeProfilesQuery":
        self._op = "update"
        self._updates = payload
        return self

    def eq(self, col: str, val: Any) -> "FakeProfilesQuery":
        if col == "id":
            self._target_id = str(val)
        return self

    def maybe_single(self) -> "FakeProfilesQuery":
        return self

    def execute(self) -> FakeExecuteResult:
        if self.fail_mode == "db_error":
            raise RuntimeError("Simulated DB error")
        if self.fail_mode == "duplicate_username":
            raise RuntimeError("duplicate key value violates unique constraint")

        if self._op == "select":
            row = self.profiles.get(self._target_id or "")
            return FakeExecuteResult(dict(row) if row else None)

        if self._op == "update":
            row = self.profiles.get(self._target_id or "")
            if not row:
                return FakeExecuteResult([])
            row.update(self._updates)
            return FakeExecuteResult([dict(row)])

        return FakeExecuteResult(None)


class FakeSupabaseClient:
    def __init__(self, profiles: dict[str, dict[str, Any]], fail_mode: str | None = None):
        self.profiles = profiles
        self.fail_mode = fail_mode
        self.auth = SimpleNamespace(get_user=self._get_user)

    def _get_user(self, token: str) -> Any:
        if token == "valid-token-user-1":
            return SimpleNamespace(user=SimpleNamespace(id="user-1", email="aarav@plantcircle.org"))
        if token == "expired-token":
            raise ValueError("JWT expired")
        raise ValueError("Invalid JWT")

    def table(self, name: str) -> FakeProfilesQuery:
        assert name == "profiles"
        return FakeProfilesQuery(self.profiles, fail_mode=self.fail_mode)


@pytest.fixture
def fake_supabase() -> FakeSupabaseClient:
    return FakeSupabaseClient(
        profiles={
            "user-1": {
                "id": "user-1",
                "username": "aarav",
                "full_name": "Aarav",
                "avatar_url": None,
                "bio": "Hostel steward",
                "location": "West Wing",
                "created_at": "2026-12-08T18:00:00Z",
                "updated_at": "2026-12-08T18:00:00Z",
            }
        }
    )


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch, fake_supabase: FakeSupabaseClient) -> TestClient:
    monkeypatch.setattr("app.core.security.create_public_supabase_client", lambda *_a, **_kw: fake_supabase)
    monkeypatch.setattr("app.core.dependencies.create_user_supabase_client", lambda *_a, **_kw: fake_supabase)
    return TestClient(create_app())


def test_health_and_auth_health(client: TestClient) -> None:
    root_health = client.get("/health")
    assert root_health.status_code == 200
    assert root_health.json()["status"] == "ok"

    auth_health = client.get("/api/v1/auth/health")
    assert auth_health.status_code == 200
    assert auth_health.json()["status"] == "ok"


def test_openapi_and_docs_loaded(client: TestClient) -> None:
    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    paths = openapi.json()["paths"]
    assert "/health" in paths
    assert "/api/v1/auth/health" in paths
    assert "/api/v1/auth/me" in paths
    assert "/api/v1/profiles/me" in paths

    docs = client.get("/docs")
    assert docs.status_code == 200


def test_auth_me_token_validation(client: TestClient) -> None:
    # Missing token -> 401
    assert client.get("/api/v1/auth/me").status_code == 401
    # Invalid token -> 401
    assert client.get("/api/v1/auth/me", headers={"Authorization": "Bearer wrong"}).status_code == 401
    # Expired token -> 401
    assert client.get("/api/v1/auth/me", headers={"Authorization": "Bearer expired-token"}).status_code == 401

    # Valid token -> 200
    ok = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer valid-token-user-1"})
    assert ok.status_code == 200
    assert ok.json() == {"id": "user-1", "email": "aarav@plantcircle.org"}


def test_profiles_me_get_and_patch(client: TestClient) -> None:
    assert client.get("/api/v1/profiles/me").status_code == 401

    res = client.get("/api/v1/profiles/me", headers={"Authorization": "Bearer valid-token-user-1"})
    assert res.status_code == 200
    assert res.json()["username"] == "aarav"

    patched = client.patch(
        "/api/v1/profiles/me",
        headers={"Authorization": "Bearer valid-token-user-1"},
        json={"bio": "Updated bio", "location": "Floor 2"},
    )
    assert patched.status_code == 200
    assert patched.json()["bio"] == "Updated bio"
    assert patched.json()["location"] == "Floor 2"

    # Reject unexpected/privileged fields (extra="forbid")
    extra_field = client.patch(
        "/api/v1/profiles/me",
        headers={"Authorization": "Bearer valid-token-user-1"},
        json={"role": "admin"},
    )
    assert extra_field.status_code == 422


def test_optional_user_dependency(monkeypatch: pytest.MonkeyPatch, fake_supabase: FakeSupabaseClient) -> None:
    from fastapi.security import HTTPAuthorizationCredentials
    from app.core.exceptions import UnauthorizedError

    monkeypatch.setattr("app.core.security.create_public_supabase_client", lambda *_a, **_kw: fake_supabase)
    assert get_optional_user(None) is None

    valid_user = get_optional_user(
        HTTPAuthorizationCredentials(scheme="Bearer", credentials="valid-token-user-1")
    )
    assert valid_user is not None
    assert valid_user.id == "user-1"

    with pytest.raises(UnauthorizedError):
        get_optional_user(
            HTTPAuthorizationCredentials(scheme="Bearer", credentials="expired-token")
        )

