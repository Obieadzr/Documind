
import os
from pathlib import Path

from dotenv import load_dotenv


ROOT = Path(__file__).resolve().parents[2]
ENV_PATH = ROOT / ".env"


def get_azure_settings():
    """Load and validate Azure credentials when requested."""

    if not ENV_PATH.is_file():
        raise FileNotFoundError(
            f"Environment file not found: {ENV_PATH}"
        )

    load_dotenv(ENV_PATH, override=False)

    endpoint = os.getenv(
        "DOCUMENTINTELLIGENCE_ENDPOINT", ""
    ).strip()

    api_key = os.getenv(
        "DOCUMENTINTELLIGENCE_API_KEY", ""
    ).strip()

    if not endpoint or not api_key:
        raise ValueError(
            "Azure credentials missing. "
            "Check DOCUMENTINTELLIGENCE_ENDPOINT "
            "and DOCUMENTINTELLIGENCE_API_KEY in .env."
        )

    return endpoint, api_key
