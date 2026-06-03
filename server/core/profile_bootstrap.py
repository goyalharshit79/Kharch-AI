from datetime import datetime, timedelta, timezone

from core.database import supabase

ADMIN_EMAILS = {"goyalharshit79@gmail.com"}
ADMIN_USER_IDS = {"33be8727-8df2-43ec-957d-f36c293f551a"}


def ensure_profile_for_user(user_id: str, email: str | None, full_name: str | None, avatar_url: str | None) -> dict:
    existing = (
        supabase.table("profiles")
        .select("*")
        .eq("id", user_id)
        .maybe_single()
        .execute()
    )
    row = existing.data

    if not email and user_id in ADMIN_USER_IDS:
        email = "goyalharshit79@gmail.com"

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
        try:
            created = supabase.table("profiles").insert(defaults).execute()
            return created.data[0]
        except Exception:
            fallback = {
                "id": user_id,
                "email": email,
                "full_name": full_name,
                "avatar_url": avatar_url,
                "tier": "pro" if is_admin else (None if deleted_marker else "trial"),
            }
            created = supabase.table("profiles").insert(fallback).execute()
            return created.data[0]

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
        updated = supabase.table("profiles").update(updates).eq("id", user_id).execute()
        return updated.data[0]

    return row
