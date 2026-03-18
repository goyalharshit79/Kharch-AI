from fastapi import APIRouter, Depends, HTTPException, status

from core.database import supabase
from core.schemas import UserOut
from core.auth import get_current_user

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
    )
