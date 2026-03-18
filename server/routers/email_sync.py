"""
Email sync endpoints: start sync, poll status, acknowledge/cleanup.
"""

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException

from core.auth import get_current_user
from core.database import supabase
from core.schemas import EmailSyncRequest, EmailSyncJobOut
from services.pipeline import run_email_sync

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
