# GameScope backend

Built with Python 3.12. Use the same version, so the saved model loads correctly.

## Run

    python -m venv venv
    venv\Scripts\activate          # Windows
    source venv/bin/activate       # macOS / Linux
    pip install -r requirements.txt
    uvicorn app.main:app --reload

Open http://localhost:8000/docs to try the API. Run tests with `python -m pytest`.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | /health | Is the server running |
| GET | /games | All game entries |
| GET | /options | Allowed dropdown values |
| GET | /stats/(platform, genre, publisher or year_of_release) | Chart data |
| POST | /predict | Estimated sales in millions |

Example body for /predict (only platform and genre are required):

    {"platform": "PS4", "genre": "Action", "publisher": "Sony Computer Entertainment",
     "rating": "M", "year_of_release": 2015, "critic_score": 85}

Set ALLOWED_ORIGINS to your deployed frontend address.

Every endpoint also works with an /api prefix. /chat (RAG) is not included yet.
