import os
from pathlib import Path
from typing import Literal

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app import model
from app.schemas import GameInput, Prediction

DATA_FILE = Path(__file__).resolve().parent.parent / "datasets" / "video_games_sales_cleaned.csv"
games = pd.read_csv(DATA_FILE)

app = FastAPI(title="GameScope API")

# Which frontend addresses may call this API (comma separated)
origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins.split(","),
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/options")
def options():
    """Allowed values, used to fill the frontend dropdowns."""
    return model.info["allowed_values"]


@app.get("/stats/{dimension}")
def stats(dimension: Literal["platform", "genre", "publisher", "year_of_release"]):
    """Total sales and number of game entries per group, for charts."""
    table = (
        games.groupby(dimension)["global_sales"]
        .agg(total_sales="sum", entries="count")
        .reset_index()
    )
    if dimension == "year_of_release":
        table[dimension] = table[dimension].astype(int)
    elif dimension == "publisher":
        table = table[table[dimension] != "Unknown"].nlargest(10, "total_sales")
    else:
        table = table.sort_values("total_sales", ascending=False)
    return table.round(2).to_dict(orient="records")


@app.post("/predict", response_model=Prediction)
def predict(game: GameInput):
    values = game.model_dump()
    invalid = model.find_invalid(values)
    if invalid:
        raise HTTPException(422, detail={"unsupported_values": invalid, "hint": "See GET /options"})
    return Prediction(
        estimated_sales_millions=round(model.predict(values), 3),
        note="Estimated sales based on information available after release.",
    )
