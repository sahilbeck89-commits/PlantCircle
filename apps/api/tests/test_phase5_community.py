from dataclasses import dataclass
from types import SimpleNamespace
from typing import Any

from fastapi.testclient import TestClient
import pytest

from app.main import create_app


@dataclass
class FakeExecuteResult:
    data: Any


class FakeCommunityQuery:
    def __init__(self, store: dict[str, list[dict[str, Any]]], table: str, caller_uid: str):
        self.store = store
        self.table = table
        self.caller_uid = caller_uid
        self._op = "select"
        self._filters: list[tuple[str, Any]] = []
        self._payload: Any = None
        self._single = False

    def select(self, *_a: Any, **_kw: Any) -> "FakeCommunityQuery":
        self._op = "select"
        return self

    def insert(self, payload: dict[str, Any]) -> "FakeCommunityQuery":
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload: dict[str, Any]) -> "FakeCommunityQuery":
        self._op = "update"
        self._payload = payload
        return self

    def delete(self) -> "FakeCommunityQuery":
        self._op = "delete"
        return self

    def eq(self, col: str, val: Any) -> "FakeCommunityQuery":
        self._filters.append((col, val))
        return self

    def order(self, *_a: Any, **_kw: Any) -> "FakeCommunityQuery":
        return self

    def maybe_single(self) -> "FakeCommunityQuery":
        self._single = True
        return self

    def _can_access_group(self, gid: str | None) -> bool:
        if gid is None:
            return True
        grp = next((g for g in self.store["groups"] if g["id"] == gid), None)
        if not grp:
            return False
        if grp["visibility"] == "public":
            return True
        return any(m["group_id"] == gid and m["user_id"] == self.caller_uid for m in self.store["group_members"])

    def _can_access_post(self, pid: str) -> bool:
        post = next((p for p in self.store["community_posts"] if p["id"] == pid), None)
        return bool(post and self._can_access_group(post.get("group_id")))

    def _matches(self, row: dict[str, Any]) -> bool:
        if self.table == "community_posts" and not self._can_access_group(row.get("group_id")):
            return False
        if self.table in ("post_comments", "post_likes") and not self._can_access_post(row["post_id"]):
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
            if self.table == "community_posts" and not self._can_access_group(self._payload.get("group_id")):
                return FakeExecuteResult([])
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
        "token-author": ("user-author", "author@plantcircle.org"),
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

    def table(self, name: str) -> FakeCommunityQuery:
        return FakeCommunityQuery(self.store, name, caller_uid=self.caller_uid)


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    store = {
        "groups": [{"id": "grp-private", "visibility": "private"}],
        "group_members": [{"group_id": "grp-private", "user_id": "user-author", "role": "admin"}],
        "community_posts": [
            {
                "id": "post-private",
                "user_id": "user-author",
                "group_id": "grp-private",
                "title": "Private Lab Note",
                "content": "Members only",
                "post_type": "discussion",
            }
        ],
        "post_comments": [],
        "post_likes": [],
    }
    public_client = FakeSupabaseClient(store)

    def _user_client(access_token: str, *_a: Any, **_kw: Any) -> FakeSupabaseClient:
        return FakeSupabaseClient(store, caller_uid=FakeSupabaseClient.TOKENS[access_token][0])

    monkeypatch.setattr("app.core.security.create_public_supabase_client", lambda *_a, **_kw: public_client)
    monkeypatch.setattr("app.core.dependencies.create_user_supabase_client", _user_client)
    return TestClient(create_app())


def test_posts_comments_likes_and_private_group_visibility(client: TestClient) -> None:
    # Private group post hidden from non-member -> 404
    assert client.get("/api/v1/posts/post-private", headers={"Authorization": "Bearer token-other"}).status_code == 404

    # Create global help post
    created = client.post(
        "/api/v1/posts",
        headers={"Authorization": "Bearer token-author"},
        json={"title": "Yellow Monstera leaf", "content": "Needs advice", "post_type": "help"},
    )
    assert created.status_code == 201
    post_id = created.json()["id"]

    # Other user cannot edit author's post -> 403
    assert client.patch(
        f"/api/v1/posts/{post_id}",
        headers={"Authorization": "Bearer token-other"},
        json={"title": "Hijacked"},
    ).status_code == 403

    # Other user comments & likes
    comment = client.post(
        f"/api/v1/posts/{post_id}/comments",
        headers={"Authorization": "Bearer token-other"},
        json={"content": "Check soil moisture!"},
    )
    assert comment.status_code == 201
    comment_id = comment.json()["id"]

    # Author cannot edit other user's comment -> 403
    assert client.patch(
        f"/api/v1/comments/{comment_id}",
        headers={"Authorization": "Bearer token-author"},
        json={"content": "Edited"},
    ).status_code == 403

    # Like and prevent duplicate like
    assert client.post(f"/api/v1/posts/{post_id}/like", headers={"Authorization": "Bearer token-other"}).status_code == 201
    assert client.post(f"/api/v1/posts/{post_id}/like", headers={"Authorization": "Bearer token-other"}).status_code == 409

    likes = client.get(f"/api/v1/posts/{post_id}/likes", headers={"Authorization": "Bearer token-other"})
    assert likes.status_code == 200
    assert likes.json() == {"post_id": post_id, "count": 1, "liked_by_me": True}

