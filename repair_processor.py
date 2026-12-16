
from pathlib import Path
from transformers import AutoProcessor

ROOT = Path(__file__).resolve().parent

SOURCE = ROOT / "Models" / "layoutlmv3_docvqa"
DESTINATION = ROOT / "Models" / "layoutlmv3_phase4"

if not SOURCE.exists() or not DESTINATION.exists():
    raise FileNotFoundError("Model directories are missing.")

processor = AutoProcessor.from_pretrained(
    SOURCE,
    apply_ocr=False
)

if not processor.tokenizer.is_fast:
    raise RuntimeError("Expected a fast tokenizer.")

processor.save_pretrained(DESTINATION)

print("Processor saved to:", DESTINATION)

for file in sorted(DESTINATION.iterdir()):
    if file.is_file():
        print(file.name)
