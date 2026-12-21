# KontextLens

Local context engine, two-tier knowledge graph, and governed MCP server. Awarded 3rd Place at the SSTC Hackathon.

- Repository: `https://github.com/89Aman/KontextLens`
- Live MCP Server (Cloud Run, `resume-projects-518411`, `us-central1`): `https://kontextlens-mcp-119843999905.us-central1.run.app`
- License: MIT

## Architecture

1. **Local Context Engine & Knowledge Graph (`vscode-extension/`)**
   - Pass 1 deterministic symbol extractor for TypeScript, JavaScript, Python, and Go (`<5ms`, zero tokens).
   - Mines architectural intent comments (`WHY:`, `DECISION:`, `NOTE:`, `REFACTOR:`, `ARCH:`, `FIX:`) and Git commit bodies.
   - Stores active nodes and edges in `.contextlens/graph.json` (gitignored) and compacts leaf symbols into `.contextlens/archive/<episodeId>.json` on episode close.
   - Scrubs common API keys and credentials before persisting context.

2. **Governed MCP Server (`mcp_server/`)**
   - FastAPI service exposing read-only MCP endpoints:
     - `GET /health`
     - `GET /mcp/tools`
     - `POST /mcp/call` (`search_context`, `query_sql_readonly`, `get_graph_summary`)
   - Retrieval (`mcp_server/rag.py`): loads `.contextlens/graph.json` when present (else a governed seed corpus) and uses FAISS (`faiss-cpu`) when installed, falling back to deterministic TF-IDF cosine similarity.
   - Guardrails (`mcp_server/guardrails.py`): masks emails, phone numbers, and API keys; enforces single-statement `SELECT`/`WITH` SQL queries and blocks mutations (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `TRUNCATE`, `CREATE`, `MERGE`, `GRANT`, `REVOKE`, `REPLACE`, `EXEC`, `CALL`, `PRAGMA`).
   - Demo SQL table `orders_governed` mirrors `lakehousebridge_curated.orders_governed` in memory.

3. **Evaluation Harness (`eval/run_eval.py`)**
   - Evaluates the MCP server in-process via FastAPI `TestClient` and writes `artifacts/eval_report.json`.
   - Measures `tool_selection_accuracy`, `sql_correctness`, `citation_grounding`, and `p95_latency_ms`.

## Local Usage

### Governed MCP Server & Eval Harness

```powershell
uv venv
uv pip install --python .venv\Scripts\python.exe -r requirements.txt
.venv\Scripts\python.exe -m pytest tests/test_mcp_and_eval.py -q
.venv\Scripts\python.exe -m eval.run_eval
.venv\Scripts\uvicorn.exe mcp_server.app:app --host 0.0.0.0 --port 8080
```

### VS Code Extension

```powershell
npm test
npm run compile
npm run package:vsix
```

VS Code commands: `contextlens.newEpisode` (`Ctrl+Alt+N`), `contextlens.closeEpisode` (`Ctrl+Alt+X`), `contextlens.pauseCapture`, and `contextlens.statusBarAction`.

## Cloud Run Deployment

```powershell
gcloud run deploy kontextlens-mcp `
  --source . `
  --region=us-central1 `
  --project=resume-projects-518411 `
  --allow-unauthenticated `
  --set-env-vars=GOOGLE_CLOUD_PROJECT=resume-projects-518411 `
  --quiet
```
