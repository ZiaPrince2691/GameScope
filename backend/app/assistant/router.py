"""HTTP layer only. The CSV and index are loaded once, on the first question."""
from functools import lru_cache

import pandas as pd
from fastapi import APIRouter
from pydantic import BaseModel, Field

from . import config, knowledge, pipeline
from .rag import Retriever

router = APIRouter()


@lru_cache
def resources():
    df = pd.read_csv(config.data_path())
    return df, Retriever(knowledge.documents(df))


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=500)


@router.post("/chat")
def chat(body: Question):
    df, retriever = resources()
    return pipeline.answer(df, retriever, body.question)
