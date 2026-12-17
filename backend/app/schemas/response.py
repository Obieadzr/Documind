"""Shared health and error response schemas."""

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    model_initialized: bool
    device: str
    ocr_configured: bool
    model_name: str


class ErrorResponse(BaseModel):
    detail: str
    error_code: str
    status_code: int
