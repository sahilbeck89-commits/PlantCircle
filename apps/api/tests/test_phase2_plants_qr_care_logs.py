from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import threading
from types import SimpleNamespace
from typing import Any

from fastapi.testclient import TestClient
import pytest

from app.main import create_app


@dataclass
class FakeExecuteResult:
    data: Any


class FakeTableQuery:
    def __init__(self, store: dict[str, list[dict[str, Any]]], table: str, caller_uid: str | None = None):
        self.store = store
        self.table = table
        self.caller_uid = caller_uid
        self._op = "select"
        self._filters: list[tuple[str, Any]] = []
        self._payload: Any = None
        self._single = False

    def select(self, *_args: Any, **_kwargs: Any) -> "FakeTableQuery":
        self._op = "select"
        return self

    def insert(self, payload: dict[str, Any]) -> "FakeTableQuery":
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload: dict[str, Any]) -> "FakeTableQuery":
        self._op = "update"
        self._payload = payload
        return self

    def delete(self) -> "FakeTableQuery":
        self._op = "delete"
        return self

    def eq(self, col: str, val: Any) -> "FakeTableQuery":
        self._filters.append((col, val))
        return self

    def order(self, *_args: Any, **_kwargs: Any) -> "FakeTableQuery":
        return self

    def maybe_single(self) -> "FakeTableQuery":
        self._single = True
        return self

    def _rls_visible(self, row: dict[str, Any]) -> bool:
        if not self.caller_uid:
            return False
        if self.table == "plants":
            if row.get("user_id") == self.caller_uid:
                return True
            gid = row.get("group_id")
            if gid:
                return any(
                    m["group_id"] == gid and m["user_id"] == self.caller_uid
                    for m in self.store.get("group_members", [])
                )
            return False
        if self.table == "plant_qr_codes":
            return row.get("owner_id") == self.caller_uid
        if self.table == "plant_care_logs":
            return row.get("user_id") == self.caller_uid
        return True

    def _matches(self, row: dict[str, Any]) -> bool:
        if not self._rls_visible(row):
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


class FakeRpc:
    def __init__(self, client: "FakeSupabaseClient", fn_name: str, params: dict[str, Any]):
        self.client = client
        self.fn_name = fn_name
        self.params = params

    def execute(self) -> FakeExecuteResult:
        if self.fn_name == "get_public_plant_by_qr_token":
            token = self.params.get("p_qr_token")
            qr = next(
                (q for q in self.client.store["plant_qr_codes"] if q["qr_token"] == token and q.get("is_active")),
                None,
            )
            if not qr:
                return FakeExecuteResult([])
            plant = next((p for p in self.client.store["plants"] if p["id"] == qr["plant_id"]), None)
            if not plant:
                return FakeExecuteResult([])
            return FakeExecuteResult(
                [
                    {
                        "plant_id": plant["id"],
                        "qr_token": qr["qr_token"],
                        "plant_name": plant["plant_name"],
                        "species": plant.get("species"),
                        "scientific_name": plant.get("scientific_name"),
                        "description": plant.get("description"),
                        "image_url": plant.get("image_url"),
                        "group_name": "Oakwood Hostel Lounge" if plant.get("group_id") else None,
                        "location_detail": plant.get("location_detail"),
                        "sunlight_requirement": plant.get("sunlight_requirement"),
                        "watering_frequency": plant.get("watering_frequency"),
                        "watering_interval_days": plant.get("watering_interval_days", 7),
                        "last_watered_at": plant.get("last_watered_at"),
                        "last_watered_by": plant.get("last_watered_by"),
                        "next_watering_at": plant.get("next_watering_at"),
                    }
                ]
            )

        if self.fn_name == "record_authenticated_watering_by_qr_token":
            uid = self.client.caller_uid
            if not uid:
                raise PermissionError("Authentication required")

            token = self.params.get("p_qr_token")
            notes = self.params.get("p_notes") or "Watered via QR scan"
            cooldown_hours = int(self.params.get("p_cooldown_hours", 12))

            with self.client.lock:
                qr = next(
                    (q for q in self.client.store["plant_qr_codes"] if q["qr_token"] == token and q.get("is_active")),
                    None,
                )
                if not qr:
                    return FakeExecuteResult([{"status": "not_found", "qr_token": token}])

                plant = next((p for p in self.client.store["plants"] if p["id"] == qr["plant_id"]), None)
                if not plant:
                    return FakeExecuteResult([{"status": "not_found", "qr_token": token}])

                is_owner = plant["user_id"] == uid
                is_member = bool(plant.get("group_id")) and any(
                    m["group_id"] == plant["group_id"] and m["user_id"] == uid
                    for m in self.client.store.get("group_members", [])
                )
                if not (is_owner or is_member):
                    return FakeExecuteResult(
                        [
                            {
                                "status": "forbidden",
                                "plant_id": plant["id"],
                                "qr_token": token,
                                "plant_name": plant["plant_name"],
                            }
                        ]
                    )

                now = datetime.now(timezone.utc)
                last_dt = plant.get("last_watered_at")
                if isinstance(last_dt, str):
                    last_dt = datetime.fromisoformat(last_dt.replace("Z", "+00:00"))

                if cooldown_hours > 0 and last_dt and last_dt > (now - timedelta(hours=cooldown_hours)):
                    return FakeExecuteResult(
                        [
                            {
                                "status": "cooldown_active",
                                "plant_id": plant["id"],
                                "qr_token": token,
                                "plant_name": plant["plant_name"],
                                "last_watered_at": plant.get("last_watered_at"),
                                "last_watered_by": plant.get("last_watered_by"),
                                "next_watering_at": plant.get("next_watering_at"),
                            }
                        ]
                    )

                interval = plant.get("watering_interval_days", 7)
                next_dt = (now + timedelta(days=interval)).isoformat()
                profile = next((pr for pr in self.client.store["profiles"] if pr["id"] == uid), {})
                actor_name = profile.get("full_name") or "Community Member"

                plant["last_watered_at"] = now.isoformat()
                plant["last_watered_by"] = actor_name
                plant["next_watering_at"] = next_dt

                log_id = f"log-{len(self.client.store['plant_care_logs']) + 1}"
                self.client.store["plant_care_logs"].append(
                    {
                        "id": log_id,
                        "plant_id": plant["id"],
                        "user_id": uid,
                        "care_type": "watering",
                        "notes": notes,
                        "completed_at": now.isoformat(),
                    }
                )

                return FakeExecuteResult(
                    [
                        {
                            "status": "watered",
                            "plant_id": plant["id"],
                            "qr_token": token,
                            "plant_name": plant["plant_name"],
                            "last_watered_at": plant["last_watered_at"],
                            "last_watered_by": actor_name,
                            "next_watering_at": next_dt,
                            "care_log_id": log_id,
                        }
                    ]
                )

        return FakeExecuteResult([])


class FakeSupabaseClient:
    TOKENS = {
        "token-owner": ("user-owner", "owner@plantcircle.org"),
        "token-member": ("user-member", "member@plantcircle.org"),
        "token-outsider": ("user-outsider", "outsider@plantcircle.org"),
    }

    def __init__(self, store: dict[str, list[dict[str, Any]]], caller_uid: str | None = None, lock: Any = None):
        self.store = store
        self.caller_uid = caller_uid
        self.lock = lock or threading.Lock()
        self.auth = SimpleNamespace(get_user=self._get_user)

    def _get_user(self, token: str) -> Any:
        if token in self.TOKENS:
            uid, email = self.TOKENS[token]
            return SimpleNamespace(user=SimpleNamespace(id=uid, email=email))
        raise ValueError("Invalid token")

    def table(self, name: str) -> FakeTableQuery:
        return FakeTableQuery(self.store, name, caller_uid=self.caller_uid)

    def rpc(self, fn_name: str, params: dict[str, Any]) -> FakeRpc:
        return FakeRpc(self, fn_name, params)


def _create_store() -> dict[str, list[dict[str, Any]]]:
    old_watered = (datetime.now(timezone.utc) - timedelta(days=4)).isoformat()
    return {
        "profiles": [
            {"id": "user-owner", "full_name": "Aarav"},
            {"id": "user-member", "full_name": "Maya"},
            {"id": "user-outsider", "full_name": "Stranger"},
        ],
        "group_members": [
            {"group_id": "group-1", "user_id": "user-owner", "role": "admin"},
            {"group_id": "group-1", "user_id": "user-member", "role": "member"},
        ],
        "plants": [
            {
                "id": "plant-1",
                "user_id": "user-owner",
                "group_id": "group-1",
                "plant_name": "Monstera Deliciosa",
                "species": "Swiss Cheese Plant",
                "scientific_name": "Monstera deliciosa",
                "watering_interval_days": 7,
                "last_watered_at": old_watered,
                "last_watered_by": "Aarav",
                "next_watering_at": datetime.now(timezone.utc).isoformat(),
            }
        ],
        "plant_qr_codes": [
            {
                "id": "qr-1",
                "plant_id": "plant-1",
                "owner_id": "user-owner",
                "qr_token": "qr_monstera_active",
                "is_active": True,
            },
            {
                "id": "qr-2",
                "plant_id": "plant-1",
                "owner_id": "user-owner",
                "qr_token": "qr_monstera_inactive",
                "is_active": False,
            },
        ],
        "plant_care_logs": [],
    }


@pytest.fixture
def shared_store() -> dict[str, list[dict[str, Any]]]:
    return _create_store()


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch, shared_store: dict[str, list[dict[str, Any]]]) -> TestClient:
    shared_lock = threading.Lock()
    public_client = FakeSupabaseClient(shared_store, caller_uid=None, lock=shared_lock)

    def _user_client(access_token: str, *_a: Any, **_kw: Any) -> FakeSupabaseClient:
        uid = FakeSupabaseClient.TOKENS[access_token][0]
        return FakeSupabaseClient(shared_store, caller_uid=uid, lock=shared_lock)

    monkeypatch.setattr("app.core.security.create_public_supabase_client", lambda *_a, **_kw: public_client)
    monkeypatch.setattr("app.services.qr_service.create_public_supabase_client", lambda *_a, **_kw: public_client)
    monkeypatch.setattr("app.core.dependencies.create_user_supabase_client", _user_client)
    return TestClient(create_app())


def test_public_qr_scan_works_without_login_and_hides_private_fields(client: TestClient) -> None:
    res = client.get("/api/v1/qr/qr_monstera_active/scan")
    assert res.status_code == 200
    body = res.json()
    assert body["plant_name"] == "Monstera Deliciosa"
    assert "user_id" not in body
    assert "owner_id" not in body

    assert client.get("/api/v1/qr/invalid-token/scan").status_code == 404
    assert client.get("/api/v1/qr/qr_monstera_inactive/scan").status_code == 404


def test_unauthenticated_qr_watering_returns_401(client: TestClient) -> None:
    res = client.post("/api/v1/qr/qr_monstera_active/water", json={"notes": "Tried anon"})
    assert res.status_code == 401


def test_authenticated_authorized_qr_watering_succeeds_and_logs_user_id(
    client: TestClient, shared_store: dict[str, list[dict[str, Any]]]
) -> None:
    # Shared group member is authorized to water
    res = client.post(
        "/api/v1/qr/qr_monstera_active/water",
        headers={"Authorization": "Bearer token-member"},
        json={"notes": "Soil was dry"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "watered"
    assert body["last_watered_by"] == "Maya"
    assert len(shared_store["plant_care_logs"]) == 1
    assert shared_store["plant_care_logs"][0]["user_id"] == "user-member"


def test_authenticated_unauthorized_qr_watering_returns_403(client: TestClient) -> None:
    res = client.post(
        "/api/v1/qr/qr_monstera_active/water",
        headers={"Authorization": "Bearer token-outsider"},
    )
    assert res.status_code == 403


def test_invalid_or_inactive_qr_watering_returns_404(client: TestClient) -> None:
    assert (
        client.post(
            "/api/v1/qr/does-not-exist/water",
            headers={"Authorization": "Bearer token-owner"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/v1/qr/qr_monstera_inactive/water",
            headers={"Authorization": "Bearer token-owner"},
        ).status_code
        == 404
    )


def test_concurrent_authenticated_watering_prevents_duplicate_logs(
    client: TestClient, shared_store: dict[str, list[dict[str, Any]]]
) -> None:
    def _water(token: str) -> int:
        return client.post(
            "/api/v1/qr/qr_monstera_active/water",
            headers={"Authorization": f"Bearer {token}"},
        ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(_water, ["token-owner", "token-member"]))

    assert sorted(statuses) == [200, 409]
    assert len(shared_store["plant_care_logs"]) == 1


def test_plants_crud_and_care_logs(client: TestClient) -> None:
    # Create plant
    created = client.post(
        "/api/v1/plants",
        headers={"Authorization": "Bearer token-owner"},
        json={"plant_name": "Snake Plant", "watering_interval_days": 14},
    )
    assert created.status_code == 201
    plant_id = created.json()["id"]

    # Create QR code, prevent duplicate active QR, regenerate
    qr = client.post(
        f"/api/v1/plants/{plant_id}/qr-code",
        headers={"Authorization": "Bearer token-owner"},
    )
    assert qr.status_code == 201
    qr_token = qr.json()["qr_token"]

    dup = client.post(
        f"/api/v1/plants/{plant_id}/qr-code",
        headers={"Authorization": "Bearer token-owner"},
    )
    assert dup.status_code == 409

    # Care log creation & listing
    log_res = client.post(
        f"/api/v1/plants/{plant_id}/care-logs",
        headers={"Authorization": "Bearer token-owner"},
        json={"care_type": "fertilizing", "notes": "Added liquid fertilizer"},
    )
    assert log_res.status_code == 201

    logs = client.get(
        f"/api/v1/plants/{plant_id}/care-logs",
        headers={"Authorization": "Bearer token-owner"},
    )
    assert logs.status_code == 200
    assert len(logs.json()) == 1

    # Outsider cannot update or delete owner's plant
    assert (
        client.patch(
            f"/api/v1/plants/{plant_id}",
            headers={"Authorization": "Bearer token-outsider"},
            json={"plant_name": "Hijacked"},
        ).status_code
        == 404
    )

    # Deactivate QR token & delete plant
    assert (
        client.delete(
            f"/api/v1/qr/{qr_token}",
            headers={"Authorization": "Bearer token-owner"},
        ).status_code
        == 204
    )
    assert (
        client.delete(
            f"/api/v1/plants/{plant_id}",
            headers={"Authorization": "Bearer token-owner"},
        ).status_code
        == 204
    )


def test_qr_watering_rejects_invalid_jwt_and_spoofed_user_id(client: TestClient) -> None:
    # Invalid / expired JWT is rejected with 401
    invalid_res = client.post(
        "/api/v1/qr/qr_monstera_active/water",
        headers={"Authorization": "Bearer expired-or-invalid-token"},
    )
    assert invalid_res.status_code == 401

    # Client-supplied user_id / owner_id is rejected by extra="forbid" -> 422
    spoofed_res = client.post(
        "/api/v1/qr/qr_monstera_active/water",
        headers={"Authorization": "Bearer token-owner"},
        json={"notes": "Watered", "user_id": "user-outsider"},
    )
    assert spoofed_res.status_code == 422
