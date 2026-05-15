import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

import settings

# Configure logging so all logger.info() calls print to the terminal
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s",
    datefmt="%H:%M:%S",
)
from routers import auth, transactions, categories, profile, dashboard, email_sync, intelligence, assistant, report, subscription, admin, mcp_token

app = FastAPI(
    title=settings.APP_TITLE,
    description="Backend for KharchAI — AI-powered expense tracking (Supabase + Vertex AI)",
    version=settings.APP_VERSION,
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
)


class CatchAllErrorMiddleware(BaseHTTPMiddleware):
    """Convert unhandled exceptions into a JSON 500 so the outer CORSMiddleware
    can attach the right Access-Control-Allow-* headers to the response."""

    async def dispatch(self, request: Request, call_next):
        try:
            return await call_next(request)
        except Exception as exc:
            logging.getLogger("uvicorn.error").error(
                f"Unhandled error on {request.method} {request.url.path}: {exc}"
            )
            return JSONResponse(
                status_code=500,
                content={"detail": "Internal server error"},
            )


# Order matters: the LAST middleware added is the OUTERMOST in the request stack.
# CORSMiddleware must wrap CatchAllErrorMiddleware so that:
#   - CatchAll converts exceptions into a JSONResponse, then
#   - CORSMiddleware sees that response and attaches CORS headers to it.
# If CatchAll were outermost (or it set CORS headers itself while CORS was
# outer), responses would get duplicate Access-Control-Allow-Origin headers
# and the browser would reject them.
app.add_middleware(CatchAllErrorMiddleware)

logging.getLogger("uvicorn.error").info(
    f"CORS allow_origins={settings.ALLOWED_ORIGINS}"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=("*" not in settings.ALLOWED_ORIGINS),
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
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
app.include_router(subscription.router)
app.include_router(admin.router)
app.include_router(mcp_token.router)

# Mount MCP server as a sub-app when running in hosted mode
if settings.MCP_HOSTED:
    from mcp_server import get_hosted_app
    app.mount("/mcp", get_hosted_app())


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": settings.APP_TITLE, "env": settings.ENV}
