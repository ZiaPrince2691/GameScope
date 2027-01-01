import os
from pathlib import Path
from typing import Literal

import pandas as pd
from fastapi import APIRouter, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app import model
from app.schemas import GameInput, Prediction
from app.assistant.router import router as assistant_router

DATA_FILE = Path(__file__).resolve().parent.parent / "datasets" / "video_games_sales_cleaned.csv"
games = pd.read_csv(DATA_FILE)
# Built once at startup. to_json turns missing values into null.
GAMES_JSON = games.to_json(orient="records")

app = FastAPI(title="GameScope API")
app.add_middleware(GZipMiddleware, minimum_size=1000)  # compress large responses
router = APIRouter()

# Which frontend addresses may call this API (comma separated)
origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins.split(","),
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/games")
def all_games():
    """Every cleaned game entry. The frontend filters and pages them."""
    return Response(GAMES_JSON, media_type="application/json")


@router.get("/options")
def options():
    """Allowed values, used to fill the frontend dropdowns."""
    return model.info["allowed_values"]


@router.get("/stats/{dimension}")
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


@router.post("/predict", response_model=Prediction)
def predict(game: GameInput):
    values = game.model_dump()
    invalid = model.find_invalid(values)
    if invalid:
        raise HTTPException(422, detail={"unsupported_values": invalid, "hint": "See GET /options"})
    return Prediction(
        estimated_sales_millions=round(model.predict(values), 3),
        note="Estimated sales based on information available after release.",
    )


# Serve the same routes with and without /api, so the Vite proxy works either way
app.include_router(router)
app.include_router(router, prefix="/api", include_in_schema=False)
app.include_router(assistant_router)