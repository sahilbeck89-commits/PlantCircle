from types import SimpleNamespace
from typing import Any

from fastapi.testclient import TestClient
import pytest

from app.main import create_app


class FakeStorageBucket:
    def __init__(self, bucket: str, files: dict[str, bytes]):
        self.bucket = bucket
        self.files = files

    def upload(self, path: str, file: bytes, file_options: dict[str, Any] | None = None) -> None:
        self.files[f"{self.bucket}/{path}"] = file

    def get_public_url(self, path: str) -> str:
        return f"https://example.supabase.co/storage/v1/object/public/{self.bucket}/{path}"

    def remove(self, paths: list[str]) -> None:
        for p in paths:
            self.files.pop(f"{self.bucket}/{p}", None)


class FakeSupabaseClient:
    TOKENS = {
        "token-user-1": ("user-1", "u1@plantcircle.org"),
        "token-user-2": ("user-2", "u2@plantcircle.org"),
    }

    def __init__(self, files: dict[str, bytes]):
        self.files = files
        self.auth = SimpleNamespace(get_user=self._get_user)
        self.storage = SimpleNamespace(from_=lambda bucket: FakeStorageBucket(bucket, self.files))

    def _get_user(self, token: str) -> Any:
        if token in self.TOKENS:
            uid, email = self.TOKENS[token]
            return SimpleNamespace(user=SimpleNamespace(id=uid, email=email))
        raise ValueError("Invalid token")


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    files: dict[str, bytes] = {}
    fake = FakeSupabaseClient(files)
    monkeypatch.setattr("app.core.security.create_public_supabase_client", lambda *_a, **_kw: fake)
    monkeypatch.setattr("app.core.dependencies.create_user_supabase_client", lambda *_a, **_kw: fake)
    return TestClient(create_app())


def test_storage_upload_validation_and_ownership_delete(client: TestClient) -> None:
    # Valid upload
    res = client.post(
        "/api/v1/storage/plant-images/upload",
        headers={"Authorization": "Bearer token-user-1"},
        files={"file": ("monstera.jpg", b"fake-jpeg-bytes", "image/jpeg")},
    )
    assert res.status_code == 201
    path = res.json()["path"]
    assert path.startswith("user-1/")

    # Invalid file type -> 400
    bad_type = client.post(
        "/api/v1/storage/plant-images/upload",
        headers={"Authorization": "Bearer token-user-1"},
        files={"file": ("script.exe", b"mz", "application/octet-stream")},
    )
    assert bad_type.status_code == 400

    # Oversized avatar (> 5 MiB) -> 400
    oversized = client.post(
        "/api/v1/storage/avatars/upload",
        headers={"Authorization": "Bearer token-user-1"},
        files={"file": ("big.png", b"x" * (5 * 1024 * 1024 + 1), "image/png")},
    )
    assert oversized.status_code == 400

    # Other user cannot delete user-1's file -> 403
    forbidden_del = client.delete(
        f"/api/v1/storage/plant-images/{path}",
        headers={"Authorization": "Bearer token-user-2"},
    )
    assert forbidden_del.status_code == 403

    # Owner can delete their own file -> 204
    ok_del = client.delete(
        f"/api/v1/storage/plant-images/{path}",
        headers={"Authorization": "Bearer token-user-1"},
    )
    assert ok_del.status_code == 204

