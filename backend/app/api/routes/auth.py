"""Authentication endpoints."""

from fastapi import APIRouter, Depends, status

from app.api.deps import get_auth_service, get_current_user
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserOut
from app.services.auth_service import AuthService

router = APIRouter()


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: RegisterRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    """Register a new user account and issue an access token."""
    return auth_service.register(
        name=payload.name,
        email=payload.email,
        password=payload.password,
    )


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    """Authenticate an existing user and issue an access token."""
    return auth_service.login(
        email=payload.email,
        password=payload.password,
    )


@router.post("/demo", response_model=AuthResponse)
def demo_login(
    auth_service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    """Authenticate instantly as the pre-seeded DocuMind demo user."""
    return auth_service.demo_login()


@router.get("/me", response_model=UserOut)
def get_me(current_user: UserOut = Depends(get_current_user)) -> UserOut:
    """Return the currently authenticated user's profile."""
    return current_user
