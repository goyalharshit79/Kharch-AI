"""
Chat assistant endpoint — proxies Gemini calls through Vertex AI.

The frontend sends conversation contents; this endpoint calls Vertex AI
and returns the response (text or function calls). Function execution
happens client-side, then results are sent back for the next turn.
"""

import logging
from datetime import date
from fastapi import APIRouter, Depends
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
1. When asked about spending, ALWAYS call the relevant function first — never guess.
2. Present data cleanly: use bullet points, bold key numbers, keep it scannable.
3. For "how much did I spend on X" → use get_dashboard or search_transactions.
4. For "add ₹500 for coffee" → confirm details, then call add_transaction.
5. For delete/update → ALWAYS ask the user to confirm before executing.
6. If a function returns an error, explain it in plain language.
7. Keep responses concise — 2-4 sentences for simple queries, bullet lists for data.
8. Be warm but professional. No emoji unless the user uses them first.
9. If the user asks about something outside finance/the app, politely redirect.""" + format_user_prefs(user_prompt)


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

@router.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest, plan: PlanInfo = Depends(require_pro)):
    """
    Proxy a chat turn through Vertex AI.
    Returns either a text response or function calls for the client to execute.
    """
    user_pref_resp = supabase.table("profiles").select("user_prompt").eq("id", plan.user_id).maybe_single().execute()
    user_prompt = (user_pref_resp.data or {}).get("user_prompt")
    system_prompt = _build_system_prompt(req.user_name, req.user_email, user_prompt=user_prompt)
    contents = _to_vertex_contents(req.contents)

    config = GenerateContentConfig(
        system_instruction=system_prompt,
        tools=_tools,
        temperature=0.4,
        max_output_tokens=2048,
    )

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
