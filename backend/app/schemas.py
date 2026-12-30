from pydantic import BaseModel, ConfigDict, Field


class GameInput(BaseModel):
    # Reject misspelled field names (e.g. "Year") instead of ignoring them
    model_config = ConfigDict(extra="forbid")

    platform: str
    genre: str
    publisher: str = "Unknown"
    rating: str = "Unknown"
    year_of_release: int | None = Field(None, ge=1980, le=2016)
    critic_score: float | None = Field(None, ge=0, le=100)
    critic_count: int | None = Field(None, ge=0)
    user_score: float | None = Field(None, ge=0, le=10)
    user_count: int | None = Field(None, ge=0)


class Prediction(BaseModel):
    estimated_sales_millions: float
    note: str
