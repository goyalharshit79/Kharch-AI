from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import Optional

from core.database import supabase
from core.schemas import TransactionCreate, TransactionOut, TransactionUpdate
from core.plans import PlanInfo, require_plus

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


def _row_to_out(row: dict, category_name: Optional[str] = None) -> TransactionOut:
    """Convert a Supabase row dict to TransactionOut."""
    cat_name = category_name
    # If the row includes a nested categories object (from select with join)
    if "categories" in row and row["categories"]:
        cat_name = row["categories"].get("name")

    txn_date = row.get("transaction_date", "")
    return TransactionOut(
        id=row["id"],
        merchant=row["merchant"],
        category_id=row["category_id"],
        category_name=cat_name,
        amount=row["amount"],
        transaction_date=txn_date,
        currency=row.get("currency", "USD"),
        description=row.get("description"),
        source=row.get("source"),
        tags=row.get("tags"),
        payment_method=row.get("payment_method"),
        bank_name=row.get("bank_name"),
        date=txn_date,  # backward compatibility
    )


@router.get("", response_model=list[TransactionOut])
async def list_transactions(
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    plan: PlanInfo = Depends(require_plus),
):
    user_id = plan.user_id
    query = (
        supabase.table("transactions")
        .select("*, categories(name)")
        .eq("user_id", user_id)
        .order("transaction_date", desc=True)
    )

    if search:
        query = query.ilike("merchant", f"%{search}%")

    response = query.execute()
    rows = response.data or []

    # Filter by category name client-side if requested
    # (Supabase doesn't easily filter on joined table columns in the same query)
    if category:
        cat_lower = category.lower()
        rows = [
            r for r in rows
            if r.get("categories") and r["categories"].get("name", "").lower() == cat_lower
        ]

    return [_row_to_out(r) for r in rows]


@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
async def create_transaction(
    body: TransactionCreate,
    plan: PlanInfo = Depends(require_plus),
):
    user_id = plan.user_id
    # Verify category exists
    cat_resp = supabase.table("categories").select("*").eq("id", body.category_id).single().execute()
    if not cat_resp.data:
        raise HTTPException(status_code=404, detail="Category not found")

    insert_data = {
        "user_id": user_id,
        "merchant": body.merchant,
        "category_id": body.category_id,
        "amount": body.amount,
        "transaction_date": body.transaction_date,
        "currency": body.currency,
        "description": body.description,
        "source": body.source,
        "tags": body.tags,
        "payment_method": body.payment_method,
        "bank_name": body.bank_name,
    }

    response = supabase.table("transactions").insert(insert_data).execute()

    if not response.data:
        raise HTTPException(status_code=500, detail="Failed to create transaction")

    row = response.data[0]
    return _row_to_out(row, category_name=cat_resp.data["name"])


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_transaction(
    transaction_id: int,
    plan: PlanInfo = Depends(require_plus),
):
    user_id = plan.user_id
    # Verify ownership
    check = (
        supabase.table("transactions")
        .select("id")
        .eq("id", transaction_id)
        .eq("user_id", user_id)
        .execute()
    )

    if not check.data:
        raise HTTPException(status_code=404, detail="Transaction not found")

    supabase.table("transactions").delete().eq("id", transaction_id).eq("user_id", user_id).execute()


@router.patch("/{transaction_id}", response_model=TransactionOut)
async def update_transaction(
    transaction_id: int,
    body: TransactionUpdate,
    plan: PlanInfo = Depends(require_plus),
):
    user_id = plan.user_id
    # Verify ownership
    check = (
        supabase.table("transactions")
        .select("id")
        .eq("id", transaction_id)
        .eq("user_id", user_id)
        .execute()
    )
    if not check.data:
        raise HTTPException(status_code=404, detail="Transaction not found")

    # Build update dict from only the provided fields
    update_data = body.model_dump(exclude_none=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")

    # If category is being changed, verify the new category exists
    if "category_id" in update_data:
        cat_resp = supabase.table("categories").select("id").eq("id", update_data["category_id"]).execute()
        if not cat_resp.data:
            raise HTTPException(status_code=404, detail="Category not found")

    response = (
        supabase.table("transactions")
        .update(update_data)
        .eq("id", transaction_id)
        .eq("user_id", user_id)
        .execute()
    )

    if not response.data:
        raise HTTPException(status_code=500, detail="Failed to update transaction")

    # Learn: future email transactions from this merchant get the chosen category without AI.
    if "category_id" in update_data:
        merchant = (response.data[0].get("merchant") or "").strip().lower()
        if merchant:
            try:
                supabase.table("merchant_category_rules").upsert(
                    {"user_id": user_id, "merchant": merchant, "category_id": update_data["category_id"]},
                    on_conflict="user_id,merchant",
                ).execute()
            except Exception:
                pass  # migration 016 not applied yet

    # Re-fetch with category join to return the full object
    full = (
        supabase.table("transactions")
        .select("*, categories(name)")
        .eq("id", transaction_id)
        .single()
        .execute()
    )
    return _row_to_out(full.data)
