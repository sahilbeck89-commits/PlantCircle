from fastapi.testclient import TestClient

from app.core.rate_limit import SlidingWindowRateLimiter
from app.main import create_app


def test_request_id_header_is_attached() -> None:
    client = TestClient(create_app())
    res = client.get("/health", headers={"X-Request-ID": "req-test-123"})
    assert res.status_code == 200
    assert res.headers.get("X-Request-ID") == "req-test-123"


def test_rate_limiter_blocks_excessive_requests() -> None:
    limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=60)
    limiter.check("test-key")
    limiter.check("test-key")

    try:
        limiter.check("test-key")
        assert False, "Expected HTTPException 429"
    except Exception as exc:
        assert getattr(exc, "status_code", None) == 429

