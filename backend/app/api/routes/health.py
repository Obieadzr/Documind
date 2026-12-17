"""Health check endpoint."""

from fastapi import APIRouter, Depends

from app.api.deps import get_app_settings, get_inference_service
from app.core.config import Settings
from app.schemas.response import HealthResponse
from app.services.inference_service import InferenceService

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
def health_check(
    settings: Settings = Depends(get_app_settings),
    inference_service: InferenceService = Depends(get_inference_service),
) -> HealthResponse:
    """Return service readiness, model device, and OCR configuration status."""
    model_ready = inference_service.model_initialized
    status = "ok" if model_ready else "degraded"
    return HealthResponse(
        status=status,
        model_initialized=model_ready,
        device=inference_service.device,
        ocr_configured=inference_service.check_ocr_configured(),
        model_name=settings.MODEL_NAME,
    )
