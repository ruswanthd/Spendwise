import secrets
from typing import Optional

from fastapi import Depends, HTTPException, Request, status
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.user import User

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def _extract_token(request: Request) -> tuple[Optional[str], bool]:
    """Return (token, came_from_cookie)."""
    settings = get_settings()
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip(), False
    cookie_token = request.cookies.get(settings.AUTH_COOKIE_NAME)
    if cookie_token:
        return cookie_token, True
    return None, False


def verify_csrf_if_cookie(request: Request) -> None:
    """Enforce double-submit CSRF check on state-changing requests authenticated via cookie."""
    if request.method in SAFE_METHODS:
        return
    settings = get_settings()
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        # Bearer header tokens are immune to CSRF
        return
    if settings.AUTH_COOKIE_NAME not in request.cookies:
        return
    csrf_cookie = request.cookies.get(settings.CSRF_COOKIE_NAME)
    csrf_header = request.headers.get("X-CSRF-Token")
    if not csrf_cookie or not csrf_header or not secrets.compare_digest(csrf_cookie, csrf_header):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid or missing CSRF token. Please refresh the page and try again.",
        )


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    token, came_from_cookie = _extract_token(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )

    if came_from_cookie:
        verify_csrf_if_cookie(request)

    try:
        payload = decode_access_token(token)
        sub = payload.get("sub")
        if sub is None:
            raise ValueError("Missing subject claim")
        user_id = int(sub)
    except (InvalidTokenError, ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid. Please sign in again.",
        )

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found. Please sign in again.",
        )
    return user
