"""
KharchAI MCP Server
====================
Exposes KharchAI as an MCP (Model Context Protocol) server so any AI assistant
can manage your expenses, view dashboards, and get AI financial insights.

Authentication:
  Stdio mode:  Set MCP_USER_ID env var to your Supabase user UUID.
  Hosted mode: Bearer token auth (generate a token from the KharchAI web app).
  Legacy:      Call the `authenticate` tool with your Supabase JWT token.

Usage:
  python mcp_server.py                                # stdio (Claude Desktop)
  python mcp_server.py --transport sse --port 8001    # SSE  (web clients, Cursor, etc.)

When imported by the FastAPI backend (MCP_HOSTED=true), the server is mounted
as a Starlette sub-app at /mcp with token-based auth.

Requires the same .env as the FastAPI backend (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, etc.)
"""

import asyncio
import hashlib
import json
import logging
import os
import sys
import time
from collections import defaultdict
from datetime import date, timedelta
from datetime import datetime as dt, timezone

# Ensure the server package is importable
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import settings  # noqa: E402
from core.database import supabase  # noqa: E402

logger = logging.getLogger("kharchai-mcp")

# ---------------------------------------------------------------------------
# MCP SDK
# ---------------------------------------------------------------------------
from mcp.server.fastmcp import FastMCP  # noqa: E402

# ---------------------------------------------------------------------------
# Token verifier for hosted mode
# ---------------------------------------------------------------------------
_token_cache: dict[str, tuple[str, float]] = {}  # hash -> (user_id, timestamp)
_CACHE_TTL = 60  # seconds


class McpTokenVerifier:
    """Verify MCP bearer tokens from profile API tokens or OAuth grants."""

    async def verify_token(self, token: str):
        from mcp.server.auth.provider import AccessToken

        token_hash = hashlib.sha256(token.encode()).hexdigest()

        # Check cache
        cached = _token_cache.get(token_hash)
        if cached and (time.time() - cached[1]) < _CACHE_TTL:
            user_id = cached[0]
        else:
            user_id = self._lookup_profile_token(token_hash) or self._lookup_oauth_token(token_hash)
            if not user_id:
                return None
            _token_cache[token_hash] = (user_id, time.time())

        return AccessToken(
            token=token,
            client_id=user_id,
            scopes=["mcp"],
            expires_at=None,
        )

    @staticmethod
    def _safe_data(result) -> dict | list | None:
        return getattr(result, "data", None) if result is not None else None

    def _lookup_profile_token(self, token_hash: str) -> str | None:
        try:
            result = (
                supabase.table("profiles")
                .select("id")
                .eq("mcp_token_hash", token_hash)
                .maybe_single()
                .execute()
            )
        except Exception as exc:
            logger.warning("MCP profile token lookup failed: %s", exc)
            return None

        data = self._safe_data(result)
        if not data:
            return None
        return data["id"]

    def _lookup_oauth_token(self, token_hash: str) -> str | None:
        try:
            result = (
                supabase.table("oauth_access_tokens")
                .select("user_id, expires_at, revoked_at")
                .eq("token_hash", token_hash)
                .maybe_single()
                .execute()
            )
        except Exception as exc:
            logger.warning("MCP OAuth token lookup failed: %s", exc)
            return None

        row = self._safe_data(result)
        if not row or row.get("revoked_at"):
            return None

        expires_at = row.get("expires_at")
        if not expires_at:
            return None
        expires_dt = dt.fromisoformat(str(expires_at).replace("Z", "+00:00"))
        if expires_dt <= dt.now(timezone.utc):
            return None

        return row["user_id"]


# ---------------------------------------------------------------------------
# Conditional FastMCP init: hosted (multi-user) vs local (stdio/sse)
# ---------------------------------------------------------------------------
if settings.MCP_HOSTED:
    from mcp.server.auth.settings import AuthSettings
    from mcp.server.transport_security import TransportSecuritySettings
    from urllib.parse import urlparse

    _issuer = (settings.MCP_BASE_URL or "https://localhost").rstrip("/")
    _resource_server_url = f"{_issuer}/mcp/"
    _issuer_host = urlparse(_issuer).hostname or "localhost"
    _allowed_hosts = list({_issuer_host, "localhost", "127.0.0.1"})
    _allowed_origins = list({_issuer, *[o.strip() for o in settings.ALLOWED_ORIGINS if o.strip() and o.strip() != "*"]})

    mcp = FastMCP(
        "KharchAI",
        token_verifier=McpTokenVerifier(),
        auth=AuthSettings(
            issuer_url=_issuer,
            resource_server_url=_resource_server_url,
        ),
        stateless_http=True,
        streamable_http_path="/",
        transport_security=TransportSecuritySettings(
            enable_dns_rebinding_protection=True,
            allowed_hosts=_allowed_hosts,
            allowed_origins=_allowed_origins,
        ),
    )
else:
    mcp = FastMCP("KharchAI")


# ---------------------------------------------------------------------------
# Auth helpers
# ---------------------------------------------------------------------------
def _get_uid() -> str:
    """Get the authenticated user ID. Works in both stdio and hosted mode."""
    # 1. Env var for local/stdio mode
    env_uid = os.getenv("MCP_USER_ID")
    if env_uid:
        return env_uid

    # 2. Auth context for hosted mode (set by SDK's auth middleware)
    try:
        from mcp.server.auth.middleware.auth_context import get_access_token
        access_token = get_access_token()
        if access_token:
            return access_token.client_id
    except Exception:
        pass

    raise ValueError(
        "Not authenticated. Either:\n"
        "  1. Set MCP_USER_ID env var to your Supabase user UUID, or\n"
        "  2. Use a valid API token (generate one at your KharchAI profile)."
    )


def _get_user_plan() -> dict:
    """Get the authenticated user's plan info from profiles."""
    uid = _get_uid()
    result = supabase.table("profiles").select("tier, trial_ends_at").eq("id", uid).execute()
    if not result.data:
        raise ValueError("Profile not found.")
    return result.data[0]


def _require_any_plan():
    """Check that the current user has any active plan or trial."""
    from datetime import datetime as dt, timezone as tz
    plan = _get_user_plan()
    tier = plan.get("tier")
    if tier in ("plus", "pro"):
        return
    if tier == "trial":
        ends = plan.get("trial_ends_at")
        if ends:
            ends_dt = dt.fromisoformat(str(ends).replace("Z", "+00:00"))
            if ends_dt > dt.now(tz.utc):
                return
    raise ValueError("Active subscription required. Subscribe at your KharchAI profile to access this feature.")


def _require_pro():
    """Check that the current user has Pro plan or active trial."""
    from datetime import datetime as dt, timezone as tz
    plan = _get_user_plan()
    tier = plan.get("tier")
    if tier == "pro":
        return
    if tier == "trial":
        ends = plan.get("trial_ends_at")
        if ends:
            ends_dt = dt.fromisoformat(str(ends).replace("Z", "+00:00"))
            if ends_dt > dt.now(tz.utc):
                return
    raise ValueError("Pro plan required. Upgrade at your KharchAI profile to access AI insights, projections, and chat features.")


def _fmt(amount: float) -> str:
    return f"₹{amount:,.2f}"


# ===========================================================================
# TOOL: authenticate (kept for backward compat in stdio/SSE mode)
# ===========================================================================
@mcp.tool()
def authenticate(token: str) -> str:
    """Authenticate with your Supabase JWT token. Only needed in stdio/SSE mode.
    If you connected via a hosted URL with an API token, you are already authenticated.

    Args:
        token: Your Supabase access token (JWT). Starts with 'eyJ...'.
    """
    # In hosted mode, auth is handled at the transport layer
    if settings.MCP_HOSTED:
        try:
            uid = _get_uid()
            profile = supabase.table("profiles").select("full_name, email").eq("id", uid).execute()
            name = profile.data[0].get("full_name", "Unknown") if profile.data else "Unknown"
            email = profile.data[0].get("email", "") if profile.data else ""
            return json.dumps({
                "success": True,
                "message": f"Already authenticated as {name} ({email}) via API token.",
            })
        except Exception:
            pass

    # Legacy: validate Supabase JWT for stdio/SSE mode
    import jwt as pyjwt

    try:
        header = pyjwt.get_unverified_header(token)
        alg = header.get("alg", "HS256")

        if alg == "ES256":
            from core.auth import _get_es256_key
            kid = header.get("kid", "")
            public_key = _get_es256_key(kid)
            if not public_key:
                return json.dumps({"error": "Could not fetch Supabase public key."})
            payload = pyjwt.decode(token, public_key, algorithms=["ES256"], options={"verify_aud": False})
        else:
            if not settings.SUPABASE_JWT_SECRET:
                return json.dumps({"error": "Server not configured for HS256 JWT validation."})
            payload = pyjwt.decode(
                token, settings.SUPABASE_JWT_SECRET,
                algorithms=[settings.SUPABASE_JWT_ALGORITHM],
                options={"verify_aud": False},
            )

        user_id = payload.get("sub")
        if not user_id:
            return json.dumps({"error": "Token does not contain a user ID ('sub' claim)."})

        profile = supabase.table("profiles").select("full_name, email").eq("id", user_id).execute()
        name = "Unknown"
        email = ""
        if profile.data:
            name = profile.data[0].get("full_name", "Unknown")
            email = profile.data[0].get("email", "")

        # In non-hosted mode, set env var so _get_uid() picks it up
        os.environ["MCP_USER_ID"] = user_id
        return json.dumps({
            "success": True,
            "message": f"Authenticated as {name} ({email})",
            "user_id": user_id,
        })

    except pyjwt.ExpiredSignatureError:
        return json.dumps({"error": "Token has expired. Get a fresh one from the KharchAI web app."})
    except pyjwt.InvalidTokenError as e:
        return json.dumps({"error": f"Invalid token: {e}"})
    except Exception as e:
        return json.dumps({"error": f"Authentication failed: {e}"})


# ===========================================================================
# TOOL: list_transactions
# ===========================================================================
@mcp.tool()
def list_transactions(
    category: str = "",
    search: str = "",
    limit: int = 20,
    offset: int = 0,
) -> str:
    """List your expense transactions with optional filtering.

    Args:
        category: Filter by category name (e.g. "Dining", "Travel"). Leave empty for all.
        search: Search merchant names (case-insensitive partial match).
        limit: Max results to return (default 20, max 100).
        offset: Skip this many results (for pagination).
    """
    _require_any_plan()
    uid = _get_uid()
    limit = min(limit, 100)

    query = (
        supabase.table("transactions")
        .select("*, categories(name, color)")
        .eq("user_id", uid)
        .order("transaction_date", desc=True)
    )

    if search:
        query = query.ilike("merchant", f"%{search}%")

    result = query.range(offset, offset + limit - 1).execute()
    rows = result.data or []

    if category:
        cat_lower = category.lower()
        rows = [r for r in rows if (r.get("categories") or {}).get("name", "").lower() == cat_lower]

    txns = []
    for r in rows:
        cat = (r.get("categories") or {}).get("name", "Other")
        txns.append({
            "id": r["id"],
            "date": r["transaction_date"],
            "merchant": r["merchant"],
            "category": cat,
            "amount": _fmt(r["amount"]),
            "amount_raw": r["amount"],
            "payment_method": r.get("payment_method"),
            "bank": r.get("bank_name"),
            "source": r.get("source", "manual"),
        })

    total_query = supabase.table("transactions").select("id", count="exact").eq("user_id", uid)
    if search:
        total_query = total_query.ilike("merchant", f"%{search}%")
    total_result = total_query.execute()

    return json.dumps({
        "transactions": txns,
        "count": len(txns),
        "total": total_result.count or len(rows),
        "offset": offset,
        "limit": limit,
    }, indent=2)


# ===========================================================================
# TOOL: add_transaction
# ===========================================================================
@mcp.tool()
def add_transaction(
    merchant: str,
    amount: float,
    category: str,
    transaction_date: str = "",
    description: str = "",
    payment_method: str = "",
    bank_name: str = "",
) -> str:
    """Add a new expense transaction.

    Args:
        merchant: Name of the merchant/vendor (e.g. "Starbucks", "Amazon").
        amount: Transaction amount in INR (positive number).
        category: Category name (e.g. "Dining", "Shopping", "Travel", "Bills & Recharges", "Groceries").
        transaction_date: Date in YYYY-MM-DD format. Defaults to today.
        description: Optional description or notes.
        payment_method: Payment method (e.g. "UPI", "Credit Card", "Debit Card", "Cash").
        bank_name: Bank name (e.g. "HDFC Bank", "ICICI Bank").
    """
    _require_any_plan()
    uid = _get_uid()

    if not transaction_date:
        transaction_date = date.today().isoformat()

    cats = supabase.table("categories").select("id, name").execute().data or []
    cat_map = {c["name"].lower(): c["id"] for c in cats}
    category_id = cat_map.get(category.lower())

    if not category_id:
        for name, cid in cat_map.items():
            if category.lower() in name or name in category.lower():
                category_id = cid
                break

    if not category_id:
        category_id = cat_map.get("other", cats[0]["id"] if cats else None)

    if not category_id:
        return json.dumps({"error": f"Category '{category}' not found. Available: {[c['name'] for c in cats]}"})

    result = supabase.table("transactions").insert({
        "user_id": uid,
        "merchant": merchant,
        "amount": amount,
        "currency": "INR",
        "category_id": category_id,
        "transaction_date": transaction_date,
        "description": description,
        "source": "mcp",
        "payment_method": payment_method or None,
        "bank_name": bank_name or None,
    }).execute()

    if result.data:
        return json.dumps({
            "success": True,
            "transaction_id": result.data[0]["id"],
            "message": f"Added {_fmt(amount)} expense at {merchant} on {transaction_date}.",
        })
    return json.dumps({"error": "Failed to insert transaction."})


# ===========================================================================
# TOOL: update_transaction
# ===========================================================================
@mcp.tool()
def update_transaction(
    transaction_id: int,
    merchant: str = "",
    amount: float = 0,
    category: str = "",
    transaction_date: str = "",
    description: str = "",
) -> str:
    """Update an existing transaction. Only provide fields you want to change.

    Args:
        transaction_id: The ID of the transaction to update.
        merchant: New merchant name (leave empty to keep current).
        amount: New amount (0 = keep current).
        category: New category name (leave empty to keep current).
        transaction_date: New date in YYYY-MM-DD (leave empty to keep current).
        description: New description (leave empty to keep current).
    """
    _require_any_plan()
    uid = _get_uid()

    existing = supabase.table("transactions").select("id").eq("id", transaction_id).eq("user_id", uid).execute()
    if not existing.data:
        return json.dumps({"error": "Transaction not found or not yours."})

    updates = {}
    if merchant:
        updates["merchant"] = merchant
    if amount > 0:
        updates["amount"] = amount
    if transaction_date:
        updates["transaction_date"] = transaction_date
    if description:
        updates["description"] = description
    if category:
        cats = supabase.table("categories").select("id, name").execute().data or []
        cat_map = {c["name"].lower(): c["id"] for c in cats}
        cid = cat_map.get(category.lower())
        if cid:
            updates["category_id"] = cid

    if not updates:
        return json.dumps({"error": "No fields to update."})

    supabase.table("transactions").update(updates).eq("id", transaction_id).eq("user_id", uid).execute()

    return json.dumps({
        "success": True,
        "message": f"Transaction #{transaction_id} updated.",
        "updated_fields": list(updates.keys()),
    })


# ===========================================================================
# TOOL: delete_transaction
# ===========================================================================
@mcp.tool()
def delete_transaction(transaction_id: int) -> str:
    """Delete a transaction by its ID.

    Args:
        transaction_id: The ID of the transaction to delete.
    """
    _require_any_plan()
    uid = _get_uid()

    existing = supabase.table("transactions").select("id, merchant, amount").eq("id", transaction_id).eq("user_id", uid).execute()
    if not existing.data:
        return json.dumps({"error": "Transaction not found or not yours."})

    txn = existing.data[0]
    supabase.table("transactions").delete().eq("id", transaction_id).eq("user_id", uid).execute()

    return json.dumps({
        "success": True,
        "message": f"Deleted transaction #{transaction_id}: {txn['merchant']} ({_fmt(txn['amount'])}).",
    })


# ===========================================================================
# TOOL: get_dashboard
# ===========================================================================
@mcp.tool()
def get_dashboard(days: int = 30) -> str:
    """Get expense dashboard summary — total spending, trend vs previous period,
    category breakdown, and daily spending data.

    Args:
        days: Time period in days (7, 15, or 30). Default 30.
    """
    _require_any_plan()
    uid = _get_uid()
    days = max(7, min(days, 90))
    today = date.today()
    start = (today - timedelta(days=days - 1)).isoformat()
    prev_start = (today - timedelta(days=2 * days - 1)).isoformat()

    curr_resp = (
        supabase.table("transactions")
        .select("amount, transaction_date, categories(name)")
        .eq("user_id", uid)
        .gte("transaction_date", start)
        .lte("transaction_date", today.isoformat())
        .execute()
    )
    curr_txns = curr_resp.data or []

    prev_resp = (
        supabase.table("transactions")
        .select("amount")
        .eq("user_id", uid)
        .gte("transaction_date", prev_start)
        .lt("transaction_date", start)
        .execute()
    )
    prev_txns = prev_resp.data or []

    total_curr = sum(t["amount"] for t in curr_txns)
    total_prev = sum(t["amount"] for t in prev_txns)

    trend = None
    if len(prev_txns) >= 3 and total_prev > 0:
        change = ((total_curr - total_prev) / total_prev) * 100
        if abs(change) <= 500:
            trend = round(change, 1)

    daily = defaultdict(float)
    for t in curr_txns:
        daily[t["transaction_date"]] += t["amount"]

    daily_data = []
    for i in range(days):
        d = today - timedelta(days=days - 1 - i)
        d_str = d.isoformat()
        daily_data.append({"date": d_str, "amount": round(daily.get(d_str, 0), 2)})

    cat_totals = defaultdict(float)
    for t in curr_txns:
        cat = (t.get("categories") or {}).get("name", "Other")
        cat_totals[cat] += t["amount"]

    distribution = [
        {"category": k, "amount": _fmt(v), "amount_raw": round(v, 2)}
        for k, v in sorted(cat_totals.items(), key=lambda x: x[1], reverse=True)
    ]

    return json.dumps({
        "period": f"Last {days} days",
        "total_expenses": _fmt(total_curr),
        "total_expenses_raw": round(total_curr, 2),
        "daily_average": _fmt(total_curr / days if days > 0 else 0),
        "trend_vs_previous_period": f"{trend:+.1f}%" if trend is not None else "Not enough data",
        "active_categories": len(distribution),
        "category_breakdown": distribution,
        "daily_spending": daily_data,
        "transaction_count": len(curr_txns),
    }, indent=2)


# ===========================================================================
# TOOL: get_categories
# ===========================================================================
@mcp.tool()
def get_categories() -> str:
    """List all available expense categories."""
    _require_any_plan()
    result = supabase.table("categories").select("id, name, color, icon").execute()
    cats = result.data or []
    return json.dumps({
        "categories": [{"id": c["id"], "name": c["name"]} for c in cats],
        "count": len(cats),
    }, indent=2)


# ===========================================================================
# TOOL: get_ai_insights
# ===========================================================================
@mcp.tool()
async def get_ai_insights(force_regenerate: bool = False) -> str:
    """Get the weekly AI-powered financial insights — summary, key spending
    drivers, recommendations, and projected spending for 7/15/30 days.

    This calls Vertex AI (Gemini) to analyze your spending patterns.
    Results are cached for the week unless force_regenerate is True.

    Args:
        force_regenerate: Force regeneration even if current week's insight exists.
    """
    _require_pro()
    uid = _get_uid()
    today = date.today()
    most_recent_monday = today - timedelta(days=today.weekday())

    resp = supabase.table("weekly_insights").select("*").eq("user_id", uid).execute()
    existing = resp.data[0] if resp.data else None

    should_generate = False
    if force_regenerate:
        should_generate = True
    elif not existing:
        should_generate = True
    elif existing["week_start_date"] >= most_recent_monday.isoformat():
        should_generate = False
    elif today.weekday() == 0:
        should_generate = True

    if not should_generate and existing:
        proj_total_7 = sum(p.get("projected", 0) for p in (existing.get("projections_7d") or []))
        proj_total_15 = sum(p.get("projected", 0) for p in (existing.get("projections_15d") or []))
        proj_total_30 = sum(p.get("projected", 0) for p in (existing.get("projections_30d") or []))

        return json.dumps({
            "status": "cached",
            "week_of": existing["week_start_date"],
            "total_expenses": _fmt(existing.get("total_expenses", 0)),
            "previous_week": _fmt(existing.get("previous_week_expenses", 0)),
            "trend": f"{'↑' if existing.get('is_up') else '↓'} {existing.get('percentage_change', '0%')}",
            "summary": existing.get("summary_text", ""),
            "key_driver": {"name": existing.get("key_driver_name", ""), "description": existing.get("key_driver_desc", "")},
            "recommendation": {"name": existing.get("recommendation_name", ""), "description": existing.get("recommendation_desc", "")},
            "projections": {
                "7_day_total": _fmt(proj_total_7),
                "15_day_total": _fmt(proj_total_15),
                "30_day_total": _fmt(proj_total_30),
            },
        }, indent=2)

    # Generate new insight
    from ai.vertex import generate_weekly_insight, project_spending

    previous_monday = most_recent_monday - timedelta(days=7)
    tx_resp = (
        supabase.table("transactions")
        .select("amount, transaction_date, merchant, currency, categories(name)")
        .eq("user_id", uid)
        .gte("transaction_date", previous_monday.isoformat())
        .lte("transaction_date", today.isoformat())
        .execute()
    )
    txns = tx_resp.data or []

    current_txns = [t for t in txns if t["transaction_date"] >= most_recent_monday.isoformat()]
    prev_txns = [t for t in txns if t["transaction_date"] < most_recent_monday.isoformat()]

    total_curr = sum(t["amount"] for t in current_txns)
    total_prev = sum(t["amount"] for t in prev_txns)

    if total_prev == 0:
        is_up = total_curr > 0
        pct_change = "100.0%" if total_curr > 0 else "0.0%"
    else:
        change = ((total_curr - total_prev) / total_prev) * 100
        is_up = change >= 0
        pct_change = f"{abs(round(change, 1))}%"

    direction = "UP" if is_up and total_curr != total_prev else ("DOWN" if not is_up else "FLAT")

    metrics = {
        "total_expenses": f"₹{total_curr:,.2f}",
        "previous_week_expenses": f"₹{total_prev:,.2f}",
        "percentage_change": pct_change,
        "direction": direction,
        "currency": "INR",
    }

    cat_totals = {}
    for t in current_txns:
        cat_name = (t.get("categories") or {}).get("name", "Other")
        cat_totals[cat_name] = cat_totals.get(cat_name, 0) + t["amount"]

    category_data = [{"category": k, "amount": f"₹{v:,.2f}"} for k, v in sorted(cat_totals.items(), key=lambda x: x[1], reverse=True)]
    sorted_txns = sorted(current_txns, key=lambda x: x["amount"], reverse=True)
    top_transactions = [
        {"merchant": t["merchant"], "amount": f"₹{t['amount']:,.2f}", "date": t["transaction_date"], "category": (t.get("categories") or {}).get("name", "Other")}
        for t in sorted_txns[:5]
    ]

    try:
        ai_resp = await generate_weekly_insight(metrics, category_data, top_transactions)

        all_projections = {}
        for proj_days in [7, 15, 30]:
            proj_start = (today - timedelta(days=proj_days - 1)).isoformat()
            proj_txns = [t for t in txns if proj_start <= t["transaction_date"] <= today.isoformat()]
            daily_sums: dict[str, float] = defaultdict(float)
            for t in proj_txns:
                daily_sums[t["transaction_date"]] += t["amount"]

            historical = []
            for i in range(proj_days - 1, -1, -1):
                d = today - timedelta(days=i)
                d_str = d.isoformat()
                historical.append({"date": d_str, "day_of_week": d.strftime("%A"), "amount": round(daily_sums.get(d_str, 0.0), 2)})

            forecast_days = 7 if proj_days <= 15 else 14
            try:
                ai_proj = await project_spending(historical, forecast_days)
                raw = ai_proj.get("projections", [])
            except Exception:
                amounts = [h["amount"] for h in historical]
                avg = sum(amounts) / len(amounts) if amounts else 0
                raw = [{"date": (today + timedelta(days=j + 1)).isoformat(), "projected": round(avg, 2)} for j in range(forecast_days)]

            proj_points = [{"label": (today + timedelta(days=j + 1)).strftime("%b %d"), "projected": round(float(p.get("projected", p.get("amount", 0))), 2)} for j, p in enumerate(raw)]
            all_projections[f"projections_{proj_days}d"] = proj_points

        insight_record = {
            "user_id": uid, "week_start_date": most_recent_monday.isoformat(),
            "total_expenses": total_curr, "previous_week_expenses": total_prev,
            "is_up": is_up, "percentage_change": pct_change,
            "summary_text": ai_resp.get("summary_text", ""),
            "key_driver_name": ai_resp.get("key_driver_name", ""),
            "key_driver_desc": ai_resp.get("key_driver_desc", ""),
            "recommendation_name": ai_resp.get("recommendation_name", ""),
            "recommendation_desc": ai_resp.get("recommendation_desc", ""),
            **all_projections,
        }
        supabase.table("weekly_insights").upsert(insight_record).execute()

        proj_total_7 = sum(p["projected"] for p in all_projections.get("projections_7d", []))
        proj_total_15 = sum(p["projected"] for p in all_projections.get("projections_15d", []))
        proj_total_30 = sum(p["projected"] for p in all_projections.get("projections_30d", []))

        return json.dumps({
            "status": "generated",
            "week_of": most_recent_monday.isoformat(),
            "total_expenses": _fmt(total_curr),
            "previous_week": _fmt(total_prev),
            "trend": f"{'↑' if is_up else '↓'} {pct_change}",
            "summary": ai_resp.get("summary_text", ""),
            "key_driver": {"name": ai_resp.get("key_driver_name", ""), "description": ai_resp.get("key_driver_desc", "")},
            "recommendation": {"name": ai_resp.get("recommendation_name", ""), "description": ai_resp.get("recommendation_desc", "")},
            "projections": {"7_day_total": _fmt(proj_total_7), "15_day_total": _fmt(proj_total_15), "30_day_total": _fmt(proj_total_30)},
        }, indent=2)

    except Exception as e:
        logger.error(f"AI insight generation failed: {e}")
        if existing:
            return json.dumps({"status": "cached_fallback", "error": str(e)}, indent=2)
        return json.dumps({"error": f"Failed to generate insights: {e}"})


# ===========================================================================
# TOOL: get_spending_projections
# ===========================================================================
@mcp.tool()
def get_spending_projections() -> str:
    """Get pre-computed AI spending projections for the next 7, 15, and 30 days.
    These are generated when you call get_ai_insights."""
    _require_pro()
    uid = _get_uid()

    result = supabase.table("weekly_insights").select("projections_7d, projections_15d, projections_30d, updated_at").eq("user_id", uid).execute()
    if not result.data:
        return json.dumps({"error": "No projections available. Call get_ai_insights first."})

    row = result.data[0]

    def summarize(proj_list):
        if not proj_list:
            return {"total": "₹0.00", "daily_avg": "₹0.00", "days": 0}
        total = sum(p.get("projected", 0) for p in proj_list)
        avg = total / len(proj_list)
        peak = max(proj_list, key=lambda p: p.get("projected", 0))
        return {"total": _fmt(total), "daily_avg": _fmt(avg), "peak_day": f"{peak.get('label', '?')} ({_fmt(peak.get('projected', 0))})", "days": len(proj_list)}

    return json.dumps({
        "generated_at": row.get("updated_at", "unknown"),
        "7_day": summarize(row.get("projections_7d") or []),
        "15_day": summarize(row.get("projections_15d") or []),
        "30_day": summarize(row.get("projections_30d") or []),
    }, indent=2)


# ===========================================================================
# TOOL: search_transactions
# ===========================================================================
@mcp.tool()
def search_transactions(
    query: str = "",
    start_date: str = "",
    end_date: str = "",
    min_amount: float = 0,
    max_amount: float = 0,
) -> str:
    """Search transactions with advanced filters — merchant name, date range, amount range.

    Args:
        query: Search text for merchant name (partial match).
        start_date: Filter transactions on or after this date (YYYY-MM-DD).
        end_date: Filter transactions on or before this date (YYYY-MM-DD).
        min_amount: Minimum transaction amount.
        max_amount: Maximum transaction amount (0 = no limit).
    """
    _require_any_plan()
    uid = _get_uid()

    q = supabase.table("transactions").select("*, categories(name)").eq("user_id", uid).order("transaction_date", desc=True)
    if query:
        q = q.ilike("merchant", f"%{query}%")
    if start_date:
        q = q.gte("transaction_date", start_date)
    if end_date:
        q = q.lte("transaction_date", end_date)
    if min_amount > 0:
        q = q.gte("amount", min_amount)
    if max_amount > 0:
        q = q.lte("amount", max_amount)

    result = q.limit(50).execute()
    rows = result.data or []
    total = sum(r["amount"] for r in rows)

    txns = [{"id": r["id"], "date": r["transaction_date"], "merchant": r["merchant"], "category": (r.get("categories") or {}).get("name", "Other"), "amount": _fmt(r["amount"])} for r in rows]

    return json.dumps({"results": txns, "count": len(txns), "total_amount": _fmt(total)}, indent=2)


# ===========================================================================
# TOOL: get_spending_by_category
# ===========================================================================
@mcp.tool()
def get_spending_by_category(days: int = 30) -> str:
    """Get a breakdown of spending by category for a given time period.

    Args:
        days: Number of days to look back (default 30).
    """
    _require_any_plan()
    uid = _get_uid()
    today = date.today()
    start = (today - timedelta(days=days - 1)).isoformat()

    result = supabase.table("transactions").select("amount, categories(name)").eq("user_id", uid).gte("transaction_date", start).lte("transaction_date", today.isoformat()).execute()
    txns = result.data or []

    cat_totals = defaultdict(lambda: {"total": 0.0, "count": 0})
    grand_total = 0
    for t in txns:
        cat = (t.get("categories") or {}).get("name", "Other")
        cat_totals[cat]["total"] += t["amount"]
        cat_totals[cat]["count"] += 1
        grand_total += t["amount"]

    breakdown = []
    for cat, data in sorted(cat_totals.items(), key=lambda x: x[1]["total"], reverse=True):
        pct = (data["total"] / grand_total * 100) if grand_total > 0 else 0
        breakdown.append({"category": cat, "amount": _fmt(data["total"]), "transactions": data["count"], "percentage": f"{pct:.1f}%"})

    return json.dumps({"period": f"Last {days} days", "total": _fmt(grand_total), "categories": breakdown}, indent=2)


# ===========================================================================
# TOOL: sync_emails
# ===========================================================================
@mcp.tool()
async def sync_emails(access_token: str) -> str:
    """Trigger a Gmail email sync to automatically import financial transactions.
    Requires a Google OAuth access token with gmail.readonly scope.

    Args:
        access_token: A valid Google OAuth access token.
    """
    _require_any_plan()
    uid = _get_uid()

    existing = supabase.table("ai_processing_jobs").select("id, status").eq("user_id", uid).in_("status", ["pending", "fetching_emails", "processing"]).execute()
    if existing.data:
        return json.dumps({"error": "A sync job is already in progress.", "job_id": existing.data[0]["id"]})

    job = supabase.table("ai_processing_jobs").insert({"user_id": uid, "job_type": "email_sync", "status": "pending"}).execute()
    job_id = job.data[0]["id"]

    from services.pipeline import run_email_sync
    asyncio.create_task(run_email_sync(uid, access_token, job_id))

    return json.dumps({"success": True, "job_id": job_id, "message": "Email sync started. Use get_sync_status to check progress."})


# ===========================================================================
# TOOL: get_sync_status
# ===========================================================================
@mcp.tool()
def get_sync_status() -> str:
    """Check the status of the latest email sync job."""
    _require_any_plan()
    uid = _get_uid()

    result = supabase.table("ai_processing_jobs").select("*").eq("user_id", uid).order("created_at", desc=True).limit(1).execute()
    if not result.data:
        return json.dumps({"status": "no_jobs", "message": "No sync jobs found."})

    row = result.data[0]
    return json.dumps({
        "job_id": row["id"], "status": row["status"],
        "total_emails": row.get("total_items", 0), "processed": row.get("processed_items", 0),
        "transactions_created": row.get("created_transactions", 0), "skipped": row.get("skipped_emails", 0),
        "error": row.get("error_message"),
    }, indent=2)


# ===========================================================================
# TOOL: get_profile
# ===========================================================================
@mcp.tool()
def get_profile() -> str:
    """Get your profile information and account details."""
    uid = _get_uid()

    result = supabase.table("profiles").select("*").eq("id", uid).execute()
    if not result.data:
        return json.dumps({"error": "Profile not found."})

    p = result.data[0]
    return json.dumps({
        "name": p.get("full_name", ""),
        "email": p.get("email", ""),
        "plan": p.get("tier", "free"),
        "member_since": p.get("created_at", ""),
        "last_synced": p.get("last_synced_at", "never"),
    }, indent=2)


# ===========================================================================
# RESOURCE: overview
# ===========================================================================
@mcp.resource("kharchai://overview")
def get_overview() -> str:
    """Quick stats overview of your KharchAI account."""
    uid = _get_uid()
    today = date.today()
    start_30 = (today - timedelta(days=29)).isoformat()

    txn_resp = supabase.table("transactions").select("amount", count="exact").eq("user_id", uid).gte("transaction_date", start_30).execute()
    txns = txn_resp.data or []
    total_30 = sum(t["amount"] for t in txns)

    all_resp = supabase.table("transactions").select("id", count="exact").eq("user_id", uid).execute()
    profile = supabase.table("profiles").select("full_name, email, last_synced_at").eq("id", uid).execute()
    p = profile.data[0] if profile.data else {}

    return json.dumps({
        "user": p.get("full_name", "Unknown"),
        "email": p.get("email", ""),
        "last_synced": p.get("last_synced_at", "never"),
        "total_transactions": all_resp.count or 0,
        "last_30_days": {"transactions": len(txns), "total_spent": _fmt(total_30), "daily_average": _fmt(total_30 / 30)},
    }, indent=2)


# ---------------------------------------------------------------------------
# Hosted mode: expose Starlette app for mounting on FastAPI
# ---------------------------------------------------------------------------
def get_hosted_app():
    """Return the MCP Starlette app for mounting as a sub-application."""
    return mcp.streamable_http_app()


# ===========================================================================
# Entry point (standalone mode)
# ===========================================================================
if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="KharchAI MCP Server")
    parser.add_argument("--transport", choices=["stdio", "sse"], default="stdio")
    parser.add_argument("--port", type=int, default=8001)
    args = parser.parse_args()

    if args.transport == "sse":
        mcp.run(transport="sse", port=args.port)
    else:
        mcp.run(transport="stdio")
