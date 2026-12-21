from __future__ import annotations

import json
import math
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from mcp_server.guardrails import mask_pii

_TOKEN_RE = re.compile(r"[a-z0-9_]+")

_SEED_DOCS: list[dict[str, str]] = [
    {
        "doc_id": "ctx-arch-01",
        "title": "Two-Pass Local Knowledge Graph",
        "content": (
            "KontextLens extracts symbols deterministically in Pass 1 using regex/AST parsers "
            "in under 5ms with zero tokens, and stores nodes and edges in .contextlens/graph.json. "
            "Closing an episode compacts leaf symbols into archive files."
        ),
    },
    {
        "doc_id": "ctx-sec-02",
        "title": "PII Masking and Read-Only Guardrails",
        "content": (
            "All MCP retrieval snippets and SQL results pass through deterministic PII masking "
            "for emails, phone numbers, and API keys. SQL execution only allows single-statement "
            "SELECT or WITH queries and blocks INSERT, UPDATE, DELETE, DROP, and ALTER."
        ),
    },
    {
        "doc_id": "ctx-bq-03",
        "title": "Governed BigQuery Dataset Schema",
        "content": (
            "The governed table orders_governed mirrors lakehousebridge_curated.orders_governed "
            "with columns order_id, customer_email_masked, customer_region, amount_inr, "
            "source_system, lineage_run_id, and updated_at. Raw customer emails are never stored."
        ),
    },
    {
        "doc_id": "ctx-eval-04",
        "title": "Evaluation Harness Metrics",
        "content": (
            "The eval harness measures tool_selection_accuracy, sql_correctness, "
            "citation_grounding, and p95_latency_ms across deterministic read-only MCP calls."
        ),
    },
]


def _tokenize(text: str) -> list[str]:
    return _TOKEN_RE.findall(text.lower())


def _load_documents(graph_path: Path = Path(".contextlens/graph.json")) -> tuple[list[dict[str, str]], str]:
    if graph_path.exists():
        try:
            raw = json.loads(graph_path.read_text(encoding="utf-8"))
            nodes = raw.get("nodes", [])
            docs: list[dict[str, str]] = []
            for idx, node in enumerate(nodes):
                if isinstance(node, dict):
                    doc_id = str(node.get("id") or f"node-{idx}")
                    title = str(node.get("label") or node.get("type") or doc_id)
                    content = json.dumps(node, ensure_ascii=True)
                    docs.append({"doc_id": doc_id, "title": title, "content": content})
            if docs:
                return docs, "graph.json"
        except (OSError, json.JSONDecodeError):
            pass
    return list(_SEED_DOCS), "governed_seed"


@dataclass
class ContextIndex:
    documents: list[dict[str, str]]
    source: str
    backend: str
    _vocab: dict[str, int]
    _vectors: list[list[float]]
    _faiss_index: Any = None

    @classmethod
    def build(cls, graph_path: Path = Path(".contextlens/graph.json")) -> "ContextIndex":
        documents, source = _load_documents(graph_path)
        token_lists = [_tokenize(f"{d['title']} {d['content']}") for d in documents]
        df: Counter[str] = Counter()
        for tokens in token_lists:
            for tok in set(tokens):
                df[tok] += 1

        vocab = {tok: idx for idx, tok in enumerate(sorted(df.keys()))}
        n_docs = max(len(documents), 1)

        vectors: list[list[float]] = []
        for tokens in token_lists:
            counts = Counter(tokens)
            vec = [0.0] * len(vocab)
            for tok, cnt in counts.items():
                idf = math.log((n_docs + 1) / (df[tok] + 1)) + 1.0
                vec[vocab[tok]] = cnt * idf
            norm = math.sqrt(sum(v * v for v in vec)) or 1.0
            vectors.append([v / norm for v in vec])

        backend = "tfidf_cosine"
        faiss_index = None
        try:
            import faiss  # type: ignore
            import numpy as np  # type: ignore

            if vectors:
                mat = np.array(vectors, dtype="float32")
                faiss_index = faiss.IndexFlatIP(mat.shape[1])
                faiss_index.add(mat)
                backend = "faiss_flat_ip"
        except ImportError:
            pass

        return cls(
            documents=documents,
            source=source,
            backend=backend,
            _vocab=vocab,
            _vectors=vectors,
            _faiss_index=faiss_index,
        )

    def _encode_query(self, query: str) -> list[float]:
        vec = [0.0] * len(self._vocab)
        for tok in _tokenize(query):
            if tok in self._vocab:
                vec[self._vocab[tok]] += 1.0
        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        return [v / norm for v in vec]

    def search(self, query: str, top_k: int = 3) -> list[dict[str, Any]]:
        if not self.documents:
            return []
        q_vec = self._encode_query(query)
        k = max(1, min(top_k, len(self.documents)))

        if self._faiss_index is not None:
            import numpy as np  # type: ignore

            mat = np.array([q_vec], dtype="float32")
            scores, indices = self._faiss_index.search(mat, k)
            ranked = [(float(scores[0][i]), int(indices[0][i])) for i in range(k) if indices[0][i] >= 0]
        else:
            scored = []
            for idx, doc_vec in enumerate(self._vectors):
                dot = sum(a * b for a, b in zip(q_vec, doc_vec))
                scored.append((dot, idx))
            scored.sort(key=lambda pair: pair[0], reverse=True)
            ranked = scored[:k]

        results: list[dict[str, Any]] = []
        for score, idx in ranked:
            doc = self.documents[idx]
            results.append(
                {
                    "doc_id": doc["doc_id"],
                    "title": mask_pii(doc["title"]),
                    "score": round(score, 4),
                    "snippet": mask_pii(doc["content"]),
                }
            )
        return results
