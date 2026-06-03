import base64
import hashlib
import json
import logging
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import parse_qs, urlencode

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse, RedirectResponse

import settings
from core.auth import get_current_user
from core.database import supabase

router = APIRouter(tags=["oauth"])
logger = logging.getLogger(__name__)

SUPPORTED_SCOPES = {"mcp", "offline_access"}
DEFAULT_SCOPES = ["mcp"]
ACCESS_TOKEN_PREFIX = "khao_"
REFRESH_TOKEN_PREFIX = "khr_"
AUTH_CODE_PREFIX = "khc_"


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_dt(value: Any) -> datetime | None:
    if not value:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    return datetime.fromisoformat(str(value).replace("Z", "+00:00"))


def _external_base_url(request: Request) -> str:
    if settings.MCP_BASE_URL:
        return settings.MCP_BASE_URL.rstrip("/")

    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    host = request.headers.get("x-forwarded-host", request.headers.get("host", request.url.netloc))
    return f"{proto}://{host}".rstrip("/")


def _frontend_authorize_url(request: Request) -> str:
    frontend = settings.FRONTEND_BASE_URL.rstrip("/")
    query = request.url.query
    return f"{frontend}/oauth/authorize" + (f"?{query}" if query else "")


def _metadata(base_url: str) -> dict:
    return {
        "issuer": base_url,
        "authorization_endpoint": f"{base_url}/oauth/authorize",
        "token_endpoint": f"{base_url}/oauth/token",
        "registration_endpoint": f"{base_url}/oauth/register",
        "scopes_supported": sorted(SUPPORTED_SCOPES),
        "response_types_supported": ["code"],
        "grant_types_supported": ["authorization_code", "refresh_token"],
        "token_endpoint_auth_methods_supported": [
            "none",
            "client_secret_post",
            "client_secret_basic",
        ],
        "code_challenge_methods_supported": ["S256"],
    }


def _protected_resource_metadata(base_url: str) -> dict:
    resource = f"{base_url}/mcp/"
    return {
        "resource": resource,
        "authorization_servers": [base_url],
        "scopes_supported": ["mcp", "offline_access"],
        "bearer_methods_supported": ["header"],
        "resource_name": "KharchAI MCP",
    }


def _json_no_store(data: dict, status_code: int = 200) -> JSONResponse:
    return JSONResponse(
        data,
        status_code=status_code,
        headers={"Cache-Control": "no-store", "Pragma": "no-cache"},
    )


def _normalize_scope(scope: str | list[str] | None) -> list[str]:
    if isinstance(scope, list):
        scopes = [str(item) for item in scope]
    else:
        scopes = str(scope).split() if scope else DEFAULT_SCOPES
    invalid = [s for s in scopes if s not in SUPPORTED_SCOPES]
    if invalid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported OAuth scope: {' '.join(invalid)}",
        )
    return scopes or DEFAULT_SCOPES


def _rows_json(value: Any) -> list:
    if isinstance(value, list):
        return value
    if isinstance(value, str):
        try:
            loaded = json.loads(value)
            return loaded if isinstance(loaded, list) else []
        except json.JSONDecodeError:
            return []
    return []


def _load_client(client_id: str) -> dict | None:
    resp = (
        supabase.table("oauth_clients")
        .select("*")
        .eq("client_id", client_id)
        .maybe_single()
        .execute()
    )
    return resp.data


def _oauth_error(error: str, description: str, status_code: int = 400) -> JSONResponse:
    return _json_no_store(
        {"error": error, "error_description": description},
        status_code=status_code,
    )


async def _form_data(request: Request) -> dict[str, str]:
    body = (await request.body()).decode()
    parsed = parse_qs(body)
    return {key: values[-1] for key, values in parsed.items() if values}


def _basic_client_auth(request: Request) -> tuple[str | None, str | None]:
    header = request.headers.get("authorization", "")
    if not header.lower().startswith("basic "):
        return None, None
    try:
        raw = base64.b64decode(header.split(" ", 1)[1]).decode()
        client_id, client_secret = raw.split(":", 1)
        return client_id, client_secret
    except Exception:
        return None, None


def _authenticate_client(request: Request, form: dict[str, str]) -> dict | None:
    basic_id, basic_secret = _basic_client_auth(request)
    client_id = basic_id or form.get("client_id")
    client_secret = basic_secret or form.get("client_secret")
    if not client_id:
        return None

    client = _load_client(client_id)
    if not client:
        return None

    method = client.get("token_endpoint_auth_method") or "none"
    secret_hash = client.get("client_secret_hash")
    if method == "none":
        return client

    if not client_secret or not secret_hash:
        return None
    if not secrets.compare_digest(_hash_token(client_secret), secret_hash):
        return None
    return client


def _pkce_s256(verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode()).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode()


def _issue_tokens(user_id: str, client_id: str, scopes: list[str], resource: str | None) -> dict:
    access_token = ACCESS_TOKEN_PREFIX + secrets.token_urlsafe(48)
    refresh_token = REFRESH_TOKEN_PREFIX + secrets.token_urlsafe(48)
    expires_at = _now() + timedelta(seconds=settings.MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS)

    supabase.table("oauth_access_tokens").insert({
        "token_hash": _hash_token(access_token),
        "user_id": user_id,
        "client_id": client_id,
        "scopes": scopes,
        "resource": resource,
        "expires_at": expires_at.isoformat(),
    }).execute()
    supabase.table("oauth_refresh_tokens").insert({
        "token_hash": _hash_token(refresh_token),
        "user_id": user_id,
        "client_id": client_id,
        "scopes": scopes,
        "resource": resource,
    }).execute()

    return {
        "access_token": access_token,
        "token_type": "Bearer",
        "expires_in": settings.MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS,
        "refresh_token": refresh_token,
        "scope": " ".join(scopes),
    }


@router.get("/.well-known/oauth-protected-resource")
@router.get("/.well-known/oauth-protected-resource/mcp")
@router.get("/.well-known/oauth-protected-resource/mcp/")
async def protected_resource_metadata(request: Request):
    return _json_no_store(_protected_resource_metadata(_external_base_url(request)))


@router.get("/.well-known/oauth-authorization-server")
@router.get("/.well-known/openid-configuration")
async def authorization_server_metadata(request: Request):
    return _json_no_store(_metadata(_external_base_url(request)))


@router.post("/oauth/register")
async def register_client(request: Request):
    body = await request.json()
    redirect_uris = body.get("redirect_uris") or []
    if not isinstance(redirect_uris, list) or not redirect_uris:
        return _oauth_error("invalid_redirect_uri", "redirect_uris must contain at least one URI")

    method = body.get("token_endpoint_auth_method") or "none"
    if method not in {"none", "client_secret_post", "client_secret_basic"}:
        return _oauth_error("invalid_client_metadata", "Unsupported token_endpoint_auth_method")

    client_id = "kharchai_mcp_" + secrets.token_urlsafe(24)
    client_secret = None
    client_secret_hash = None
    if method != "none":
        client_secret = secrets.token_urlsafe(40)
        client_secret_hash = _hash_token(client_secret)

    scopes = _normalize_scope(body.get("scope") or "mcp offline_access")
    scope_text = " ".join(scopes)
    now = _now().isoformat()

    try:
        supabase.table("oauth_clients").insert({
            "client_id": client_id,
            "client_secret_hash": client_secret_hash,
            "client_name": body.get("client_name") or body.get("software_id") or "ChatGPT MCP Client",
            "redirect_uris": redirect_uris,
            "grant_types": body.get("grant_types") or ["authorization_code", "refresh_token"],
            "response_types": body.get("response_types") or ["code"],
            "scope": scope_text,
            "token_endpoint_auth_method": method,
            "created_at": now,
            "updated_at": now,
        }).execute()
    except Exception as exc:
        logger.exception("OAuth dynamic client registration failed")
        if "oauth_clients" in str(exc) or "schema cache" in str(exc):
            return _oauth_error(
                "server_error",
                "OAuth storage is not configured. Apply migration 015_mcp_oauth.sql.",
                status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return _oauth_error("server_error", "OAuth dynamic client registration failed", status.HTTP_500_INTERNAL_SERVER_ERROR)

    response = {
        "client_id": client_id,
        "client_id_issued_at": int(_now().timestamp()),
        "redirect_uris": redirect_uris,
        "grant_types": ["authorization_code", "refresh_token"],
        "response_types": ["code"],
        "scope": scope_text,
        "token_endpoint_auth_method": method,
    }
    if client_secret:
        response["client_secret"] = client_secret
    return _json_no_store(response, status_code=status.HTTP_201_CREATED)


@router.get("/oauth/authorize")
async def oauth_authorize_redirect(request: Request):
    return RedirectResponse(_frontend_authorize_url(request), status_code=status.HTTP_302_FOUND)


@router.post("/api/oauth/authorize")
async def complete_authorization(body: dict, user_id: str = Depends(get_current_user)):
    if body.get("response_type") != "code":
        raise HTTPException(status_code=400, detail="Only response_type=code is supported")

    client_id = body.get("client_id")
    redirect_uri = body.get("redirect_uri")
    if not client_id or not redirect_uri:
        raise HTTPException(status_code=400, detail="client_id and redirect_uri are required")

    client = _load_client(client_id)
    if not client:
        raise HTTPException(status_code=400, detail="Unknown OAuth client")

    if redirect_uri not in _rows_json(client.get("redirect_uris")):
        raise HTTPException(status_code=400, detail="redirect_uri is not registered for this client")

    scopes = _normalize_scope(body.get("scope"))
    code_challenge = body.get("code_challenge")
    code_challenge_method = body.get("code_challenge_method")
    if code_challenge and code_challenge_method != "S256":
        raise HTTPException(status_code=400, detail="Only S256 PKCE is supported")

    code = AUTH_CODE_PREFIX + secrets.token_urlsafe(48)
    expires_at = _now() + timedelta(minutes=10)
    supabase.table("oauth_authorization_codes").insert({
        "code_hash": _hash_token(code),
        "user_id": user_id,
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "scopes": scopes,
        "code_challenge": code_challenge,
        "code_challenge_method": code_challenge_method,
        "resource": body.get("resource"),
        "expires_at": expires_at.isoformat(),
    }).execute()

    params = {"code": code}
    if body.get("state"):
        params["state"] = body["state"]
    separator = "&" if "?" in redirect_uri else "?"
    return {"redirect_url": f"{redirect_uri}{separator}{urlencode(params)}"}


@router.post("/oauth/token")
async def exchange_token(request: Request):
    form = await _form_data(request)
    client = _authenticate_client(request, form)
    if not client:
        return _oauth_error("invalid_client", "Client authentication failed", status.HTTP_401_UNAUTHORIZED)

    grant_type = form.get("grant_type")
    if grant_type == "authorization_code":
        return _exchange_authorization_code(client, form)
    if grant_type == "refresh_token":
        return _exchange_refresh_token(client, form)
    return _oauth_error("unsupported_grant_type", "Unsupported grant_type")


def _exchange_authorization_code(client: dict, form: dict[str, str]) -> JSONResponse:
    code = form.get("code")
    redirect_uri = form.get("redirect_uri")
    if not code or not redirect_uri:
        return _oauth_error("invalid_request", "code and redirect_uri are required")

    resp = (
        supabase.table("oauth_authorization_codes")
        .select("*")
        .eq("code_hash", _hash_token(code))
        .maybe_single()
        .execute()
    )
    row = resp.data
    if not row or row.get("used_at") or row.get("client_id") != client["client_id"]:
        return _oauth_error("invalid_grant", "Invalid authorization code")
    if row.get("redirect_uri") != redirect_uri:
        return _oauth_error("invalid_grant", "redirect_uri does not match authorization code")
    if not _parse_dt(row.get("expires_at")) or _parse_dt(row.get("expires_at")) <= _now():
        return _oauth_error("invalid_grant", "Authorization code expired")

    code_challenge = row.get("code_challenge")
    if code_challenge:
        verifier = form.get("code_verifier")
        if not verifier or _pkce_s256(verifier) != code_challenge:
            return _oauth_error("invalid_grant", "PKCE verification failed")

    supabase.table("oauth_authorization_codes").update({
        "used_at": _now().isoformat(),
    }).eq("code_hash", _hash_token(code)).execute()

    tokens = _issue_tokens(
        user_id=row["user_id"],
        client_id=client["client_id"],
        scopes=_rows_json(row.get("scopes")) or DEFAULT_SCOPES,
        resource=row.get("resource"),
    )
    return _json_no_store(tokens)


def _exchange_refresh_token(client: dict, form: dict[str, str]) -> JSONResponse:
    refresh_token = form.get("refresh_token")
    if not refresh_token:
        return _oauth_error("invalid_request", "refresh_token is required")

    resp = (
        supabase.table("oauth_refresh_tokens")
        .select("*")
        .eq("token_hash", _hash_token(refresh_token))
        .maybe_single()
        .execute()
    )
    row = resp.data
    if not row or row.get("revoked_at") or row.get("client_id") != client["client_id"]:
        return _oauth_error("invalid_grant", "Invalid refresh token")

    expires_at = _parse_dt(row.get("expires_at"))
    if expires_at and expires_at <= _now():
        return _oauth_error("invalid_grant", "Refresh token expired")

    requested_scopes = _normalize_scope(form.get("scope")) if form.get("scope") else _rows_json(row.get("scopes"))
    original_scopes = set(_rows_json(row.get("scopes")) or DEFAULT_SCOPES)
    if not set(requested_scopes).issubset(original_scopes):
        return _oauth_error("invalid_scope", "Requested scope exceeds original grant")

    supabase.table("oauth_refresh_tokens").update({
        "revoked_at": _now().isoformat(),
    }).eq("token_hash", _hash_token(refresh_token)).execute()

    tokens = _issue_tokens(
        user_id=row["user_id"],
        client_id=client["client_id"],
        scopes=requested_scopes or DEFAULT_SCOPES,
        resource=row.get("resource"),
    )
    return _json_no_store(tokens)
