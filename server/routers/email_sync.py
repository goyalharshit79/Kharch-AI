"""
Email sync endpoints: start sync, poll status, acknowledge/cleanup, token refresh.
"""

import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException

from core.auth import get_current_user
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


@router.post("", status_code=202, response_model=EmailSyncJobOut)
async def start_sync(
    body: EmailSyncRequest,
    background_tasks: BackgroundTasks,
    user_id: str = Depends(get_current_user),
):
    """Start an email sync job. Returns immediately with job ID."""
    # Check for existing active job
    existing = (
        supabase.table("ai_processing_jobs")
        .select("id, status")
        .eq("user_id", user_id)
        .in_("status", ["pending", "fetching_emails", "processing"])
        .execute()
    )
    if existing.data:
        raise HTTPException(status_code=409, detail="A sync job is already in progress.")

    # Create job row
    job = (
        supabase.table("ai_processing_jobs")
        .insert({"user_id": user_id, "job_type": "email_sync", "status": "pending"})
        .execute()
    )
    job_id = job.data[0]["id"]

    # Launch pipeline in background
    background_tasks.add_task(run_email_sync, user_id, body.access_token, job_id)

    return EmailSyncJobOut(job_id=job_id, status="pending")


@router.get("/status", response_model=EmailSyncJobOut)
async def get_status(user_id: str = Depends(get_current_user)):
    """Poll the latest sync job status for the current user."""
    result = (
        supabase.table("ai_processing_jobs")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="No sync job found.")

    row = result.data[0]
    return EmailSyncJobOut(
        job_id=row["id"],
        status=row["status"],
        total_items=row.get("total_items", 0),
        processed_items=row.get("processed_items", 0),
        created_transactions=row.get("created_transactions", 0),
        skipped_emails=row.get("skipped_emails", 0),
        error_message=row.get("error_message"),
    )


@router.delete("/jobs/{job_id}", status_code=204)
async def acknowledge_job(job_id: int, user_id: str = Depends(get_current_user)):
    """Delete a completed/failed job row (frontend acknowledges it's done)."""
    result = (
        supabase.table("ai_processing_jobs")
        .select("id, status")
        .eq("id", job_id)
        .eq("user_id", user_id)
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Job not found.")

    if result.data[0]["status"] not in ("complete", "failed"):
        raise HTTPException(status_code=400, detail="Can only delete completed or failed jobs.")

    supabase.table("ai_processing_jobs").delete().eq("id", job_id).execute()


@router.post("/refresh-token", response_model=GoogleAccessTokenOut)
async def refresh_google_token(
    body: GoogleRefreshTokenRequest,
    user_id: str = Depends(get_current_user),
):
    """Exchange a Google refresh_token for a fresh access_token (server-side fallback)."""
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
