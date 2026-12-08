from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from typing import Any

from fastapi.testclient import TestClient
import pytest

from app.main import create_app


@dataclass
class FakeExecuteResult:
    data: Any


class FakeScheduleQuery:
    def __init__(self, store: dict[str, list[dict[str, Any]]], table: str, caller_uid: str):
        self.store = store
        self.table = table
        self.caller_uid = caller_uid
        self._op = "select"
        self._filters: list[tuple[str, Any]] = []
        self._payload: Any = None
        self._single = False

    def select(self, *_a: Any, **_kw: Any) -> "FakeScheduleQuery":
        self._op = "select"
        return self

    def insert(self, payload: dict[str, Any]) -> "FakeScheduleQuery":
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload: dict[str, Any]) -> "FakeScheduleQuery":
        self._op = "update"
        self._payload = payload
        return self

    def delete(self) -> "FakeScheduleQuery":
        self._op = "delete"
        return self

    def eq(self, col: str, val: Any) -> "FakeScheduleQuery":
        self._filters.append((col, val))
        return self

    def order(self, *_a: Any, **_kw: Any) -> "FakeScheduleQuery":
        return self

    def maybe_single(self) -> "FakeScheduleQuery":
        self._single = True
        return self

    def _matches(self, row: dict[str, Any]) -> bool:
        if row.get("user_id") != self.caller_uid:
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
            return FakeExecuteResult([dict(new_row)])

        if self._op == "update":
            updated = []
            for row in rows:
                if self._matches(row):
                    row.update(self._payload)
                    updated.append(dict(row))
            return FakeExecuteResult(updated)

        if self._op == "delete":
            kept, deleted = [], []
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
        "token-owner": ("user-owner", "owner@plantcircle.org"),
        "token-other": ("user-other", "other@plantcircle.org"),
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

    def table(self, name: str) -> FakeScheduleQuery:
        return FakeScheduleQuery(self.store, name, caller_uid=self.caller_uid)


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    store = {
        "plants": [{"id": "plant-1", "user_id": "user-owner", "plant_name": "Monstera", "watering_interval_days": 7}],
        "care_schedules": [],
    }
    public_client = FakeSupabaseClient(store)

    def _user_client(access_token: str, *_a: Any, **_kw: Any) -> FakeSupabaseClient:
        return FakeSupabaseClient(store, caller_uid=FakeSupabaseClient.TOKENS[access_token][0])

    monkeypatch.setattr("app.core.security.create_public_supabase_client", lambda *_a, **_kw: public_client)
    monkeypatch.setattr("app.core.dependencies.create_user_supabase_client", _user_client)
    return TestClient(create_app())


def test_schedule_crud_upcoming_and_ownership(client: TestClient) -> None:
    due_soon = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    created = client.post(
        "/api/v1/schedules",
        headers={"Authorization": "Bearer token-owner"},
        json={"plant_id": "plant-1", "care_type": "watering", "frequency_days": 7, "next_due_at": due_soon},
    )
    assert created.status_code == 201
    sched_id = created.json()["id"]

    # Duplicate care_type for same plant rejected
    dup = client.post(
        "/api/v1/schedules",
        headers={"Authorization": "Bearer token-owner"},
        json={"plant_id": "plant-1", "care_type": "watering", "frequency_days": 7},
    )
    assert dup.status_code == 409

    # Upcoming schedules returns it
    upcoming = client.get("/api/v1/schedules/upcoming?days=7", headers={"Authorization": "Bearer token-owner"})
    assert upcoming.status_code == 200
    assert len(upcoming.json()) == 1

    # Other user cannot read or update it
    assert client.get(f"/api/v1/schedules/{sched_id}", headers={"Authorization": "Bearer token-other"}).status_code == 404
    assert client.patch(
        f"/api/v1/schedules/{sched_id}",
        headers={"Authorization": "Bearer token-other"},
        json={"reminder_enabled": False},
    ).status_code == 404

    # Owner disables reminder & deletes
    updated = client.patch(
        f"/api/v1/schedules/{sched_id}",
        headers={"Authorization": "Bearer token-owner"},
        json={"reminder_enabled": False},
    )
    assert updated.status_code == 200
    assert updated.json()["reminder_enabled"] is False

    assert client.delete(f"/api/v1/schedules/{sched_id}", headers={"Authorization": "Bearer token-owner"}).status_code == 204

