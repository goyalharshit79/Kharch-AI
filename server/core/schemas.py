from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional, Union
from datetime import datetime


# --- User / Profile ---

class UserOut(BaseModel):
    id: str  # UUID string from Supabase
    full_name: Optional[str] = None
    email: Optional[str] = None
    avatar_url: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    tier: Optional[str] = None
    plan_billing: Optional[str] = None
    plan_renews: Optional[str] = None
    onboarding_completed: Optional[bool] = None
    is_trial: Optional[bool] = None
    trial_ends_at: Optional[str] = None
    trial_days_left: Optional[int] = None
    user_prompt: Optional[str] = None


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    avatar_url: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    user_prompt: Optional[str] = None

    @field_validator("user_prompt")
    @classmethod
    def validate_user_prompt(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and len(v) > 2000:
            raise ValueError("user_prompt must be 2000 characters or fewer")
        return v


# --- Category ---

class CategoryOut(BaseModel):
    id: int
    name: str
    color: Optional[str] = None
    icon: Optional[str] = None


# --- Transactions ---

class TransactionCreate(BaseModel):
    merchant: str
    category_id: int
    amount: float
    transaction_date: str  # ISO date string e.g. "2026-03-14"
    currency: str = "INR"
    description: Optional[str] = None
    source: Optional[str] = "manual"
    tags: Optional[list[str]] = None
    payment_method: Optional[str] = None
    bank_name: Optional[str] = None


class TransactionUpdate(BaseModel):
    category_id: Optional[int] = None
    amount: Optional[float] = None
    merchant: Optional[str] = None
    description: Optional[str] = None
    transaction_date: Optional[str] = None


class TransactionOut(BaseModel):
    id: int
    merchant: str
    category_id: int
    category_name: Optional[str] = None
    amount: float
    transaction_date: str
    currency: str = "INR"
    description: Optional[str] = None
    source: Optional[str] = None
    tags: Optional[list[str]] = None
    payment_method: Optional[str] = None
    bank_name: Optional[str] = None
    # Backward compatibility: expose transaction_date as 'date' too
    date: Optional[str] = None


# --- Email Sync ---

class EmailSyncRequest(BaseModel):
    access_token: str
    days_back: int = 7


class EmailSyncJobOut(BaseModel):
    job_id: Union[int, str]
    status: str
    total_items: int = 0
    processed_items: int = 0
    created_transactions: int = 0
    skipped_emails: int = 0
    error_message: Optional[str] = None


class GoogleRefreshTokenRequest(BaseModel):
    refresh_token: str


class GoogleAccessTokenOut(BaseModel):
    access_token: str
    expires_in: int


# --- AI Weekly Insights ---

class AiWeeklyInsightOut(BaseModel):
    week_start_date: str
    total_expenses: float
    previous_week_expenses: float
    is_up: bool
    percentage_change: str
    summary_text: str
    key_driver_name: str
    key_driver_desc: str
    recommendation_name: str
    recommendation_desc: str
    projections_7d: Optional[list[dict]] = None
    projections_15d: Optional[list[dict]] = None
    projections_30d: Optional[list[dict]] = None


# --- Dashboard ---

class SpendingPoint(BaseModel):
    label: str
    actual: float
    projected: Optional[float] = None


class TrendPoint(BaseModel):
    label: str
    amount: float


class DistributionItem(BaseModel):
    name: str
    value: float
    color: str


class TransactionPoint(BaseModel):
    merchant: str
    amount: float
    date: str
    category: str


class DashboardOut(BaseModel):
    total_expenses: float
    expense_trend: Optional[float] = None  # null when no previous period data
    primary_currency: str = "INR"
    spending_data: list[SpendingPoint]
    daily_trend: list[TrendPoint]
    distribution: list[DistributionItem]
    transaction_points: list[TransactionPoint] = []


class ProjectionPoint(BaseModel):
    label: str
    projected: float


class ProjectionOut(BaseModel):
    projections: list[ProjectionPoint]


class StoredProjectionsOut(BaseModel):
    """Projections stored alongside weekly insights, keyed by timeframe."""
    projections_7d: list[ProjectionPoint] = []
    projections_15d: list[ProjectionPoint] = []
    projections_30d: list[ProjectionPoint] = []
    generated_at: Optional[str] = None


# --- MCP Token ---

class McpTokenStatusOut(BaseModel):
    has_token: bool
    created_at: Optional[str] = None


class McpTokenGenerateOut(BaseModel):
    token: str
    server_url: str
    created_at: str
