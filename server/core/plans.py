"""
Plan enforcement for KharchAI.

Tiers:
  - 'trial': Pro-level access for 7 days from signup
  - 'plus': Email sync, AI classification, Dashboard, Ledger
  - 'pro': Everything (Plus + AI Insights, Chat, MCP, Projections)
  - None/expired: Completely locked

Usage in routers:
  @router.get("/something")
  async def endpoint(plan: PlanInfo = Depends(require_plus)):
      user_id = plan.user_id
      ...
"""

import logging
from datetime import datetime, timezone, timedelta

from fastapi import Depends, HTTPException, status

import settings
from core.auth import get_current_user_claims
from core.database import supabase

logger = logging.getLogger(__name__)

# Plan hierarchy: higher number = more access
PLAN_HIERARCHY = {"plus": 1, "pro": 2, "trial": 2}  # trial = pro-level
# Admins come from env (ADMIN_EMAILS / ADMIN_USER_IDS) or profiles.role = 'admin' — not hard-coded.
ADMIN_EMAILS = settings.ADMIN_EMAILS
ADMIN_USER_IDS = settings.ADMIN_USER_IDS

# Grace period for trial expiry to handle clock skew
TRIAL_GRACE_HOURS = 1


class PlanInfo:
    """Resolved plan information for the current user."""

    def __init__(
        self,
        user_id: str,
        tier: str | None,
        is_trial: bool,
        trial_ends_at: datetime | None,
        trial_days_left: int | None,
    ):
        self.user_id = user_id
        self.tier = tier
        self.is_trial = is_trial
        self.trial_ends_at = trial_ends_at
        self.trial_days_left = trial_days_left

    @property
    def effective_tier(self) -> str | None:
        """Resolve the effective tier, accounting for trial state."""
        if self.is_trial:
            return "trial"
        return self.tier

    @property
    def plan_level(self) -> int:
        return PLAN_HIERARCHY.get(self.effective_tier, 0)

    @property
    def has_active_plan(self) -> bool:
        return self.plan_level > 0


async def get_plan_info(claims: dict = Depends(get_current_user_claims)) -> PlanInfo:
    """Fetch the user's current plan status. Single DB query."""
    user_id = claims["sub"]
    user_meta = claims.get("user_metadata") or {}
    claim_email = (claims.get("email") or user_meta.get("email") or "").lower()

    if user_id in ADMIN_USER_IDS or claim_email in ADMIN_EMAILS:
        return PlanInfo(user_id, "pro", False, None, None)

    try:
        result = (
            supabase.table("profiles")
            .select("tier, trial_started_at, trial_ends_at, role, email")
            .eq("id", user_id)
            .maybe_single()
            .execute()
        )
    except Exception:
        # Columns may not exist yet (migration not run) — fall back to basic query
        logger.warning("Trial columns not found on profiles; falling back to basic query")
        result = (
            supabase.table("profiles")
            .select("tier, email")
            .eq("id", user_id)
            .maybe_single()
            .execute()
        )
    if not result.data:
        raise HTTPException(status_code=404, detail="Profile not found")

    p = result.data
    if p.get("role") == "admin" or (p.get("email") or "").lower() in ADMIN_EMAILS:
        return PlanInfo(user_id, "pro", False, None, None)

    now = datetime.now(timezone.utc)

    # Parse trial_ends_at
    trial_ends_at = None
    if p.get("trial_ends_at"):
        raw = p["trial_ends_at"]
        if isinstance(raw, str):
            trial_ends_at = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        else:
            trial_ends_at = raw

    # Determine if trial is active (with grace period)
    is_trial = (
        p.get("tier") == "trial"
        and trial_ends_at is not None
        and trial_ends_at + timedelta(hours=TRIAL_GRACE_HOURS) > now
    )

    # Calculate days left
    trial_days_left = None
    if trial_ends_at:
        delta = trial_ends_at - now
        trial_days_left = max(0, delta.days + (1 if delta.seconds > 0 else 0))

    # If trial has expired but tier is still 'trial', the effective tier is None
    tier = p.get("tier")
    if tier == "trial" and not is_trial:
        tier = None  # expired trial

    return PlanInfo(
        user_id=user_id,
        tier=tier,
        is_trial=is_trial,
        trial_ends_at=trial_ends_at,
        trial_days_left=trial_days_left if is_trial else None,
    )


async def require_any_plan(plan: PlanInfo = Depends(get_plan_info)) -> PlanInfo:
    """Require at least Plus or active trial."""
    if not plan.has_active_plan:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "PLAN_REQUIRED", "message": "Active subscription required."},
        )
    return plan


async def require_plus(plan: PlanInfo = Depends(get_plan_info)) -> PlanInfo:
    """Require Plus or higher (or active trial)."""
    if plan.plan_level < PLAN_HIERARCHY["plus"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "PLAN_REQUIRED", "message": "Plus plan or higher required."},
        )
    return plan


async def require_pro(plan: PlanInfo = Depends(get_plan_info)) -> PlanInfo:
    """Require Pro plan (or active trial)."""
    if plan.plan_level < PLAN_HIERARCHY["pro"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "PRO_REQUIRED", "message": "Pro plan required.", "upgrade": True},
        )
    return plan
