from fastapi import APIRouter, Depends, HTTPException, status
import logging

from core.database import supabase
from core.schemas import UserOut, ProfileUpdateRequest
from core.auth import get_current_user
from routers.auth import _compute_trial_fields

router = APIRouter(prefix="/api/profile", tags=["profile"])
logger = logging.getLogger(__name__)


@router.get("", response_model=UserOut)
async def get_profile(user_id: str = Depends(get_current_user)):
    response = supabase.table("profiles").select("*").eq("id", user_id).maybe_single().execute()

    if not response.data:
        raise HTTPException(status_code=404, detail="Profile not found")

    p = response.data
    trial = _compute_trial_fields(p)
    return UserOut(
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
        user_prompt=p.get("user_prompt"),
        **trial,
    )


@router.patch("", response_model=UserOut)
async def update_profile(
    body: ProfileUpdateRequest,
    user_id: str = Depends(get_current_user),
):
    # Build update dict from non-None fields
    update_data = body.model_dump(exclude_none=True)

    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")

    response = (
        supabase.table("profiles")
        .update(update_data)
        .eq("id", user_id)
        .execute()
    )

    if not response.data:
        raise HTTPException(status_code=404, detail="Profile not found")

    p = response.data[0]
    trial = _compute_trial_fields(p)
    return UserOut(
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
        user_prompt=p.get("user_prompt"),
        **trial,
    )


@router.delete("/data", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_data(user_id: str = Depends(get_current_user)):
    """
    Permanently delete all application data for the authenticated user.
    """
    profile = (
        supabase.table("profiles")
        .select("email")
        .eq("id", user_id)
        .maybe_single()
        .execute()
    ).data or {}

    # Immediately end any active Razorpay subscription before deleting local rows.
    try:
        from routers.subscription import _get_rzp

        active_subs = (
            supabase.table("subscriptions")
            .select("razorpay_subscription_id, status")
            .eq("user_id", user_id)
            .in_("status", ["active", "created", "past_due", "cancelled"])
            .execute()
        )
        rzp = _get_rzp()
        for sub in (active_subs.data or []):
            rid = sub.get("razorpay_subscription_id")
            if rid and rid != "admin_granted":
                try:
                    rzp.subscription.cancel(rid)
                except Exception as e:
                    logger.warning(f"Failed to cancel Razorpay subscription {rid}: {e}")
    except Exception as e:
        logger.warning(f"Subscription-end step skipped for user {user_id}: {e}")

    # Mark as deleted so relogin does not grant a fresh trial.
    try:
        supabase.table("deleted_users").upsert({
            "user_id": user_id,
            "email": profile.get("email"),
            "reason": "self_service_delete",
        }).execute()
    except Exception as e:
        logger.warning(f"Could not upsert deleted_users marker for {user_id}: {e}")

    user_tables = [
        ("transactions", "user_id"),
        ("processed_emails", "user_id"),
        ("ai_processing_jobs", "user_id"),
        ("weekly_insights", "user_id"),
        ("subscriptions", "user_id"),
        ("payment_events", "user_id"),
        ("oauth_authorization_codes", "user_id"),
        ("oauth_access_tokens", "user_id"),
        ("oauth_refresh_tokens", "user_id"),
    ]

    for table, col in user_tables:
        try:
            supabase.table(table).delete().eq(col, user_id).execute()
        except Exception:
            # Continue best-effort so one missing/empty table doesn't block deletion.
            pass

    # Delete profile last.
    supabase.table("profiles").delete().eq("id", user_id).execute()
