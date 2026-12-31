from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
GAME = {"platform": "PS4", "genre": "Action", "publisher": "Sony Computer Entertainment",
        "rating": "M", "year_of_release": 2015, "critic_score": 85}


def test_health():
    assert client.get("/health").json() == {"status": "ok"}


def test_predict():
    response = client.post("/predict", json=GAME)
    assert response.status_code == 200
    assert response.json()["estimated_sales_millions"] > 0


def test_only_required_fields():
    assert client.post("/predict", json={"platform": "PS4", "genre": "Action"}).status_code == 200


def test_bad_inputs():
    for body in [{"genre": "Action"}, {**GAME, "publisher": "Sony"},
                 {**GAME, "critic_score": 150}, {**GAME, "Year": 2015}]:
        assert client.post("/predict", json=body).status_code == 422


def test_options_and_stats():
    assert "PS4" in client.get("/options").json()["platform"]
    for name in ["platform", "genre", "publisher", "year_of_release"]:
        assert client.get(f"/stats/{name}").status_code == 200
    assert client.get("/stats/abc").status_code == 422


def test_games():
    rows = client.get("/games").json()
    assert len(rows) == 16715
    assert {"name", "platform", "genre", "global_sales"} <= rows[0].keys()


def test_api_prefix():
    assert client.get("/api/health").status_code == 200
    assert client.post("/api/predict", json=GAME).status_code == 200
