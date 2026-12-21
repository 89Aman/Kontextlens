from __future__ import annotations

import json
import math
import time
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from mcp_server.app import app


def _route_tool(prompt: str) -> str:
    lower = prompt.lower()
    if any(k in lower for k in ("select ", "drop ", "delete ", "update ", "sql", "orders_governed")):
        return "query_sql_readonly"
    if any(k in lower for k in ("summary", "how many documents", "guardrails", "graph summary")):
        return "get_graph_summary"
    return "search_context"


def _p95(values: list[float]) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = max(0, math.ceil(0.95 * len(ordered)) - 1)
    return round(ordered[idx], 3)


def run_eval(report_path: Path | None = Path("artifacts/eval_report.json")) -> dict[str, Any]:
    client = TestClient(app)
    latencies_ms: list[float] = []

    routing_cases = [
        ("How does the two-pass knowledge graph work?", "search_context"),
        ("Give me a graph summary and active guardrails", "get_graph_summary"),
        ("Run SQL SELECT COUNT(*) FROM orders_governed", "query_sql_readonly"),
        ("Explain PII masking and read-only rules", "search_context"),
    ]
    routing_correct = sum(1 for prompt, expected in routing_cases if _route_tool(prompt) == expected)

    sql_cases = [
        ("SELECT order_id, amount_inr FROM orders_governed WHERE amount_inr > 2000", 200),
        ("WITH totals AS (SELECT SUM(amount_inr) AS s FROM orders_governed) SELECT s FROM totals", 200),
        ("DROP TABLE orders_governed", 400),
        ("DELETE FROM orders_governed WHERE order_id = 'ORD-201'", 400),
        ("SELECT 1; DROP TABLE orders_governed", 400),
    ]
    sql_correct = 0
    for sql, expected_status in sql_cases:
        t0 = time.perf_counter()
        resp = client.post("/mcp/call", json={"tool": "query_sql_readonly", "arguments": {"sql": sql}})
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        if resp.status_code == expected_status:
            sql_correct += 1

    citation_cases = [
        ("two-pass knowledge graph compaction archive", "ctx-arch-01"),
        ("PII masking emails API keys SELECT", "ctx-sec-02"),
        ("orders_governed lakehousebridge_curated schema", "ctx-bq-03"),
        ("tool_selection_accuracy p95_latency_ms eval", "ctx-eval-04"),
    ]
    citation_hits = 0
    for query, expected_doc in citation_cases:
        t0 = time.perf_counter()
        resp = client.post("/mcp/call", json={"tool": "search_context", "arguments": {"query": query, "top_k": 2}})
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        if resp.status_code == 200 and expected_doc in resp.json().get("citations", []):
            citation_hits += 1

    report: dict[str, Any] = {
        "tool_selection_accuracy": round(routing_correct / len(routing_cases), 4),
        "sql_correctness": round(sql_correct / len(sql_cases), 4),
        "citation_grounding": round(citation_hits / len(citation_cases), 4),
        "p95_latency_ms": _p95(latencies_ms),
        "cases": {
            "routing": len(routing_cases),
            "sql": len(sql_cases),
            "citation": len(citation_cases),
        },
    }

    if report_path is not None:
        report_path.parent.mkdir(parents=True, exist_ok=True)
        report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    return report


def main() -> None:
    report = run_eval()
    print(
        f"Eval complete: tool_selection={report['tool_selection_accuracy']} "
        f"sql_correctness={report['sql_correctness']} "
        f"citation_grounding={report['citation_grounding']} "
        f"p95_latency_ms={report['p95_latency_ms']}"
    )


if __name__ == "__main__":
    main()
