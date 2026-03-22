from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from core.database import supabase
from core.schemas import UserOut
from core.auth import get_current_user


def _compute_trial_fields(profile: dict) -> dict:
    """Compute is_trial, trial_ends_at, trial_days_left from profile data."""
    now = datetime.now(timezone.utc)
    trial_ends_at = None
    raw = profile.get("trial_ends_at")
    if raw:
        if isinstance(raw, str):
            trial_ends_at = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        else:
            trial_ends_at = raw

    is_trial = (
        profile.get("tier") == "trial"
        and trial_ends_at is not None
        and trial_ends_at > now
    )

    trial_days_left = None
    if is_trial and trial_ends_at:
        delta = trial_ends_at - now
        trial_days_left = max(0, delta.days + (1 if delta.seconds > 0 else 0))

    return {
        "is_trial": is_trial,
        "trial_ends_at": raw,
        "trial_days_left": trial_days_left,
    }

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.get("/me", response_model=UserOut)
async def me(user_id: str = Depends(get_current_user)):
    """
    Return the profile for the currently authenticated user.
    The frontend obtains tokens via Supabase Auth (email/password or OAuth);
    this endpoint just returns the server-side profile data.
    """
    response = supabase.table("profiles").select("*").eq("id", user_id).maybe_single().execute()

    if not response.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found. Complete onboarding first.",
        )

    profile = response.data
    trial = _compute_trial_fields(profile)
    return UserOut(
        id=profile["id"],
        full_name=profile.get("full_name"),
        email=profile.get("email"),
        avatar_url=profile.get("avatar_url"),
        company=profile.get("company"),
        role=profile.get("role"),
        tier=profile.get("tier"),
        plan_billing=profile.get("plan_billing"),
        plan_renews=profile.get("plan_renews"),
        onboarding_completed=profile.get("onboarding_completed"),
        **trial,
    )
