"""Document upload and metadata schemas."""

from pydantic import BaseModel, Field


class DocumentUploadResponse(BaseModel):
    document_id: str
    filename: str
    status: str
    page_count: int
    ocr_word_count: int
    average_ocr_confidence: float
    file_size_bytes: int
    mime_type: str
    expires_at: str
    ocr_preview_words: list[str] = Field(default_factory=list)
