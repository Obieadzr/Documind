
import sys
from pathlib import Path

from Src.models.inference import preprocess_document
from Src.ocr.azure_ocr import AzureOCR


def main():
    if len(sys.argv) < 2:
        raise ValueError(
            'Usage: python test_azure_ocr.py "path/to/image.png"'
        )

    image_path = Path(sys.argv[1])

    image, metadata = preprocess_document(image_path)

    print("Preprocessed image:", image.size)

    ocr = AzureOCR()
    result = ocr.extract(image)

    words = result["words"]
    boxes = result["boxes"]
    confidences = result["confidences"]

    assert len(words) > 0
    assert len(words) == len(boxes) == len(confidences)

    for word, box in zip(words, boxes):
        assert isinstance(word, str) and word.strip()
        assert len(box) == 4
        assert all(0 <= coordinate <= 1000 for coordinate in box)
        assert box[2] > box[0]
        assert box[3] > box[1]

    print("\nAZURE OCR VALIDATION PASSED")
    print("Pages:", result["page_count"])
    print("Words:", result["word_count"])
    print("Bounding boxes:", len(boxes))
    print(
        "Average confidence:",
        round(sum(confidences) / len(confidences), 4),
    )

    print("\nFirst 15 extracted words:")
    for word, box in list(zip(words, boxes))[:15]:
        print(f"{word:<25} {box}")


if __name__ == "__main__":
    main()
