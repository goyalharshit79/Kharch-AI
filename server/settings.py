"""
Centralized configuration for the KharchAI backend.
All environment variables and app-wide settings live here.
"""

import os
from dotenv import load_dotenv

load_dotenv()


# --- App ---
ENV: str = os.getenv("ENV", "development")
DEBUG: bool = ENV != "production"
APP_TITLE: str = "KharchAI API"
APP_VERSION: str = "2.0.0"

# --- Server ---
HOST: str = os.getenv("HOST", "0.0.0.0")
PORT: int = int(os.getenv("PORT", "8000"))
ALLOWED_ORIGINS: list[str] = os.getenv("ALLOWED_ORIGINS", "*").split(",")
MCP_HOSTED: bool = os.getenv("MCP_HOSTED", "false").lower() == "true"
MCP_BASE_URL: str = os.getenv("MCP_BASE_URL", "")  # e.g. https://api.kharch.ai
FRONTEND_BASE_URL: str = os.getenv("FRONTEND_BASE_URL", "https://kharchai.in")
MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS: int = int(os.getenv("MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS", "3600"))

# --- Supabase ---
SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_ROLE_KEY: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
SUPABASE_JWT_SECRET: str = os.getenv("SUPABASE_JWT_SECRET", "")
SUPABASE_JWT_ALGORITHM: str = "HS256"
SUPABASE_JWT_AUDIENCE: str = "authenticated"

# --- Vertex AI ---
VERTEX_AI_PROJECT_ID: str = os.getenv("VERTEX_AI_PROJECT_ID", "")
VERTEX_AI_LOCATION: str = os.getenv("VERTEX_AI_LOCATION", "global")
# Parsing / categorisation are simple extraction jobs: the cheapest model is enough.
VERTEX_AI_MODEL: str = os.getenv("VERTEX_AI_MODEL", "gemini-2.5-flash-lite")
VERTEX_AI_REPORT_MODEL: str = os.getenv("VERTEX_AI_REPORT_MODEL", "gemini-2.5-flash")
VERTEX_AI_CHAT_MODEL: str = os.getenv("VERTEX_AI_CHAT_MODEL", "gemini-2.5-flash")

# --- AI cost controls ---
# Daily per-user caps (0 = unlimited). Counted in the ai_usage table (migration 016).
AI_DAILY_CHAT_LIMIT: int = int(os.getenv("AI_DAILY_CHAT_LIMIT", "80"))  # model calls, incl. tool-call rounds
AI_DAILY_REPORT_LIMIT: int = int(os.getenv("AI_DAILY_REPORT_LIMIT", "5"))
AI_DAILY_INSIGHTS_LIMIT: int = int(os.getenv("AI_DAILY_INSIGHTS_LIMIT", "5"))  # forced regenerations
# Parse emails with rules first; only send what the rules can't read to Gemini.
RULES_FIRST_PARSING: bool = os.getenv("RULES_FIRST_PARSING", "true").lower() in ("1", "true", "yes")

# --- Admins (comma-separated). Admins can also be marked with profiles.role = 'admin'. ---
ADMIN_EMAILS: set[str] = {e.strip().lower() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()}
ADMIN_USER_IDS: set[str] = {u.strip() for u in os.getenv("ADMIN_USER_IDS", "").split(",") if u.strip()}

# --- Google OAuth (for server-side token refresh) ---
GOOGLE_CLIENT_ID: str = os.getenv("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET: str = os.getenv("GOOGLE_CLIENT_SECRET", "")

# --- Razorpay ---
RAZORPAY_KEY_ID: str = os.getenv("RAZORPAY_KEY_ID", "")
RAZORPAY_KEY_SECRET: str = os.getenv("RAZORPAY_KEY_SECRET", "")
RAZORPAY_WEBHOOK_SECRET: str = os.getenv("RAZORPAY_WEBHOOK_SECRET", "")

# Razorpay Plan IDs (created in Razorpay Dashboard)
RAZORPAY_PLAN_IDS: dict = {
    "plus_monthly": os.getenv("RAZORPAY_PLAN_PLUS_MONTHLY", ""),
    "plus_yearly": os.getenv("RAZORPAY_PLAN_PLUS_YEARLY", ""),
    "pro_monthly": os.getenv("RAZORPAY_PLAN_PRO_MONTHLY", ""),
    "pro_yearly": os.getenv("RAZORPAY_PLAN_PRO_YEARLY", ""),
}

# --- Validation ---
if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
    raise RuntimeError(
        "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables. "
        "Copy .env.example to .env and fill in your Supabase credentials."
    )
