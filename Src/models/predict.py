
from Src.models.inference import DocVQAPredictor
from Src.utils.validation import (
    validate_image,
    validate_question,
    validate_prediction,
)

_predictor = None


def get_predictor():
    """Load DocuMind once and reuse the model."""
    global _predictor

    if _predictor is None:
        _predictor = DocVQAPredictor()

    return _predictor


def predict_document(
    image_path,
    question,
    ocr_json_path=None,
    use_azure_ocr=False,
):
    image_path = validate_image(image_path)
    question = validate_question(question)

    predictor = get_predictor()

    result = predictor.predict(
        image_path=str(image_path),
        question=question,
        ocr_json_path=ocr_json_path,
        use_azure_ocr=use_azure_ocr,
    )

    result["answer"] = validate_prediction(result["answer"])

    return result


def main():
    print("\n" + "=" * 55)
    print("DOCUMIND DOCUMENT QUESTION ANSWERING")
    print("=" * 55)

    image_path = input("\nEnter document image path: ").strip().strip('"')
    question = input("Enter your question: ").strip()

    print("\nSelect OCR source:")
    print("1. Existing dataset OCR")
    print("2. Azure Document Intelligence")
    print("3. Existing OCR JSON file")

    choice = input("Choice (1/2/3): ").strip()

    ocr_json_path = None
    use_azure_ocr = False

    if choice == "2":
        use_azure_ocr = True

    elif choice == "3":
        ocr_json_path = (
            input("Enter OCR JSON path: ").strip().strip('"')
        )

        if not ocr_json_path:
            raise ValueError("OCR JSON path cannot be empty.")

    elif choice != "1":
        raise ValueError("Invalid OCR source selection.")

    try:
        result = predict_document(
            image_path=image_path,
            question=question,
            ocr_json_path=ocr_json_path,
            use_azure_ocr=use_azure_ocr,
        )

        print("\n" + "=" * 55)
        print("DOCUMIND RESULT")
        print("=" * 55)

        for key, label in [
            ("image", "Image"),
            ("document_type", "Document type"),
            ("question", "Question"),
            ("answer", "Answer"),
            ("span_score", "Span score"),
            ("ocr_word_count", "OCR words"),
            ("ocr_page_count", "OCR pages"),
            ("ocr_average_confidence", "Average OCR confidence"),
        ]:
            if key in result:
                print(f"{label:<25}: {result[key]}")

    except Exception as error:
        print(f"\nPrediction failed: {error}")
        raise


if __name__ == "__main__":
    main()
