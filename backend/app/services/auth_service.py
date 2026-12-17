"""Thread-safe JSON-backed user authentication with PBKDF2-HMAC-SHA256 and JWT."""

from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import os
from pathlib import Path
import threading
from uuid import uuid4

import jwt

from app.core.config import Settings
from app.core.exceptions import AppException
from app.schemas.auth import AuthResponse, UserOut

PBKDF2_ITERATIONS = 200_000
DEMO_USER_NAME = "DocuMind Demo"
DEMO_USER_EMAIL = "demo@documind.ai"
DEMO_USER_PASSWORD = "DocuMindDemo123!"


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _hash_password(password: str) -> str:
    salt = os.urandom(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )
    return f"{salt.hex()}${derived.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, hash_hex = stored_hash.split("$", 1)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
    except (ValueError, TypeError):
        return False

    derived = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )
    return hmac.compare_digest(derived, expected)


class AuthService:
    """Manages user registration, credential verification, and JWT issuance."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._db_path = Path(settings.USERS_DB_PATH)
        self._lock = threading.RLock()
        self.ensure_demo_user()

    def _read_users(self) -> dict[str, dict]:
        if not self._db_path.is_file():
            return {}
        try:
            raw = self._db_path.read_text(encoding="utf-8").strip()
            if not raw:
                return {}
            data = json.loads(raw)
            return data if isinstance(data, dict) else {}
        except (json.JSONDecodeError, OSError):
            return {}

    def _write_users(self, users: dict[str, dict]) -> None:
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        temp_path = self._db_path.with_name(
            f".{self._db_path.name}.{uuid4().hex}.tmp"
        )
        temp_path.write_text(
            json.dumps(users, indent=2),
            encoding="utf-8",
        )
        os.replace(temp_path, self._db_path)

    def ensure_demo_user(self) -> dict:
        """Create the pre-seeded demo account if it does not exist yet."""
        with self._lock:
            users = self._read_users()
            existing = users.get(DEMO_USER_EMAIL)
            if existing is not None:
                return existing

            demo_record = {
                "id": f"usr_{uuid4().hex[:12]}",
                "name": DEMO_USER_NAME,
                "email": DEMO_USER_EMAIL,
                "role": "demo",
                "password_hash": _hash_password(DEMO_USER_PASSWORD),
                "created_at": _utc_now().isoformat(),
            }
            users[DEMO_USER_EMAIL] = demo_record
            self._write_users(users)
            return demo_record

    @staticmethod
    def _to_user_out(record: dict) -> UserOut:
        return UserOut(
            id=record["id"],
            name=record["name"],
            email=record["email"],
            role=record.get("role", "user"),
            created_at=record["created_at"],
        )

    def _issue_auth_response(self, record: dict) -> AuthResponse:
        now = _utc_now()
        expire_minutes = self._settings.JWT_EXPIRE_MINUTES
        expires_at = now + timedelta(minutes=expire_minutes)

        payload = {
            "sub": record["id"],
            "email": record["email"],
            "role": record.get("role", "user"),
            "iat": int(now.timestamp()),
            "exp": int(expires_at.timestamp()),
        }
        token = jwt.encode(
            payload,
            self._settings.JWT_SECRET_KEY,
            algorithm=self._settings.JWT_ALGORITHM,
        )
        return AuthResponse(
            access_token=token,
            token_type="bearer",
            expires_in=expire_minutes * 60,
            user=self._to_user_out(record),
        )

    def register(self, name: str, email: str, password: str) -> AuthResponse:
        normalized_email = email.strip().lower()
        with self._lock:
            users = self._read_users()
            if normalized_email in users:
                raise AppException(
                    status_code=409,
                    error_code="user_already_exists",
                    detail="An account with this email already exists.",
                )

            record = {
                "id": f"usr_{uuid4().hex[:12]}",
                "name": name.strip(),
                "email": normalized_email,
                "role": "user",
                "password_hash": _hash_password(password),
                "created_at": _utc_now().isoformat(),
            }
            users[normalized_email] = record
            self._write_users(users)

        return self._issue_auth_response(record)

    def login(self, email: str, password: str) -> AuthResponse:
        normalized_email = email.strip().lower()
        with self._lock:
            users = self._read_users()
            record = users.get(normalized_email)

        if record is None or not _verify_password(password, record.get("password_hash", "")):
            raise AppException(
                status_code=401,
                error_code="invalid_credentials",
                detail="Invalid email or password.",
            )

        return self._issue_auth_response(record)

    def demo_login(self) -> AuthResponse:
        record = self.ensure_demo_user()
        return self._issue_auth_response(record)

    def get_user_from_token(self, token: str) -> UserOut:
        try:
            payload = jwt.decode(
                token,
                self._settings.JWT_SECRET_KEY,
                algorithms=[self._settings.JWT_ALGORITHM],
            )
        except jwt.ExpiredSignatureError as exc:
            raise AppException(
                status_code=401,
                error_code="token_expired",
                detail="Authentication token has expired.",
            ) from exc
        except jwt.InvalidTokenError as exc:
            raise AppException(
                status_code=401,
                error_code="invalid_token",
                detail="Invalid authentication token.",
            ) from exc

        email = str(payload.get("email", "")).strip().lower()
        user_id = str(payload.get("sub", "")).strip()
        if not email or not user_id:
            raise AppException(
                status_code=401,
                error_code="invalid_token",
                detail="Authentication token is missing required claims.",
            )

        with self._lock:
            users = self._read_users()
            record = users.get(email)

        if record is None or record.get("id") != user_id:
            raise AppException(
                status_code=401,
                error_code="invalid_token",
                detail="Authenticated user could not be found.",
            )

        return self._to_user_out(record)
