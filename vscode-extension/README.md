# ContextLens VS Code Extension (v1.2.0)

**The 100% Local-First AI Context Engine & Persistent Knowledge Graph for VS Code.**

Capture coding intent, extract language symbols with zero tokens in <5ms, maintain an evolving decision graph, and expose your development context to any MCP-compatible AI agent (Cursor, Claude Desktop, Antigravity)—completely offline and private.

[![VS Code](https://img.shields.io/badge/VS%20Code-1.80%2B-007ACC?style=flat-square&logo=visual-studio-code)](https://code.visualstudio.com)
[![Model Context Protocol](https://img.shields.io/badge/MCP-Compatible-brightgreen?style=flat-square)](https://modelcontextprotocol.io)
[![Coverage: 89%](https://img.shields.io/badge/Coverage-89%25-brightgreen.svg?style=flat-square)](#-testing--quality)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

---

## 🚀 Key Highlights & Capabilities

- **Zero-Cloud Local Core:** All state is saved inside `.contextlens/` (automatically gitignored). No accounts or subscriptions needed.
- **Pass 1 Deterministic Extractor:** Parses symbols (functions, classes, interfaces, types) across TypeScript, JavaScript, Python, Go, Rust, Java, and C# in `<5ms` using **0 LLM tokens**.
- **Passive Intent Mining:** Automatically converts code comments (`// WHY:`, `// DECISION:`, `// NOTE:`, `// ARCH:`) and git commit bodies into first-class graph decision nodes.
- **Embedded MCP Server (127.0.0.1:3012 & Stdio):** Connects Cursor, Claude Desktop, and Antigravity directly to your active episode subgraph and decision memory.
- **One-Click PR Description Generator:** Generates structured GitHub PR markdown directly from your episode graph (offline or via BYOK Gemini/OpenAI).
- **Two-Tier Symbol Compaction:** Prunes leaf symbol nodes to `.contextlens/archive/<episodeId>.json` upon episode closure, keeping the active graph lean (<100 KB).
- **Built-In Redaction Engine:** Automatically strips high-entropy credentials, tokens, and secrets before capturing context.

---

## ⌨️ Command Palette Commands (`Ctrl+Shift+P` / `Cmd+Shift+P`)

| Command | Title | Shortcut | Description |
|---|---|:---:|---|
| `contextlens.newEpisode` | **ContextLens: New Episode** | `Ctrl + Alt + N` | Start a new contextual tracking session |
| `contextlens.closeEpisode` | **ContextLens: Close Episode** | `Ctrl + Alt + X` | Close the active episode and compact symbols |
| `contextlens.pauseCapture` | **ContextLens: Pause / Resume Capture** | — | Temporarily suspend file save and commit tracking |
| `contextlens.generatePrFromGraph` | **ContextLens: Generate PR from Graph** | — | Build structured GitHub PR markdown from graph |
| `contextlens.autoSetupMcp` | **ContextLens: Auto-Setup MCP in AI Clients** | — | Auto-configure Cursor, Claude Desktop, and agent rules |
| `contextlens.copyMcpConfig` | **ContextLens: Copy MCP Configuration** | — | Copy stdio bridge configuration JSON |
| `contextlens.installAgentRules` | **ContextLens: Install Agent Memory Directives** | — | Append memory prompt directives to `.cursorrules` and `CLAUDE.md` |
| `contextlens.explainDiff` | **ContextLens: Explain Diff** | — | Audit and explain uncommitted working tree diff |
| `contextlens.summarizeBranch` | **ContextLens: Summarize Branch** | — | Generate branch-level progress summary |
| `contextlens.logExternalCall` | **ContextLens: Log External AI Call** | — | Manually log web chats (ChatGPT, Claude web) to active episode |
| `contextlens.configureProvider` | **ContextLens: Configure AI Provider** | — | Select AI provider (Gemini, OpenAI, Anthropic, or Server) |
| `contextlens.openDashboard` | **ContextLens: Open Dashboard** | — | Open web dashboard for active project |
| `contextlens.openDashboardEpisode`| **ContextLens: Open Dashboard (Episode)** | — | Open active episode in web dashboard |
| `contextlens.openDashboardBranch` | **ContextLens: Open Dashboard (Branch)** | — | Open current branch view in web dashboard |
| `contextlens.reconnectProject` | **ContextLens: Reconnect Project** | — | Clear cache and re-resolve project bindings |
| `contextlens.signIn` / `signOut` | **ContextLens: Sign In / Sign Out** | — | Manage optional cloud synchronization auth |

---

## 🛠️ Model Context Protocol (MCP) Integration

ContextLens runs a high-performance local helper server on `http://127.0.0.1:3012` with an accompanying stdio bridge (`mcp-bridge.js`).

### Registered Tools
- `contextlens_get_graph` — Retrieve active episode subgraph or full project knowledge graph.
- `contextlens_log_decision` — Record architectural decisions and rejected alternatives from external AI agents.
- `get_status` — Return extension status, active episode ID, and tracking state.
- `start_episode` — Initialize a new tracking episode with custom label.
- `close_episode` — Finalize active episode and trigger symbol compaction.
- `get_episode_details` — Retrieve episode details, AI logs, and file changes.
- `get_recent_episodes` — List recent coding sessions.
- `log_ai_call` — Log external agent prompts/responses with diff snapshots and redaction.
- `explain_diff` — Query AI analysis of uncommitted changes with risk checks.
- `search_context` — Search past episodes via text or semantic vector embeddings.

### MCP Resources
- `workspace://current` — Workspace structure and settings.
- `git://diff` — Live git diff of uncommitted changes.
- `episodes://list` — Catalogue of recent tracking episodes.
- `diagnostics://active` — Active VS Code problem markers and errors.
- `symbols://index` — Repository extracted symbol index.

### MCP Prompt Library
- `explain_diff` — Structured git diff explanation prompt.
- `review_code` — Multi-faceted code quality and security review prompt.
- `generate_tests` — Unit test suite generator with edge-case coverage.
- `security_audit` — OWASP Top 10 security audit prompt.
- `summarize_episode` — Executive session summary prompt.

---

## ⚙️ Configuration Settings

Configure extension behaviors through VS Code Settings (`Ctrl+,`):

* **`contextlens.apiKey`** (`string`, default: `""`):
  BYOK API key for LLM operations (e.g. Gemini or OpenAI key for PR generation).
* **`contextlens.aiProvider`** (`string`, default: `"gemini"`):
  AI provider for PR generation (`gemini`, `openai`, `none`).
* **`contextlens.enableShortcuts`** (`boolean`, default: `true`):
  Enable global keyboard shortcuts (`Ctrl+Alt+N`, `Ctrl+Alt+X`).
* **`contextlens.apiUrl`** (`string`, default: `https://us-central1-contextlens-backend-001.cloudfunctions.net/api`):
  Backend API endpoint for optional cloud sync.
* **`contextlens.tokenRefreshMinutes`** (`number`, default: `45`, range: `5–55`):
  Proactive token refresh interval.

---

## 🧪 Testing & Quality

```bash
# Run unit tests with c8 coverage (89.15% coverage):
npm run test:coverage

# Compile TypeScript and Webpack bundle:
npm run compile

# Package production VSIX installer:
npm run package:vsix
```

---

## 📄 License

MIT © [Noventra Labs](https://github.com/Noventra-Labs)
