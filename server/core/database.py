from postgrest import SyncPostgrestClient

import settings

_rest_url = f"{settings.SUPABASE_URL}/rest/v1"
_headers = {
    "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
    "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
}

_postgrest = SyncPostgrestClient(base_url=_rest_url, headers=_headers)


class _SupabaseLite:
    """Minimal wrapper that exposes .table() like the full supabase-py client."""

    def table(self, name: str):
        return _postgrest.from_(name)


supabase = _SupabaseLite()
