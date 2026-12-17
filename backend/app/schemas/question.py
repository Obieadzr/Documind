"""Question answering request and response schemas."""

from pydantic import BaseModel, Field


class QuestionRequest(BaseModel):
    document_id: str = Field(..., min_length=1, max_length=128)
    question: str = Field(..., max_length=1000)


class QuestionResponse(BaseModel):
    document_id: str
    question: str
    answer: str
    span_score: float
    document_type: str
    ocr_word_count: int
    ocr_page_count: int
    average_ocr_confidence: float
    model_name: str
