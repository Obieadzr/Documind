
from pathlib import Path
from PIL import Image, UnidentifiedImageError

SUPPORTED_IMAGE_TYPES = {
    ".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp"
}


def validate_question(question):
    if not isinstance(question, str) or not question.strip():
        raise ValueError("Please enter a question.")

    if len(question.strip()) > 1000:
        raise ValueError("Question is too long. Maximum: 1000 characters.")

    return question.strip()


def validate_image(image_path):
    path = Path(image_path)

    if not path.exists() or not path.is_file():
        raise FileNotFoundError("The uploaded image could not be found.")

    if path.suffix.lower() not in SUPPORTED_IMAGE_TYPES:
        raise ValueError(
            "Unsupported image format. Use PNG, JPG, JPEG, TIFF or BMP."
        )

    try:
        with Image.open(path) as image:
            image.verify()

        with Image.open(path) as image:
            image.load()

    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValueError(
            "The uploaded file is not a valid or readable image."
        ) from exc

    return path


def validate_ocr_words(words):
    if not isinstance(words, list) or not words:
        raise ValueError(
            "No readable text was detected. OCR returned no words."
        )

    valid_words = [
        word for word in words
        if isinstance(word, dict)
        and str(word.get("text", "")).strip()
        and word.get("processed_bbox") is not None
    ]

    if not valid_words:
        raise ValueError(
            "OCR data is missing valid words or bounding boxes."
        )

    return valid_words


def validate_prediction(answer):
    if not isinstance(answer, str) or not answer.strip():
        raise ValueError(
            "The model could not extract an answer from this document."
        )

    return answer.strip()
