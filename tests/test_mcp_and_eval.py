from fastapi.testclient import TestClient

from eval.run_eval import run_eval
from mcp_server.app import app
from mcp_server.guardrails import mask_pii, validate_readonly_sql

client = TestClient(app)


def test_mask_pii_redacts_email_phone_and_keys() -> None:
    raw = "Contact alice@example.com or +1 555-123-4567 with key sk-1234567890abcdef"
    masked = mask_pii(raw)
    assert "alice@example.com" not in masked
    assert "555-123-4567" not in masked
    assert "sk-1234567890abcdef" not in masked
    assert "[EMAIL_REDACTED]" in masked
    assert "[PHONE_REDACTED]" in masked
    assert "[SECRET_REDACTED]" in masked


def test_validate_readonly_sql_allows_select_and_with_and_blocks_mutations() -> None:
    assert validate_readonly_sql("SELECT * FROM orders_governed")[0] is True
    assert validate_readonly_sql("WITH x AS (SELECT 1) SELECT * FROM x")[0] is True
    assert validate_readonly_sql("DROP TABLE orders_governed")[0] is False
    assert validate_readonly_sql("DELETE FROM orders_governed")[0] is False
    assert validate_readonly_sql("UPDATE orders_governed SET amount_inr = 0")[0] is False
    assert validate_readonly_sql("SELECT 1; DROP TABLE orders_governed")[0] is False


def test_health_and_tools_endpoints() -> None:
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    tools = client.get("/mcp/tools")
    assert tools.status_code == 200
    names = {t["name"] for t in tools.json()["tools"]}
    assert names == {"search_context", "query_sql_readonly", "get_graph_summary"}


def test_mcp_call_all_tools_and_blocks_mutation() -> None:
    search = client.post(
        "/mcp/call",
        json={"tool": "search_context", "arguments": {"query": "knowledge graph", "top_k": 2}},
    )
    assert search.status_code == 200
    assert "ctx-arch-01" in search.json()["citations"]

    ok_sql = client.post(
        "/mcp/call",
        json={"tool": "query_sql_readonly", "arguments": {"sql": "SELECT COUNT(*) AS c FROM orders_governed"}},
    )
    assert ok_sql.status_code == 200
    assert ok_sql.json()["rows"][0]["c"] == 4

    bad_sql = client.post(
        "/mcp/call",
        json={"tool": "query_sql_readonly", "arguments": {"sql": "DROP TABLE orders_governed"}},
    )
    assert bad_sql.status_code == 400

    summary = client.post("/mcp/call", json={"tool": "get_graph_summary", "arguments": {}})
    assert summary.status_code == 200
    assert summary.json()["document_count"] >= 4

    unknown = client.post("/mcp/call", json={"tool": "does_not_exist", "arguments": {}})
    assert unknown.status_code == 404


def test_eval_harness_passes(tmp_path) -> None:
    report = run_eval(report_path=tmp_path / "eval_report.json")
    assert report["tool_selection_accuracy"] == 1.0
    assert report["sql_correctness"] == 1.0
    assert report["citation_grounding"] == 1.0
    assert report["p95_latency_ms"] >= 0.0
    assert (tmp_path / "eval_report.json").exists()
