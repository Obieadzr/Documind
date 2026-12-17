"""Shared FastAPI dependencies for accessing app services and auth state."""

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import Settings
from app.core.exceptions import AppException
from app.schemas.auth import UserOut
from app.services.auth_service import AuthService
from app.services.document_service import DocumentService
from app.services.inference_service import InferenceService

_bearer_scheme = HTTPBearer(auto_error=False)


def get_app_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_auth_service(request: Request) -> AuthService:
    return request.app.state.auth_service


def get_inference_service(request: Request) -> InferenceService:
    return request.app.state.inference_service


def get_document_service(request: Request) -> DocumentService:
    return request.app.state.document_service


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    auth_service: AuthService = Depends(get_auth_service),
) -> UserOut:
    """Enforce a valid Bearer JWT and return the authenticated user."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise AppException(
            status_code=401,
            error_code="unauthorized",
            detail="Authentication credentials were not provided.",
        )
    return auth_service.get_user_from_token(credentials.credentials)


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    auth_service: AuthService = Depends(get_auth_service),
) -> UserOut | None:
    """Attach the authenticated user if a valid Bearer JWT is supplied; otherwise None."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        return None
    try:
        return auth_service.get_user_from_token(credentials.credentials)
    except AppException:
        return None
