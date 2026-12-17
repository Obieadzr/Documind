"""Structured application exceptions mapped to ErrorResponse JSON."""


class AppException(Exception):
    """Base application error carrying HTTP status and machine-readable code."""

    def __init__(
        self,
        status_code: int,
        error_code: str,
        detail: str,
    ) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.error_code = error_code
        self.detail = detail
