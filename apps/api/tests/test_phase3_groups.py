from dataclasses import dataclass
from types import SimpleNamespace
from typing import Any

from fastapi.testclient import TestClient
import pytest

from app.main import create_app


@dataclass
class FakeExecuteResult:
    data: Any


class FakeGroupQuery:
    def __init__(self, store: dict[str, list[dict[str, Any]]], table: str, caller_uid: str):
        self.store = store
        self.table = table
        self.caller_uid = caller_uid
        self._op = "select"
        self._filters: list[tuple[str, Any]] = []
        self._payload: Any = None
        self._single = False

    def select(self, *_args: Any, **_kwargs: Any) -> "FakeGroupQuery":
        self._op = "select"
        return self

    def insert(self, payload: dict[str, Any], **_kwargs: Any) -> "FakeGroupQuery":
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload: dict[str, Any]) -> "FakeGroupQuery":
        self._op = "update"
        self._payload = payload
        return self

    def delete(self) -> "FakeGroupQuery":
        self._op = "delete"
        return self

    def eq(self, col: str, val: Any) -> "FakeGroupQuery":
        self._filters.append((col, val))
        return self

    def order(self, *_args: Any, **_kwargs: Any) -> "FakeGroupQuery":
        return self

    def maybe_single(self) -> "FakeGroupQuery":
        self._single = True
        return self

    def _can_access_group(self, group_id: str) -> bool:
        grp = next((g for g in self.store["groups"] if g["id"] == group_id), None)
        if not grp:
            return False
        if grp["visibility"] == "public" or grp["created_by"] == self.caller_uid:
            return True
        return any(
            m["group_id"] == group_id and m["user_id"] == self.caller_uid
            for m in self.store["group_members"]
        )

    def _matches(self, row: dict[str, Any]) -> bool:
        if self.table == "groups" and not self._can_access_group(row["id"]):
            return False
        if self.table == "group_members" and not self._can_access_group(row["group_id"]):
            return False
        return all(str(row.get(col)) == str(val) for col, val in self._filters)

    def execute(self) -> FakeExecuteResult:
        rows = self.store.setdefault(self.table, [])

        if self._op == "select":
            matched = [dict(r) for r in rows if self._matches(r)]
            if self._single:
                return FakeExecuteResult(matched[0] if matched else None)
            return FakeExecuteResult(matched)

        if self._op == "insert":
            new_row = dict(self._payload)
            if "id" not in new_row:
                new_row["id"] = f"{self.table}-{len(rows) + 1}"
            rows.append(new_row)
            # Simulate DB trigger: auto-enroll creator as admin
            if self.table == "groups":
                self.store["group_members"].append(
                    {
                        "id": f"gm-{len(self.store['group_members']) + 1}",
                        "group_id": new_row["id"],
                        "user_id": new_row["created_by"],
                        "role": "admin",
                    }
                )
            return FakeExecuteResult([dict(new_row)])

        if self._op == "update":
            updated = []
            for row in rows:
                if self._matches(row):
                    row.update(self._payload)
                    updated.append(dict(row))
            return FakeExecuteResult(updated)

        if self._op == "delete":
            kept = []
            deleted = []
            for row in rows:
                if self._matches(row):
                    deleted.append(dict(row))
                else:
                    kept.append(row)
            self.store[self.table] = kept
            return FakeExecuteResult(deleted)

        return FakeExecuteResult([])


class FakeSupabaseClient:
    TOKENS = {
        "token-admin": ("user-admin", "admin@plantcircle.org"),
        "token-member": ("user-member", "member@plantcircle.org"),
        "token-outsider": ("user-outsider", "outsider@plantcircle.org"),
    }

    def __init__(self, store: dict[str, list[dict[str, Any]]], caller_uid: str = ""):
        self.store = store
        self.caller_uid = caller_uid
        self.auth = SimpleNamespace(get_user=self._get_user)

    def _get_user(self, token: str) -> Any:
        if token in self.TOKENS:
            uid, email = self.TOKENS[token]
            return SimpleNamespace(user=SimpleNamespace(id=uid, email=email))
        raise ValueError("Invalid token")

    def table(self, name: str) -> FakeGroupQuery:
        return FakeGroupQuery(self.store, name, caller_uid=self.caller_uid)


@pytest.fixture
def group_store() -> dict[str, list[dict[str, Any]]]:
    return {
        "groups": [
            {
                "id": "group-public",
                "name": "Oakwood Lounge",
                "description": "Shared lounge",
                "created_by": "user-admin",
                "visibility": "public",
            },
            {
                "id": "group-private",
                "name": "Botany Lab",
                "description": "Private lab",
                "created_by": "user-admin",
                "visibility": "private",
            },
        ],
        "group_members": [
            {"id": "gm-1", "group_id": "group-public", "user_id": "user-admin", "role": "admin"},
            {"id": "gm-2", "group_id": "group-private", "user_id": "user-admin", "role": "admin"},
        ],
    }


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch, group_store: dict[str, list[dict[str, Any]]]) -> TestClient:
    public_client = FakeSupabaseClient(group_store)

    def _user_client(access_token: str, *_a: Any, **_kw: Any) -> FakeSupabaseClient:
        uid = FakeSupabaseClient.TOKENS[access_token][0]
        return FakeSupabaseClient(group_store, caller_uid=uid)

    monkeypatch.setattr("app.core.security.create_public_supabase_client", lambda *_a, **_kw: public_client)
    monkeypatch.setattr("app.core.dependencies.create_user_supabase_client", _user_client)
    return TestClient(create_app())


def test_create_join_and_leave_public_group(client: TestClient) -> None:
    created = client.post(
        "/api/v1/groups",
        headers={"Authorization": "Bearer token-admin"},
        json={"name": "Studio Atrium", "visibility": "public"},
    )
    assert created.status_code == 201
    new_gid = created.json()["id"]

    # Member joins public group
    joined = client.post(
        f"/api/v1/groups/{new_gid}/join",
        headers={"Authorization": "Bearer token-member"},
    )
    assert joined.status_code == 201
    assert joined.json()["role"] == "member"

    # Duplicate join returns 409
    dup = client.post(
        f"/api/v1/groups/{new_gid}/join",
        headers={"Authorization": "Bearer token-member"},
    )
    assert dup.status_code == 409

    # Member leaves group
    left = client.post(
        f"/api/v1/groups/{new_gid}/leave",
        headers={"Authorization": "Bearer token-member"},
    )
    assert left.status_code == 200


def test_private_group_access_and_unauthorized_admin_ops(client: TestClient) -> None:
    # Outsider cannot view private group (hidden by RLS -> 404)
    assert (
        client.get(
            "/api/v1/groups/group-private",
            headers={"Authorization": "Bearer token-outsider"},
        ).status_code
        == 404
    )

    # Member joins public group, then tries admin-only operations -> 403
    client.post("/api/v1/groups/group-public/join", headers={"Authorization": "Bearer token-member"})

    assert (
        client.patch(
            "/api/v1/groups/group-public",
            headers={"Authorization": "Bearer token-member"},
            json={"name": "Renamed"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            "/api/v1/groups/group-public/members/user-member",
            headers={"Authorization": "Bearer token-member"},
            json={"role": "admin"},
        ).status_code
        == 403
    )
    assert (
        client.delete(
            "/api/v1/groups/group-public",
            headers={"Authorization": "Bearer token-member"},
        ).status_code
        == 403
    )

    # Admin can promote member and update group
    promoted = client.patch(
        "/api/v1/groups/group-public/members/user-member",
        headers={"Authorization": "Bearer token-admin"},
        json={"role": "admin"},
    )
    assert promoted.status_code == 200
    assert promoted.json()["role"] == "admin"


def test_group_creation_security_controls(monkeypatch: pytest.MonkeyPatch) -> None:
    app = create_app()
    store: dict[str, list[dict[str, Any]]] = {"groups": [], "group_members": []}

    def fake_verify_token(token: str) -> SimpleNamespace:
        if token == "token-user-a":
            return SimpleNamespace(
                id="user-a",
                email="a@example.com",
                role="authenticated",
                access_token=token,
            )
        from app.core.exceptions import UnauthorizedError

        raise UnauthorizedError("Invalid token")

    monkeypatch.setattr("app.core.dependencies.verify_supabase_token", fake_verify_token)
    monkeypatch.setattr(
        "app.core.dependencies.create_user_supabase_client",
        lambda token: FakeSupabaseClient(store, "user-a"),
    )

    client = TestClient(app)

    # 1. Unauthenticated user cannot create a group -> 401
    unauth = client.post("/api/v1/groups", json={"name": "Unauth Group", "visibility": "public"})
    assert unauth.status_code == 401

    # 2. Invalid JWT cannot create a group -> 401
    invalid_jwt = client.post(
        "/api/v1/groups",
        headers={"Authorization": "Bearer invalid-token"},
        json={"name": "Invalid JWT Group", "visibility": "public"},
    )
    assert invalid_jwt.status_code == 401

    # 3. Manipulated created_by in payload is rejected -> 422 (extra="forbid")
    spoofed = client.post(
        "/api/v1/groups",
        headers={"Authorization": "Bearer token-user-a"},
        json={
            "name": "Spoofed Group",
            "visibility": "public",
            "created_by": "user-victim",
        },
    )
    assert spoofed.status_code == 422
    assert len(store["groups"]) == 0

    # 4. Valid authenticated request sets created_by from verified JWT sub
    valid = client.post(
        "/api/v1/groups",
        headers={"Authorization": "Bearer token-user-a"},
        json={"name": "Legit Group", "visibility": "public"},
    )
    assert valid.status_code == 201
    assert valid.json()["created_by"] == "user-a"


