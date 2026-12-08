from supabase import Client, ClientOptions, create_client

from app.core.config import Settings, get_settings
from app.core.exceptions import DatabaseError


def create_public_supabase_client(settings: Settings | None = None) -> Client:
    """
    Create a Supabase client using only the public/anon key.
    Used for token verification and public RPCs without bypassing RLS.
    """
    cfg = settings or get_settings()
    if not cfg.is_supabase_configured:
        raise DatabaseError("Supabase client is not configured")
    return create_client(cfg.supabase_url, cfg.supabase_anon_key)


def create_user_supabase_client(
    access_token: str, settings: Settings | None = None
) -> Client:
    """
    Create a user-scoped Supabase client attaching the caller's verified JWT.
    PostgreSQL RLS policies execute as `auth.uid()`.
    """
    cfg = settings or get_settings()
    if not cfg.is_supabase_configured:
        raise DatabaseError("Supabase client is not configured")

    try:
        client = create_client(
            cfg.supabase_url,
            cfg.supabase_anon_key,
            options=ClientOptions(headers={"Authorization": f"Bearer {access_token}"}),
        )
    except TypeError:
        client = create_client(cfg.supabase_url, cfg.supabase_anon_key)
    client.postgrest.auth(access_token)
    return client
