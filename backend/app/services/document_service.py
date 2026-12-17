"""Document upload validation, temp file storage, and cached OCR management."""

from collections import OrderedDict
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
import threading
from typing import Any
from uuid import uuid4

from fastapi import UploadFile

from app.core.config import Settings
from app.core.exceptions import AppException
from app.schemas.document import DocumentUploadResponse
from app.services.inference_service import InferenceService
from Src.utils.validation import SUPPORTED_IMAGE_TYPES, validate_image

_EXT_TO_MIME = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".tif": "image/tiff",
    ".tiff": "image/tiff",
    ".bmp": "image/bmp",
}
_CHUNK_SIZE = 64 * 1024
_MAX_EXPIRED_HISTORY = 2000


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class CachedDocument:
    """In-memory cached document metadata, preprocessed image, and OCR outputs."""

    document_id: str
    filename: str
    file_path: Path
    mime_type: str
    file_size_bytes: int
    processed_image: Any
    words: list[str]
    boxes: list[list[int]]
    ocr_result: dict[str, Any]
    page_count: int
    ocr_word_count: int
    average_ocr_confidence: float
    created_at: datetime
    expires_at: datetime
    owner_id: str | None = None


class DocumentService:
    """Handles secure temp uploads, PIL verification, OCR caching, and TTL cleanup."""

    def __init__(self, settings: Settings, inference_service: InferenceService) -> None:
        self._settings = settings
        self._inference_service = inference_service
        self._upload_dir = Path(settings.UPLOAD_TEMP_DIR)
        self._upload_dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._documents: dict[str, CachedDocument] = {}
        self._expired_ids: OrderedDict[str, datetime] = OrderedDict()

    def _record_expired_id(self, document_id: str, expired_at: datetime) -> None:
        self._expired_ids[document_id] = expired_at
        self._expired_ids.move_to_end(document_id)
        while len(self._expired_ids) > _MAX_EXPIRED_HISTORY:
            self._expired_ids.popitem(last=False)

    @staticmethod
    def _delete_file_safely(file_path: Path) -> None:
        try:
            file_path.unlink(missing_ok=True)
        except OSError:
            pass

    def cleanup_expired(self) -> int:
        """Delete expired cached documents and their temporary files."""
        now = _utc_now()
        removed = 0
        with self._lock:
            expired_keys = [
                doc_id
                for doc_id, doc in self._documents.items()
                if doc.expires_at <= now
            ]
            for doc_id in expired_keys:
                doc = self._documents.pop(doc_id)
                self._record_expired_id(doc_id, doc.expires_at)
                self._delete_file_safely(doc.file_path)
                removed += 1
        return removed

    def cleanup_all(self) -> None:
        """Delete all active temporary files during shutdown."""
        with self._lock:
            for doc in self._documents.values():
                self._delete_file_safely(doc.file_path)
            self._documents.clear()

    async def upload_document(
        self,
        upload_file: UploadFile,
        owner_id: str | None = None,
    ) -> DocumentUploadResponse:
        """Validate, store, verify with PIL, and run OCR once for an uploaded image."""
        self.cleanup_expired()

        raw_filename = Path(upload_file.filename or "").name
        if not raw_filename:
            raise AppException(
                status_code=400,
                error_code="invalid_filename",
                detail="Uploaded file must include a valid filename.",
            )

        ext = Path(raw_filename).suffix.lower()
        if ext not in SUPPORTED_IMAGE_TYPES:
            raise AppException(
                status_code=400,
                error_code="unsupported_file_type",
                detail="Unsupported image format. Use PNG, JPG, JPEG, TIFF, or BMP.",
            )

        max_bytes = self._settings.MAX_UPLOAD_SIZE_BYTES
        chunks: list[bytes] = []
        total_bytes = 0

        try:
            while True:
                chunk = await upload_file.read(_CHUNK_SIZE)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > max_bytes:
                    raise AppException(
                        status_code=413,
                        error_code="file_too_large",
                        detail=f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
                    )
                chunks.append(chunk)
        finally:
            await upload_file.close()

        if total_bytes == 0:
            raise AppException(
                status_code=400,
                error_code="invalid_image",
                detail="Uploaded file is empty.",
            )

        document_id = f"doc_{uuid4().hex}"
        safe_filename = f"{document_id}{ext}"
        self._upload_dir.mkdir(parents=True, exist_ok=True)
        temp_path = self._upload_dir / safe_filename
        temp_path.write_bytes(b"".join(chunks))

        try:
            try:
                validate_image(temp_path)
            except (ValueError, FileNotFoundError) as exc:
                raise AppException(
                    status_code=400,
                    error_code="invalid_image",
                    detail=str(exc),
                ) from exc

            processed_image, words, boxes, ocr_result = self._inference_service.prepare_document(
                temp_path
            )
        except Exception:
            self._delete_file_safely(temp_path)
            raise

        confidences = ocr_result.get("confidences") or []
        avg_confidence = (
            round(sum(confidences) / len(confidences), 4)
            if confidences
            else 0.0
        )
        page_count = int(ocr_result.get("page_count", 1))
        mime_type = _EXT_TO_MIME.get(ext, "application/octet-stream")
        now = _utc_now()
        expires_at = now + timedelta(seconds=self._settings.DOCUMENT_TTL_SECONDS)

        cached = CachedDocument(
            document_id=document_id,
            filename=raw_filename,
            file_path=temp_path,
            mime_type=mime_type,
            file_size_bytes=total_bytes,
            processed_image=processed_image,
            words=words,
            boxes=boxes,
            ocr_result=ocr_result,
            page_count=page_count,
            ocr_word_count=len(words),
            average_ocr_confidence=avg_confidence,
            created_at=now,
            expires_at=expires_at,
            owner_id=owner_id,
        )

        with self._lock:
            self._documents[document_id] = cached

        return DocumentUploadResponse(
            document_id=document_id,
            filename=raw_filename,
            status="ready",
            page_count=page_count,
            ocr_word_count=len(words),
            average_ocr_confidence=avg_confidence,
            file_size_bytes=total_bytes,
            mime_type=mime_type,
            expires_at=expires_at.isoformat(),
            ocr_preview_words=words[:30],
        )

    def get_document(self, document_id: str) -> CachedDocument:
        """Retrieve a non-expired cached document or raise 410/404."""
        self.cleanup_expired()

        with self._lock:
            if document_id in self._expired_ids:
                raise AppException(
                    status_code=410,
                    error_code="document_expired",
                    detail="Document session has expired. Please upload the document again.",
                )

            doc = self._documents.get(document_id)
            if doc is None:
                raise AppException(
                    status_code=404,
                    error_code="document_not_found",
                    detail=f"Document '{document_id}' was not found.",
                )

            if doc.expires_at <= _utc_now():
                self._documents.pop(document_id, None)
                self._record_expired_id(document_id, doc.expires_at)
                self._delete_file_safely(doc.file_path)
                raise AppException(
                    status_code=410,
                    error_code="document_expired",
                    detail="Document session has expired. Please upload the document again.",
                )

            return doc

    def get_image_file(self, document_id: str) -> tuple[Path, str, str]:
        """Return (path, mime_type, filename) for serving document preview."""
        doc = self.get_document(document_id)
        if not doc.file_path.is_file():
            raise AppException(
                status_code=404,
                error_code="document_not_found",
                detail="Document preview file is no longer available.",
            )
        return doc.file_path, doc.mime_type, doc.filename

    def delete_document(self, document_id: str) -> None:
        """Delete a cached document and its temporary file."""
        self.cleanup_expired()
        with self._lock:
            if document_id in self._expired_ids:
                raise AppException(
                    status_code=410,
                    error_code="document_expired",
                    detail="Document session has already expired.",
                )
            doc = self._documents.pop(document_id, None)
            if doc is None:
                raise AppException(
                    status_code=404,
                    error_code="document_not_found",
                    detail=f"Document '{document_id}' was not found.",
                )
            self._delete_file_safely(doc.file_path)
