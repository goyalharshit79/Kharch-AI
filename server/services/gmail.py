"""
Gmail API integration for fetching transaction-related emails.
Uses the user's Google OAuth access token (obtained during login).
"""

import asyncio
import base64
import re
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build


# Financial institution sender domains/addresses
FINANCIAL_SENDERS = [
    # Indian Banks
    "hdfcbank.net", "icicibank.com", "sbi.co.in", "axisbank.com",
    "kotak.com", "kotakbank.com", "yesbank.in", "pnb.co.in",
    "indusind.com", "bankofbaroda.co.in", "canarabank.com",
    "unionbankofindia.co.in", "federalbank.co.in", "idfcfirstbank.com",
    "rblbank.com", "sc.com", "citibank.com", "amex.com",
    "hsbc.co.in", "dbs.com",
    # UPI / Wallets / Fintech
    "paytm.com", "phonepe.com", "googleusercontent.com",
    "cred.club", "razorpay.com", "amazonpay.in", "freecharge.in",
    "mobikwik.com", "slice.one", "jupiter.money", "fi.money",
    "niyo.co", "bharatpe.com",
    # International
    "paypal.com", "stripe.com", "squareup.com", "chase.com",
    "bankofamerica.com", "wellsfargo.com", "capitalone.com",
    # Indian Telecom / Utilities / Services
    "jio.com", "airtel.in", "myvi.in", "bsnl.co.in",
    "tatacommunications.com", "relianceada.com",
    "swiggy.in", "zomato.com", "uber.com", "ola.money",
    "makemytrip.com", "goibibo.com", "irctc.co.in",
]

# Transaction-related keywords for subject/body matching
TRANSACTION_KEYWORDS = [
    "debit", "credit", "transaction", "payment", "UPI",
    "NEFT", "IMPS", "RTGS", "autopay", "EMI", "bill",
    "refund", "cashback", "withdrawal", "transfer",
    "charged", "debited", "credited", "purchase",
    "spent", "received", "mandate", "subscription",
    "invoice", "receipt", "statement", "balance",
]

BATCH_SIZE = 20  # Fetch 20 emails per Gmail API page, then AI-parse in chunks of 10


def _build_financial_query(days_back: int, since_date: str | None = None) -> str:
    """Build a Gmail search query that targets financial/transaction emails.
    
    If since_date is provided (ISO format YYYY-MM-DD), uses that as cutoff
    with a 1-day overlap buffer. Otherwise falls back to newer_than:Xd.
    """
    # Sender filters
    sender_parts = " OR ".join(f"from:@{domain}" for domain in FINANCIAL_SENDERS)

    # Keyword filters
    keyword_parts = " OR ".join(TRANSACTION_KEYWORDS)

    # Date filter
    if since_date:
        # Subtract 1 day for overlap buffer, convert to Gmail format (YYYY/MM/DD)
        try:
            from datetime import datetime, timedelta
            dt = datetime.fromisoformat(since_date[:10])
            buffer_date = (dt - timedelta(days=1)).strftime("%Y/%m/%d")
            date_filter = f"after:{buffer_date}"
        except (ValueError, TypeError):
            date_filter = f"newer_than:{days_back}d"
    else:
        date_filter = f"newer_than:{days_back}d"

    query = f"({sender_parts} OR subject:({keyword_parts})) {date_filter}"
    return query


def _strip_html(html: str) -> str:
    """Remove HTML tags and decode entities for plain text extraction."""
    text = re.sub(r"<style[^>]*>.*?</style>", "", html, flags=re.DOTALL)
    text = re.sub(r"<script[^>]*>.*?</script>", "", text, flags=re.DOTALL)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"&nbsp;", " ", text)
    text = re.sub(r"&amp;", "&", text)
    text = re.sub(r"&lt;", "<", text)
    text = re.sub(r"&gt;", ">", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _get_header(headers: list[dict], name: str) -> str:
    """Extract a header value from Gmail message headers."""
    for h in headers:
        if h.get("name", "").lower() == name.lower():
            return h.get("value", "")
    return ""


def _decode_body(payload: dict) -> str:
    """Recursively extract and decode the email body from a Gmail message payload."""
    # Direct body data
    body_data = payload.get("body", {}).get("data")
    if body_data:
        return base64.urlsafe_b64decode(body_data).decode("utf-8", errors="replace")

    # Multipart — prefer text/plain, fall back to text/html
    parts = payload.get("parts", [])
    plain_text = ""
    html_text = ""

    for part in parts:
        mime = part.get("mimeType", "")
        if mime == "text/plain":
            data = part.get("body", {}).get("data", "")
            if data:
                plain_text = base64.urlsafe_b64decode(data).decode("utf-8", errors="replace")
        elif mime == "text/html":
            data = part.get("body", {}).get("data", "")
            if data:
                raw_html = base64.urlsafe_b64decode(data).decode("utf-8", errors="replace")
                html_text = _strip_html(raw_html)
        elif mime.startswith("multipart/"):
            # Nested multipart — recurse
            nested = _decode_body(part)
            if nested:
                plain_text = plain_text or nested

    return plain_text or html_text


def _fetch_batch_sync(access_token: str, days_back: int, page_token: str | None = None, since_date: str | None = None) -> tuple[list[dict], str | None]:
    """Fetch a single batch of emails from Gmail. Returns (emails, next_page_token)."""
    creds = Credentials(token=access_token)
    service = build("gmail", "v1", credentials=creds, cache_discovery=False)

    query = _build_financial_query(days_back, since_date=since_date)

    resp = (
        service.users()
        .messages()
        .list(userId="me", q=query, maxResults=BATCH_SIZE, pageToken=page_token)
        .execute()
    )

    message_ids = resp.get("messages", [])
    if not message_ids:
        return [], None

    results = []
    for msg_ref in message_ids:
        msg = (
            service.users()
            .messages()
            .get(userId="me", id=msg_ref["id"], format="full")
            .execute()
        )

        headers = msg.get("payload", {}).get("headers", [])
        subject = _get_header(headers, "Subject")
        sender = _get_header(headers, "From")
        date_str = _get_header(headers, "Date")

        body = _decode_body(msg.get("payload", {}))
        # Truncate very long bodies to avoid excessive AI token usage
        if len(body) > 5000:
            body = body[:5000]

        received_at = None
        if date_str:
            try:
                received_at = parsedate_to_datetime(date_str).isoformat()
            except Exception:
                received_at = datetime.now(timezone.utc).isoformat()

        results.append(
            {
                "gmail_message_id": msg_ref["id"],
                "subject": subject,
                "body": body,
                "sender": sender,
                "received_at": received_at,
            }
        )

    next_token = resp.get("nextPageToken")
    return results, next_token


async def fetch_email_batch(access_token: str, days_back: int = 7, page_token: str | None = None, since_date: str | None = None) -> tuple[list[dict], str | None]:
    """Fetch one batch of emails from Gmail. Returns (emails, next_page_token)."""
    return await asyncio.to_thread(_fetch_batch_sync, access_token, days_back, page_token, since_date)
