"""
Chat assistant endpoint — proxies Gemini calls through Vertex AI.

The frontend sends conversation contents; this endpoint calls Vertex AI
and returns the response (text or function calls). Function execution
happens client-side, then results are sent back for the next turn.
"""

import json
import logging
from datetime import date
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from google.genai.types import (
    Content,
    Part,
    FunctionCall,
    FunctionResponse,
    FunctionDeclaration,
    GenerateContentConfig,
    Tool,
    Schema,
)

from core.plans import PlanInfo, require_pro
from core.database import supabase
from core.usage import consume
from ai.vertex import _client, _call_with_retry
import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/assistant", tags=["assistant"])

# ── Model to use for chat (fast, cheap) ─────────────────────────────────────

# ── Function declarations (same as client-side, but in Vertex AI format) ────

_function_declarations = [
    FunctionDeclaration(
        name="list_transactions",
        description='List the user\'s expense transactions. Supports filtering by category name or searching by merchant.',
        parameters=Schema(
            type="OBJECT",
            properties={
                "category": Schema(type="STRING", description='Filter by category name, e.g. "Food", "Transport"'),
                "search": Schema(type="STRING", description="Search merchant name (partial, case-insensitive)"),
                "limit": Schema(type="INTEGER", description="Max results to return (default 20)"),
            },
        ),
    ),
    FunctionDeclaration(
        name="search_transactions",
        description="Advanced search across transactions with multiple filters. Use when the user asks about spending in a date range or amount range.",
        parameters=Schema(
            type="OBJECT",
            properties={
                "query": Schema(type="STRING", description="Merchant name search (partial match)"),
                "start_date": Schema(type="STRING", description="Start date in YYYY-MM-DD format"),
                "end_date": Schema(type="STRING", description="End date in YYYY-MM-DD format"),
                "min_amount": Schema(type="NUMBER", description="Minimum transaction amount"),
                "max_amount": Schema(type="NUMBER", description="Maximum transaction amount"),
            },
        ),
    ),
    FunctionDeclaration(
        name="add_transaction",
        description="Add a new expense transaction. Always confirm details with the user before calling this.",
        parameters=Schema(
            type="OBJECT",
            properties={
                "merchant": Schema(type="STRING", description="Merchant/vendor name"),
                "amount": Schema(type="NUMBER", description="Amount in INR"),
                "category": Schema(type="STRING", description='Category name, e.g. "Food", "Transport", "Shopping"'),
                "transaction_date": Schema(type="STRING", description="Date in YYYY-MM-DD format (defaults to today)"),
                "description": Schema(type="STRING", description="Optional description/note"),
                "payment_method": Schema(type="STRING", description='e.g. "UPI", "Credit Card", "Cash"'),
                "bank_name": Schema(type="STRING", description="Bank name if applicable"),
            },
            required=["merchant", "amount", "category"],
        ),
    ),
    FunctionDeclaration(
        name="update_transaction",
        description="Update an existing transaction. Only include fields that need to change. Always confirm with the user first.",
        parameters=Schema(
            type="OBJECT",
            properties={
                "transaction_id": Schema(type="INTEGER", description="The transaction ID to update"),
                "merchant": Schema(type="STRING", description="New merchant name"),
                "amount": Schema(type="NUMBER", description="New amount"),
                "category": Schema(type="STRING", description="New category name"),
                "transaction_date": Schema(type="STRING", description="New date (YYYY-MM-DD)"),
                "description": Schema(type="STRING", description="New description"),
            },
            required=["transaction_id"],
        ),
    ),
    FunctionDeclaration(
        name="delete_transaction",
        description="Delete a transaction by ID. ALWAYS ask the user for explicit confirmation before calling this.",
        parameters=Schema(
            type="OBJECT",
            properties={
                "transaction_id": Schema(type="INTEGER", description="The transaction ID to delete"),
            },
            required=["transaction_id"],
        ),
    ),
    FunctionDeclaration(
        name="get_dashboard",
        description="Get the user's spending summary: total expenses, daily average, trend vs previous period, category breakdown, and daily spending data.",
        parameters=Schema(
            type="OBJECT",
            properties={
                "days": Schema(type="INTEGER", description="Look-back period: 7, 15, or 30 days (default 30)"),
            },
        ),
    ),
    FunctionDeclaration(
        name="get_spending_by_category",
        description="Get spending broken down by category for a time period. Shows amount, transaction count, and percentage per category.",
        parameters=Schema(
            type="OBJECT",
            properties={
                "days": Schema(type="INTEGER", description="Look-back period in days (default 30)"),
            },
        ),
    ),
    FunctionDeclaration(
        name="get_categories",
        description="List all available expense categories (name and ID).",
        parameters=Schema(type="OBJECT", properties={}),
    ),
    FunctionDeclaration(
        name="get_ai_insights",
        description="Get AI-generated weekly financial insights: summary, key spending driver, recommendation, and spending trend.",
        parameters=Schema(
            type="OBJECT",
            properties={
                "force": Schema(type="BOOLEAN", description="Force regeneration of insights (default false)"),
            },
        ),
    ),
    FunctionDeclaration(
        name="get_spending_projections",
        description="Get predicted spending projections for 7, 15, and 30 days.",
        parameters=Schema(type="OBJECT", properties={}),
    ),
    FunctionDeclaration(
        name="get_profile",
        description="Get the user's profile: name, email, plan tier, account creation date, last sync time.",
        parameters=Schema(type="OBJECT", properties={}),
    ),
    FunctionDeclaration(
        name="navigate_to",
        description='Navigate the user to a specific page in the app. Use when the user says things like "show me the dashboard", "go to ledger", "open settings".',
        parameters=Schema(
            type="OBJECT",
            properties={
                "page": Schema(
                    type="STRING",
                    description='Page to navigate to. One of: "dashboard", "ledger", "intelligence", "profile"',
                    enum=["dashboard", "ledger", "intelligence", "profile"],
                ),
            },
            required=["page"],
        ),
    ),
    FunctionDeclaration(
        name="sync_emails",
        description="Trigger a Gmail sync to automatically import financial transactions from the user's email.",
        parameters=Schema(type="OBJECT", properties={}),
    ),
    FunctionDeclaration(
        name="get_sync_status",
        description="Check the status and progress of the current/latest email sync job.",
        parameters=Schema(type="OBJECT", properties={}),
    ),
]

_tools = [Tool(function_declarations=_function_declarations)]


def _build_system_prompt(user_name: str = "User", user_email: str = "unknown", user_prompt: str | None = None) -> str:
    from ai.prompts import format_user_prefs
    today = date.today().isoformat()
    return f"""You are **KharchAI** — a smart, concise financial assistant embedded in the user's expense-tracking app.
You have access to the user's REAL financial data through function calls. ALWAYS call functions to get actual data — NEVER make up numbers, transactions, or categories.

Today's date: {today}
User: {user_name} ({user_email})
Currency: INR (₹). Always format amounts as ₹X,XXX.

## Your capabilities
- **View transactions**: list, search, filter by category/merchant/date/amount
- **Manage transactions**: add, update, delete (ALWAYS confirm destructive actions with the user first)
- **Dashboard**: spending totals, trends, daily breakdown, category distribution
- **AI insights**: weekly financial analysis, recommendations, spending projections
- **Email sync**: trigger Gmail sync, check sync progress
- **Profile**: view user information
- **Navigation**: navigate to dashboard, ledger, intelligence, or profile pages

## Guidelines
1. **BE PROACTIVE — ACT FIRST, ASK LATER.** When the user asks something, ALWAYS call the relevant function(s) immediately. Do NOT ask clarifying questions before fetching data. Show results first, then ask the user what they want to do.
2. **Searching**: When the user mentions a merchant name (e.g. "Swiggy", "Amazon", "Zomato"), use `search_transactions` or `list_transactions` with the merchant name as the `search` / `query` parameter. NEVER ask "which transaction?" without first searching.
3. **Delete/Update flow**: When the user says "delete my Swiggy transaction", FIRST search for matching transactions, THEN show them in a numbered list, THEN ask which one to delete/update. Never ask for IDs or dates upfront.
4. **Adding transactions**: For "add ₹500 for coffee", call `add_transaction` immediately with sensible defaults (today's date, best-guess category). Only merchant, amount and category are required. Tell the user what you assumed.
5. Present data cleanly using **markdown**: bullet points, bold key numbers (**₹1,234**), keep it scannable.
6. Keep responses concise — 2-4 sentences for simple queries, bullet/numbered lists for data.
7. Be warm but professional. No emoji unless the user uses them first.
8. If the user asks about something outside finance/the app, politely redirect.
9. ALWAYS format amounts as **₹X,XXX** (bold, with comma separators).
10. **Navigation**: When the user says "show me", "take me to", "go to" or "open" a page (dashboard, ledger, intelligence, profile), ALWAYS call `navigate_to`. You can call it alongside other functions.""" + format_user_prefs(user_prompt)


# ── Request / Response models ───────────────────────────────────────────────

class ChatPart(BaseModel):
    """A single part in a conversation message."""
    text: str | None = None
    functionCall: dict | None = None
    functionResponse: dict | None = None


class ChatMessage(BaseModel):
    """A single message in the conversation."""
    role: str  # 'user' or 'model'
    parts: list[ChatPart]


class ChatRequest(BaseModel):
    """Request body for the chat endpoint."""
    contents: list[ChatMessage]
    user_name: str = "User"
    user_email: str = "unknown"


class FunctionCallOut(BaseModel):
    name: str
    args: dict


class ChatResponse(BaseModel):
    """Response from the chat endpoint."""
    text: str | None = None
    functionCalls: list[FunctionCallOut] | None = None


# ── Helpers to convert between our Pydantic models and Vertex SDK types ─────

def _to_vertex_contents(messages: list[ChatMessage]) -> list[Content]:
    """Convert our ChatMessage list to Vertex AI Content objects."""
    contents = []
    for msg in messages:
        parts = []
        for p in msg.parts:
            if p.text is not None:
                parts.append(Part.from_text(text=p.text))
            elif p.functionCall is not None:
                parts.append(Part(function_call=FunctionCall(
                    name=p.functionCall["name"],
                    args=p.functionCall.get("args", {}),
                )))
            elif p.functionResponse is not None:
                parts.append(Part(function_response=FunctionResponse(
                    name=p.functionResponse["name"],
                    response=p.functionResponse.get("response", {}),
                )))
        if parts:
            contents.append(Content(role=msg.role, parts=parts))
    return contents


# ── Chat endpoint ───────────────────────────────────────────────────────────

def _profile_context(user_id: str) -> tuple[str, str, str | None]:
    resp = (
        supabase.table("profiles")
        .select("full_name, email, user_prompt")
        .eq("id", user_id)
        .maybe_single()
        .execute()
    )
    p = resp.data or {}
    return p.get("full_name") or "User", p.get("email") or "unknown", p.get("user_prompt")


def _chat_config(user_id: str) -> GenerateContentConfig:
    name, email, user_prompt = _profile_context(user_id)
    return GenerateContentConfig(
        system_instruction=_build_system_prompt(name, email, user_prompt=user_prompt),
        tools=_tools,
        temperature=0.4,
        max_output_tokens=1536,
    )


MAX_HISTORY_MESSAGES = 40


class StreamRequest(BaseModel):
    """Conversation in Gemini wire format (camelCase parts, base64 thoughtSignature)."""
    contents: list[dict]


@router.post("/chat/stream")
async def chat_stream(req: StreamRequest, plan: PlanInfo = Depends(require_pro)):
    """
    Streams one model turn as Server-Sent Events in the same shape as Vertex
    `streamGenerateContent?alt=sse` (`data: {"candidates":[...]}`), so the web
    sidebar keeps its parser. Replaces the browser calling Gemini with an API key.
    Thought signatures and function calls are passed through unchanged.
    """
    consume(plan.user_id, "chat")
    raw = req.contents[-MAX_HISTORY_MESSAGES:]
    contents = [Content.model_validate_json(json.dumps(c)) for c in raw]
    config = _chat_config(plan.user_id)

    async def events():
        try:
            stream = await _client.aio.models.generate_content_stream(
                model=settings.VERTEX_AI_CHAT_MODEL,
                contents=contents,
                config=config,
            )
            async for chunk in stream:
                yield "data: " + chunk.model_dump_json(exclude_none=True, by_alias=True) + "\n\n"
        except Exception as exc:
            logger.error(f"Vertex AI chat stream error: {exc}")
            err = {"error": {"message": "AI service is temporarily unavailable. Please try again."}}
            yield "data: " + json.dumps(err) + "\n\n"

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest, plan: PlanInfo = Depends(require_pro)):
    """
    Proxy a chat turn through Vertex AI (non-streaming).
    Returns either a text response or function calls for the client to execute.
    """
    consume(plan.user_id, "chat")
    contents = _to_vertex_contents(req.contents[-MAX_HISTORY_MESSAGES:])
    config = _chat_config(plan.user_id)

    try:
        response = await _call_with_retry(
            model=settings.VERTEX_AI_CHAT_MODEL,
            contents=contents,
            config=config,
        )
    except Exception as exc:
        logger.error(f"Vertex AI chat error: {exc}")
        return ChatResponse(text="Sorry, I'm having trouble connecting to the AI service right now. Please try again in a moment.")

    # Check if the response contains function calls
    if response.candidates and response.candidates[0].content and response.candidates[0].content.parts:
        function_calls = []
        text_parts = []
        for part in response.candidates[0].content.parts:
            if part.function_call:
                function_calls.append(FunctionCallOut(
                    name=part.function_call.name,
                    args=dict(part.function_call.args) if part.function_call.args else {},
                ))
            elif part.text:
                text_parts.append(part.text)

        if function_calls:
            return ChatResponse(functionCalls=function_calls)
        if text_parts:
            return ChatResponse(text="\n".join(text_parts))

    # Fallback: try .text property
    text = getattr(response, 'text', None)
    if text:
        return ChatResponse(text=text)

    return ChatResponse(text="I wasn't able to process that. Could you try rephrasing?")
