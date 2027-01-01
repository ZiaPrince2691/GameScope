"""All settings come from environment variables, so local and cloud runs share one codebase."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]  # the backend folder


def data_path() -> Path:
    if os.getenv("DATA_PATH"):
        return Path(os.environ["DATA_PATH"])
    for folder in ("data", "datasets"):
        path = ROOT / folder / "video_games_sales_cleaned.csv"
        if path.exists():
            return path
    raise FileNotFoundError("Cleaned CSV not found. Set DATA_PATH.")


def get(name: str, default: str = "") -> str:
    return os.getenv(name) or default
