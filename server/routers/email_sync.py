"""
Email sync endpoints: start sync, poll status, acknowledge/cleanup, token refresh.
"""

import httpx
import logging
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException

from core.auth import get_current_user_claims
from core.plans import PlanInfo, require_plus
from core.database import supabase
from core.schemas import (
    EmailSyncRequest,
    EmailSyncJobOut,
    GoogleRefreshTokenRequest,
    GoogleAccessTokenOut,
)
from services.pipeline import run_email_sync
import settings

router = APIRouter(prefix="/api/email-sync", tags=["email-sync"])
logger = logging.getLogger(__name__)


def _rows(resp) -> list[dict]:
    return getattr(resp, "data", None) or []


def _first(resp) -> dict:
    rows = _rows(resp)
    return rows[0] if rows else {}


@router.post("", status_code=202, response_model=EmailSyncJobOut)
async def start_sync(
    body: EmailSyncRequest,
    background_tasks: BackgroundTasks,
    claims: dict = Depends(get_current_user_claims),
    plan: PlanInfo = Depends(require_plus),
):
    """Start an email sync job. Returns immediately with job ID."""
    user_id = plan.user_id
    user_meta = claims.get("user_metadata") or {}
    try:
        from core.profile_bootstrap import ensure_profile_for_user

        profile = ensure_profile_for_user(
            user_id=user_id,
            email=claims.get("email") or user_meta.get("email"),
            full_name=user_meta.get("full_name") or user_meta.get("name"),
            avatar_url=user_meta.get("avatar_url") or user_meta.get("picture"),
        )
    except Exception as e:
        logger.error(f"Could not ensure profile before email sync for user {user_id}: {e}")
        raise HTTPException(status_code=500, detail="Could not prepare your profile for email sync.")

    if not profile:
        raise HTTPException(status_code=500, detail="Could not prepare your profile for email sync.")

    # Check for existing active job
    existing = (
        supabase.table("ai_processing_jobs")
        .select("id, status")
        .eq("user_id", user_id)
        .in_("status", ["pending", "fetching_emails", "processing"])
        .execute()
    )
    if _rows(existing):
        raise HTTPException(status_code=409, detail="A sync job is already in progress.")

    # Create job row
    job = (
        supabase.table("ai_processing_jobs")
        .insert({"user_id": user_id, "job_type": "email_sync", "status": "pending"})
        .execute()
    )
    job_row = _first(job)
    if not job_row.get("id"):
        raise HTTPException(status_code=500, detail="Failed to create sync job.")
    job_id = job_row["id"]

    # Launch pipeline in background
    background_tasks.add_task(run_email_sync, user_id, body.access_token, job_id)

    return EmailSyncJobOut(job_id=job_id, status="pending")


@router.get("/status", response_model=EmailSyncJobOut)
async def get_status(plan: PlanInfo = Depends(require_plus)):
    """Poll the latest sync job status for the current user."""
    user_id = plan.user_id
    try:
        result = (
            supabase.table("ai_processing_jobs")
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
    except Exception as e:
        logger.warning(f"Could not query email sync status for user {user_id}: {e}")
        raise HTTPException(status_code=404, detail="No sync job found.")

    if not _rows(result):
        raise HTTPException(status_code=404, detail="No sync job found.")

    row = _first(result)
    return EmailSyncJobOut(
        job_id=row.get("id"),
        status=row.get("status") or "pending",
        total_items=row.get("total_items") or 0,
        processed_items=row.get("processed_items") or 0,
        created_transactions=row.get("created_transactions") or 0,
        skipped_emails=row.get("skipped_emails") or 0,
        error_message=row.get("error_message"),
    )


@router.delete("/jobs/{job_id}", status_code=204)
async def acknowledge_job(job_id: str, plan: PlanInfo = Depends(require_plus)):
    """Delete a completed/failed job row (frontend acknowledges it's done)."""
    user_id = plan.user_id
    result = (
        supabase.table("ai_processing_jobs")
        .select("id, status")
        .eq("id", job_id)
        .eq("user_id", user_id)
        .execute()
    )

    if not _rows(result):
        raise HTTPException(status_code=404, detail="Job not found.")

    if _first(result).get("status") not in ("complete", "failed"):
        raise HTTPException(status_code=400, detail="Can only delete completed or failed jobs.")

    supabase.table("ai_processing_jobs").delete().eq("id", job_id).execute()


@router.post("/refresh-token", response_model=GoogleAccessTokenOut)
async def refresh_google_token(
    body: GoogleRefreshTokenRequest,
    plan: PlanInfo = Depends(require_plus),
):
    """Exchange a Google refresh_token for a fresh access_token (server-side fallback)."""
    user_id = plan.user_id
    if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        raise HTTPException(
            status_code=501,
            detail="Server-side Google token refresh is not configured. "
                   "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables.",
        )

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "refresh_token": body.refresh_token,
                "grant_type": "refresh_token",
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )

    if resp.status_code != 200:
        detail = resp.json().get("error_description", "Failed to refresh Google token")
        raise HTTPException(status_code=401, detail=detail)

    data = resp.json()
    return GoogleAccessTokenOut(
        access_token=data["access_token"],
        expires_in=data.get("expires_in", 3600),
    )
