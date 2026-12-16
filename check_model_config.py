
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MODEL_DIR = ROOT / "Models" / "layoutlmv3_phase4"

required_files = [
    "config.json",
    "model.safetensors",
    "tokenizer.json",
    "tokenizer_config.json",
]

for filename in required_files:
    path = MODEL_DIR / filename
    if not path.is_file():
        raise FileNotFoundError(f"Required file missing: {path}")

processor_configs = [
    MODEL_DIR / "preprocessor_config.json",
    MODEL_DIR / "processor_config.json",
]

if not any(path.is_file() for path in processor_configs):
    raise FileNotFoundError(
        "Neither preprocessor_config.json nor processor_config.json exists."
    )

print("Phase 4 checkpoint files verified.")

for path in sorted(MODEL_DIR.iterdir()):
    if path.is_file():
        print(f"  {path.name}")
