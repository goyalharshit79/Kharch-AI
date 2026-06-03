"""
Email sync pipeline: fetch Gmail in batches → deduplicate → parse with AI (batched) → save transactions.
"""

import logging
from datetime import datetime, timezone

from core.database import supabase
from ai.vertex import parse_email_batch, categorize_expense
from services.gmail import fetch_email_batch

logger = logging.getLogger(__name__)

AI_BATCH_SIZE = 10  # Number of emails per AI call


def _rows(resp) -> list[dict]:
    return getattr(resp, "data", None) or []


def _first(resp) -> dict:
    rows = _rows(resp)
    return rows[0] if rows else {}


def _update_job(job_id: int, **fields):
    """Update an ai_processing_jobs row."""
    fields["updated_at"] = datetime.now(timezone.utc).isoformat()
    supabase.table("ai_processing_jobs").update(fields).eq("id", job_id).execute()


def _get_category_map() -> tuple[dict[str, int], int]:
    """Build a category name (lowercase) → id map. Returns (map, fallback_id)."""
    rows = _rows(supabase.table("categories").select("id, name").execute())
    cat_map = {row["name"].lower(): row["id"] for row in rows}

    # Ensure an "Other" category exists
    if "other" not in cat_map:
        result = supabase.table("categories").insert({"name": "Other"}).execute()
        other = _first(result)
        if not other.get("id"):
            raise RuntimeError("Could not create fallback category.")
        cat_map["other"] = other["id"]

    fallback_id = cat_map["other"]
    return cat_map, fallback_id


def _get_last_synced_at(user_id: str) -> str | None:
    """Get user's last_synced_at timestamp from profiles."""
    result = supabase.table("profiles").select("last_synced_at").eq("id", user_id).execute()
    row = _first(result)
    if row.get("last_synced_at"):
        return row["last_synced_at"]
    return None


def _get_processed_ids(user_id: str, gmail_ids: list[str]) -> set[str]:
    """Check which gmail_message_ids have already been processed."""
    if not gmail_ids:
        return set()
    result = (
        supabase.table("processed_emails")
        .select("gmail_message_id")
        .eq("user_id", user_id)
        .in_("gmail_message_id", gmail_ids)
        .execute()
    )
    return {row["gmail_message_id"] for row in _rows(result)}


def _record_processed(user_id: str, gmail_ids: list[str]):
    """Record gmail_message_ids as processed."""
    if not gmail_ids:
        return
    rows = [{"user_id": user_id, "gmail_message_id": gid} for gid in gmail_ids]
    supabase.table("processed_emails").upsert(
        rows, on_conflict="user_id,gmail_message_id"
    ).execute()


def _update_last_synced(user_id: str):
    """Set last_synced_at to now on the user's profile."""
    supabase.table("profiles").update(
        {"last_synced_at": datetime.now(timezone.utc).isoformat()}
    ).eq("id", user_id).execute()


def _transaction_exists(user_id: str, merchant: str, amount: float, transaction_date: str) -> bool:
    """Check if a matching transaction already exists (duplicate guard)."""
    result = (
        supabase.table("transactions")
        .select("id")
        .eq("user_id", user_id)
        .eq("merchant", merchant)
        .eq("amount", amount)
        .eq("transaction_date", transaction_date)
        .execute()
    )
    return len(_rows(result)) > 0


async def _process_batch(user_id: str, emails: list[dict], job_id: int, category_map: dict, fallback_id: int, running_totals: dict, user_prompt: str | None = None):
    """Process a single batch: deduplicate → AI parse (batched) → save transactions."""

    # Deduplicate: filter out already-processed emails
    all_gmail_ids = [e["gmail_message_id"] for e in emails]
    already_processed = _get_processed_ids(user_id, all_gmail_ids)

    new_emails = [e for e in emails if e["gmail_message_id"] not in already_processed]
    skipped_count = len(emails) - len(new_emails)

    if skipped_count > 0:
        running_totals["skipped"] += skipped_count
        running_totals["processed"] += skipped_count
        logger.info(f"Skipped {skipped_count} already-processed emails")

    if not new_emails:
        logger.info("All emails in this batch were already processed")
        return

    # AI parse in sub-batches of AI_BATCH_SIZE
    for chunk_start in range(0, len(new_emails), AI_BATCH_SIZE):
        chunk = new_emails[chunk_start:chunk_start + AI_BATCH_SIZE]
        chunk_gmail_ids = [e["gmail_message_id"] for e in chunk]

        try:
            ai_results = await parse_email_batch(chunk, user_prompt=user_prompt)
        except Exception as e:
            logger.error(f"AI batch parse failed: {e}")
            running_totals["processed"] += len(chunk)
            running_totals["skipped"] += len(chunk)
            # Still record as processed so we don't retry failed emails forever
            _record_processed(user_id, chunk_gmail_ids)
            continue
        finally:
            # Free email body data from memory
            for email in chunk:
                email.pop("body", None)

        # Process each email's AI result
        for i, result in enumerate(ai_results):
            running_totals["processed"] += 1
            email = chunk[i] if i < len(chunk) else None

            if not result.get("is_transaction_email"):
                running_totals["skipped"] += 1
                email_subj = email["subject"][:60] if email else "?"
                logger.info(f"Skipped non-transaction: '{email_subj}' — {result.get('skip_reason', 'N/A')}")
                continue

            # Save each extracted transaction
            for txn in result.get("transactions", []):
                if txn.get("confidence", 0) < 0.5:
                    running_totals["skipped"] += 1
                    continue

                merchant = txn.get("merchant_name", "Unknown")
                amount = float(txn.get("amount", 0))
                txn_date = txn.get("transaction_date")
                currency = txn.get("currency", "INR")
                description = txn.get("description", "")
                payment_method = txn.get("payment_method")
                bank_name = txn.get("bank_name")

                if not txn_date or amount <= 0:
                    running_totals["skipped"] += 1
                    continue

                # Duplicate check
                if _transaction_exists(user_id, merchant, amount, txn_date):
                    running_totals["skipped"] += 1
                    continue

                # Resolve category
                cat_suggestion = txn.get("category_suggestion", "").lower()
                category_id = category_map.get(cat_suggestion)

                if not category_id:
                    try:
                        cat_result = await categorize_expense(merchant, description, user_prompt=user_prompt)
                        cat_name = cat_result.get("category", "Other").lower()
                        category_id = category_map.get(cat_name, fallback_id)
                    except Exception:
                        category_id = fallback_id

                # Final safety net
                if not category_id:
                    category_id = fallback_id

                supabase.table("transactions").insert({
                    "user_id": user_id,
                    "merchant": merchant,
                    "amount": amount,
                    "currency": currency,
                    "transaction_date": txn_date,
                    "description": description,
                    "category_id": category_id,
                    "source": "email",
                    "payment_method": payment_method,
                    "bank_name": bank_name,
                }).execute()

                running_totals["created"] += 1

        # Record this chunk as processed
        _record_processed(user_id, chunk_gmail_ids)

        # Update job progress
        _update_job(
            job_id,
            status="processing",
            total_items=running_totals["total"],
            processed_items=running_totals["processed"],
            created_transactions=running_totals["created"],
            skipped_emails=running_totals["skipped"],
        )


async def run_email_sync(user_id: str, access_token: str, job_id: int):
    """Main pipeline: fetch emails → deduplicate → AI parse → save → next batch."""
    try:
        _update_job(job_id, status="fetching_emails")
        category_map, fallback_id = _get_category_map()

        # Fetch user preferences once for the entire sync job
        pref_resp = supabase.table("profiles").select("user_prompt, last_synced_at").eq("id", user_id).maybe_single().execute()
        pref_data = getattr(pref_resp, "data", None) or {}
        user_prompt = pref_data.get("user_prompt")

        # Smart sync: use last_synced_at to narrow the Gmail query
        last_synced = pref_data.get("last_synced_at")
        if last_synced:
            logger.info(f"Smart sync: fetching emails since {last_synced}")
        else:
            logger.info("First sync: fetching last 7 days of emails")

        running_totals = {"total": 0, "processed": 0, "created": 0, "skipped": 0}
        page_token = None
        batch_num = 0

        while True:
            # Fetch next batch (with smart date cutoff if available)
            emails, next_page_token = await fetch_email_batch(
                access_token, page_token=page_token, since_date=last_synced
            )

            if not emails:
                break

            batch_num += 1
            running_totals["total"] += len(emails)
            logger.info(f"Batch {batch_num}: fetched {len(emails)} emails (total so far: {running_totals['total']})")

            # Update job with new total
            _update_job(job_id, status="processing", total_items=running_totals["total"])

            # Process this batch (deduplicate + AI parse + save)
            await _process_batch(user_id, emails, job_id, category_map, fallback_id, running_totals, user_prompt=user_prompt)

            # Free the batch from memory
            del emails

            # Move to next page
            if not next_page_token:
                break
            page_token = next_page_token

        # Update last_synced_at
        _update_last_synced(user_id)

        # Done
        _update_job(
            job_id,
            status="complete",
            total_items=running_totals["total"],
            processed_items=running_totals["processed"],
            created_transactions=running_totals["created"],
            skipped_emails=running_totals["skipped"],
        )
        logger.info(
            f"Email sync complete for user {user_id}: "
            f"{running_totals['total']} fetched, {running_totals['created']} new transactions, "
            f"{running_totals['skipped']} skipped/duplicates"
        )

    except Exception as e:
        logger.error(f"Email sync pipeline failed for user {user_id}: {e}")
        _update_job(job_id, status="failed", error_message=str(e))
