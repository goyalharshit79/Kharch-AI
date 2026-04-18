import hashlib
import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from core.auth import get_current_user
from core.database import supabase
from core.schemas import McpTokenStatusOut, McpTokenGenerateOut

router = APIRouter(prefix="/api/mcp-token", tags=["mcp-token"])

TOKEN_PREFIX = "khai_"


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


@router.get("/status", response_model=McpTokenStatusOut)
async def token_status(user_id: str = Depends(get_current_user)):
    row = (
        supabase.table("profiles")
        .select("mcp_token_hash, mcp_token_created_at")
        .eq("id", user_id)
        .maybe_single()
        .execute()
    )
    data = row.data or {}
    has_token = bool(data.get("mcp_token_hash"))
    return McpTokenStatusOut(
        has_token=has_token,
        created_at=data.get("mcp_token_created_at") if has_token else None,
    )


@router.post("/generate", response_model=McpTokenGenerateOut)
async def generate_token(user_id: str = Depends(get_current_user)):
    plaintext = TOKEN_PREFIX + secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc).isoformat()

    supabase.table("profiles").update({
        "mcp_token_hash": _hash_token(plaintext),
        "mcp_token_created_at": now,
    }).eq("id", user_id).execute()

    return McpTokenGenerateOut(
        token=plaintext,
        server_url="/mcp",
        created_at=now,
    )


@router.delete("/revoke")
async def revoke_token(user_id: str = Depends(get_current_user)):
    supabase.table("profiles").update({
        "mcp_token_hash": None,
        "mcp_token_created_at": None,
    }).eq("id", user_id).execute()
    return {"success": True}
