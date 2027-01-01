"""Retrieval. ChromaDB + Ollama embeddings locally; keyword search when Ollama is not available."""
import hashlib
import logging

import httpx
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from . import config

MODEL = "nomic-embed-text"


def embed(texts: list[str]) -> list[list[float]]:
    r = httpx.post(config.get("OLLAMA_URL", "http://localhost:11434") + "/api/embed",
                   json={"model": MODEL, "input": texts}, timeout=120)
    r.raise_for_status()
    return r.json()["embeddings"]


class VectorIndex:
    def __init__(self, docs, directory):
        import chromadb  # imported here so the cloud server never loads it

        client = chromadb.PersistentClient(path=directory)
        # The name changes when the documents change, which triggers re-indexing
        digest = hashlib.sha256("".join(d["text"] for d in docs).encode()).hexdigest()[:12]
        self.collection = client.get_or_create_collection(
            f"gamescope-{digest}", metadata={"hnsw:space": "cosine"})
        if self.collection.count() < len(docs):
            # nomic-embed-text expects these prefixes for documents and queries
            self.collection.upsert(
                ids=[d["id"] for d in docs],
                documents=[d["text"] for d in docs],
                metadatas=[{"title": d["title"]} for d in docs],
                embeddings=embed([f"search_document: {d['text']}" for d in docs]))

    def search(self, question, k=4):
        found = self.collection.query(
            query_embeddings=embed([f"search_query: {question}"]), n_results=k)
        return [{"title": m["title"], "text": t} for m, t, dist in zip(
            found["metadatas"][0], found["documents"][0], found["distances"][0]) if dist < 0.6]


class KeywordIndex:
    def __init__(self, docs):
        self.docs = docs
        # character n-grams match "genres" with "genre" and parts of column names
        self.vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))
        self.matrix = self.vectorizer.fit_transform(f"{d['title']} {d['text']}" for d in docs)

    def search(self, question, k=4):
        scores = cosine_similarity(self.vectorizer.transform([question]), self.matrix)[0]
        return [self.docs[i] for i in scores.argsort()[::-1][:k] if scores[i] > 0.08]


class Retriever:
    def __init__(self, docs):
        self.docs, self.vector, self.keyword = docs, None, KeywordIndex(docs)

    def search(self, question):
        if config.get("EMBEDDINGS", "keyword") == "ollama":
            try:
                self.vector = self.vector or VectorIndex(self.docs, config.get("CHROMA_DIR", "/tmp/chroma"))
                return self.vector.search(question)
            except Exception:
                logging.exception("Vector search failed, using keyword search")
        return self.keyword.search(question)
