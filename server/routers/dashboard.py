import json
import logging

from fastapi import APIRouter, Depends, Query
from collections import defaultdict, Counter
from datetime import date, timedelta

from core.database import supabase
from core.schemas import (
    DashboardOut, SpendingPoint, TrendPoint, DistributionItem,
    ProjectionPoint, StoredProjectionsOut, TransactionPoint,
)
from core.plans import PlanInfo, require_plus, require_pro

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

# Vibrant fallback palette when categories have no color set
FALLBACK_COLORS = [
    "#0ed89f", "#6366f1", "#f43f5e", "#f59e0b", "#3b82f6",
    "#ec4899", "#14b8a6", "#8b5cf6", "#ef4444", "#10b981",
    "#f97316", "#06b6d4", "#a855f7", "#84cc16", "#e11d48",
]


@router.get("", response_model=DashboardOut)
async def get_dashboard(
    days: int = Query(default=30, ge=7, le=90),
    plan: PlanInfo = Depends(require_plus),
):
    user_id = plan.user_id
    # Fetch all transactions for this user (with category info)
    response = (
        supabase.table("transactions")
        .select("*, categories(name, color)")
        .eq("user_id", user_id)
        .execute()
    )
    txns = response.data or []

    today = date.today()
    start_date = (today - timedelta(days=days - 1)).isoformat()
    prev_start = (today - timedelta(days=days * 2 - 1)).isoformat()
    today_str = today.isoformat()

    # Filter to selected period and previous equivalent period
    period_txns = [t for t in txns if start_date <= t["transaction_date"] <= today_str]
    prev_txns = [t for t in txns if prev_start <= t["transaction_date"] < start_date]

    # --- Primary currency ---
    currency_counts = Counter(t.get("currency", "INR") for t in txns)
    primary_currency = currency_counts.most_common(1)[0][0] if currency_counts else "INR"

    # --- Total expenses for the period ---
    total_expenses = sum(t["amount"] for t in period_txns)

    # --- Expense trend: compare selected period vs previous equivalent ---
    # Null when: no previous data, too few previous transactions (< 3), or
    # previous total is negligible (< 5% of current) — avoids misleading 1000%+ swings
    prev_total = sum(t["amount"] for t in prev_txns)
    if not prev_txns or len(prev_txns) < 3:
        expense_trend = None  # Not enough previous data for a meaningful comparison
    elif prev_total == 0:
        expense_trend = None
    else:
        trend = round(((total_expenses - prev_total) / prev_total) * 100, 1)
        # If the swing is absurdly large, it's not useful — suppress it
        expense_trend = trend if abs(trend) <= 500 else None

    # --- Daily spending sums ---
    daily_sums: dict[str, float] = defaultdict(float)
    for t in period_txns:
        daily_sums[t["transaction_date"]] += t["amount"]

    # --- Spending data (for projection chart) ---
    spending_data: list[SpendingPoint] = []
    for i in range(days - 1, -1, -1):
        d = today - timedelta(days=i)
        d_str = d.isoformat()
        label = d.strftime("%a") if days <= 7 else d.strftime("%b %d")
        spending_data.append(
            SpendingPoint(label=label, actual=round(daily_sums.get(d_str, 0.0), 2))
        )

    # --- Daily trend (for trend line chart) ---
    daily_trend: list[TrendPoint] = []
    for i in range(days - 1, -1, -1):
        d = today - timedelta(days=i)
        d_str = d.isoformat()
        label = d.strftime("%a") if days <= 7 else d.strftime("%b %d")
        daily_trend.append(
            TrendPoint(label=label, amount=round(daily_sums.get(d_str, 0.0), 2))
        )

    # --- Expense distribution by category (for the period) ---
    cat_totals: dict[str, dict] = {}
    color_index = 0
    for t in period_txns:
        cat_info = t.get("categories") or {}
        cat_name = cat_info.get("name", "Other")
        cat_color = cat_info.get("color") or ""
        if cat_name not in cat_totals:
            # Use DB color if set, otherwise pick from fallback palette
            if not cat_color or cat_color in ("#888888", ""):
                cat_color = FALLBACK_COLORS[color_index % len(FALLBACK_COLORS)]
                color_index += 1
            cat_totals[cat_name] = {"total": 0.0, "color": cat_color}
        cat_totals[cat_name]["total"] += t["amount"]

    distribution = sorted(
        [
            DistributionItem(name=name, value=round(data["total"], 2), color=data["color"])
            for name, data in cat_totals.items()
        ],
        key=lambda x: x.value,
        reverse=True,
    )

    # --- Individual transaction points (for scatter/outlier chart) ---
    transaction_points = [
        TransactionPoint(
            merchant=t["merchant"],
            amount=round(abs(t["amount"]), 2),
            date=t["transaction_date"],
            category=(t.get("categories") or {}).get("name", "Other"),
        )
        for t in period_txns
    ]

    return DashboardOut(
        total_expenses=round(total_expenses, 2),
        expense_trend=expense_trend,
        primary_currency=primary_currency,
        spending_data=spending_data,
        daily_trend=daily_trend,
        distribution=distribution,
        transaction_points=transaction_points,
    )


@router.get("/projections", response_model=StoredProjectionsOut)
async def get_stored_projections(plan: PlanInfo = Depends(require_pro)):
    """
    Pull pre-computed projections from the weekly_insights table.
    These are generated alongside the weekly AI insight.
    """
    user_id = plan.user_id
    result = (
        supabase.table("weekly_insights")
        .select("projections_7d, projections_15d, projections_30d, updated_at")
        .eq("user_id", user_id)
        .execute()
    )

    if not result.data or not result.data[0].get("projections_7d"):
        return StoredProjectionsOut()

    row = result.data[0]

    def parse_projections(data) -> list[ProjectionPoint]:
        if not data:
            return []
        if isinstance(data, str):
            data = json.loads(data)
        return [ProjectionPoint(label=p["label"], projected=p["projected"]) for p in data]

    return StoredProjectionsOut(
        projections_7d=parse_projections(row.get("projections_7d")),
        projections_15d=parse_projections(row.get("projections_15d")),
        projections_30d=parse_projections(row.get("projections_30d")),
        generated_at=row.get("updated_at"),
    )
