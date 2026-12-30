
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

# Resolve paths relative to this file, not the current working directory.
MODEL_DIR = Path(__file__).resolve().parent.parent / "models"

info_path = MODEL_DIR / "gamescope_model_info.json"
pipeline_path = MODEL_DIR / "gamescope_model.joblib"

info = json.loads(info_path.read_text())
pipeline = joblib.load(pipeline_path)

def find_invalid(values: dict) -> dict:
    """Return categorical fields whose values are unknown to the model."""
    return {
        field: values[field]
        for field in info["categorical"]
        if values[field] not in info["allowed_values"][field]
    }


def predict(values: dict) -> float:
    row = pd.DataFrame(
        [values],
        columns=info["categorical"] + info["numeric"]
    )

    row[info["numeric"]] = row[info["numeric"]].astype(float)

    return float(np.expm1(pipeline.predict(row))[0])
