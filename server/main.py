import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import settings

# Configure logging so all logger.info() calls print to the terminal
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s",
    datefmt="%H:%M:%S",
)
from routers import auth, transactions, categories, profile, dashboard, email_sync, intelligence, assistant, report

app = FastAPI(
    title=settings.APP_TITLE,
    description="Backend for KharchAI — AI-powered expense tracking (Supabase + Vertex AI)",
    version=settings.APP_VERSION,
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=("*" not in settings.ALLOWED_ORIGINS),
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(transactions.router)
app.include_router(categories.router)
app.include_router(profile.router)
app.include_router(dashboard.router)
app.include_router(email_sync.router)
app.include_router(intelligence.router)
app.include_router(assistant.router)
app.include_router(report.router)


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": settings.APP_TITLE, "env": settings.ENV}
