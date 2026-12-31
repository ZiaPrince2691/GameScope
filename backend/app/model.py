import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

MODEL_DIR = Path(__file__).resolve().parent.parent / "models"

info = json.loads((MODEL_DIR / "gamescope_model_info.json").read_text())
pipeline = joblib.load(MODEL_DIR / "gamescope_model.joblib")


def find_invalid(values: dict) -> dict:
    """Return the categorical fields whose value the model does not know."""
    return {
        field: values[field]
        for field in info["categorical"]
        if values[field] not in info["allowed_values"][field]
    }


def predict(values: dict) -> float:
    row = pd.DataFrame([values], columns=info["categorical"] + info["numeric"])
    row[info["numeric"]] = row[info["numeric"]].astype(float)  # None -> NaN
    return float(np.expm1(pipeline.predict(row))[0])
