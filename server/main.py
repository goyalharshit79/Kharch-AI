import logging
from contextlib import asynccontextmanager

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
from routers import auth, transactions, categories, profile, dashboard, email_sync, intelligence, assistant, report, subscription, admin, mcp_token, oauth

# When MCP is hosted, the streamable-HTTP session manager runs a background
# task group that must be started in the app lifespan. If we just mount the
# sub-app, FastAPI does not propagate its lifespan and every request fails
# with "Task group is not initialized. Make sure to use run()."
if settings.MCP_HOSTED:
    from mcp_server import mcp as _mcp_instance
    # Touch the property so the session manager is constructed before lifespan runs.
    _mcp_streamable_app = _mcp_instance.streamable_http_app()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        async with _mcp_instance.session_manager.run():
            yield
else:
    _mcp_streamable_app = None
    lifespan = None

app = FastAPI(
    title=settings.APP_TITLE,
    description="Backend for KharchAI — AI-powered expense tracking (Supabase + Vertex AI)",
    version=settings.APP_VERSION,
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    lifespan=lifespan,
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


class McpSlashCompatMiddleware:
    """Serve /mcp and /mcp/ identically for clients that do not follow POST redirects."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") == "http" and scope.get("path") == "/mcp":
            scope = dict(scope)
            scope["path"] = "/mcp/"
            scope["raw_path"] = b"/mcp/"
        await self.app(scope, receive, send)


# Order matters: the LAST middleware added is the OUTERMOST in the request stack.
# CORSMiddleware must wrap CatchAllErrorMiddleware so that:
#   - CatchAll converts exceptions into a JSONResponse, then
#   - CORSMiddleware sees that response and attaches CORS headers to it.
# If CatchAll were outermost (or it set CORS headers itself while CORS was
# outer), responses would get duplicate Access-Control-Allow-Origin headers
# and the browser would reject them.
app.add_middleware(CatchAllErrorMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=("*" not in settings.ALLOWED_ORIGINS),
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

app.add_middleware(McpSlashCompatMiddleware)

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
app.include_router(oauth.router)

# Mount MCP server as a sub-app when running in hosted mode.
# We mount the already-constructed streamable app (built above so its session
# manager is available to the lifespan).
if settings.MCP_HOSTED and _mcp_streamable_app is not None:
    app.mount("/mcp", _mcp_streamable_app)


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": settings.APP_TITLE, "env": settings.ENV}
