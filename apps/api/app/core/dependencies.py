from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase import Client

from app.core.exceptions import UnauthorizedError
from app.core.security import AuthenticatedUser, verify_supabase_token
from app.db.supabase import create_user_supabase_client

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> AuthenticatedUser:
    """Require a valid Bearer JWT and return the verified Supabase user."""
    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or not credentials.credentials
    ):
        raise UnauthorizedError("Missing or invalid Authorization header")

    return verify_supabase_token(credentials.credentials)


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> AuthenticatedUser | None:
    """
    Return the verified Supabase user when a Bearer token is supplied,
    or None when the request is unauthenticated. Invalid tokens still raise 401.
    """
    if credentials is None:
        return None
    if credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise UnauthorizedError("Invalid Authorization header format")
    return verify_supabase_token(credentials.credentials)


def get_user_supabase_client(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Client:
    """Return a user-scoped Supabase client enforcing PostgreSQL RLS."""
    return create_user_supabase_client(current_user.access_token)

