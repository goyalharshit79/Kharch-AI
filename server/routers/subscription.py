"""
Subscription management: create Razorpay subscriptions, handle webhooks,
manage plan changes and cancellations.
"""

import hashlib
import hmac
import json
import logging
from datetime import datetime, timezone

import razorpay
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel

import settings
from core.auth import get_current_user, get_current_user_claims
from core.database import supabase

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/subscription", tags=["subscription"])
ADMIN_EMAILS = {"goyalharshit79@gmail.com"}
ADMIN_USER_IDS = {"33be8727-8df2-43ec-957d-f36c293f551a"}

# Initialize Razorpay client (lazy — will fail at call time if keys missing)
_rzp = None


def _get_rzp():
    global _rzp
    if _rzp is None:
        if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
            raise HTTPException(
                status_code=status.HTTP_501_NOT_IMPLEMENTED,
                detail="Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
            )
        _rzp = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
    return _rzp


# ── Plan config ──────────────────────────────────────────────────────────────

PLAN_CONFIG = {
    "plus": {
        "monthly": {"amount": 30000, "label": "Plus Monthly"},   # paise
        "yearly": {"amount": 300000, "label": "Plus Yearly"},
    },
    "pro": {
        "monthly": {"amount": 50000, "label": "Pro Monthly"},
        "yearly": {"amount": 500000, "label": "Pro Yearly"},
    },
}


# ── Pydantic models ─────────────────────────────────────────────────────────

class CreateSubscriptionRequest(BaseModel):
    plan: str  # 'plus' or 'pro'
    billing_cycle: str  # 'monthly' or 'yearly'


class CreateSubscriptionResponse(BaseModel):
    subscription_id: str
    razorpay_key: str


class SubscriptionStatusOut(BaseModel):
    plan: str | None = None
    billing_cycle: str | None = None
    status: str | None = None
    is_trial: bool = False
    trial_ends_at: str | None = None
    trial_days_left: int | None = None
    current_period_end: str | None = None
    razorpay_subscription_id: str | None = None
    total_tracked_expenses: float = 0.0
    total_transactions: int = 0
    categorized_transactions: int = 0


class ChangePlanRequest(BaseModel):
    new_plan: str  # 'plus' or 'pro'
    billing_cycle: str  # 'monthly' or 'yearly'


class VerifyPaymentRequest(BaseModel):
    razorpay_payment_id: str
    razorpay_subscription_id: str
    razorpay_signature: str


# ── Helpers ──────────────────────────────────────────────────────────────────

def _get_razorpay_plan_id(plan: str, billing_cycle: str) -> str:
    """Look up the Razorpay plan ID from env vars."""
    key = f"{plan}_{billing_cycle}"
    plan_id = settings.RAZORPAY_PLAN_IDS.get(key, "")
    if not plan_id:
        raise HTTPException(
            status_code=400,
            detail=f"Razorpay plan ID not configured for {plan}/{billing_cycle}.",
        )
    return plan_id


def _parse_ts(ts) -> datetime | None:
    """Parse a Unix timestamp (seconds) to datetime."""
    if ts is None:
        return None
    try:
        return datetime.fromtimestamp(int(ts), tz=timezone.utc)
    except (ValueError, TypeError):
        return None


def _get_usage_stats(user_id: str) -> tuple[float, int, int]:
    try:
        tx_resp = (
            supabase.table("transactions")
            .select("amount, category_id")
            .eq("user_id", user_id)
            .execute()
        )
        rows = tx_resp.data or []
        return (
            float(sum((r.get("amount") or 0) for r in rows)),
            len(rows),
            sum(1 for r in rows if r.get("category_id") is not None),
        )
    except Exception as e:
        logger.warning(f"Could not query usage stats for user {user_id}: {e}")
        return 0.0, 0, 0


def _get_profile_for_status(user_id: str) -> dict:
    selects = [
        "tier, trial_started_at, trial_ends_at, role, email, plan_billing, plan_renews",
        "tier, trial_started_at, trial_ends_at, role, email",
        "tier, trial_started_at, trial_ends_at",
        "tier",
    ]
    for select in selects:
        try:
            resp = (
                supabase.table("profiles")
                .select(select)
                .eq("id", user_id)
                .maybe_single()
                .execute()
            )
            return resp.data or {}
        except Exception as e:
            logger.warning(f"Profile status query failed with select '{select}': {e}")
    return {}


# ── Endpoints ────────────────────────────────────────────────────────────────

@router.get("/status", response_model=SubscriptionStatusOut)
async def get_subscription_status(claims: dict = Depends(get_current_user_claims)):
    """Get current subscription status including trial info."""
    user_id = claims["sub"]
    user_meta = claims.get("user_metadata") or {}
    claim_email = (claims.get("email") or user_meta.get("email") or "").lower()
    now = datetime.now(timezone.utc)
    tx_total, tx_count, categorized_count = _get_usage_stats(user_id)

    if user_id in ADMIN_USER_IDS or claim_email in ADMIN_EMAILS:
        return SubscriptionStatusOut(
            plan="pro",
            billing_cycle="monthly",
            status="active",
            is_trial=False,
            total_tracked_expenses=tx_total,
            total_transactions=tx_count,
            categorized_transactions=categorized_count,
        )

    profile = _get_profile_for_status(user_id)

    # Parse trial
    trial_ends_at = None
    raw_trial = profile.get("trial_ends_at")
    if raw_trial and isinstance(raw_trial, str):
        try:
            trial_ends_at = datetime.fromisoformat(raw_trial.replace("Z", "+00:00"))
        except ValueError:
            pass

    is_trial = (
        profile.get("tier") == "trial"
        and trial_ends_at is not None
        and trial_ends_at > now
    )

    trial_days_left = None
    if is_trial and trial_ends_at:
        delta = trial_ends_at - now
        trial_days_left = max(0, delta.days + (1 if delta.seconds > 0 else 0))

    is_admin = (
        (profile.get("role") == "admin")
        or ((profile.get("email") or "").lower() in ADMIN_EMAILS)
    )

    if is_admin:
        return SubscriptionStatusOut(
            plan="pro",
            billing_cycle=profile.get("plan_billing") or "monthly",
            status="active",
            is_trial=False,
            trial_ends_at=raw_trial,
            trial_days_left=None,
            current_period_end=profile.get("plan_renews"),
            total_tracked_expenses=tx_total,
            total_transactions=tx_count,
            categorized_transactions=categorized_count,
        )

    # Fetch active subscription (table may not exist yet if migration hasn't run)
    sub = None
    try:
        sub_resp = (
            supabase.table("subscriptions")
            .select("*")
            .eq("user_id", user_id)
            .in_("status", ["created", "active", "cancelled", "past_due"])
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        sub = sub_resp.data[0] if sub_resp.data else None
    except Exception as e:
        logger.warning(f"Could not query subscriptions table (migration pending?): {e}")

    if sub:
        return SubscriptionStatusOut(
            plan=sub["plan"],
            billing_cycle=sub["billing_cycle"],
            status=sub["status"],
            is_trial=is_trial,
            trial_ends_at=raw_trial,
            trial_days_left=trial_days_left,
            current_period_end=sub.get("current_period_end"),
            razorpay_subscription_id=sub.get("razorpay_subscription_id"),
            total_tracked_expenses=tx_total,
            total_transactions=tx_count,
            categorized_transactions=categorized_count,
        )

    return SubscriptionStatusOut(
        plan=profile.get("tier") if profile.get("tier") not in ("trial", None) else None,
        is_trial=is_trial,
        trial_ends_at=raw_trial,
        trial_days_left=trial_days_left,
        total_tracked_expenses=tx_total,
        total_transactions=tx_count,
        categorized_transactions=categorized_count,
    )


@router.post("/create", response_model=CreateSubscriptionResponse)
async def create_subscription(
    body: CreateSubscriptionRequest,
    user_id: str = Depends(get_current_user),
):
    """Create a Razorpay subscription for the user."""
    rzp = _get_rzp()

    # Validate plan + billing_cycle
    if body.plan not in ("plus", "pro"):
        raise HTTPException(status_code=400, detail="Invalid plan. Must be 'plus' or 'pro'.")
    if body.billing_cycle not in ("monthly", "yearly"):
        raise HTTPException(status_code=400, detail="Invalid billing cycle. Must be 'monthly' or 'yearly'.")

    # Clean up stale "created" subscriptions (user opened checkout but never paid)
    stale = (
        supabase.table("subscriptions")
        .select("id, status")
        .eq("user_id", user_id)
        .eq("status", "created")
        .execute()
    )
    if stale.data:
        for s in stale.data:
            supabase.table("subscriptions").delete().eq("id", s["id"]).execute()
        logger.info(f"Cleaned up {len(stale.data)} stale 'created' subscription(s) for user {user_id}")

    # Check for existing active subscription
    existing = (
        supabase.table("subscriptions")
        .select("id, status")
        .eq("user_id", user_id)
        .in_("status", ["active", "past_due"])
        .execute()
    )
    if existing.data:
        raise HTTPException(
            status_code=409,
            detail="You already have an active subscription. Cancel it first or use the change-plan endpoint.",
        )

    plan_id = _get_razorpay_plan_id(body.plan, body.billing_cycle)

    # Get user email for Razorpay customer
    profile_resp = (
        supabase.table("profiles")
        .select("email, full_name")
        .eq("id", user_id)
        .maybe_single()
        .execute()
    )
    profile = profile_resp.data or {}

    # Create Razorpay subscription
    try:
        rzp_sub = rzp.subscription.create({
            "plan_id": plan_id,
            "total_count": 120 if body.billing_cycle == "monthly" else 10,  # max billing cycles
            "customer_notify": 1,
            "notes": {
                "user_id": user_id,
                "plan": body.plan,
                "billing_cycle": body.billing_cycle,
            },
        })
    except Exception as e:
        logger.error(f"Razorpay subscription creation failed: {e}")
        raise HTTPException(status_code=502, detail="Failed to create subscription with payment provider.")

    razorpay_sub_id = rzp_sub["id"]
    now = datetime.now(timezone.utc)

    # Insert subscription record
    supabase.table("subscriptions").insert({
        "user_id": user_id,
        "plan": body.plan,
        "billing_cycle": body.billing_cycle,
        "status": "created",
        "razorpay_subscription_id": razorpay_sub_id,
        "current_period_start": now.isoformat(),
        "current_period_end": now.isoformat(),  # will be updated by webhook
    }).execute()

    return CreateSubscriptionResponse(
        subscription_id=razorpay_sub_id,
        razorpay_key=settings.RAZORPAY_KEY_ID,
    )


@router.post("/verify")
async def verify_payment(
    body: VerifyPaymentRequest,
    user_id: str = Depends(get_current_user),
):
    """
    Verify a Razorpay payment after checkout completes and immediately activate
    the subscription. Called by the frontend right after the Razorpay handler
    fires, so activation works even when webhooks are delayed or misconfigured.
    """
    # Verify Razorpay signature: HMAC-SHA256(payment_id + "|" + subscription_id)
    expected = hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode(),
        f"{body.razorpay_payment_id}|{body.razorpay_subscription_id}".encode(),
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(expected, body.razorpay_signature):
        raise HTTPException(status_code=400, detail="Invalid payment signature")

    # Look up the subscription record
    sub_resp = (
        supabase.table("subscriptions")
        .select("*")
        .eq("razorpay_subscription_id", body.razorpay_subscription_id)
        .eq("user_id", user_id)
        .maybe_single()
        .execute()
    )
    sub = sub_resp.data
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found")

    now_iso = datetime.now(timezone.utc).isoformat()

    # Activate the subscription if not already active
    if sub["status"] not in ("active",):
        supabase.table("subscriptions").update({
            "status": "active",
            "updated_at": now_iso,
        }).eq("id", sub["id"]).execute()

    # Always update the profile tier (handles the case where webhook failed)
    supabase.table("profiles").update({
        "tier": sub["plan"],
        "plan_billing": sub["billing_cycle"],
    }).eq("id", user_id).execute()

    # Log this verification as a payment event (idempotent)
    dup_check = (
        supabase.table("payment_events")
        .select("id")
        .eq("razorpay_payment_id", body.razorpay_payment_id)
        .execute()
    )
    if not dup_check.data:
        supabase.table("payment_events").insert({
            "user_id": user_id,
            "subscription_id": sub["id"],
            "razorpay_payment_id": body.razorpay_payment_id,
            "razorpay_event_type": "payment.verified",
            "payload": {
                "razorpay_payment_id": body.razorpay_payment_id,
                "razorpay_subscription_id": body.razorpay_subscription_id,
            },
        }).execute()

    return {"status": "active", "plan": sub["plan"], "billing_cycle": sub["billing_cycle"]}


@router.post("/change-plan", response_model=CreateSubscriptionResponse)
async def change_plan(
    body: ChangePlanRequest,
    user_id: str = Depends(get_current_user),
):
    """
    Switch between Plus and Pro (or between billing cycles).

    Razorpay doesn't reliably support in-place plan_id changes on active
    subscriptions, so we cancel the old one immediately and create a fresh
    subscription for the new plan.  The frontend opens Razorpay checkout
    for the new subscription just like a first-time purchase.
    """
    rzp = _get_rzp()

    if body.new_plan not in ("plus", "pro"):
        raise HTTPException(status_code=400, detail="Invalid plan.")
    if body.billing_cycle not in ("monthly", "yearly"):
        raise HTTPException(status_code=400, detail="Invalid billing cycle.")

    # Get current active subscription
    sub_resp = (
        supabase.table("subscriptions")
        .select("*")
        .eq("user_id", user_id)
        .in_("status", ["active"])
        .limit(1)
        .execute()
    )
    if not sub_resp.data:
        raise HTTPException(status_code=404, detail="No active subscription to change.")

    sub = sub_resp.data[0]

    # 1. Cancel the old Razorpay subscription immediately
    try:
        rzp.subscription.cancel(sub["razorpay_subscription_id"])
    except Exception as e:
        logger.warning(f"Old subscription cancel failed (may already be inactive): {e}")

    now_iso = datetime.now(timezone.utc).isoformat()
    supabase.table("subscriptions").update({
        "status": "expired",
        "cancelled_at": now_iso,
        "updated_at": now_iso,
    }).eq("id", sub["id"]).execute()

    # 2. Create new Razorpay subscription for the requested plan
    new_plan_id = _get_razorpay_plan_id(body.new_plan, body.billing_cycle)

    try:
        rzp_sub = rzp.subscription.create({
            "plan_id": new_plan_id,
            "total_count": 120 if body.billing_cycle == "monthly" else 10,
            "customer_notify": 1,
            "notes": {
                "user_id": user_id,
                "plan": body.new_plan,
                "billing_cycle": body.billing_cycle,
            },
        })
    except Exception as e:
        logger.error(f"Razorpay new subscription creation failed during plan change: {e}")
        raise HTTPException(status_code=502, detail="Failed to create new subscription with payment provider.")

    razorpay_sub_id = rzp_sub["id"]

    supabase.table("subscriptions").insert({
        "user_id": user_id,
        "plan": body.new_plan,
        "billing_cycle": body.billing_cycle,
        "status": "created",
        "razorpay_subscription_id": razorpay_sub_id,
        "current_period_start": now_iso,
        "current_period_end": now_iso,
    }).execute()

    return CreateSubscriptionResponse(
        subscription_id=razorpay_sub_id,
        razorpay_key=settings.RAZORPAY_KEY_ID,
    )


@router.post("/cancel")
async def cancel_subscription(user_id: str = Depends(get_current_user)):
    """Cancel subscription at end of current billing period."""
    rzp = _get_rzp()

    sub_resp = (
        supabase.table("subscriptions")
        .select("*")
        .eq("user_id", user_id)
        .in_("status", ["active"])
        .limit(1)
        .execute()
    )
    if not sub_resp.data:
        raise HTTPException(status_code=404, detail="No active subscription to cancel.")

    sub = sub_resp.data[0]

    try:
        rzp.subscription.cancel(sub["razorpay_subscription_id"], {"cancel_at_cycle_end": True})
    except Exception as e:
        logger.error(f"Razorpay cancellation failed: {e}")
        raise HTTPException(status_code=502, detail="Failed to cancel subscription with payment provider.")

    now_iso = datetime.now(timezone.utc).isoformat()
    supabase.table("subscriptions").update({
        "status": "cancelled",
        "cancelled_at": now_iso,
        "updated_at": now_iso,
    }).eq("id", sub["id"]).execute()

    return {
        "status": "cancelled",
        "access_until": sub.get("current_period_end"),
        "message": "Your subscription has been cancelled. You'll retain access until the end of your current billing period.",
    }


# ── Razorpay Webhook ────────────────────────────────────────────────────────

@router.post("/webhook")
async def razorpay_webhook(request: Request):
    """
    Razorpay webhook handler. No auth — verified via HMAC-SHA256 signature.
    """
    body = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")

    # Verify signature
    if not settings.RAZORPAY_WEBHOOK_SECRET:
        logger.error("RAZORPAY_WEBHOOK_SECRET not configured")
        raise HTTPException(status_code=500, detail="Webhook secret not configured")

    expected = hmac.new(
        settings.RAZORPAY_WEBHOOK_SECRET.encode(),
        body,
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(expected, signature):
        logger.warning("Invalid webhook signature")
        raise HTTPException(status_code=400, detail="Invalid webhook signature")

    payload = json.loads(body)
    event_type = payload.get("event", "")
    entity = payload.get("payload", {}).get("subscription", {}).get("entity", {})
    razorpay_sub_id = entity.get("id")

    if not razorpay_sub_id:
        logger.warning(f"Webhook {event_type} has no subscription ID")
        return {"status": "ignored"}

    logger.info(f"Razorpay webhook: {event_type} for sub {razorpay_sub_id}")

    # Look up our subscription record
    sub_resp = (
        supabase.table("subscriptions")
        .select("*")
        .eq("razorpay_subscription_id", razorpay_sub_id)
        .maybe_single()
        .execute()
    )
    sub = sub_resp.data

    if not sub:
        logger.warning(f"Subscription {razorpay_sub_id} not found in DB")
        return {"status": "not_found"}

    user_id = sub["user_id"]

    # Idempotency: check if we've already processed this event
    payment_entity = payload.get("payload", {}).get("payment", {}).get("entity", {})
    razorpay_payment_id = payment_entity.get("id")

    if razorpay_payment_id:
        dup_check = (
            supabase.table("payment_events")
            .select("id")
            .eq("razorpay_payment_id", razorpay_payment_id)
            .execute()
        )
        if dup_check.data:
            logger.info(f"Duplicate webhook for payment {razorpay_payment_id}, skipping")
            return {"status": "duplicate"}

    # Log the event
    supabase.table("payment_events").insert({
        "user_id": user_id,
        "subscription_id": sub["id"],
        "razorpay_payment_id": razorpay_payment_id,
        "razorpay_event_type": event_type,
        "amount_paise": payment_entity.get("amount"),
        "payload": payload,
    }).execute()

    now_iso = datetime.now(timezone.utc).isoformat()

    # ── Handle event types ───────────────────────────────────────────────

    if event_type == "subscription.activated":
        period_start = _parse_ts(entity.get("current_start"))
        period_end = _parse_ts(entity.get("current_end"))

        supabase.table("subscriptions").update({
            "status": "active",
            "razorpay_customer_id": entity.get("customer_id"),
            "current_period_start": period_start.isoformat() if period_start else now_iso,
            "current_period_end": period_end.isoformat() if period_end else now_iso,
            "updated_at": now_iso,
        }).eq("id", sub["id"]).execute()

        # Update profile
        billing_label = sub["billing_cycle"]
        period_end_str = period_end.isoformat() if period_end else None
        supabase.table("profiles").update({
            "tier": sub["plan"],
            "plan_billing": billing_label,
            "plan_renews": period_end_str,
        }).eq("id", user_id).execute()

    elif event_type == "subscription.charged":
        period_start = _parse_ts(entity.get("current_start"))
        period_end = _parse_ts(entity.get("current_end"))

        # Also activate the subscription here — charged can fire before or
        # without a corresponding activated event in some payment flows.
        update_data = {"updated_at": now_iso, "status": "active"}
        if period_start:
            update_data["current_period_start"] = period_start.isoformat()
        if period_end:
            update_data["current_period_end"] = period_end.isoformat()

        supabase.table("subscriptions").update(update_data).eq("id", sub["id"]).execute()

        # Update profile tier and renewal date
        profile_update = {
            "tier": sub["plan"],
            "plan_billing": sub["billing_cycle"],
        }
        if period_end:
            profile_update["plan_renews"] = period_end.isoformat()
        supabase.table("profiles").update(profile_update).eq("id", user_id).execute()

    elif event_type in ("subscription.cancelled", "subscription.completed"):
        # User cancelled — check if period_end is in the future
        period_end = _parse_ts(entity.get("current_end")) or _parse_ts(entity.get("ended_at"))
        now = datetime.now(timezone.utc)

        sub_update = {"updated_at": now_iso}
        if event_type == "subscription.cancelled":
            sub_update["status"] = "cancelled"
            sub_update["cancelled_at"] = now_iso
        else:
            sub_update["status"] = "expired"

        if period_end:
            sub_update["current_period_end"] = period_end.isoformat()

        supabase.table("subscriptions").update(sub_update).eq("id", sub["id"]).execute()

        # If period has already ended, lock the user out
        if not period_end or period_end <= now:
            supabase.table("profiles").update({
                "tier": None,
                "plan_billing": None,
                "plan_renews": None,
            }).eq("id", user_id).execute()

    elif event_type == "subscription.halted":
        # Payment failed after all retries
        supabase.table("subscriptions").update({
            "status": "expired",
            "updated_at": now_iso,
        }).eq("id", sub["id"]).execute()

        supabase.table("profiles").update({
            "tier": None,
            "plan_billing": None,
            "plan_renews": None,
        }).eq("id", user_id).execute()

    elif event_type == "subscription.pending":
        supabase.table("subscriptions").update({
            "status": "past_due",
            "updated_at": now_iso,
        }).eq("id", sub["id"]).execute()

    return {"status": "ok"}
