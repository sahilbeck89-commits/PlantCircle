from dataclasses import dataclass
from app.core.exceptions import UnauthorizedError
from app.core.logging import logger
from app.db.supabase import create_public_supabase_client


@dataclass(frozen=True)
class AuthenticatedUser:
    id: str
    email: str | None
    access_token: str


def verify_supabase_token(token: str) -> AuthenticatedUser:
    """
    Verify a Supabase access token using the official Supabase Auth user lookup.
    Never decodes or trusts unverified JWT payloads, and never logs the token.
    """
    if not token or not token.strip():
        raise UnauthorizedError("Missing authentication token")

    try:
        client = create_public_supabase_client()
        response = client.auth.get_user(token)
        user = getattr(response, "user", None)
        if user is None or not getattr(user, "id", None):
            raise UnauthorizedError("Invalid or expired authentication token")

        return AuthenticatedUser(
            id=str(user.id),
            email=getattr(user, "email", None),
            access_token=token,
        )
    except UnauthorizedError:
        raise
    except Exception as exc:
        logger.warning("Supabase JWT verification failed: %s", type(exc).__name__)
        raise UnauthorizedError("Invalid or expired authentication token") from exc

