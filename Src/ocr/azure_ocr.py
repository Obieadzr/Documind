
from io import BytesIO

from azure.ai.documentintelligence import DocumentIntelligenceClient
from azure.core.credentials import AzureKeyCredential

from Src.utils.azure_config import get_azure_settings


def _get_point_coordinates(polygon):
    """Support Azure SDK Point objects and dictionary responses."""
    coordinates = []

    for point in polygon:
        if isinstance(point, dict):
            x, y = point["x"], point["y"]
        elif hasattr(point, "x") and hasattr(point, "y"):
            x, y = point.x, point.y
        else:
            raise ValueError("Unsupported Azure polygon point.")

        coordinates.append((float(x), float(y)))

    return coordinates


def _normalize_box(polygon, page_width, page_height):
    """Convert Azure polygon coordinates into LayoutLM 0-1000 boxes."""
    if not polygon or page_width <= 0 or page_height <= 0:
        raise ValueError("Invalid polygon or page dimensions.")

    # Some SDK/API versions expose polygons as flat coordinate lists.
    if isinstance(polygon[0], (int, float)):
        if len(polygon) < 8 or len(polygon) % 2:
            raise ValueError("Invalid polygon coordinates.")

        points = [
            (float(polygon[i]), float(polygon[i + 1]))
            for i in range(0, len(polygon), 2)
        ]
    else:
        points = _get_point_coordinates(polygon)

    xs = [point[0] for point in points]
    ys = [point[1] for point in points]

    x0 = max(0, min(page_width, min(xs)))
    y0 = max(0, min(page_height, min(ys)))
    x1 = max(0, min(page_width, max(xs)))
    y1 = max(0, min(page_height, max(ys)))

    def normalize(value, dimension):
        return max(0, min(1000, round(value * 1000 / dimension)))

    box = [
        normalize(x0, page_width),
        normalize(y0, page_height),
        normalize(x1, page_width),
        normalize(y1, page_height),
    ]

    if box[2] <= box[0] or box[3] <= box[1]:
        raise ValueError("Degenerate bounding box.")

    return box


class AzureOCR:
    """Azure Document Intelligence OCR for DocuMind."""

    def __init__(self):
        endpoint, api_key = get_azure_settings()

        self.client = DocumentIntelligenceClient(
            endpoint=endpoint,
            credential=AzureKeyCredential(api_key),
        )

    def extract(self, image):
        """
        Accept a preprocessed PIL RGB image.

        Returns:
            words: list[str]
            boxes: list[list[int]]
            confidences: list[float]
            metadata: dict
        """
        if image.mode != "RGB":
            image = image.convert("RGB")

        buffer = BytesIO()
        image.save(buffer, format="PNG")
        image_bytes = buffer.getvalue()

        poller = self.client.begin_analyze_document(
            "prebuilt-read",
            body=image_bytes,
            content_type="image/png",
        )

        result = poller.result()

        words = []
        boxes = []
        confidences = []

        pages_processed = 0

        for page in result.pages or []:
            pages_processed += 1

            page_width = float(page.width)
            page_height = float(page.height)

            for item in page.words or []:
                word = (item.content or "").strip()

                if not word or not item.polygon:
                    continue

                try:
                    box = _normalize_box(
                        item.polygon,
                        page_width,
                        page_height,
                    )
                except (ValueError, TypeError, KeyError):
                    continue

                words.append(word)
                boxes.append(box)
                confidences.append(
                    float(item.confidence)
                    if item.confidence is not None
                    else 0.0
                )

        if not words:
            raise ValueError(
                "Azure OCR completed but returned no valid words."
            )

        return {
            "words": words,
            "boxes": boxes,
            "confidences": confidences,
            "page_count": pages_processed,
            "word_count": len(words),
        }
