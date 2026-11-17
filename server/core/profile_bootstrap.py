from datetime import datetime, timedelta, timezone

import settings
from core.database import supabase

# Admins come from env (ADMIN_EMAILS / ADMIN_USER_IDS); existing admins keep profiles.role = 'admin'.
ADMIN_EMAILS = settings.ADMIN_EMAILS
ADMIN_USER_IDS = settings.ADMIN_USER_IDS


def _data(resp):
    return getattr(resp, "data", None)


def _select_profile(user_id: str) -> dict | None:
    resp = (
        supabase.table("profiles")
        .select("*")
        .eq("id", user_id)
        .maybe_single()
        .execute()
    )
    return _data(resp)


def ensure_profile_for_user(user_id: str, email: str | None, full_name: str | None, avatar_url: str | None) -> dict:
    row = _select_profile(user_id)

    email_l = (email or "").lower()
    is_admin = (email_l in ADMIN_EMAILS) or (user_id in ADMIN_USER_IDS)
    now = datetime.now(timezone.utc)
    trial_ends = (now + timedelta(days=7)).isoformat()

    deleted_marker = None
    deleted_email_l = ""
    try:
        tomb = (
            supabase.table("deleted_users")
            .select("user_id, email")
            .eq("user_id", user_id)
            .maybe_single()
            .execute()
        )
        deleted_marker = tomb.data
        deleted_email_l = ((tomb.data or {}).get("email") or "").lower()
    except Exception:
        deleted_marker = None
        deleted_email_l = ""

    # Fallback admin resolution for relogin-after-delete when JWT email is missing.
    if (not is_admin) and deleted_email_l in ADMIN_EMAILS:
        is_admin = True

    defaults = {
        "id": user_id,
        "email": email,
        "full_name": full_name,
        "avatar_url": avatar_url,
        "role": "admin" if is_admin else "regular",
        "tier": "pro" if is_admin else (None if deleted_marker else "trial"),
        "trial_started_at": now.isoformat() if (not is_admin and not deleted_marker) else None,
        "trial_ends_at": trial_ends if (not is_admin and not deleted_marker) else None,
    }

    if not row:
        attempts = [
            defaults,
            {
                "id": user_id,
                "email": email,
                "full_name": full_name,
                "avatar_url": avatar_url,
                "tier": "pro" if is_admin else (None if deleted_marker else "trial"),
            },
            {
                "id": user_id,
                "email": email,
                "tier": "pro" if is_admin else (None if deleted_marker else "trial"),
            },
            {"id": user_id, "email": email},
            {"id": user_id},
        ]

        last_error = None
        for payload in attempts:
            try:
                supabase.table("profiles").insert(payload).execute()
                row = _select_profile(user_id)
                if row:
                    break
            except Exception as e:
                last_error = e
        if not row:
            raise RuntimeError(f"Could not create profile for user {user_id}: {last_error}")

    updates = {}
    if not row.get("email") and email:
        updates["email"] = email
    if not row.get("full_name") and full_name:
        updates["full_name"] = full_name
    if not row.get("avatar_url") and avatar_url:
        updates["avatar_url"] = avatar_url
    if not row.get("role"):
        updates["role"] = "regular"

    if is_admin and (row.get("role") != "admin" or row.get("tier") != "pro"):
        updates["role"] = "admin"
        updates["tier"] = "pro"

    if not is_admin and not deleted_marker and not row.get("trial_started_at"):
        updates["trial_started_at"] = now.isoformat()
        updates["trial_ends_at"] = trial_ends
        if not row.get("tier"):
            updates["tier"] = "trial"

    if updates:
        supabase.table("profiles").update(updates).eq("id", user_id).execute()
        row = _select_profile(user_id)
        if row:
            return row

    return row
