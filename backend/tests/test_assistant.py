import json

import pandas as pd
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.assistant import knowledge, llm, pipeline, rag
from app.assistant.executor import PlanError, execute
from app.assistant.plan import QueryPlan
from app.assistant.router import router

DF = pd.DataFrame({
    "name": ["A", "B", "C", "D"], "platform": ["PS4", "PS4", "Wii", "Wii"],
    "genre": ["Action", "Sports", "Action", "Sports"], "year_of_release": [2009, 2011, 2012, None],
    "global_sales": [1.0, 2.0, 4.0, 3.0], "critic_score": [80, None, 95, 60]})
TOP = {"group_by": ["genre"], "sort_by": "total", "limit": 1,
       "aggregations": [{"column": "global_sales", "function": "sum", "alias": "total"}]}


def run(**plan):
    return execute(DF, QueryPlan(**plan))


def test_group_sort_top():
    assert run(**TOP)["rows"] == [{"genre": "Action", "total": 5.0}]


def test_multiple_filters_and_missing_values():
    out = run(filters=[{"column": "genre", "op": "eq", "value": "action"},
                       {"column": "year_of_release", "op": "gt", "value": 2010}], select=["name"])
    assert out["rows"] == [{"name": "C"}]
    out = run(aggregations=[{"column": "critic_score", "function": "mean", "alias": "m"}])
    assert out["meta"]["missing_values"] == {"critic_score": 1}


def test_empty_result_and_original_unchanged():
    before = DF.copy()
    assert run(filters=[{"column": "genre", "op": "eq", "value": "Puzzle"}])["row_count"] == 0
    pd.testing.assert_frame_equal(DF, before)


def test_invalid_plans():
    with pytest.raises(PlanError):
        run(select=["profit"])
    with pytest.raises(ValidationError):
        run(aggregations=[{"column": "global_sales", "function": "eval", "alias": "x"}])
    with pytest.raises(ValidationError):
        run(code="import os")


def fake(monkeypatch, routed):
    def complete(system, user, json_mode=False):
        return routed if json_mode else "ANSWER"
    monkeypatch.setattr(llm, "complete", complete)


@pytest.mark.parametrize("routed,kind", [
    ({"question_type": "knowledge"}, "knowledge"),
    ({"question_type": "analytical", "plan": TOP}, "analytical"),
    ({"question_type": "hybrid", "plan": TOP}, "hybrid"),
    ({"question_type": "analytical",
      "plan": {**TOP, "chart": {"type": "bar", "x": "genre", "y": ["total"]}}}, "analytical"),
    ({"question_type": "unsupported"}, "unsupported"),
    ({"question_type": "clarification", "clarification": "By which measure?"}, "clarification"),
])
def test_workflows(monkeypatch, routed, kind):
    fake(monkeypatch, json.dumps(routed))
    out = pipeline.answer(DF, rag.Retriever(knowledge.documents(DF)), "What does global_sales mean?")
    assert out["type"] == kind
    if routed.get("plan", {}).get("chart"):
        assert out["chart"]["data"] == [{"genre": "Action", "total": 5.0}]


def test_malformed_json(monkeypatch):
    fake(monkeypatch, "not json")
    assert pipeline.answer(DF, None, "x")["type"] == "error"


def test_vector_index(monkeypatch, tmp_path):
    pytest.importorskip("chromadb")
    monkeypatch.setattr(rag, "embed", lambda texts: [[float("sales" in t.lower()), 1.0] for t in texts])
    docs = [{"id": "1", "title": "Sales", "text": "sales info"}, {"id": "2", "title": "Other", "text": "other"}]
    index = rag.VectorIndex(docs, str(tmp_path))
    assert index.search("sales", k=1)[0]["title"] == "Sales"
    assert rag.VectorIndex(docs, str(tmp_path)).collection.count() == 2


def test_keyword_retrieval():
    search = rag.KeywordIndex(knowledge.documents(DF)).search
    assert any("global_sales" in d["title"] for d in search("what is global_sales"))
    assert search("zzzzqqq") == []


def test_endpoint_rejects_empty_question():
    app = FastAPI()
    app.include_router(router)
    assert TestClient(app).post("/chat", json={"question": ""}).status_code == 422
