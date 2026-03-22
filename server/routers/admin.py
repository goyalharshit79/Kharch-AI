"""
Admin-only endpoints: list users, view details, update profiles.
Restricted to ADMIN_USER_IDS.
"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

import settings
from core.auth import get_current_user
from core.database import supabase

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/admin", tags=["admin"])

# Only these user IDs can access admin endpoints
ADMIN_USER_IDS: set[str] = {
    "33be8727-8df2-43ec-957d-f36c293f551a",  # Harshit Goyal
}


def _require_admin(user_id: str = Depends(get_current_user)) -> str:
    """Dependency that restricts access to admin users only."""
    if user_id not in ADMIN_USER_IDS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    return user_id


# ── Schemas ──────────────────────────────────────────────────────────────────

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
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
    # Subscription info (joined)
    sub_plan: Optional[str] = None
    sub_status: Optional[str] = None
    sub_billing_cycle: Optional[str] = None
    sub_current_period_end: Optional[str] = None
    # Stats
    transaction_count: Optional[int] = 0


class AdminUserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    tier: Optional[str] = None
    plan_billing: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None


class AdminStatsOut(BaseModel):
    total_users: int = 0
    pro_users: int = 0
    plus_users: int = 0
    trial_users: int = 0
    free_users: int = 0
    total_transactions: int = 0


# ── Endpoints ────────────────────────────────────────────────────────────────

@router.get("/check")
async def check_admin(user_id: str = Depends(get_current_user)):
    """Check if the current user is an admin. Non-admin returns is_admin: false."""
    return {"is_admin": user_id in ADMIN_USER_IDS}


@router.get("/stats", response_model=AdminStatsOut)
async def get_stats(_admin: str = Depends(_require_admin)):
    """Get high-level platform stats."""
    # Count users by tier
    profiles_resp = supabase.table("profiles").select("tier").execute()
    profiles = profiles_resp.data or []

    tier_counts = {"pro": 0, "plus": 0, "trial": 0}
    for p in profiles:
        t = p.get("tier")
        if t in tier_counts:
            tier_counts[t] += 1

    total_users = len(profiles)
    free_users = total_users - sum(tier_counts.values())

    # Count transactions
    tx_resp = supabase.table("transactions").select("id", count="exact").execute()
    total_transactions = tx_resp.count or 0

    return AdminStatsOut(
        total_users=total_users,
        pro_users=tier_counts["pro"],
        plus_users=tier_counts["plus"],
        trial_users=tier_counts["trial"],
        free_users=free_users,
        total_transactions=total_transactions,
    )


@router.get("/users", response_model=list[AdminUserOut])
async def list_users(_admin: str = Depends(_require_admin)):
    """List all users with profile + subscription + transaction count."""
    # Fetch all profiles
    profiles_resp = (
        supabase.table("profiles")
        .select("*")
        .order("created_at", desc=True)
        .execute()
    )
    profiles = profiles_resp.data or []

    # Fetch active subscriptions
    try:
        subs_resp = (
            supabase.table("subscriptions")
            .select("user_id, plan, status, billing_cycle, current_period_end")
            .in_("status", ["created", "active", "cancelled", "past_due"])
            .execute()
        )
        subs = {s["user_id"]: s for s in (subs_resp.data or [])}
    except Exception:
        subs = {}

    # Fetch transaction counts per user
    tx_resp = supabase.table("transactions").select("user_id").execute()
    tx_counts: dict[str, int] = {}
    for t in (tx_resp.data or []):
        uid = t.get("user_id")
        if uid:
            tx_counts[uid] = tx_counts.get(uid, 0) + 1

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
            created_at=p.get("created_at"),
            updated_at=p.get("updated_at"),
            sub_plan=sub.get("plan"),
            sub_status=sub.get("status"),
            sub_billing_cycle=sub.get("billing_cycle"),
            sub_current_period_end=sub.get("current_period_end"),
            transaction_count=tx_counts.get(uid, 0),
        ))

    return result


@router.patch("/users/{user_id}", response_model=AdminUserOut)
async def update_user(
    user_id: str,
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
        .eq("id", user_id)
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
        created_at=p.get("created_at"),
        updated_at=p.get("updated_at"),
    )
