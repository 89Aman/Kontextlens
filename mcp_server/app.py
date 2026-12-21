from __future__ import annotations

import os
import sqlite3
from typing import Any

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from mcp_server.guardrails import mask_pii, validate_readonly_sql
from mcp_server.rag import ContextIndex

PROJECT_ID = os.getenv("GOOGLE_CLOUD_PROJECT", "resume-projects-518411")

app = FastAPI(title="KontextLens Governed MCP Server", version="1.3.0")
index = ContextIndex.build()


def _init_demo_db() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE orders_governed (
            order_id TEXT PRIMARY KEY,
            customer_email_masked TEXT NOT NULL,
            customer_region TEXT NOT NULL,
            amount_inr REAL NOT NULL,
            source_system TEXT NOT NULL,
            lineage_run_id TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )
    conn.executemany(
        "INSERT INTO orders_governed VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
            ("ORD-201", "masked_a1b2c3d4e5f6@redacted.local", "IN-MH", 3100.0, "snowflake", "run-seed", "2026-12-20T10:00:00Z"),
            ("ORD-202", "masked_f6e5d4c3b2a1@redacted.local", "IN-TS", 6400.0, "snowflake", "run-seed", "2026-12-20T10:05:00Z"),
            ("ORD-301", "masked_112233445566@redacted.local", "IN-KA", 9800.0, "databricks_delta", "run-seed", "2026-12-20T10:10:00Z"),
            ("ORD-302", "masked_665544332211@redacted.local", "IN-GJ", 1500.0, "databricks_iceberg", "run-seed", "2026-12-20T10:15:00Z"),
        ],
    )
    conn.commit()
    return conn


_demo_db = _init_demo_db()

MCP_TOOLS: list[dict[str, Any]] = [
    {
        "name": "search_context",
        "description": "Retrieve grounded, PII-masked context snippets with doc_id citations.",
        "read_only": True,
        "input_schema": {"query": "str", "top_k": "int (default 3)"},
    },
    {
        "name": "query_sql_readonly",
        "description": "Execute a validated single-statement SELECT/WITH query against orders_governed.",
        "read_only": True,
        "input_schema": {"sql": "str"},
    },
    {
        "name": "get_graph_summary",
        "description": "Return indexed document count, source, retriever backend, and active guardrails.",
        "read_only": True,
        "input_schema": {},
    },
]


class ToolCallRequest(BaseModel):
    tool: str
    arguments: dict[str, Any] = Field(default_factory=dict)


@app.get("/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "kontextlens-mcp",
        "project": PROJECT_ID,
        "retriever": index.backend,
    }


@app.get("/mcp/tools")
def list_tools() -> dict[str, Any]:
    return {"tools": MCP_TOOLS}


@app.post("/mcp/call")
def call_tool(req: ToolCallRequest) -> dict[str, Any]:
    if req.tool == "search_context":
        query = str(req.arguments.get("query", "")).strip()
        top_k = int(req.arguments.get("top_k", 3))
        hits = index.search(query, top_k=top_k)
        return {
            "tool": req.tool,
            "retriever": index.backend,
            "results": hits,
            "citations": [h["doc_id"] for h in hits],
        }

    if req.tool == "query_sql_readonly":
        sql = str(req.arguments.get("sql", ""))
        allowed, reason = validate_readonly_sql(sql)
        if not allowed:
            raise HTTPException(status_code=400, detail={"allowed": False, "reason": reason})
        try:
            cursor = _demo_db.execute(sql)
            rows = []
            for row in cursor.fetchall():
                item = {
                    col: mask_pii(val) if isinstance(val, str) else val
                    for col, val in dict(row).items()
                }
                rows.append(item)
        except sqlite3.Error as exc:
            raise HTTPException(status_code=400, detail={"allowed": False, "reason": str(exc)}) from exc
        return {"tool": req.tool, "allowed": True, "row_count": len(rows), "rows": rows}

    if req.tool == "get_graph_summary":
        return {
            "tool": req.tool,
            "document_count": len(index.documents),
            "source": index.source,
            "retriever": index.backend,
            "guardrails": ["pii_masking", "readonly_sql_only", "single_statement_sql"],
        }

    raise HTTPException(status_code=404, detail=f"unknown_tool:{req.tool}")
