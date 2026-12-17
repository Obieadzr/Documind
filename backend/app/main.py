"""FastAPI application entrypoint, lifespan management, CORS, and error handlers."""

import asyncio
from contextlib import asynccontextmanager, suppress
import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import api_router
from app.core.config import Settings, get_settings
from app.core.exceptions import AppException
from app.schemas.response import ErrorResponse
from app.services.auth_service import AuthService
from app.services.document_service import DocumentService
from app.services.inference_service import InferenceService

logger = logging.getLogger("documind.app")


def _error_json(status_code: int, error_code: str, detail: str) -> JSONResponse:
    payload = ErrorResponse(
        detail=detail,
        error_code=error_code,
        status_code=status_code,
    )
    return JSONResponse(
        status_code=status_code,
        content=payload.model_dump(),
    )


async def _periodic_cleanup(document_service: DocumentService, interval_seconds: int = 60) -> None:
    while True:
        await asyncio.sleep(interval_seconds)
        document_service.cleanup_expired()


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = custom_settings or get_settings()

    @asynccontextmanager
    async def lifespan(app_instance: FastAPI):
        settings.UPLOAD_TEMP_DIR.mkdir(parents=True, exist_ok=True)
        settings.USERS_DB_PATH.parent.mkdir(parents=True, exist_ok=True)

        auth_service = AuthService(settings=settings)
        inference_service = InferenceService(settings=settings)
        inference_service.initialize(skip_model_load=settings.SKIP_MODEL_LOAD)
        document_service = DocumentService(
            settings=settings,
            inference_service=inference_service,
        )

        app_instance.state.settings = settings
        app_instance.state.auth_service = auth_service
        app_instance.state.inference_service = inference_service
        app_instance.state.document_service = document_service

        cleanup_task = asyncio.create_task(_periodic_cleanup(document_service))
        try:
            yield
        finally:
            cleanup_task.cancel()
            with suppress(asyncio.CancelledError):
                await cleanup_task
            document_service.cleanup_all()

    application = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.exception_handler(AppException)
    async def app_exception_handler(_: Request, exc: AppException) -> JSONResponse:
        return _error_json(exc.status_code, exc.error_code, exc.detail)

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        first_error = exc.errors()[0] if exc.errors() else {}
        message = first_error.get("msg", "Request validation failed.")
        return _error_json(422, "validation_error", str(message))

    @application.exception_handler(HTTPException)
    async def http_exception_handler(_: Request, exc: HTTPException) -> JSONResponse:
        return _error_json(exc.status_code, "http_error", str(exc.detail))

    @application.exception_handler(ValueError)
    async def value_error_handler(_: Request, exc: ValueError) -> JSONResponse:
        return _error_json(400, "bad_request", str(exc))

    @application.exception_handler(FileNotFoundError)
    async def file_not_found_handler(_: Request, exc: FileNotFoundError) -> JSONResponse:
        return _error_json(404, "not_found", str(exc))

    @application.exception_handler(Exception)
    async def unexpected_exception_handler(_: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled exception (%s)", type(exc).__name__)
        return _error_json(
            500,
            "internal_server_error",
            "An unexpected internal error occurred.",
        )

    application.include_router(api_router, prefix=settings.API_V1_PREFIX)
    return application


app = create_app()
