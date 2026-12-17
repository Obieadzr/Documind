"""Document upload, preview serving, and deletion endpoints."""

from fastapi import APIRouter, Depends, File, UploadFile, status
from fastapi.responses import FileResponse

from app.api.deps import get_document_service, get_optional_user
from app.schemas.auth import UserOut
from app.schemas.document import DocumentUploadResponse
from app.services.document_service import DocumentService

router = APIRouter()


@router.post(
    "/upload",
    response_model=DocumentUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    file: UploadFile = File(...),
    current_user: UserOut | None = Depends(get_optional_user),
    document_service: DocumentService = Depends(get_document_service),
) -> DocumentUploadResponse:
    """Upload an image document, verify it, and run Azure OCR once."""
    owner_id = current_user.id if current_user is not None else None
    return await document_service.upload_document(file, owner_id=owner_id)


@router.get("/{document_id}/image")
def get_document_image(
    document_id: str,
    _: UserOut | None = Depends(get_optional_user),
    document_service: DocumentService = Depends(get_document_service),
) -> FileResponse:
    """Serve the uploaded document image inline for previewing."""
    file_path, mime_type, _ = document_service.get_image_file(document_id)
    return FileResponse(
        path=file_path,
        media_type=mime_type,
        headers={"Cache-Control": "no-store"},
    )


@router.delete("/{document_id}")
def delete_document(
    document_id: str,
    _: UserOut | None = Depends(get_optional_user),
    document_service: DocumentService = Depends(get_document_service),
) -> dict[str, str]:
    """Delete a cached document session and remove its temporary file."""
    document_service.delete_document(document_id)
    return {
        "detail": "Document deleted.",
        "document_id": document_id,
    }
