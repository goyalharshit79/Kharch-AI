"""
Vertex AI integration for KharchAI.
Uses the google-genai SDK for all AI capabilities.

Required env vars:
  VERTEX_AI_PROJECT_ID: Google Cloud project ID
  VERTEX_AI_LOCATION: GCP region (default: us-central1)
  GOOGLE_APPLICATION_CREDENTIALS: Path to service account JSON (or use default credentials)
"""
import asyncio
import json
import logging
import random

from google import genai
from google.genai.types import GenerateContentConfig, ThinkingConfig, ThinkingLevel
from google.api_core.exceptions import ResourceExhausted

import settings

logger = logging.getLogger(__name__)

# Create the client once — it handles connection pooling internally
_client = genai.Client(
    vertexai=True,
    project=settings.VERTEX_AI_PROJECT_ID,
    location=settings.VERTEX_AI_LOCATION,
)



def _no_thinking(model: str) -> ThinkingConfig | None:
    """
    Gemini 2.5 Flash "thinks" by default and thinking tokens are billed as output.
    Extraction / categorisation don't need it, so turn it off where the model supports a budget.
    """
    if model.startswith("gemini-2.5"):
        return ThinkingConfig(thinking_budget=0)
    if model.startswith("gemini-3"):
        # Gemini 3 can't fully disable thinking; MINIMAL is the cheapest level.
        return ThinkingConfig(thinking_level=ThinkingLevel.MINIMAL)
    return None


# Retry config
MAX_RETRIES = 5
BASE_DELAY = 1.0  # seconds
MAX_DELAY = 60.0  # cap


async def _call_with_retry(model: str, contents, config: GenerateContentConfig):
    """
    Call Vertex AI with exponential backoff + jitter on 429 / ResourceExhausted errors.
    Retries up to MAX_RETRIES times before re-raising.
    Uses the async client (client.aio) to avoid blocking the event loop.
    """
    last_exc = None
    for attempt in range(MAX_RETRIES + 1):
        try:
            return await _client.aio.models.generate_content(
                model=model,
                contents=contents,
                config=config,
            )
        except Exception as exc:
            # Only retry on 429 / rate-limit errors
            is_rate_limit = (
                isinstance(exc, ResourceExhausted)
                or "429" in str(exc)
                or "RESOURCE_EXHAUSTED" in str(exc).upper()
            )
            if not is_rate_limit or attempt == MAX_RETRIES:
                raise

            last_exc = exc
            delay = min(BASE_DELAY * (2 ** attempt) + random.uniform(0, 1), MAX_DELAY)
            logger.warning(
                f"Rate limited (429) on attempt {attempt + 1}/{MAX_RETRIES + 1}. "
                f"Retrying in {delay:.1f}s..."
            )
            await asyncio.sleep(delay)

    raise last_exc  # should never reach here, but just in case


async def parse_email_batch(emails: list[dict], user_prompt: str | None = None) -> list[dict]:
    """
    Parse a batch of emails (up to 10) in a single Vertex AI call.
    Each email dict should have 'subject', 'body', and 'sender' keys.
    Returns a list of result dicts, one per email.
    """
    from .prompts import EMAIL_PARSE_SYSTEM_PROMPT, format_user_prefs

    # Build numbered prompt
    email_sections = []
    for i, email in enumerate(emails, 1):
        email_sections.append(
            f"--- EMAIL {i} ---\n"
            f"From: {email.get('sender', 'Unknown')}\n"
            f"Subject: {email.get('subject', '(no subject)')}\n"
            f"Body: {email.get('body', '(empty)')}"
        )

    from datetime import date
    today = date.today().isoformat()

    prompt = (
        f"Today's date is {today}. Use this to infer the correct year for any transaction dates.\n\n"
        f"Analyze the following {len(emails)} emails and extract transaction data.\n\n"
        + "\n\n".join(email_sections)
    )

    response = await _call_with_retry(
        model=settings.VERTEX_AI_MODEL,
        contents=prompt,
        config=GenerateContentConfig(
            system_instruction=EMAIL_PARSE_SYSTEM_PROMPT + format_user_prefs(user_prompt),
            temperature=0.1,
            max_output_tokens=3072,
            response_mime_type="application/json",
            thinking_config=_no_thinking(settings.VERTEX_AI_MODEL),
        ),
    )

    raw = response.text
    if not raw:
        raise ValueError("Vertex AI returned an empty response for email batch parse")
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f"Vertex AI returned non-JSON for email batch parse: {e}") from e

    # Normalize — the model returns {"results": [...]}
    results = parsed.get("results", [])

    # If the model returned fewer results than emails, pad with skips
    while len(results) < len(emails):
        results.append({
            "email_index": len(results) + 1,
            "is_transaction_email": False,
            "skip_reason": "No result returned by AI",
            "transactions": [],
        })

    return results


async def generate_weekly_insight(metrics: dict, category_data: list[dict], top_transactions: list[dict], user_prompt: str | None = None) -> dict:
    """Generate weekly AI insight report using Vertex AI."""
    from .prompts import WEEKLY_INSIGHT_SYSTEM_PROMPT, format_user_prefs

    prompt = (
        f"Total Expenses (Current week): {metrics.get('total_expenses')}\n"
        f"Total Expenses (Previous week): {metrics.get('previous_week_expenses')}\n"
        f"Variance: {metrics.get('percentage_change')} ({metrics.get('direction')})\n\n"
        f"Category Breakdown:\n{json.dumps(category_data, indent=2)}\n\n"
        f"Top 3 Transactions:\n{json.dumps(top_transactions, indent=2)}"
    )

    response = await _call_with_retry(
        model=settings.VERTEX_AI_REPORT_MODEL,
        contents=prompt,
        config=GenerateContentConfig(
            system_instruction=WEEKLY_INSIGHT_SYSTEM_PROMPT + format_user_prefs(user_prompt),
            temperature=0.3,
            max_output_tokens=2048,
            response_mime_type="application/json",
        ),
    )

    raw = response.text
    if not raw:
        raise ValueError("Vertex AI returned an empty response for weekly insight")
    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f"Vertex AI returned non-JSON for weekly insight: {e}") from e


async def categorize_expense(merchant: str, description: str = "", user_prompt: str | None = None) -> dict:
    """Auto-categorize a transaction using Vertex AI."""
    from .prompts import EXPENSE_CATEGORIZE_SYSTEM_PROMPT, format_user_prefs

    prompt = f"Merchant: {merchant}\nDescription: {description}"

    response = await _call_with_retry(
        model=settings.VERTEX_AI_MODEL,
        contents=prompt,
        config=GenerateContentConfig(
            system_instruction=EXPENSE_CATEGORIZE_SYSTEM_PROMPT + format_user_prefs(user_prompt),
            temperature=0.1,
            max_output_tokens=256,
            response_mime_type="application/json",
            thinking_config=_no_thinking(settings.VERTEX_AI_MODEL),
        ),
    )

    raw = response.text
    if not raw:
        raise ValueError("Vertex AI returned an empty response for expense categorization")
    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f"Vertex AI returned non-JSON for expense categorization: {e}") from e


async def project_spending(historical_data: list[dict], project_days: int, user_prompt: str | None = None) -> dict:
    """Use Vertex AI to project future spending based on historical daily data."""
    from .prompts import SPENDING_PROJECTION_SYSTEM_PROMPT, format_user_prefs

    prompt = (
        f"Here is the user's daily spending for the last {len(historical_data)} days:\n\n"
        f"{json.dumps(historical_data, indent=2)}\n\n"
        f"Project spending for the next {project_days} days."
    )

    response = await _call_with_retry(
        model=settings.VERTEX_AI_MODEL,
        contents=prompt,
        config=GenerateContentConfig(
            system_instruction=SPENDING_PROJECTION_SYSTEM_PROMPT + format_user_prefs(user_prompt),
            temperature=0.3,
            max_output_tokens=2048,
            response_mime_type="application/json",
        ),
    )

    raw = response.text
    if not raw:
        raise ValueError("Vertex AI returned an empty response for spending projection")
    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f"Vertex AI returned non-JSON for spending projection: {e}") from e
