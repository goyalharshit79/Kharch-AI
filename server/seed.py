"""
Seed script for ExecutiveEdge (Supabase edition).

Categories should already be seeded via the Supabase migration.
This script seeds sample transactions for a given user.

Usage:
  python seed.py <user_uuid>

If no user UUID is provided, it will list existing profiles.
"""
import sys
from core.database import supabase


TRANSACTIONS = [
    {"merchant": "Grand Hyatt Tokyo", "category": "Travel", "amount": 4200.00, "transaction_date": "2026-03-14", "currency": "USD"},
    {"merchant": "Apple Store", "category": "Shopping", "amount": 1299.00, "transaction_date": "2026-03-13", "currency": "USD"},
    {"merchant": "Uber", "category": "Transport", "amount": 38.50, "transaction_date": "2026-03-13", "currency": "USD"},
    {"merchant": "Nobu Restaurant", "category": "Dining", "amount": 620.00, "transaction_date": "2026-03-12", "currency": "USD"},
    {"merchant": "AWS", "category": "Software", "amount": 1840.00, "transaction_date": "2026-03-11", "currency": "USD"},
    {"merchant": "Singapore Airlines", "category": "Travel", "amount": 8400.00, "transaction_date": "2026-03-10", "currency": "USD"},
    {"merchant": "Netflix", "category": "Utilities", "amount": 22.99, "transaction_date": "2026-03-09", "currency": "USD"},
    {"merchant": "Eleven Madison Park", "category": "Dining", "amount": 480.00, "transaction_date": "2026-03-08", "currency": "USD"},
]


def seed(user_id: str):
    # Build category name -> id map
    cat_resp = supabase.table("categories").select("id, name").execute()
    if not cat_resp.data:
        print("ERROR: No categories found. Run the Supabase migration first.")
        sys.exit(1)

    cat_map = {c["name"]: c["id"] for c in cat_resp.data}
    print(f"Found {len(cat_map)} categories: {', '.join(cat_map.keys())}")

    # Check if user already has transactions
    existing = (
        supabase.table("transactions")
        .select("id")
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if existing.data:
        print(f"User {user_id} already has transactions. Skipping seed.")
        return

    # Insert sample transactions
    rows = []
    for txn in TRANSACTIONS:
        cat_id = cat_map.get(txn["category"])
        if not cat_id:
            print(f"WARNING: Category '{txn['category']}' not found, skipping {txn['merchant']}")
            continue
        rows.append({
            "user_id": user_id,
            "merchant": txn["merchant"],
            "category_id": cat_id,
            "amount": txn["amount"],
            "transaction_date": txn["transaction_date"],
            "currency": txn["currency"],
            "source": "seed",
        })

    if rows:
        supabase.table("transactions").insert(rows).execute()
        print(f"Seeded {len(rows)} transactions for user {user_id}")

    print("Seed complete.")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python seed.py <user_uuid>")
        print("\nExisting profiles:")
        profiles = supabase.table("profiles").select("id, full_name, email").execute()
        for p in (profiles.data or []):
            print(f"  {p['id']}  {p.get('full_name', 'N/A')}  {p.get('email', 'N/A')}")
        sys.exit(0)

    seed(sys.argv[1])
