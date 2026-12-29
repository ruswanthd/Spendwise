from datetime import datetime, timedelta, timezone
import re
import secrets
from typing import Any, Dict, Optional

import bcrypt
import jwt

from app.core.config import get_settings

PASSWORD_POLICY_ERROR = (
    "Password must be at least 8 characters long and include an uppercase letter, "
    "a lowercase letter, a number, and a special character."
)


def validate_password_strength(password: str) -> None:
    if len(password) < 8:
        raise ValueError(PASSWORD_POLICY_ERROR)
    if not re.search(r"[A-Z]", password):
        raise ValueError(PASSWORD_POLICY_ERROR)
    if not re.search(r"[a-z]", password):
        raise ValueError(PASSWORD_POLICY_ERROR)
    if not re.search(r"\d", password):
        raise ValueError(PASSWORD_POLICY_ERROR)
    if not re.search(r"[^A-Za-z0-9]", password):
        raise ValueError(PASSWORD_POLICY_ERROR)


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except ValueError:
        return False


def create_access_token(
    subject: str,
    expires_delta: Optional[timedelta] = None,
    extra_claims: Optional[Dict[str, Any]] = None,
) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    payload: Dict[str, Any] = {
        "sub": str(subject),
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "jti": secrets.token_hex(12),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Dict[str, Any]:
    settings = get_settings()
    return jwt.decode(
        token,
        settings.SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
    )


def generate_csrf_token() -> str:
    return secrets.token_urlsafe(32)
