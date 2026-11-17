import json
import logging
from collections import defaultdict
from datetime import date, timedelta
from fastapi import APIRouter, Depends, Query

from core.database import supabase
from core.schemas import AiWeeklyInsightOut
from core.plans import PlanInfo, require_pro
from core.usage import consume
from ai.vertex import generate_weekly_insight, project_spending

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/intelligence", tags=["intelligence"])


def get_most_recent_monday(d: date) -> date:
    """Returns the date of the most recent Monday (including today if today is Monday)."""
    return d - timedelta(days=d.weekday())


@router.get("", response_model=AiWeeklyInsightOut)
async def get_weekly_insights(
    plan: PlanInfo = Depends(require_pro),
    force: bool = Query(False, description="Force regeneration of the insight"),
):
    """
    Get or generate the weekly AI insight for the user.
    Refreshes automatically if today is Monday and the insight is stale.
    """
    user_id = plan.user_id
    today = date.today()
    most_recent_monday = get_most_recent_monday(today)

    # 1. Check existing insight
    resp = supabase.table("weekly_insights").select("*").eq("user_id", user_id).execute()
    existing = resp.data[0] if resp.data else None

    # 2. Determine if we should generate a new one
    # Only generate if: no insight exists at all, OR existing insight is from a previous week AND today is Monday
    should_generate = False
    
    if force:
        # User explicitly requested regeneration
        should_generate = True
    elif not existing:
        # Never generated before -> generate now regardless of day
        should_generate = True
    elif existing["week_start_date"] >= most_recent_monday.isoformat():
        # Insight already exists for this week -> use it
        should_generate = False
    elif today.weekday() == 0:
        # It's Monday and the insight is stale -> regenerate
        should_generate = True

    # 3. If no generation needed, return from DB
    if not should_generate:
        return AiWeeklyInsightOut(**existing)

    if force:
        consume(plan.user_id, "insights")  # daily cap on forced regenerations

    # ==========================================
    # 4. Generate New Insight
    # ==========================================
    logger.info(f"Generating new weekly insight for user {user_id}")

    # Fetch transactions from the previous Monday to today (exactly 2 boundaries)
    previous_monday = most_recent_monday - timedelta(days=7)
    start_date = previous_monday.isoformat()
    end_date = today.isoformat()
    
    tx_resp = (
        supabase.table("transactions")
        .select("amount, transaction_date, merchant, currency, categories(name)")
        .eq("user_id", user_id)
        .gte("transaction_date", start_date)
        .lte("transaction_date", end_date)
        .execute()
    )
    txns = tx_resp.data or []

    # Determine the user's primary currency from the most recent transaction
    primary_currency = "INR"
    if txns:
        primary_currency = txns[0].get("currency", "INR")

    # Split into current week vs previous week
    # Previous week: Mon-Sun before the most recent Monday
    # Current week: From most recent Monday to today
    current_txns = []
    prev_txns = []
    
    for t in txns:
        if t["transaction_date"] >= most_recent_monday.isoformat():
            current_txns.append(t)
        elif t["transaction_date"] >= previous_monday.isoformat() and t["transaction_date"] < most_recent_monday.isoformat():
            prev_txns.append(t)

    # Calculate Totals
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

    # Currency symbol helper
    cur_sym = "₹" if primary_currency == "INR" else ("$" if primary_currency == "USD" else primary_currency + " ")

    # Metrics dictionary for prompt
    metrics = {
        "total_expenses": f"{cur_sym}{total_curr:,.2f}",
        "previous_week_expenses": f"{cur_sym}{total_prev:,.2f}",
        "percentage_change": pct_change,
        "direction": direction,
        "currency": primary_currency
    }

    # Category Breakdown
    cat_totals = {}
    for t in current_txns:
        cat_name = (t.get("categories") or {}).get("name", "Other")
        cat_totals[cat_name] = cat_totals.get(cat_name, 0) + t["amount"]
        
    category_data = [
        {"category": k, "amount": f"{cur_sym}{v:,.2f}"}
        for k, v in sorted(cat_totals.items(), key=lambda x: x[1], reverse=True)
    ]

    # Top Transactions (with more detail for the AI)
    sorted_txns = sorted(current_txns, key=lambda x: x["amount"], reverse=True)
    top_transactions = [
        {
            "merchant": t["merchant"],
            "amount": f"{cur_sym}{t['amount']:,.2f}",
            "date": t["transaction_date"],
            "category": (t.get("categories") or {}).get("name", "Other")
        }
        for t in sorted_txns[:5]
    ]

    # Fetch user preferences for LLM personalisation
    user_pref_resp = supabase.table("profiles").select("user_prompt").eq("id", user_id).maybe_single().execute()
    user_prompt = (user_pref_resp.data or {}).get("user_prompt")

    # Call Vertex AI
    try:
        ai_resp = await generate_weekly_insight(metrics, category_data, top_transactions, user_prompt=user_prompt)

        # --- Generate projections for all 3 timeframes (7d, 15d, 30d) ---
        all_projections = {}
        for proj_days in [7, 15, 30]:
            proj_start = (today - timedelta(days=proj_days - 1)).isoformat()
            proj_txns = [t for t in txns if proj_start <= t["transaction_date"] <= end_date]

            daily_sums: dict[str, float] = defaultdict(float)
            for t in proj_txns:
                daily_sums[t["transaction_date"]] += t["amount"]

            historical = []
            for i in range(proj_days - 1, -1, -1):
                d = today - timedelta(days=i)
                d_str = d.isoformat()
                historical.append({
                    "date": d_str,
                    "day_of_week": d.strftime("%A"),
                    "amount": round(daily_sums.get(d_str, 0.0), 2),
                })

            forecast_days = 7 if proj_days <= 15 else 14
            try:
                ai_proj = await project_spending(historical, forecast_days, user_prompt=user_prompt)
                raw = ai_proj.get("projections", [])
            except Exception as pe:
                logger.warning(f"Projection for {proj_days}d failed: {pe}, using moving average fallback")
                amounts = [h["amount"] for h in historical]
                avg = sum(amounts) / len(amounts) if amounts else 0
                raw = []
                for j in range(1, forecast_days + 1):
                    d = today + timedelta(days=j)
                    raw.append({"date": d.isoformat(), "projected": round(avg, 2)})

            proj_points = []
            for j, p in enumerate(raw):
                d = today + timedelta(days=j + 1)
                label = d.strftime("%a") if proj_days <= 7 else d.strftime("%b %d")
                val = p.get("projected", p.get("amount", 0))
                proj_points.append({"label": label, "projected": round(float(val), 2)})

            all_projections[f"projections_{proj_days}d"] = proj_points
            logger.info(f"Generated {len(proj_points)}-day projection based on {proj_days}d history")

        # Build the final record
        insight_record = {
            "user_id": user_id,
            "week_start_date": most_recent_monday.isoformat(),
            "total_expenses": total_curr,
            "previous_week_expenses": total_prev,
            "is_up": is_up,
            "percentage_change": pct_change,
            "summary_text": ai_resp.get("summary_text", "Data processing complete."),
            "key_driver_name": ai_resp.get("key_driver_name", "General Activity"),
            "key_driver_desc": ai_resp.get("key_driver_desc", "Standard spending volume detected."),
            "recommendation_name": ai_resp.get("recommendation_name", "Maintain Course"),
            "recommendation_desc": ai_resp.get("recommendation_desc", "Continue monitoring regular expenses."),
            **all_projections,
        }

        # Upsert to database
        supabase.table("weekly_insights").upsert(insight_record).execute()

        return AiWeeklyInsightOut(**insight_record)
        
    except Exception as e:
        logger.error(f"Failed to generate intelligence report: {e}")
        # If AI fails, still return empty structured response so the UI doesn't crash completely
        if existing:
            return AiWeeklyInsightOut(**existing)
        
        empty_record = {
            "week_start_date": most_recent_monday.isoformat(),
            "total_expenses": total_curr,
            "previous_week_expenses": total_prev,
            "is_up": is_up,
            "percentage_change": pct_change,
            "summary_text": "Failed to generate AI insights. Please try again later.",
            "key_driver_name": "Unavailable",
            "key_driver_desc": "—",
            "recommendation_name": "Unavailable",
            "recommendation_desc": "—"
        }
        return AiWeeklyInsightOut(**empty_record)
