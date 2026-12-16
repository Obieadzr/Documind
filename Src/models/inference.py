
import json
from pathlib import Path

import pandas as pd
import torch
from PIL import Image, ImageOps
from transformers import (
    AutoProcessor,
    LayoutLMv3ForQuestionAnswering,
)

from Src.ocr.azure_ocr import AzureOCR


# ============================================================
# CONFIGURATION
# ============================================================

ROOT_DIR = Path(__file__).resolve().parents[2]

MODEL_DIR = ROOT_DIR / "Models" / "layoutlmv3_phase4"

OCR_FILE = (
    ROOT_DIR
    / "Data"
    / "Processed"
    / "OCR"
    / "ocr_words.jsonl"
)

METADATA_FILE = (
    ROOT_DIR
    / "Data"
    / "Processed"
    / "preprocessing_metadata.csv"
)

IMAGE_SIZE = 1024
MAX_LENGTH = 512
MAX_ANSWER_TOKENS = 30

DEVICE = torch.device(
    "cuda" if torch.cuda.is_available() else "cpu"
)


# ============================================================
# IMAGE PREPROCESSING
# ============================================================

def preprocess_document(image_path):
    """
    Apply the same image preprocessing used in Phase 2.

    Returns:
        processed_image
        metadata
    """

    image_path = Path(image_path)

    if not image_path.is_file():
        raise FileNotFoundError(
            f"Image not found: {image_path}"
        )

    with Image.open(image_path) as img:
        image = ImageOps.exif_transpose(img)
        image = image.convert("RGB")

    original_width, original_height = image.size

    scale = min(
        IMAGE_SIZE / original_width,
        IMAGE_SIZE / original_height,
    )

    new_width = max(1, round(original_width * scale))
    new_height = max(1, round(original_height * scale))

    image = image.resize(
        (new_width, new_height),
        Image.Resampling.LANCZOS,
    )

    canvas = Image.new(
        "RGB",
        (IMAGE_SIZE, IMAGE_SIZE),
        (255, 255, 255),
    )

    x_offset = (IMAGE_SIZE - new_width) // 2
    y_offset = (IMAGE_SIZE - new_height) // 2

    canvas.paste(
        image,
        (x_offset, y_offset),
    )

    metadata = {
        "original_width": original_width,
        "original_height": original_height,
        "processed_width": IMAGE_SIZE,
        "processed_height": IMAGE_SIZE,
        "resized_width": new_width,
        "resized_height": new_height,
        "scale": scale,
        "x_offset": x_offset,
        "y_offset": y_offset,
    }

    return canvas, metadata


# ============================================================
# BOUNDING BOX PROCESSING
# ============================================================

def transform_bbox(
    bbox,
    scale,
    x_offset,
    y_offset,
):
    """
    Transform original OCR coordinates into the
    1024x1024 processed image coordinate system.

    Supports:
        8 coordinates: polygon
        4 coordinates: x, y, width, height
    """

    if not isinstance(bbox, (list, tuple)):
        return None

    if len(bbox) == 8:

        transformed = []

        for i in range(0, 8, 2):

            x = float(bbox[i]) * scale + x_offset
            y = float(bbox[i + 1]) * scale + y_offset

            x = max(0, min(IMAGE_SIZE, x))
            y = max(0, min(IMAGE_SIZE, y))

            transformed.extend([
                round(x, 2),
                round(y, 2),
            ])

        return transformed

    if len(bbox) == 4:

        x, y, width, height = map(float, bbox)

        x1 = x * scale + x_offset
        y1 = y * scale + y_offset

        x2 = (x + width) * scale + x_offset
        y2 = (y + height) * scale + y_offset

        return [
            round(max(0, min(IMAGE_SIZE, x1)), 2),
            round(max(0, min(IMAGE_SIZE, y1)), 2),
            round(max(0, min(IMAGE_SIZE, x2)), 2),
            round(max(0, min(IMAGE_SIZE, y2)), 2),
        ]

    return None


def polygon_to_layoutlm_box(polygon):
    """
    Convert an 8-coordinate processed polygon
    into LayoutLM's 0-1000 coordinate system.
    """

    if not isinstance(polygon, (list, tuple)):
        raise ValueError("Invalid OCR polygon.")

    if len(polygon) != 8:
        raise ValueError(
            f"Expected 8 coordinates, received {len(polygon)}."
        )

    xs = [float(polygon[i]) for i in (0, 2, 4, 6)]
    ys = [float(polygon[i]) for i in (1, 3, 5, 7)]

    x0 = min(xs)
    y0 = min(ys)
    x1 = max(xs)
    y1 = max(ys)

    def normalize(value):
        value = max(0, min(IMAGE_SIZE, value))

        return int(
            round(value * 1000 / IMAGE_SIZE)
        )

    box = [
        normalize(x0),
        normalize(y0),
        normalize(x1),
        normalize(y1),
    ]

    if box[2] <= box[0] or box[3] <= box[1]:
        raise ValueError(
            "Invalid or degenerate bounding box coordinates."
        )

    return box


# ============================================================
# OCR INDEX
# ============================================================

def load_ocr_index(ocr_file):
    """
    Load existing Phase 2 OCR records.

    Index:
        image_stem -> OCR record
    """

    if not Path(ocr_file).is_file():
        raise FileNotFoundError(
            f"OCR file not found: {ocr_file}"
        )

    ocr_index = {}

    with open(ocr_file, "r", encoding="utf-8") as file:

        for line_number, line in enumerate(file, start=1):

            if not line.strip():
                continue

            try:
                record = json.loads(line)

            except json.JSONDecodeError as error:
                raise ValueError(
                    f"Invalid JSON on OCR line {line_number}."
                ) from error

            image_stem = record.get("image_stem")

            if not image_stem:
                continue

            if image_stem in ocr_index:
                raise ValueError(
                    f"Duplicate OCR record: {image_stem}"
                )

            ocr_index[image_stem] = record

    return ocr_index


# ============================================================
# IMAGE METADATA
# ============================================================

def load_image_mapping(metadata_file):
    """
    Map processed image filename to original image stem.
    """

    metadata_file = Path(metadata_file)

    if not metadata_file.is_file():
        raise FileNotFoundError(
            f"Metadata file not found: {metadata_file}"
        )

    df = pd.read_csv(metadata_file)

    required_columns = {
        "image_key",
        "processed_image_path",
    }

    missing = required_columns - set(df.columns)

    if missing:
        raise ValueError(
            f"Missing metadata columns: {missing}"
        )

    image_mapping = {}

    for _, row in df.iterrows():

        processed_filename = Path(
            str(row["processed_image_path"])
        ).name

        original_stem = Path(
            str(row["image_key"])
        ).stem

        if processed_filename in image_mapping:
            raise ValueError(
                f"Duplicate processed filename: {processed_filename}"
            )

        image_mapping[processed_filename] = original_stem

    return image_mapping


# ============================================================
# EXISTING OCR WORD EXTRACTION
# ============================================================

def extract_ocr_words(ocr_record):
    """
    Extract words from an existing Phase 2 OCR record.
    """

    words = []
    boxes = []

    for item in ocr_record.get("words", []):

        word = str(
            item.get("text", "")
        ).strip()

        if not word:
            continue

        polygon = item.get("processed_bbox")

        if polygon is None:
            continue

        try:
            box = polygon_to_layoutlm_box(polygon)

        except (ValueError, TypeError):
            continue

        words.append(word)
        boxes.append(box)

    if not words:
        raise ValueError(
            "No valid OCR words found."
        )

    return words, boxes


# ============================================================
# EXISTING OCR JSON EXTRACTION
# ============================================================

def extract_new_document_ocr(
    ocr_json_path,
    metadata,
):
    """
    Extract words from legacy Azure OCR JSON.

    Expected structure:
        recognitionResults
        lines
        words
        boundingBox

    Bounding boxes are transformed into the
    processed 1024x1024 image coordinate system.
    """

    ocr_json_path = Path(ocr_json_path)

    if not ocr_json_path.is_file():
        raise FileNotFoundError(
            f"OCR JSON not found: {ocr_json_path}"
        )

    with open(
        ocr_json_path,
        "r",
        encoding="utf-8",
    ) as file:

        ocr_data = json.load(file)

    status = ocr_data.get("status")

    if status is not None and status != "Succeeded":
        raise ValueError(
            f"OCR processing failed. Status: {status}"
        )

    pages = ocr_data.get("recognitionResults", [])

    if not isinstance(pages, list):
        raise ValueError(
            "Invalid OCR recognitionResults structure."
        )

    words = []
    boxes = []

    for page in pages:

        for line in page.get("lines", []):

            for item in line.get("words", []):

                word = str(
                    item.get("text", "")
                ).strip()

                if not word:
                    continue

                original_bbox = item.get("boundingBox")

                processed_bbox = transform_bbox(
                    original_bbox,
                    scale=metadata["scale"],
                    x_offset=metadata["x_offset"],
                    y_offset=metadata["y_offset"],
                )

                if processed_bbox is None:
                    continue

                try:
                    box = polygon_to_layoutlm_box(
                        processed_bbox
                    )

                except (ValueError, TypeError):
                    continue

                words.append(word)
                boxes.append(box)

    if not words:
        raise ValueError(
            "No valid words found in the supplied OCR JSON."
        )

    return words, boxes


# ============================================================
# DOCUMIND PREDICTOR
# ============================================================

class DocVQAPredictor:

    def __init__(
        self,
        model_dir=MODEL_DIR,
        ocr_file=OCR_FILE,
        metadata_file=METADATA_FILE,
    ):

        # ----------------------------------------------------
        # MODEL VALIDATION
        # ----------------------------------------------------

        self.model_dir = Path(model_dir)

        if not self.model_dir.is_dir():
            raise FileNotFoundError(
                f"Model checkpoint directory not found: {self.model_dir}"
            )

        required_files = [
            "config.json",
            "model.safetensors",
            "tokenizer.json",
            "tokenizer_config.json",
        ]

        for filename in required_files:

            path = self.model_dir / filename

            if not path.is_file():
                raise FileNotFoundError(
                    f"Required checkpoint file missing: {path}"
                )

        processor_configs = [
            self.model_dir / "processor_config.json",
            self.model_dir / "preprocessor_config.json",
        ]

        if not any(
            path.is_file() for path in processor_configs
        ):
            raise FileNotFoundError(
                f"Processor configuration missing in {self.model_dir}"
            )

        # ----------------------------------------------------
        # MODEL LOADING
        # ----------------------------------------------------

        print(f"Loading model on {DEVICE}...")
        print(f"Checkpoint directory: {self.model_dir}")

        self.processor = AutoProcessor.from_pretrained(
            self.model_dir,
            apply_ocr=False,
        )

        self.model = LayoutLMv3ForQuestionAnswering.from_pretrained(
            self.model_dir
        )

        self.model.to(DEVICE)
        self.model.eval()

        print("Model and processor loaded successfully.")

        # ----------------------------------------------------
        # AZURE OCR INITIALIZATION
        # ----------------------------------------------------

        # Initialize only when Azure OCR is requested.
        # Existing dataset inference does not require Azure.

        self.azure_ocr = None

        # ----------------------------------------------------
        # EXISTING OCR INDEX
        # ----------------------------------------------------

        print("Loading OCR index...")

        self.ocr_index = load_ocr_index(ocr_file)

        print(
            f"Loaded {len(self.ocr_index):,} OCR records."
        )

        # ----------------------------------------------------
        # IMAGE MAPPING
        # ----------------------------------------------------

        self.image_mapping = load_image_mapping(
            metadata_file
        )

        print(
            f"Loaded {len(self.image_mapping):,} image mappings."
        )

        print("DocuMind inference is ready.")

    # ========================================================
    # EXISTING DATASET DOCUMENT
    # ========================================================

    def load_existing_document(self, image_path):

        image_path = Path(image_path)

        processed_filename = image_path.name

        original_stem = self.image_mapping.get(
            processed_filename
        )

        if original_stem is None:
            raise ValueError(
                f"No dataset mapping found for {processed_filename}. "
                "Supply Azure OCR or an OCR JSON file for a new document."
            )

        ocr_record = self.ocr_index.get(original_stem)

        if ocr_record is None:
            raise ValueError(
                f"No OCR record found for {original_stem}."
            )

        with Image.open(image_path) as img:
            image = img.convert("RGB")

        words, boxes = extract_ocr_words(ocr_record)

        return image, words, boxes

    # ========================================================
    # NEW DOCUMENT WITH OCR JSON
    # ========================================================

    def load_new_document(
        self,
        image_path,
        ocr_json_path,
    ):

        image, metadata = preprocess_document(
            image_path
        )

        words, boxes = extract_new_document_ocr(
            ocr_json_path,
            metadata,
        )

        return image, words, boxes

    # ========================================================
    # NEW DOCUMENT WITH AZURE OCR
    # ========================================================

    def load_azure_document(self, image_path):
        """
        Process a new document using Azure Document Intelligence.

        Returns:
            processed image
            OCR words
            normalized bounding boxes
            OCR metadata
        """

        image, metadata = preprocess_document(
            image_path
        )

        # Initialize Azure client on first request.

        if self.azure_ocr is None:
            print("Initializing Azure OCR client...")
            self.azure_ocr = AzureOCR()

        print("Sending document to Azure OCR...")

        ocr_result = self.azure_ocr.extract(image)

        words = ocr_result["words"]
        boxes = ocr_result["boxes"]

        if len(words) != len(boxes):
            raise ValueError(
                "OCR word and bounding box counts do not match."
            )

        if not words:
            raise ValueError(
                "Azure OCR returned no valid words."
            )

        print(
            f"Azure OCR completed: {len(words)} words detected."
        )

        return (
            image,
            words,
            boxes,
            ocr_result,
        )

    # ========================================================
    # ANSWER DECODING
    # ========================================================

    def decode_answer(
        self,
        encoding,
        start_logits,
        end_logits,
        words,
    ):

        sequence_ids = encoding.sequence_ids(0)
        word_ids = encoding.word_ids(0)

        document_positions = [
            index
            for index, sequence_id in enumerate(sequence_ids)
            if sequence_id == 1
            and word_ids[index] is not None
        ]

        if not document_positions:
            return {
                "answer": "",
                "span_score": 0.0,
            }

        start_probs = torch.softmax(
            start_logits.float(),
            dim=-1,
        )

        end_probs = torch.softmax(
            end_logits.float(),
            dim=-1,
        )

        best_score = -1.0
        best_span = None

        for start_position in document_positions:

            start_word = word_ids[start_position]

            max_end_position = min(
                start_position + MAX_ANSWER_TOKENS - 1,
                document_positions[-1],
            )

            for end_position in document_positions:

                if end_position < start_position:
                    continue

                if end_position > max_end_position:
                    break

                end_word = word_ids[end_position]

                if end_word < start_word:
                    continue

                score = (
                    start_probs[start_position].item()
                    * end_probs[end_position].item()
                )

                if score > best_score:

                    best_score = score

                    best_span = (
                        start_word,
                        end_word,
                    )

        if best_span is None:
            return {
                "answer": "",
                "span_score": 0.0,
            }

        start_word, end_word = best_span

        answer = " ".join(
            words[start_word:end_word + 1]
        ).strip()

        return {
            "answer": answer,
            "span_score": round(best_score, 6),
        }

    # ========================================================
    # PREDICTION
    # ========================================================

    @torch.inference_mode()
    def predict(
        self,
        image_path,
        question,
        ocr_json_path=None,
        use_azure_ocr=False,
    ):

        image_path = Path(image_path)

        if not image_path.is_file():
            raise FileNotFoundError(
                f"Document image not found: {image_path}"
            )

        if not isinstance(question, str) or not question.strip():
            raise ValueError(
                "Question cannot be empty."
            )

        if use_azure_ocr and ocr_json_path is not None:
            raise ValueError(
                "Choose Azure OCR or an OCR JSON file, not both."
            )

        question = question.strip()

        ocr_metadata = None

        # ----------------------------------------------------
        # SELECT OCR SOURCE
        # ----------------------------------------------------

        if use_azure_ocr:

            image, words, boxes, ocr_metadata = (
                self.load_azure_document(image_path)
            )

            document_type = "azure_document"

        elif ocr_json_path is not None:

            image, words, boxes = self.load_new_document(
                image_path,
                ocr_json_path,
            )

            document_type = "new_document"

        else:

            image, words, boxes = self.load_existing_document(
                image_path
            )

            document_type = "dataset_document"

        # ----------------------------------------------------
        # VALIDATE OCR INPUT
        # ----------------------------------------------------

        if len(words) != len(boxes):
            raise ValueError(
                "OCR word and bounding box counts do not match."
            )

        if not words:
            raise ValueError(
                "No OCR words available for inference."
            )

        # ----------------------------------------------------
        # PROCESSOR
        # ----------------------------------------------------

        encoding = self.processor(
            images=image,
            text=question,
            text_pair=words,
            boxes=boxes,
            truncation=True,
            padding="max_length",
            max_length=MAX_LENGTH,
            return_tensors="pt",
        )

        encoding = encoding.to(DEVICE)

        # ----------------------------------------------------
        # MODEL INFERENCE
        # ----------------------------------------------------

        outputs = self.model(**encoding)

        result = self.decode_answer(
            encoding=encoding,
            start_logits=outputs.start_logits[0],
            end_logits=outputs.end_logits[0],
            words=words,
        )

        # ----------------------------------------------------
        # RESPONSE
        # ----------------------------------------------------

        response = {
            "question": question,
            "answer": result["answer"],
            "span_score": result["span_score"],
            "image": image_path.name,
            "ocr_word_count": len(words),
            "document_type": document_type,
        }

        if ocr_metadata is not None:

            confidences = ocr_metadata["confidences"]

            response["ocr_page_count"] = (
                ocr_metadata["page_count"]
            )

            response["ocr_average_confidence"] = (
                round(
                    sum(confidences) / len(confidences),
                    4,
                )
                if confidences
                else 0.0
            )

        return response
