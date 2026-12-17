"""Document question answering endpoint."""

from fastapi import APIRouter, Depends

from app.api.deps import (
    get_app_settings,
    get_document_service,
    get_inference_service,
    get_optional_user,
)
from app.core.config import Settings
from app.core.exceptions import AppException
from app.schemas.auth import UserOut
from app.schemas.question import QuestionRequest, QuestionResponse
from app.services.document_service import DocumentService
from app.services.inference_service import InferenceService
from Src.utils.validation import validate_question

router = APIRouter()


@router.post("/ask", response_model=QuestionResponse)
def ask_question(
    payload: QuestionRequest,
    _: UserOut | None = Depends(get_optional_user),
    settings: Settings = Depends(get_app_settings),
    document_service: DocumentService = Depends(get_document_service),
    inference_service: InferenceService = Depends(get_inference_service),
) -> QuestionResponse:
    """Answer a question using cached document OCR data without re-running OCR."""
    try:
        cleaned_question = validate_question(payload.question)
    except ValueError as exc:
        raise AppException(
            status_code=422,
            error_code="invalid_question",
            detail=str(exc),
        ) from exc

    doc = document_service.get_document(payload.document_id)
    prediction = inference_service.answer_question(
        processed_image=doc.processed_image,
        words=doc.words,
        boxes=doc.boxes,
        question=cleaned_question,
        ocr_result=doc.ocr_result,
    )
    return QuestionResponse(
        document_id=doc.document_id,
        question=prediction["question"],
        answer=prediction["answer"],
        span_score=prediction["span_score"],
        document_type=prediction["document_type"],
        ocr_word_count=prediction["ocr_word_count"],
        ocr_page_count=prediction["ocr_page_count"],
        average_ocr_confidence=prediction["average_ocr_confidence"],
        model_name=settings.MODEL_NAME,
    )
