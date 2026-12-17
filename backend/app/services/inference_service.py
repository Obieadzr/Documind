"""Singleton inference service wrapping Src.models.inference.DocVQAPredictor."""

import logging
from pathlib import Path
import threading
from typing import Any, Callable

import torch

from app.core.config import Settings
from app.core.exceptions import AppException
from Src.models.inference import DEVICE, MAX_LENGTH, DocVQAPredictor
from Src.utils.azure_config import get_azure_settings
from Src.utils.validation import validate_question

logger = logging.getLogger("documind.inference")


class InferenceService:
    """Thread-safe singleton managing model initialization, OCR prep, and QA inference."""

    _instance: "InferenceService | None" = None
    _instance_lock = threading.Lock()

    def __new__(cls, *args: Any, **kwargs: Any) -> "InferenceService":
        if cls._instance is None:
            with cls._instance_lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._initialized_state = False
        return cls._instance

    def __init__(self, settings: Settings | None = None) -> None:
        if getattr(self, "_initialized_state", False):
            if settings is not None:
                self._settings = settings
            return

        self._settings = settings
        self.predictor: Any = None
        self.model_initialized: bool = False
        self.device: str = str(DEVICE)
        self.init_error: str | None = None

        self._init_lock = threading.Lock()
        self._azure_init_lock = threading.Lock()
        self._inference_lock = threading.Lock()
        self._initialized_state = True

    def initialize(
        self,
        skip_model_load: bool | None = None,
        predictor_factory: Callable[[], Any] | None = None,
    ) -> None:
        """Load DocVQAPredictor once across the application lifecycle."""
        if self.model_initialized and self.predictor is not None:
            return

        should_skip = (
            skip_model_load
            if skip_model_load is not None
            else (self._settings.SKIP_MODEL_LOAD if self._settings else False)
        )

        with self._init_lock:
            if self.model_initialized and self.predictor is not None:
                return

            if should_skip and predictor_factory is None:
                self.init_error = None
                logger.info("SKIP_MODEL_LOAD=true; skipping model weight initialization.")
                return

            try:
                factory = predictor_factory or DocVQAPredictor
                self.predictor = factory()
                self.model_initialized = True
                self.device = str(DEVICE)
                self.init_error = None
                logger.info("DocVQAPredictor initialized successfully on %s.", self.device)
            except Exception as exc:
                self.predictor = None
                self.model_initialized = False
                self.init_error = type(exc).__name__
                logger.error("Failed to initialize DocVQAPredictor: %s", type(exc).__name__)

    def set_predictor(self, predictor: Any) -> None:
        """Attach a predictor instance directly (used in testing)."""
        with self._init_lock:
            self.predictor = predictor
            self.model_initialized = predictor is not None
            self.init_error = None

    def reset(self) -> None:
        """Reset predictor state (intended for test isolation)."""
        with self._init_lock:
            self.predictor = None
            self.model_initialized = False
            self.init_error = None
            self.device = str(DEVICE)

    @staticmethod
    def check_ocr_configured() -> bool:
        """Verify Azure Document Intelligence credentials exist without exposing values."""
        try:
            endpoint, api_key = get_azure_settings()
            return bool(endpoint and api_key)
        except Exception:
            return False

    def prepare_document(
        self,
        image_path: Path,
    ) -> tuple[Any, list[str], list[list[int]], dict[str, Any]]:
        """Run image preprocessing and Azure OCR once for an uploaded document."""
        if not self.model_initialized or self.predictor is None:
            raise AppException(
                status_code=503,
                error_code="model_not_ready",
                detail="Document QA model is not initialized.",
            )

        try:
            if getattr(self.predictor, "azure_ocr", None) is None:
                with self._azure_init_lock:
                    return self.predictor.load_azure_document(image_path)
            return self.predictor.load_azure_document(image_path)
        except AppException:
            raise
        except FileNotFoundError as exc:
            message = str(exc)
            if "Environment file not found" in message:
                raise AppException(
                    status_code=503,
                    error_code="ocr_not_configured",
                    detail="Azure OCR credentials are not configured on the server.",
                ) from exc
            raise AppException(
                status_code=404,
                error_code="document_not_found",
                detail="Uploaded image file could not be found for OCR processing.",
            ) from exc
        except ValueError as exc:
            message = str(exc)
            if "Azure credentials missing" in message:
                raise AppException(
                    status_code=503,
                    error_code="ocr_not_configured",
                    detail="Azure OCR credentials are not configured on the server.",
                ) from exc
            if "no valid words" in message.lower() or "do not match" in message.lower():
                raise AppException(
                    status_code=422,
                    error_code="ocr_no_text",
                    detail=message,
                ) from exc
            raise AppException(
                status_code=502,
                error_code="ocr_service_error",
                detail="Azure OCR failed to extract readable layout from the document.",
            ) from exc
        except Exception as exc:
            logger.error("Azure OCR extraction failed: %s", type(exc).__name__)
            raise AppException(
                status_code=502,
                error_code="ocr_service_error",
                detail="Azure Document Intelligence OCR service failed. Please try again.",
            ) from exc

    def answer_question(
        self,
        processed_image: Any,
        words: list[str],
        boxes: list[list[int]],
        question: str,
        ocr_result: dict[str, Any],
    ) -> dict[str, Any]:
        """Run LayoutLMv3 QA inference using cached preprocessed image and OCR words/boxes."""
        try:
            cleaned_question = validate_question(question)
        except ValueError as exc:
            raise AppException(
                status_code=422,
                error_code="invalid_question",
                detail=str(exc),
            ) from exc

        if not self.model_initialized or self.predictor is None:
            raise AppException(
                status_code=503,
                error_code="model_not_ready",
                detail="Document QA model is not initialized.",
            )

        if len(words) != len(boxes) or not words:
            raise AppException(
                status_code=422,
                error_code="invalid_ocr_cache",
                detail="Cached OCR words and bounding boxes are invalid or empty.",
            )

        with self._inference_lock:
            with torch.inference_mode():
                encoding = self.predictor.processor(
                    images=processed_image,
                    text=cleaned_question,
                    text_pair=words,
                    boxes=boxes,
                    truncation=True,
                    padding="max_length",
                    max_length=MAX_LENGTH,
                    return_tensors="pt",
                )
                encoding = encoding.to(DEVICE)
                outputs = self.predictor.model(**encoding)
                decoded = self.predictor.decode_answer(
                    encoding=encoding,
                    start_logits=outputs.start_logits[0],
                    end_logits=outputs.end_logits[0],
                    words=words,
                )

        confidences = ocr_result.get("confidences") or []
        avg_confidence = (
            round(sum(confidences) / len(confidences), 4)
            if confidences
            else 0.0
        )

        return {
            "question": cleaned_question,
            "answer": decoded["answer"],
            "span_score": float(decoded["span_score"]),
            "document_type": "azure_document",
            "ocr_word_count": len(words),
            "ocr_page_count": int(ocr_result.get("page_count", 1)),
            "average_ocr_confidence": avg_confidence,
        }
