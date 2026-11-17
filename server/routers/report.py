"""
AI-generated freeform financial report.

Sends 2 weeks of transaction data to Vertex AI and lets it generate
a rich report with narrative text and chart specifications.
The model chooses the best visualizations for the data.
"""

import json
import logging
from collections import defaultdict
from datetime import date, datetime, timedelta
from fastapi import APIRouter, Depends, Query

from core.database import supabase
from core.plans import PlanInfo, require_pro
from core.usage import consume
from ai.vertex import _client
from ai.prompts import format_user_prefs
from google.genai.types import GenerateContentConfig
import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/report", tags=["report"])

REPORT_SYSTEM_PROMPT = """You are **KharchAI Report Engine** — a world-class financial analyst creating premium, visually rich spending reports.

You will receive the user's raw transaction data for a specified number of days plus summary statistics. Your job is to analyze everything and produce a **freeform financial report** in a special markdown+chart format.

## Output format

Your output is **markdown** with embedded chart blocks. Charts are specified as fenced code blocks with the language `chart`:

````
```chart
{
  "type": "bar",
  "title": "Daily Spending (Last 14 Days)",
  "data": [
    { "label": "Mon 10", "value": 1250 },
    { "label": "Tue 11", "value": 890 }
  ],
  "color": "emerald"
}
```
````

### Available chart types

1. **bar** — Vertical bars. Best for: daily spending, category comparison, merchant ranking.
   Data format: `[{ "label": "...", "value": 123 }]`

2. **horizontal_bar** — Horizontal bars. Best for: category breakdown with names.
   Data format: `[{ "label": "...", "value": 123 }]`

3. **line** — Line/area chart. Best for: spending trends over time.
   Data format: `[{ "label": "...", "value": 123 }]`

4. **pie** — Donut/pie chart. Best for: category percentage distribution.
   Data format: `[{ "label": "...", "value": 123 }]`

5. **stat** — A row of stat cards (2-4 cards). Best for: key metrics at a glance.
   Data format: `[{ "label": "Total Spent", "value": "₹34,592", "change": "+12%", "direction": "up" }]`
   - `change` and `direction` are optional. Direction: "up", "down", or "neutral".

6. **comparison** — Side-by-side comparison bars. Best for: week-over-week or period comparison.
   Data format: `[{ "label": "Dining", "current": 5000, "previous": 3800 }]`

7. **heatmap** — 7-column grid showing day-of-week spending intensity. Best for: spending patterns.
   Data format: `[{ "day": "Mon", "week": 1, "value": 1200 }, ...]`
   - day: Mon/Tue/Wed/Thu/Fri/Sat/Sun, week: 1 or 2

### Available colors
"emerald" (green, default), "blue", "amber", "rose", "violet", "slate"

## Report guidelines

1. **START with stat cards** showing the headline numbers (total spent, daily average, biggest day, transaction count).
2. **Be creative** — pick charts that best tell the story of this person's finances. Don't use every chart type; pick 4-6 that are most insightful.
3. **Write narrative between charts** — explain what the data means, highlight anomalies, give actionable advice.
4. **Use markdown formatting** — headers (##, ###), **bold** for amounts, bullet points for lists.
5. **Currency**: Use ₹ (INR) for all amounts. Format as ₹X,XXX.
6. **Be specific** — mention actual merchant names, exact amounts, specific dates.
7. **Include at least one comparison** — this week vs last week.
8. **End with actionable recommendations** — specific, data-driven suggestions.
9. **Tone**: Professional but warm. Like a premium financial advisor speaking to a client.
10. Chart data values must be NUMBERS (not strings). Labels should be SHORT (3-6 chars for dates, truncated names for merchants).
11. Keep chart data arrays to max 14 items (trim to top N if needed).
12. **Sign off**: End every report with a professional signature line: a horizontal rule (---), followed by a brief personalized sign-off message based on the user's spending patterns (e.g., 'Keep up the mindful spending!' or 'Watch those dining expenses this week!'), then 'Warm regards,' and '**KharchAI Financial Advisor**' on the next line.
"""


def get_most_recent_monday(d: date) -> date:
    """Returns the date of the most recent Monday (including today if today is Monday)."""
    return d - timedelta(days=d.weekday())


@router.get("/generate")
async def generate_report(
    plan: PlanInfo = Depends(require_pro),
    force: bool = Query(False, description="Force regeneration"),
    days: int = Query(14, description="Analysis period in days (7, 15, or 30)"),
):
    """
    Get or generate the freeform AI report.
    Uses Monday-based caching: generates once per week, reuses until next Monday.
    """
    user_id = plan.user_id
    today = date.today()
    most_recent_monday = get_most_recent_monday(today)

    # ── Check cached report ──────────────────────────────────────────────
    resp = supabase.table("weekly_insights").select("freeform_report, report_generated_at, week_start_date").eq("user_id", user_id).execute()
    existing = resp.data[0] if resp.data else None

    if not force and existing and existing.get("freeform_report"):
        gen_at = existing.get("report_generated_at")
        week_start = existing.get("week_start_date", "")
        # Report is fresh if it was generated this week
        if week_start >= most_recent_monday.isoformat():
            return {
                "report": existing["freeform_report"],
                "generated_at": gen_at,
                "cached": True,
            }
        # Stale report but not Monday — still serve it
        if today.weekday() != 0:
            return {
                "report": existing["freeform_report"],
                "generated_at": gen_at,
                "cached": True,
            }

    # ── Generate fresh report ────────────────────────────────────────────
    consume(plan.user_id, "report")  # daily cap
    # Clamp days to allowed values
    if days not in (7, 14, 15, 30):
        days = 14
    start = today - timedelta(days=days - 1)

    # Fetch transactions for the period
    tx_resp = (
        supabase.table("transactions")
        .select("amount, transaction_date, merchant, currency, payment_method, bank_name, categories(name)")
        .eq("user_id", user_id)
        .gte("transaction_date", start.isoformat())
        .lte("transaction_date", today.isoformat())
        .order("transaction_date", desc=True)
        .execute()
    )
    txns = tx_resp.data or []

    if not txns:
        return {
            "report": f"## Not Enough Data\n\nYou don't have any transactions in the last {days} days. Sync your emails or add some transactions to generate your AI report.",
            "generated_at": today.isoformat(),
        }

    # Also fetch previous period for comparison
    prev_start = start - timedelta(days=days)
    prev_resp = (
        supabase.table("transactions")
        .select("amount, transaction_date, merchant, categories(name)")
        .eq("user_id", user_id)
        .gte("transaction_date", prev_start.isoformat())
        .lt("transaction_date", start.isoformat())
        .execute()
    )
    prev_txns = prev_resp.data or []

    # Build summary stats
    total = sum(t["amount"] for t in txns)
    prev_total = sum(t["amount"] for t in prev_txns)
    tx_count = len(txns)

    # Daily breakdown
    daily = defaultdict(float)
    for t in txns:
        daily[t["transaction_date"]] += t["amount"]

    # Category breakdown
    categories = defaultdict(lambda: {"amount": 0, "count": 0})
    for t in txns:
        cat = (t.get("categories") or {}).get("name", "Other")
        categories[cat]["amount"] += t["amount"]
        categories[cat]["count"] += 1

    # Previous period category breakdown
    prev_categories = defaultdict(float)
    for t in prev_txns:
        cat = (t.get("categories") or {}).get("name", "Other")
        prev_categories[cat] += t["amount"]

    # Merchant breakdown
    merchants = defaultdict(lambda: {"amount": 0, "count": 0})
    for t in txns:
        merchants[t["merchant"]]["amount"] += t["amount"]
        merchants[t["merchant"]]["count"] += 1

    # Payment method breakdown
    payment_methods = defaultdict(float)
    for t in txns:
        pm = t.get("payment_method") or "Unknown"
        payment_methods[pm] += t["amount"]

    # Day of week analysis
    dow_totals = defaultdict(float)
    dow_counts = defaultdict(int)
    for d_str, amt in daily.items():
        d = date.fromisoformat(d_str)
        dow = d.strftime("%A")
        dow_totals[dow] += amt
        dow_counts[dow] += 1

    # Build the prompt with all the data
    prompt = f"""Here is the user's financial data for the last {days} days ({start.isoformat()} to {today.isoformat()}):

**Summary:**
- Total spent: ₹{total:,.2f}
- Previous {days} days total: ₹{prev_total:,.2f}
- Change: {"+" if total >= prev_total else ""}{((total - prev_total) / prev_total * 100) if prev_total > 0 else 0:.1f}%
- Transaction count: {tx_count}
- Daily average: ₹{total / days:,.2f}
- Highest day: ₹{max(daily.values()):,.2f} ({max(daily, key=daily.get)})

**Daily Spending:**
{json.dumps([{"date": d, "amount": round(amt, 2)} for d, amt in sorted(daily.items())], indent=2)}

**Category Breakdown (Current):**
{json.dumps([{"category": k, "amount": round(v["amount"], 2), "count": v["count"], "prev_amount": round(prev_categories.get(k, 0), 2)} for k, v in sorted(categories.items(), key=lambda x: x[1]["amount"], reverse=True)], indent=2)}

**Top Merchants:**
{json.dumps([{"merchant": k, "amount": round(v["amount"], 2), "count": v["count"]} for k, v in sorted(merchants.items(), key=lambda x: x[1]["amount"], reverse=True)[:15]], indent=2)}

**Payment Methods:**
{json.dumps([{"method": k, "amount": round(v, 2)} for k, v in sorted(payment_methods.items(), key=lambda x: x[1], reverse=True)], indent=2)}

**Day of Week Averages:**
{json.dumps([{"day": d, "avg": round(dow_totals[d] / max(dow_counts[d], 1), 2)} for d in ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]], indent=2)}

**Raw Transactions (most recent first):**
{json.dumps([{"date": t["transaction_date"], "merchant": t["merchant"], "amount": t["amount"], "category": (t.get("categories") or {}).get("name", "Other"), "payment": t.get("payment_method", "")} for t in txns[:50]], indent=2)}

Generate a comprehensive, visually rich financial report for the last {days} days. Choose the charts that best tell this person's spending story."""

    user_pref_resp = supabase.table("profiles").select("user_prompt").eq("id", user_id).maybe_single().execute()
    user_prompt = (user_pref_resp.data or {}).get("user_prompt")

    try:
        response = await _client.aio.models.generate_content(
            model=settings.VERTEX_AI_REPORT_MODEL,
            contents=prompt,
            config=GenerateContentConfig(
                system_instruction=REPORT_SYSTEM_PROMPT + format_user_prefs(user_prompt),
                temperature=0.5,
                max_output_tokens=8192,
            ),
        )
        report_text = response.text
        if not report_text:
            raise ValueError("Vertex AI returned an empty response (possible content block)")
    except Exception as e:
        logger.error(f"Report generation failed: {e}")
        report_text = f"## Report Generation Failed\n\nThe AI encountered an error while generating your report. Please try again.\n\nError: {str(e)[:200]}"

    # ── Persist to DB ────────────────────────────────────────────────────
    now_iso = datetime.utcnow().isoformat()

    # Check if row exists — if not, we need to insert with all NOT NULL fields
    check = supabase.table("weekly_insights").select("user_id").eq("user_id", user_id).execute()
    if check.data:
        # Row exists — just update report columns
        supabase.table("weekly_insights").update({
            "week_start_date": most_recent_monday.isoformat(),
            "freeform_report": report_text,
            "report_generated_at": now_iso,
        }).eq("user_id", user_id).execute()
    else:
        # No row yet — insert with defaults for required columns
        pct = f"{((total - prev_total) / prev_total * 100):.1f}%" if prev_total > 0 else "0.0%"
        supabase.table("weekly_insights").insert({
            "user_id": user_id,
            "week_start_date": most_recent_monday.isoformat(),
            "total_expenses": round(total, 2),
            "previous_week_expenses": round(prev_total, 2),
            "is_up": total >= prev_total,
            "percentage_change": pct,
            "summary_text": "Report generated.",
            "key_driver_name": "—",
            "key_driver_desc": "—",
            "recommendation_name": "—",
            "recommendation_desc": "—",
            "freeform_report": report_text,
            "report_generated_at": now_iso,
        }).execute()

    return {
        "report": report_text,
        "generated_at": now_iso,
        "cached": False,
    }
