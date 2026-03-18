"""
Authentication module for ExecutiveEdge.
Verifies Supabase JWT tokens issued by Supabase Auth on the frontend.
Supports both HS256 (symmetric) and ES256 (asymmetric) JWTs.
"""

import jwt
import requests
from jwt import PyJWK
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer

import settings

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=True)

# Cache the JWKS public key so we don't fetch it on every request
_jwks_cache: dict = {}


def _get_es256_key(kid: str):
    """Fetch and cache the ES256 public key from Supabase JWKS endpoint."""
    if kid in _jwks_cache:
        return _jwks_cache[kid]

    jwks_url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
    resp = requests.get(jwks_url, timeout=5)
    resp.raise_for_status()
    jwks = resp.json()

    for key_data in jwks.get("keys", []):
        jwk = PyJWK(key_data)
        _jwks_cache[key_data.get("kid", "")] = jwk.key

    return _jwks_cache.get(kid)


async def get_current_user(token: str = Depends(oauth2_scheme)) -> str:
    """
    Decode the Supabase JWT and return the user's UUID (the 'sub' claim).
    This is used as a FastAPI dependency in all authenticated endpoints.
    """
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
                raise credentials_exception
            payload = jwt.decode(
                token,
                public_key,
                algorithms=["ES256"],
                options={"verify_aud": False},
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
            )

        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
        return user_id

    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise credentials_exception
