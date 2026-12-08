from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import threading
from types import SimpleNamespace
from typing import Any

from fastapi.testclient import TestClient
import pytest

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.security import AuthenticatedUser
from app.main import create_app


@dataclass
class FakeExecuteResult:
    data: Any


class FakeQuery:
    def __init__(self, client: "FakePhase2Supabase", table_name: str):
        self.client = client
        self.table_name = table_name
        self._op = "select"
        self._filters: list[tuple[str, Any]] = []
        self._payload: Any = None
        self._single = False

    def select(self, *_args: Any, **_kwargs: Any) -> "FakeQuery":
        self._op = "select"
        return self

    def insert(self, payload: dict[str, Any]) -> "FakeQuery":
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload: dict[str, Any]) -> "FakeQuery":
        self._op = "update"
        self._payload = payload
        return self

    def delete(self) -> "FakeQuery":
        self._op = "delete"
        return self

    def eq(self, col: str, val: Any) -> "FakeQuery":
        self._filters.append((col, val))
        return self

    def order(self, *_args: Any, **_kwargs: Any) -> "FakeQuery":
        return self

    def maybe_single(self) -> "FakeQuery":
        self._single = True
        return self

    def _matches(self, row: dict[str, Any]) -> bool:
        return all(str(row.get(col)) == str(val) for col, val in self._filters)

    def execute(self) -> FakeExecuteResult:
        rows = self.client.store.setdefault(self.table_name, [])

        if self._op == "select":
            matched = [dict(r) for r in rows if self._matches(r)]
            if self._single:
                return FakeExecuteResult(matched[0] if matched else None)
            return FakeExecuteResult(matched)

        if self._op == "insert":
            new_row = dict(self._payload)
            if "id" not in new_row:
                new_row["id"] = f"{self.table_name}_{len(rows) + 1}"
            now_iso = datetime.now(timezone.utc).isoformat()
            new_row.setdefault("created_at", now_iso)
            new_row.setdefault("updated_at", now_iso)
            rows.append(new_row)
            return FakeExecuteResult([dict(new_row)])

        if self._op == "update":
            updated = []
            for row in rows:
                if self._matches(row):
                    row.update(self._payload)
                    row["updated_at"] = datetime.now(timezone.utc).isoformat()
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
            self.client.store[self.table_name] = kept
            return FakeExecuteResult(deleted)

        return FakeExecuteResult([])


class FakeRpc:
    def __init__(self, client: "FakePhase2Supabase", fn_name: str, params: dict[str, Any]):
        self.client = client
        self.fn_name = fn_name
        self.params = params

    def execute(self) -> FakeExecuteResult:
        if self.fn_name == "get_public_plant_by_qr_token":
            token = self.params.get("p_qr_token")
            qr = next(
                (
                    q
                    for q in self.client.store["plant_qr_codes"]
                    if q["qr_token"] == token and q.get("is_active", True)
                ),
                None,
            )
            if not qr:
                return FakeExecuteResult([])
            plant = next(
                (p for p in self.client.store["plants"] if p["id"] == qr["plant_id"]),
                None,
            )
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
                        "group_name": "Oakwood Hostel Lounge" if plant.get("group_id") == "group-1" else None,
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
            uid = self.client.current_uid
            if not uid:
                raise PermissionError("Authentication required")

            token = self.params.get("p_qr_token")
            notes = self.params.get("p_notes") or "Watered via QR scan"
            cooldown_hours = int(self.params.get("p_cooldown_hours", 12))

            with self.client.lock:
                qr = next(
                    (
                        q
                        for q in self.client.store["plant_qr_codes"]
                        if q["qr_token"] == token and q.get("is_active", True)
                    ),
                    None,
                )
                if not qr:
                    return FakeExecuteResult([{"status": "not_found", "qr_token": token}])

                plant = next(
                    (p for p in self.client.store["plants"] if p["id"] == qr["plant_id"]),
                    None,
                )
                if not plant:
                    return FakeExecuteResult([{"status": "not_found", "qr_token": token}])

                is_owner = plant["user_id"] == uid
                is_member = any(
                    m["group_id"] == plant.get("group_id") and m["user_id"] == uid
                    for m in self.client.store["group_members"]
                )
                if not is_owner and not is_member:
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
                last_watered = plant.get("last_watered_at")
                if isinstance(last_watered, str):
                    last_watered = datetime.fromisoformat(last_watered.replace("Z", "+00:00"))

                if (
                    cooldown_hours > 0
                    and last_watered is not None
                    and last_watered > (now - timedelta(hours=cooldown_hours))
                ):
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

                profile = next(
                    (pr for pr in self.client.store["profiles"] if pr["id"] == uid),
                    None,
                )
                actor_name = (profile or {}).get("full_name") or "Community Member"
                next_dt = now + timedelta(days=plant.get("watering_interval_days", 7))

                plant["last_watered_at"] = now.isoformat()
                plant["last_watered_by"] = actor_name
                plant["next_watering_at"] = next_dt.isoformat()

                log_id = f"log_{len(self.client.store['plant_care_logs']) + 1}"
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
                            "next_watering_at": plant["next_watering_at"],
                            "care_log_id": log_id,
                        }
                    ]
                )

        return FakeExecuteResult([])


class FakePhase2Supabase:
    def __init__(self, store: dict[str, list[dict[str, Any]]], current_uid: str | None = None):
        self.store = store
        self.current_uid = current_uid
        self.lock = threading.Lock()
        self.auth = SimpleNamespace(get_user=self._get_user)

    def _get_user(self, token: str) -> Any:
        mapping = {
            "token-owner": ("user-owner", "owner@plantcircle.org"),
            "token-member": ("user-member", "member@plantcircle.org"),
            "token-stranger": ("user-stranger", "stranger@plantcircle.org"),
        }
        if token in mapping:
            uid, email = mapping[token]
            return SimpleNamespace(user=SimpleNamespace(id=uid, email=email))
        raise ValueError("Invalid token")

    def table(self, name: str) -> FakeQuery:
        return FakeQuery(self, name)

    def rpc(self, fn_name: str, params: dict[str, Any]) -> FakeRpc:
        return FakeRpc(self, fn_name, params)


def _initial_store() -> dict[str, list[dict[str, Any]]]:
    old_watered = (datetime.now(timezone.utc) - timedelta(days=3)).isoformat()
    return {
        "profiles": [
            {"id": "user-owner", "full_name": "Aarav"},
            {"id": "user-member", "full_name": "Maya Lin"},
            {"id": "user-stranger", "full_name": "Stranger"},
        ],
        "group_members": [
            {"group_id": "group-1", "user_id": "user-owner", "role": "admin"},
            {"group_id": "group-1", "user_id": "user-member", "role": "member"},
        ],
        "plants": [
            {
                "id": "plant-1",
                "user_id": "user-owner",
                "plant_name": "Monstera Deliciosa",
                "species": "Swiss Cheese Plant",
                "scientific_name": "Monstera deliciosa",
                "group_id": "group-1",
                "location_detail": "Window nook",
                "sunlight_requirement": "Bright indirect",
                "watering_frequency": "Every 7 days",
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
    return _initial_store()


@pytest.fixture
def phase2_client(monkeypatch: pytest.MonkeyPatch, shared_store: dict[str, list[dict[str, Any]]]) -> TestClient:
    public_client = FakePhase2Supabase(shared_store, current_uid=None)

    def _verify_token(token: str) -> AuthenticatedUser:
        u = public_client._get_user(token).user
        return AuthenticatedUser(id=u.id, email=u.email, access_token=token)

    def _user_client(access_token: str, *_a: Any, **_kw: Any) -> FakePhase2Supabase:
        u = public_client._get_user(access_token).user
        return FakePhase2Supabase(shared_store, current_uid=u.id)

    monkeypatch.setattr("app.core.dependencies.verify_supabase_token", _verify_token)
    monkeypatch.setattr("app.core.dependencies.create_user_supabase_client", _user_client)
    monkeypatch.setattr("app.services.qr_service.create_public_supabase_client", lambda *_a, **_kw: public_client)

    return TestClient(create_app())


def test_public_qr_scan_works_without_login_and_hides_private_fields(phase2_client: TestClient) -> None:
    res = phase2_client.get("/api/v1/qr/qr_monstera_active/scan")
    assert res.status_code == 200
    body = res.json()
    assert body["plant_name"] == "Monstera Deliciosa"
    assert body["group_name"] == "Oakwood Hostel Lounge"
    assert "user_id" not in body
    assert "owner_id" not in body


def test_invalid_and_inactive_qr_tokens_return_404(phase2_client: TestClient) -> None:
    assert phase2_client.get("/api/v1/qr/nonexistent/scan").status_code == 404
    assert phase2_client.get("/api/v1/qr/qr_monstera_inactive/scan").status_code == 404

    res = phase2_client.post(
        "/api/v1/qr/qr_monstera_inactive/water",
        headers={"Authorization": "Bearer token-owner"},
    )
    assert res.status_code == 404


def test_unauthenticated_qr_watering_returns_401(phase2_client: TestClient) -> None:
    res = phase2_client.post("/api/v1/qr/qr_monstera_active/water")
    assert res.status_code == 401


def test_authenticated_unauthorized_qr_watering_returns_403(phase2_client: TestClient) -> None:
    res = phase2_client.post(
        "/api/v1/qr/qr_monstera_active/water",
        headers={"Authorization": "Bearer token-stranger"},
        json={"notes": "Trying to water"},
    )
    assert res.status_code == 403


def test_authenticated_authorized_member_watering_succeeds_and_logs_user_id(
    phase2_client: TestClient, shared_store: dict[str, list[dict[str, Any]]]
) -> None:
    res = phase2_client.post(
        "/api/v1/qr/qr_monstera_active/water",
        headers={"Authorization": "Bearer token-member"},
        json={"notes": "Soil was dry"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "watered"
    assert body["last_watered_by"] == "Maya Lin"

    logs = shared_store["plant_care_logs"]
    assert len(logs) == 1
    assert logs[0]["user_id"] == "user-member"
    assert logs[0]["care_type"] == "watering"


def test_duplicate_and_concurrent_qr_watering_prevented(
    phase2_client: TestClient, shared_store: dict[str, list[dict[str, Any]]]
) -> None:
    def _attempt(token: str) -> int:
        r = phase2_client.post(
            "/api/v1/qr/qr_monstera_active/water",
            headers={"Authorization": f"Bearer {token}"},
        )
        return r.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(_attempt, ["token-owner", "token-member"]))

    assert sorted(statuses) == [200, 409]
    assert len(shared_store["plant_care_logs"]) == 1


def test_plant_crud_qr_management_and_care_logs(phase2_client: TestClient) -> None:
    created = phase2_client.post(
        "/api/v1/plants",
        headers={"Authorization": "Bearer token-owner"},
        json={"plant_name": "Snake Plant", "watering_interval_days": 14},
    )
    assert created.status_code == 201
    plant_id = created.json()["id"]

    # Search & pagination
    listed = phase2_client.get(
        "/api/v1/plants?q=Snake&limit=10&offset=0",
        headers={"Authorization": "Bearer token-owner"},
    )
    assert listed.status_code == 200
    assert listed.json()["total"] == 1

    # Unauthorized update -> 403
    forbidden_patch = phase2_client.patch(
        f"/api/v1/plants/{plant_id}",
        headers={"Authorization": "Bearer token-stranger"},
        json={"plant_name": "Renamed"},
    )
    assert forbidden_patch.status_code == 403

    # Create QR code -> 201, duplicate without regenerate -> 409
    qr = phase2_client.post(
        f"/api/v1/plants/{plant_id}/qr-code",
        headers={"Authorization": "Bearer token-owner"},
    )
    assert qr.status_code == 201
    qr_token = qr.json()["qr_token"]

    dup_qr = phase2_client.post(
        f"/api/v1/plants/{plant_id}/qr-code",
        headers={"Authorization": "Bearer token-owner"},
    )
    assert dup_qr.status_code == 409

    # Care log create & list
    log_res = phase2_client.post(
        f"/api/v1/plants/{plant_id}/care-logs",
        headers={"Authorization": "Bearer token-owner"},
        json={"care_type": "fertilizing", "notes": "Half-strength liquid feed"},
    )
    assert log_res.status_code == 201
    log_id = log_res.json()["id"]

    logs = phase2_client.get(
        f"/api/v1/plants/{plant_id}/care-logs",
        headers={"Authorization": "Bearer token-owner"},
    )
    assert logs.status_code == 200
    assert len(logs.json()) == 1

    # Deactivate QR & delete care log & delete plant
    assert phase2_client.delete(
        f"/api/v1/qr/{qr_token}",
        headers={"Authorization": "Bearer token-owner"},
    ).status_code == 204
    assert phase2_client.delete(
        f"/api/v1/care-logs/{log_id}",
        headers={"Authorization": "Bearer token-owner"},
    ).status_code == 204
    assert phase2_client.delete(
        f"/api/v1/plants/{plant_id}",
        headers={"Authorization": "Bearer token-owner"},
    ).status_code == 204
