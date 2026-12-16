
import json
import random
import re
import time
import unicodedata

from pathlib import Path
from collections import defaultdict

import pandas as pd

from Src.models.inference import DocVQAPredictor

ROOT = Path(__file__).resolve().parent
ANNOTATION_PATH = (
    ROOT / "Data" / "Processed" / "Annotations"
    / "validation_processed.json"
)

OUTPUT_PATH = ROOT / "Reports" / "inference_regression.csv"

SAMPLE_SIZE = 30
SEED = 42

random.seed(SEED)


def normalize(text):
    text = unicodedata.normalize("NFKC", str(text))
    text = text.lower()
    text = re.sub(r"[^\w\s]", " ", text)
    return " ".join(text.split())


def exact_match(prediction, references):
    pred = normalize(prediction)
    return int(any(pred == normalize(ref) for ref in references))


def token_f1(prediction, references):
    pred_tokens = normalize(prediction).split()

    if not pred_tokens:
        return 0.0

    best = 0.0

    for reference in references:
        ref_tokens = normalize(reference).split()

        if not ref_tokens:
            continue

        common = set(pred_tokens) & set(ref_tokens)

        # Multiset overlap, not set overlap.
        from collections import Counter
        overlap = sum(
            (Counter(pred_tokens) & Counter(ref_tokens)).values()
        )

        if overlap == 0:
            continue

        precision = overlap / len(pred_tokens)
        recall = overlap / len(ref_tokens)

        score = (
            2 * precision * recall / (precision + recall)
        )

        best = max(best, score)

    return best


def anls(prediction, references):
    pred = normalize(prediction)

    if not pred:
        return 0.0

    best = 0.0

    for reference in references:
        ref = normalize(reference)

        if not ref:
            continue

        # Normalized Levenshtein distance.
        previous = list(range(len(ref) + 1))

        for i, char_p in enumerate(pred, 1):
            current = [i]

            for j, char_r in enumerate(ref, 1):
                current.append(
                    min(
                        current[j - 1] + 1,
                        previous[j] + 1,
                        previous[j - 1] + (char_p != char_r)
                    )
                )

            previous = current

        distance = previous[-1]
        similarity = 1 - distance / max(len(pred), len(ref))

        if similarity >= 0.5:
            best = max(best, similarity)

    return best


def load_annotations():
    with open(ANNOTATION_PATH, encoding="utf-8") as f:
        data = json.load(f)

    # Support either a list or a dictionary containing data.
    if isinstance(data, dict):
        data = data.get("data", data.get("questions", []))

    if not isinstance(data, list):
        raise ValueError("Unexpected validation JSON structure.")

    return data


def select_unique_documents(records, count):
    # Group questions by document image.
    groups = defaultdict(list)

    for record in records:
        image_path = record.get("processed_image_path")
        question = record.get("question_clean") or record.get("question")
        answers = record.get("answers_clean") or record.get("answers")

        if not image_path or not question or not answers:
            continue

        if isinstance(answers, str):
            answers = [answers]

        if not answers:
            continue

        groups[image_path].append(record)

    if len(groups) < count:
        raise ValueError(
            f"Only {len(groups)} usable unique documents found; "
            f"{count} required."
        )

    # Prefer variety across question types.
    by_type = defaultdict(list)

    for image_path, questions in groups.items():
        for record in questions:
            types = record.get("question_types") or ["unknown"]

            if isinstance(types, str):
                types = [types]

            for question_type in types:
                by_type[question_type].append(
                    (image_path, record)
                )

    selected = []
    used_images = set()

    # Round-robin question types while enforcing unique documents.
    types = list(by_type.keys())
    random.shuffle(types)

    while len(selected) < count:
        added = False

        for question_type in types:
            candidates = by_type[question_type]
            random.shuffle(candidates)

            for image_path, record in candidates:
                if image_path not in used_images:
                    selected.append(record)
                    used_images.add(image_path)
                    added = True
                    break

            if len(selected) >= count:
                break

        if not added:
            break

    if len(selected) < count:
        remaining = [
            (image_path, questions[0])
            for image_path, questions in groups.items()
            if image_path not in used_images
        ]

        random.shuffle(remaining)

        for image_path, record in remaining:
            selected.append(record)
            used_images.add(image_path)

            if len(selected) >= count:
                break

    return selected[:count]


def main():
    if not ANNOTATION_PATH.exists():
        raise FileNotFoundError(ANNOTATION_PATH)

    records = load_annotations()
    samples = select_unique_documents(records, SAMPLE_SIZE)

    print("Selected documents:", len(samples))
    print("Unique image paths:", len({
        item["processed_image_path"] for item in samples
    }))

    predictor = DocVQAPredictor()

    results = []

    for index, record in enumerate(samples, 1):
        image_path = ROOT / record["processed_image_path"]
        question = record.get("question_clean") or record["question"]

        references = (
            record.get("answers_clean")
            or record.get("answers")
        )

        if isinstance(references, str):
            references = [references]

        if not image_path.exists():
            print(f"[{index}] Missing image: {image_path}")
            continue

        start = time.perf_counter()

        try:
            # Existing dataset document: OCR lookup should happen
            # inside your predictor using its image mapping.
            output = predictor.predict(
                image_path=str(image_path),
                question=question
            )

            elapsed = time.perf_counter() - start

            if isinstance(output, dict):
                prediction = output.get("answer", "")
            else:
                prediction = str(output)

            prediction = prediction or ""

            results.append({
                "question_id": record.get("questionId"),
                "image": str(image_path),
                "question_type": ", ".join(
                    record.get("question_types", ["unknown"])
                ) if isinstance(record.get("question_types"), list)
                else record.get("question_types", "unknown"),
                "question": question,
                "prediction": prediction,
                "references": " | ".join(references),
                "exact_match": exact_match(prediction, references),
                "token_f1": token_f1(prediction, references),
                "anls": anls(prediction, references),
                "inference_seconds": elapsed,
                "status": "success"
            })

            print(
                f"[{index}/{len(samples)}] "
                f"Prediction: {prediction}"
            )

        except Exception as exc:
            results.append({
                "question_id": record.get("questionId"),
                "image": str(image_path),
                "question": question,
                "prediction": "",
                "references": " | ".join(references),
                "status": f"error: {exc}"
            })

            print(f"[{index}] ERROR: {exc}")

    df = pd.DataFrame(results)

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUTPUT_PATH, index=False)

    successful = df[df["status"] == "success"]

    print("\nREGRESSION TEST SUMMARY")
    print("=" * 40)
    print("Attempted:", len(samples))
    print("Successful:", len(successful))
    print("Failed:", len(samples) - len(successful))

    if len(successful):
        print("Exact Match:", successful["exact_match"].mean())
        print("Token F1:", successful["token_f1"].mean())
        print("ANLS:", successful["anls"].mean())
        print(
            "Mean inference time:",
            successful["inference_seconds"].mean()
        )

    print("\nResults saved:", OUTPUT_PATH)


if __name__ == "__main__":
    main()
