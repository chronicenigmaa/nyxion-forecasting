"""
Verify Clerk-issued JWTs using the Clerk PEM public key.

How to get your public key:
  Clerk Dashboard → API Keys → Show JWT public key (PEM format)
  Paste it as CLERK_PEM_PUBLIC_KEY in your .env (keep the newlines as \n)
"""

import os
import json
import httpx
from jose import jwt, JWTError
from dotenv import load_dotenv

load_dotenv()

# Option A: static PEM (simpler, works for most cases)
CLERK_PEM_PUBLIC_KEY = os.getenv("CLERK_PEM_PUBLIC_KEY", "")

# Option B: JWKS endpoint (auto-rotates keys) — set CLERK_JWKS_URL instead
CLERK_JWKS_URL = os.getenv("CLERK_JWKS_URL", "")  # e.g. https://<yourapp>.clerk.accounts.dev/.well-known/jwks.json

_jwks_cache: dict = {}


def _get_jwks() -> dict:
    global _jwks_cache
    if _jwks_cache:
        return _jwks_cache
    resp = httpx.get(CLERK_JWKS_URL, timeout=5)
    resp.raise_for_status()
    _jwks_cache = resp.json()
    return _jwks_cache


def verify_clerk_token(token: str) -> dict | None:
    """
    Verify a Clerk JWT and return the decoded payload.
    Returns None if invalid.
    """
    try:
        if CLERK_PEM_PUBLIC_KEY:
            # Static PEM — most straightforward
            pem = CLERK_PEM_PUBLIC_KEY.replace("\\n", "\n")
            payload = jwt.decode(
                token,
                pem,
                algorithms=["RS256"],
                options={"verify_aud": False},
            )
        elif CLERK_JWKS_URL:
            # JWKS — auto key rotation
            header = jwt.get_unverified_header(token)
            kid = header.get("kid")
            jwks = _get_jwks()
            key = next((k for k in jwks["keys"] if k["kid"] == kid), None)
            if not key:
                return None
            payload = jwt.decode(
                token,
                key,
                algorithms=["RS256"],
                options={"verify_aud": False},
            )
        else:
            raise ValueError("Neither CLERK_PEM_PUBLIC_KEY nor CLERK_JWKS_URL is set.")

        return payload

    except (JWTError, Exception) as e:
        print(f"[auth] Token verification failed: {e}")
        return None
