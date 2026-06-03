"""
Authentication module for KharchAI.
Verifies Supabase JWT tokens issued by Supabase Auth on the frontend.
Supports both HS256 (symmetric) and ES256 (asymmetric) JWTs.
"""

import logging

import jwt
import requests
from jwt import PyJWK
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer

import settings

logger = logging.getLogger(__name__)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=True)

# Cache the JWKS public key so we don't fetch it on every request
_jwks_cache: dict = {}


def _get_es256_key(kid: str):
    """Fetch and cache the ES256 public key from Supabase JWKS endpoint."""
    if kid in _jwks_cache:
        return _jwks_cache[kid]

    jwks_url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
    try:
        resp = requests.get(jwks_url, timeout=5)
        resp.raise_for_status()
        jwks = resp.json()
    except Exception as e:
        logger.error(f"Failed to fetch JWKS from {jwks_url}: {e}")
        return None

    for key_data in jwks.get("keys", []):
        jwk = PyJWK(key_data)
        _jwks_cache[key_data.get("kid", "")] = jwk.key

    return _jwks_cache.get(kid)


def decode_supabase_token(token: str) -> dict:
    """Validate a Supabase JWT and return its claims."""
    header = {}
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        # Peek at the header to determine the algorithm
        header = jwt.get_unverified_header(token)
        alg = header.get("alg", "HS256")

        if alg == "ES256":
            kid = header.get("kid", "")
            public_key = _get_es256_key(kid)
            if not public_key:
                logger.error(f"ES256 key not found for kid={kid}")
                raise credentials_exception
            payload = jwt.decode(
                token,
                public_key,
                algorithms=["ES256"],
                options={"verify_aud": False},
                leeway=30,  # tolerate up to 30s clock skew
            )
        else:
            # Fallback to HS256 with the JWT secret
            if not settings.SUPABASE_JWT_SECRET:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Server misconfiguration: JWT secret not set",
                )
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=[settings.SUPABASE_JWT_ALGORITHM],
                options={"verify_aud": False},
                leeway=30,  # tolerate up to 30s clock skew
            )

        return payload

    except jwt.ExpiredSignatureError:
        logger.warning("JWT expired")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError as e:
        logger.warning(f"JWT invalid: {e} (alg={header.get('alg', '?')})")
        raise credentials_exception


def _bootstrap_profile_from_payload(payload: dict) -> None:
    user_id = payload.get("sub")
    if not user_id:
        return
    try:
        from core.profile_bootstrap import ensure_profile_for_user

        user_meta = payload.get("user_metadata") or {}
        ensure_profile_for_user(
            user_id=user_id,
            email=payload.get("email"),
            full_name=user_meta.get("full_name") or user_meta.get("name"),
            avatar_url=user_meta.get("avatar_url") or user_meta.get("picture"),
        )
    except Exception as e:
        logger.warning(f"Profile bootstrap skipped for user {user_id}: {e}")


async def get_current_user_claims(token: str = Depends(oauth2_scheme)) -> dict:
    payload = decode_supabase_token(token)
    if not payload.get("sub"):
        logger.error("JWT valid but missing 'sub' claim")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    _bootstrap_profile_from_payload(payload)
    return payload


async def get_current_user(token: str = Depends(oauth2_scheme)) -> str:
    """
    Decode the Supabase JWT and return the user's UUID (the 'sub' claim).
    This is used as a FastAPI dependency in all authenticated endpoints.
    """
    payload = decode_supabase_token(token)
    user_id: str = payload.get("sub")
    if user_id is None:
        logger.error("JWT valid but missing 'sub' claim")
        credentials_exception = HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
        raise credentials_exception
    _bootstrap_profile_from_payload(payload)
    return user_id
