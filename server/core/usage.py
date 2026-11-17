"""
Per-user daily AI usage caps (cost control).

Backed by the `ai_usage` table + `increment_ai_usage` RPC (migration 016).
If the migration hasn't been applied yet, limits are skipped (logged once) so
nothing breaks on deploy.
"""

import logging

from fastapi import HTTPException, status

import settings
from core.database import supabase

logger = logging.getLogger(__name__)

_warned_missing = False


def _limit_for(kind: str) -> int:
    return {
        "chat": settings.AI_DAILY_CHAT_LIMIT,
        "report": settings.AI_DAILY_REPORT_LIMIT,
        "insights": settings.AI_DAILY_INSIGHTS_LIMIT,
    }.get(kind, 0)


def consume(user_id: str, kind: str, amount: int = 1) -> int | None:
    """
    Count `amount` units of `kind` for today and raise 429 if over the daily cap.
    Returns the new count, or None when usage tracking is unavailable.
    A limit of 0 means unlimited.
    """
    global _warned_missing
    limit = _limit_for(kind)
    try:
        resp = supabase.rpc(
            "increment_ai_usage",
            {"p_user_id": user_id, "p_kind": kind, "p_amount": amount},
        ).execute()
        count = int(resp.data) if resp.data is not None else None
    except Exception as exc:  # table/function missing, or transient DB error
        if not _warned_missing:
            logger.warning(f"AI usage tracking unavailable (apply migration 016?): {exc}")
            _warned_missing = True
        return None

    if limit and count is not None and count > limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "DAILY_LIMIT",
                "message": f"Daily {kind} limit reached ({limit}). It resets at midnight IST.",
            },
        )
    return count
