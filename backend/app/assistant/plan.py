"""The only shapes a query plan may take. Anything else is rejected. No code is ever run."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Scalar = str | int | float | bool


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Filter(Strict):
    column: str
    op: Literal["eq", "ne", "gt", "gte", "lt", "lte", "in", "contains", "is_null", "not_null"]
    value: Scalar | list[Scalar] | None = None


class Aggregation(Strict):
    column: str
    function: Literal["sum", "mean", "median", "min", "max", "count", "nunique"]
    alias: str = Field(pattern=r"^[A-Za-z_][A-Za-z0-9_]{0,40}$")


class Derived(Strict):
    alias: str = Field(pattern=r"^[A-Za-z_][A-Za-z0-9_]{0,40}$")
    op: Literal["add", "subtract", "multiply", "divide"]
    left: str
    right: str


class Chart(Strict):
    type: Literal["bar", "line"]
    x: str
    y: list[str] = Field(min_length=1, max_length=4)


class QueryPlan(Strict):
    filters: list[Filter] = Field(default_factory=list, max_length=8)
    group_by: list[str] = Field(default_factory=list, max_length=3)
    aggregations: list[Aggregation] = Field(default_factory=list, max_length=6)
    select: list[str] = Field(default_factory=list, max_length=10)
    derived: list[Derived] = Field(default_factory=list, max_length=4)
    correlate: list[str] = Field(default_factory=list, max_length=2)
    sort_by: str | None = None
    ascending: bool = False
    limit: int = Field(20, ge=1, le=50)
    chart: Chart | None = None
