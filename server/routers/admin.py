"""
Admin-only endpoints: list users, view details, update profiles.

Admin access is granted if the user's UUID OR their profile email matches
the hardcoded admin credentials below.  Email-based matching ensures the
admin account is always accessible even if the Supabase UUID is not known.
"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

import settings
from core.auth import get_current_user, get_current_user_claims
from core.database import supabase

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/admin", tags=["admin"])

# ── Admin identity ────────────────────────────────────────────────────────────
# Access is granted if user_id OR email matches any entry in these sets.
# Email-based matching is the primary guarantee — UUID is a fast-path fallback.

# Configured via env (ADMIN_EMAILS / ADMIN_USER_IDS). profiles.role = 'admin' also grants access.
ADMIN_EMAILS: set[str] = settings.ADMIN_EMAILS
ADMIN_USER_IDS: set[str] = settings.ADMIN_USER_IDS


def _is_admin(user_id: str) -> bool:
    """Return True if user_id belongs to an admin (UUID or email match)."""
    if user_id in ADMIN_USER_IDS:
        return True
    try:
        resp = (
            supabase.table("profiles")
            .select("email, role")
            .eq("id", user_id)
            .maybe_single()
            .execute()
        )
        if resp.data and (
            resp.data.get("role") == "admin"
            or (resp.data.get("email") or "").lower() in ADMIN_EMAILS
        ):
            return True
    except Exception as e:
        logger.warning(f"Admin email check failed: {e}")
    return False


def _is_admin_claims(claims: dict) -> bool:
    """Return True if verified JWT claims identify an admin."""
    user_meta = claims.get("user_metadata") or {}
    email = (claims.get("email") or user_meta.get("email") or "").lower()
    return claims.get("sub") in ADMIN_USER_IDS or email in ADMIN_EMAILS


def _require_admin(claims: dict = Depends(get_current_user_claims)) -> str:
    """Dependency that restricts access to admin users only."""
    user_id = claims["sub"]
    if not (_is_admin_claims(claims) or _is_admin(user_id)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    return user_id


# ── Schemas ───────────────────────────────────────────────────────────────────

class AdminUserOut(BaseModel):
    id: str
    full_name: Optional[str] = None
    email: Optional[str] = None
    avatar_url: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    tier: Optional[str] = None
    plan_billing: Optional[str] = None
    plan_renews: Optional[str] = None
    onboarding_completed: Optional[bool] = None
    trial_started_at: Optional[str] = None
    trial_ends_at: Optional[str] = None
    last_synced_at: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
    # Subscription info (joined)
    sub_plan: Optional[str] = None
    sub_status: Optional[str] = None
    sub_billing_cycle: Optional[str] = None
    sub_current_period_end: Optional[str] = None
    sub_razorpay_id: Optional[str] = None
    sub_cancelled_at: Optional[str] = None
    # Stats
    transaction_count: Optional[int] = 0
    email_sync_count: Optional[int] = 0


class AdminUserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    tier: Optional[str] = None
    plan_billing: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None


class AdminSetPlanRequest(BaseModel):
    tier: Optional[str] = None          # 'plus' | 'pro' | 'trial' | None (free)
    billing_cycle: Optional[str] = None # 'monthly' | 'yearly' | None


class AdminStatsOut(BaseModel):
    total_users: int = 0
    pro_users: int = 0
    plus_users: int = 0
    trial_users: int = 0
    free_users: int = 0
    total_transactions: int = 0
    active_subscriptions: int = 0


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/check")
async def check_admin(claims: dict = Depends(get_current_user_claims)):
    """Check if the current user is an admin. Safe — never raises 403."""
    user_id = claims["sub"]
    return {"is_admin": _is_admin_claims(claims) or _is_admin(user_id)}


@router.get("/stats", response_model=AdminStatsOut)
async def get_stats(_admin: str = Depends(_require_admin)):
    """Get high-level platform stats."""
    profiles_resp = supabase.table("profiles").select("tier").execute()
    profiles = profiles_resp.data or []

    tier_counts = {"pro": 0, "plus": 0, "trial": 0}
    for p in profiles:
        t = p.get("tier")
        if t in tier_counts:
            tier_counts[t] += 1

    total_users = len(profiles)
    free_users = total_users - sum(tier_counts.values())

    tx_resp = supabase.table("transactions").select("id", count="exact").execute()
    total_transactions = tx_resp.count or 0

    try:
        active_sub_resp = (
            supabase.table("subscriptions")
            .select("id", count="exact")
            .in_("status", ["active"])
            .execute()
        )
        active_subscriptions = active_sub_resp.count or 0
    except Exception:
        active_subscriptions = 0

    return AdminStatsOut(
        total_users=total_users,
        pro_users=tier_counts["pro"],
        plus_users=tier_counts["plus"],
        trial_users=tier_counts["trial"],
        free_users=free_users,
        total_transactions=total_transactions,
        active_subscriptions=active_subscriptions,
    )


@router.get("/users", response_model=list[AdminUserOut])
async def list_users(_admin: str = Depends(_require_admin)):
    """List all users with profile + subscription + transaction count."""
    profiles_resp = (
        supabase.table("profiles")
        .select("*")
        .order("created_at", desc=True)
        .execute()
    )
    profiles = profiles_resp.data or []

    # Fetch most recent subscription per user
    try:
        subs_resp = (
            supabase.table("subscriptions")
            .select("user_id, plan, status, billing_cycle, current_period_end, razorpay_subscription_id, cancelled_at")
            .in_("status", ["created", "active", "cancelled", "past_due", "expired"])
            .order("created_at", desc=True)
            .execute()
        )
        # Keep only the most recent sub per user
        subs: dict[str, dict] = {}
        for s in (subs_resp.data or []):
            uid = s["user_id"]
            if uid not in subs:
                subs[uid] = s
    except Exception:
        subs = {}

    # Transaction counts
    tx_resp = supabase.table("transactions").select("user_id").execute()
    tx_counts: dict[str, int] = {}
    for t in (tx_resp.data or []):
        uid = t.get("user_id")
        if uid:
            tx_counts[uid] = tx_counts.get(uid, 0) + 1

    # Email sync counts
    try:
        email_resp = supabase.table("processed_emails").select("user_id").execute()
        email_counts: dict[str, int] = {}
        for e in (email_resp.data or []):
            uid = e.get("user_id")
            if uid:
                email_counts[uid] = email_counts.get(uid, 0) + 1
    except Exception:
        email_counts = {}

    result = []
    for p in profiles:
        uid = p["id"]
        sub = subs.get(uid, {})
        result.append(AdminUserOut(
            id=uid,
            full_name=p.get("full_name"),
            email=p.get("email"),
            avatar_url=p.get("avatar_url"),
            company=p.get("company"),
            role=p.get("role"),
            tier=p.get("tier"),
            plan_billing=p.get("plan_billing"),
            plan_renews=p.get("plan_renews"),
            onboarding_completed=p.get("onboarding_completed"),
            trial_started_at=p.get("trial_started_at"),
            trial_ends_at=p.get("trial_ends_at"),
            last_synced_at=p.get("last_synced_at"),
            created_at=p.get("created_at"),
            updated_at=p.get("updated_at"),
            sub_plan=sub.get("plan"),
            sub_status=sub.get("status"),
            sub_billing_cycle=sub.get("billing_cycle"),
            sub_current_period_end=sub.get("current_period_end"),
            sub_razorpay_id=sub.get("razorpay_subscription_id"),
            sub_cancelled_at=sub.get("cancelled_at"),
            transaction_count=tx_counts.get(uid, 0),
            email_sync_count=email_counts.get(uid, 0),
        ))

    return result


@router.patch("/users/{target_id}", response_model=AdminUserOut)
async def update_user(
    target_id: str,
    body: AdminUserUpdate,
    _admin: str = Depends(_require_admin),
):
    """Update any user's profile fields (admin only)."""
    update_data = body.model_dump(exclude_none=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update.")

    response = (
        supabase.table("profiles")
        .update(update_data)
        .eq("id", target_id)
        .execute()
    )
    if not response.data:
        raise HTTPException(status_code=404, detail="User not found.")

    p = response.data[0]
    return AdminUserOut(
        id=p["id"],
        full_name=p.get("full_name"),
        email=p.get("email"),
        avatar_url=p.get("avatar_url"),
        company=p.get("company"),
        role=p.get("role"),
        tier=p.get("tier"),
        plan_billing=p.get("plan_billing"),
        plan_renews=p.get("plan_renews"),
        onboarding_completed=p.get("onboarding_completed"),
        trial_started_at=p.get("trial_started_at"),
        trial_ends_at=p.get("trial_ends_at"),
        last_synced_at=p.get("last_synced_at"),
        created_at=p.get("created_at"),
        updated_at=p.get("updated_at"),
    )


@router.post("/users/{target_id}/set-plan")
async def admin_set_plan(
    target_id: str,
    body: AdminSetPlanRequest,
    _admin: str = Depends(_require_admin),
):
    """
    Directly set a user's plan tier and billing cycle.
    Bypasses Razorpay — for manual grants, corrections, and testing.
    """
    profile_update: dict = {}
    profile_update["tier"] = body.tier  # None clears the plan (free)
    if body.billing_cycle is not None:
        profile_update["plan_billing"] = body.billing_cycle
    elif body.tier is None:
        profile_update["plan_billing"] = None

    supabase.table("profiles").update(profile_update).eq("id", target_id).execute()

    # If granting a paid tier, upsert an admin-granted subscription record
    if body.tier in ("plus", "pro"):
        from datetime import datetime, timezone, timedelta
        now = datetime.now(timezone.utc)
        # Set a long-running period (1 year from now) for manual grants
        period_end = (now + timedelta(days=365)).isoformat()
        existing = (
            supabase.table("subscriptions")
            .select("id")
            .eq("user_id", target_id)
            .in_("status", ["active"])
            .execute()
        )
        if existing.data:
            supabase.table("subscriptions").update({
                "plan": body.tier,
                "billing_cycle": body.billing_cycle or "monthly",
                "status": "active",
                "current_period_end": period_end,
                "updated_at": now.isoformat(),
            }).eq("id", existing.data[0]["id"]).execute()
        else:
            supabase.table("subscriptions").insert({
                "user_id": target_id,
                "plan": body.tier,
                "billing_cycle": body.billing_cycle or "monthly",
                "status": "active",
                "razorpay_subscription_id": "admin_granted",
                "current_period_start": now.isoformat(),
                "current_period_end": period_end,
            }).execute()
    elif body.tier is None:
        # Revoke: expire any active subscriptions
        supabase.table("subscriptions").update({
            "status": "expired",
        }).eq("user_id", target_id).in_("status", ["active", "created"]).execute()

    return {"status": "ok", "tier": body.tier, "billing_cycle": body.billing_cycle}


@router.delete("/users/{target_id}")
async def delete_user(
    target_id: str,
    admin_id: str = Depends(_require_admin),
):
    """
    Delete a user and all their associated data.
    Clears: transactions, subscriptions, processed_emails, weekly_insights, profile.
    Cannot delete yourself.
    """
    if target_id == admin_id:
        raise HTTPException(status_code=400, detail="Cannot delete your own admin account.")

    # Delete in dependency order
    for table, col in [
        ("transactions", "user_id"),
        ("subscriptions", "user_id"),
        ("processed_emails", "user_id"),
        ("weekly_insights", "user_id"),
        ("payment_events", "user_id"),
        ("email_sync_jobs", "user_id"),
    ]:
        try:
            supabase.table(table).delete().eq(col, target_id).execute()
        except Exception as e:
            logger.warning(f"Could not delete from {table} for user {target_id}: {e}")

    # Delete profile last
    supabase.table("profiles").delete().eq("id", target_id).execute()

    logger.info(f"Admin {admin_id} deleted user {target_id}")
    return {"status": "deleted", "user_id": target_id}
