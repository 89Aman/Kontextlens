<div align="center">

<img src="vscode-extension/resources/icon.png" alt="ContextLens" width="128" />

# ContextLens

**The 100% Local-First AI Context Engine & Persistent Knowledge Graph for VS Code.**

Capture coding intent, extract symbols with zero tokens, maintain an evolving decision graph, and expose your development context to any MCP-compatible AI agent—completely offline and private.

[![CI](https://github.com/Noventra-Labs/ContextLens/actions/workflows/ci.yml/badge.svg)](https://github.com/Noventra-Labs/ContextLens/actions/workflows/ci.yml)
[![Coverage: 88%](https://img.shields.io/badge/Coverage-88%25-brightgreen.svg?style=flat-square)](#-architecture)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![VS Code](https://img.shields.io/badge/VS%20Code-1.80%2B-007ACC?style=flat-square&logo=visual-studio-code)](https://code.visualstudio.com)
[![Model Context Protocol](https://img.shields.io/badge/MCP-Compatible-brightgreen?style=flat-square)](https://modelcontextprotocol.io)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20Local-success?style=flat-square)](#-privacy--zero-cloud-guarantee)
[![Release](https://img.shields.io/badge/Release-v1.2.0%20Stable-blue?style=flat-square)](https://github.com/Noventra-Labs/ContextLens/releases)

[Quick Start](#-quick-start) · [Architecture](#-architecture) · [Features](#-core-features) · [MCP Integration](#-mcp-integration) · [Commands](#-vs-code-commands)

</div>

> [!NOTE]
> **ContextLens v1.2.0 Stable Core**: Production-ready local-first context engine and embedded MCP server. Pre-compiled VSIX packaging verified across VS Code, Cursor, and Claude Desktop.

---

## 🤔 Why ContextLens Local Core?

Every coding session generates ephemeral context that AI tools (Cursor, Claude, Antigravity) lose between chats. Traditional approaches attempt to sync your code to cloud servers or run expensive LLM passes on every keystroke.

**ContextLens Local Core** solves this with a lean, zero-cloud architecture:
- **Zero Cloud Dependence:** No accounts, no subscriptions, no cloud databases. All state lives inside your repository in `.contextlens/` (automatically gitignored).
- **Pass 1 Deterministic Extractor:** Extracts functions, classes, and types using AST/regex parsing in `<5ms` with **0 tokens**.
- **Passive Intent Mining:** Automatically discovers decisions from code comments (`// WHY:`, `// DECISION:`) and Git commit bodies.
- **Embedded MCP Server:** Exposes your active episode context and persistent graph directly to Cursor, Claude Desktop, and Antigravity over local stdio or `127.0.0.1:3012`.
- **One-Click PR Generator:** Assembles your active episode subgraph and generates a GitHub PR description offline or with your BYOK Gemini key.

---

---

## ⚡ Quick Start

### 1. Install the Extension
Download the latest `.vsix` bundle or compile directly from source:
```powershell
# From repository root:
npm run package:vsix

# Install directly into VS Code:
code --install-extension vscode-extension/contextlens-agent-1.2.0.vsix
```

### 2. Auto-Setup MCP in AI Clients
Open VS Code Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and run:
```text
ContextLens: Auto-Setup MCP in AI Clients
```
This automatically configures:
- **Cursor Workspace:** `<workspaceRoot>/.cursor/mcp.json`
- **Cursor Global:** `~/.cursor/mcp.json`
- **Claude Desktop:** `%APPDATA%\Claude\claude_desktop_config.json` (Windows) or `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS)
- **Agent Memory Directives:** Appends contextual decision-logging instructions into `.cursorrules` and `CLAUDE.md`.

---

## 🏗️ Architecture & Data Flow

```mermaid
flowchart TD
    subgraph Editor ["VS Code IDE & File System"]
        A[Developer Edits / Saves] -->|File Save Event| B(Pass 1 Deterministic Extractor)
        G[Git Commits / Diff] -->|Commit & HEAD Watchers| B
        C[Intent Comments\nWHY: / DECISION:] --> B
    end

    subgraph Extractor ["Pass 1 Deterministic Engine (<5ms, 0 Tokens)"]
        B --> D[AST & Regex Symbol Parser\nTS, JS, Py, Go, Rust, Java, C#]
        B --> E[Commit Body Decision Miner]
    end

    subgraph Storage ["Local On-Disk Storage (.contextlens/)"]
        D --> F[Active Graph: graph.json\nNodes, Edges, Decisions]
        E --> F
        F -->|Episode Close| H[Compaction Archive\narchive/episodeId.json]
    end

    subgraph Consumers ["External AI Consumers & Interfaces"]
        F --> I[Embedded MCP Server\n127.0.0.1:3012 / stdio bridge]
        F --> J[One-Click PR Generator\nOffline Markdown / BYOK Gemini]
        I --> K[Cursor IDE]
        I --> L[Claude Desktop]
        I --> M[Antigravity / Custom Agents]
    end
```

---

## ✨ Core Features & Engine Capabilities

### 1. Deterministic Pass 1 Symbol Extractor (Zero-Token, <5ms)
ContextLens extracts critical code entities instantaneously upon file save without executing expensive LLM passes:
- **Supported Languages:**
  - **TypeScript & JavaScript** (`.ts`, `.tsx`, `.js`, `.jsx`): Functions, arrow functions, classes, interfaces, type aliases.
  - **Python** (`.py`): Synchronous and async `def` functions, `class` declarations.
  - **Go** (`.go`): Functions, receiver methods, `struct` and `interface` type declarations.
  - **Rust** (`.rs`): `fn`, `pub fn`, `struct`, `enum`, `trait` definitions.
  - **Java & C#** (`.java`, `.cs`): Methods, properties, and `class` definitions.
- **Passive Intent Mining:** Automatically discovers architectural rationale from structured comment tags:
  ```typescript
  // WHY: Debounce save watcher by 500ms to eliminate disk thrashing during rapid keystrokes
  // DECISION: Prefer AST deterministic parsing over dynamic imports to avoid side-effects
  // NOTE: Token rotation grace period allows seamless in-flight JSON-RPC handshakes
  ```
  *Recognized tags:* `WHY:`, `DECISION:`, `NOTE:`, `REFACTOR:`, `ARCH:`, `FIX:`
- **Git Commit Mining:** Explanatory commit bodies (line 3 and beyond) are automatically linked as first-class `decision` nodes attached to the commit and active episode.

### 2. Two-Tier Local Knowledge Graph
All contextual state is stored in `<workspaceRoot>/.contextlens/` (automatically gitignored):
- **Active Graph (`.contextlens/graph.json`):** Tracks active `file`, `symbol`, `decision`, `commit`, and `episode` nodes alongside weighted relation edges (`EXTRACTED` = 1.0, `INFERRED` = 0.8).
- **Two-Tier Compaction Engine:** When an episode is closed, granular leaf symbol nodes (`sym:*`) are pruned and archived into `.contextlens/archive/<episodeId>.json`. High-level `decision`, `file`, and `episode` entities remain in the active graph, keeping `graph.json` under 100 KB across hundreds of sessions.

### 3. Universal Model Context Protocol (MCP) Server
Runs locally on `http://127.0.0.1:3012` with an accompanying zero-latency stdio bridge (`mcp-bridge.js`):
- **Security Infrastructure:** Rotating cryptographic token authentication (`.mcp-secret.json`), per-client identity tracking, request payload size limits, and rate-limiting buckets (standard vs. expensive operations).
- **Privacy & Redaction:** Built-in pattern and entropy filter (`redaction.ts`) automatically strips API keys, bearer tokens, private keys, and passwords before logging or exposing context.

---

## 🛠️ Complete MCP Tool Reference

External AI agents (Cursor, Claude, Antigravity) interact with ContextLens through 10 dedicated MCP tools:

| MCP Tool Name | Category | Permissions | Description & Capabilities |
| :--- | :---: | :---: | :--- |
| `contextlens_get_graph` | `memory` | `READ` | Retrieve knowledge graph nodes and edges. Supports `scope: "episode"` (active subgraph) or `scope: "project"` (full graph). |
| `contextlens_log_decision` | `memory` | `WRITE` | Record technical decisions, rationales, and rejected alternatives directly into the persistent graph. |
| `get_status` | `status` | `READ` | Return connection status, active project ID, active episode, tracking state (active/paused), and auth status. |
| `start_episode` | `episode` | `WRITE` | Initialize a new tracking episode with a custom label (e.g. `"Refactor Auth Service"`). |
| `close_episode` | `episode` | `WRITE` | Finalize active episode, trigger two-tier symbol compaction, and archive session details. |
| `get_episode_details` | `episode` | `READ` | Retrieve detailed metadata for a specific episode UUID including full AI activity logs and modified files. |
| `get_recent_episodes` | `episode` | `READ` | List recent coding episodes with status, branch names, and timestamps. |
| `log_ai_call` | `ai` | `WRITE`, `AI` | Log an AI prompt, response, model name, and intent tag. Automatically attaches git branch and diff snapshots. |
| `explain_diff` | `git` | `READ`, `AI` | Request an AI analysis of uncommitted working tree diffs, identifying potential risks and suggested checks. |
| `search_context` | `search` | `SEARCH` | Query past episodes and AI interactions using fast substring `text` search or vector `semantic` similarity search. |

---

## 📦 MCP Resources & Prompt Templates

### Built-in MCP Resources
- `workspace://current` — Workspace structure and current configuration.
- `git://diff` — Live git diff of uncommitted changes.
- `episodes://list` — Catalogue of recent tracking episodes.
- `diagnostics://active` — Active VS Code editor problem markers, warnings, and errors.
- `symbols://index` — Repository-wide extracted symbol manifest.

### Built-in MCP Prompts
- `explain_diff`: Structured prompt asking the AI to summarize intent, analyze diffs, and assess architectural risk.
- `review_code`: In-depth code review prompt focusing on maintainability, edge cases, performance, and security.
- `generate_tests`: Generates unit test suites covering happy paths, edge cases, and mocks.
- `security_audit`: Audits code or configurations against OWASP Top 10 vulnerabilities.
- `summarize_episode`: Generates an executive technical summary of a developer session.

---

## ⌨️ VS Code Commands & Keybindings

| Command Identifier | Title in Command Palette | Default Shortcut | Description |
| :--- | :--- | :---: | :--- |
| `contextlens.newEpisode` | **ContextLens: New Episode** | `Ctrl + Alt + N` | Start a new contextual work episode |
| `contextlens.closeEpisode` | **ContextLens: Close Episode** | `Ctrl + Alt + X` | Close the active episode and compact symbols |
| `contextlens.pauseCapture` | **ContextLens: Pause / Resume Capture** | — | Temporarily suspend file save and commit tracking |
| `contextlens.generatePrFromGraph` | **ContextLens: Generate PR from Graph** | — | Generate formatted GitHub PR markdown from graph |
| `contextlens.autoSetupMcp` | **ContextLens: Auto-Setup MCP in AI Clients** | — | Configure Cursor, Claude Desktop, and agent rules |
| `contextlens.copyMcpConfig` | **ContextLens: Copy MCP Configuration** | — | Copy stdio bridge JSON snippet to clipboard |
| `contextlens.installAgentRules` | **ContextLens: Install Agent Memory Directives** | — | Inject memory directives into `.cursorrules` / `CLAUDE.md` |
| `contextlens.explainDiff` | **ContextLens: Explain Diff** | — | Audit and explain uncommitted working tree diff |
| `contextlens.summarizeBranch` | **ContextLens: Summarize Branch** | — | Generate branch-level progress summary |
| `contextlens.logExternalCall` | **ContextLens: Log External AI Call** | — | Manually log web chats (ChatGPT, Claude web) to active episode |
| `contextlens.configureProvider` | **ContextLens: Configure AI Provider** | — | Select LLM provider (Gemini, OpenAI, Anthropic, or Server) |
| `contextlens.openDashboard` | **ContextLens: Open Dashboard** | — | Open web dashboard for active project |
| `contextlens.reconnectProject` | **ContextLens: Reconnect Project** | — | Flush local cache and re-resolve project bindings |
| `contextlens.signIn` / `signOut` | **ContextLens: Sign In / Sign Out** | — | Manage Firebase dashboard authentication |

---

## ⚙️ Configuration Settings

Configure ContextLens behaviors through standard VS Code Settings (`Ctrl+,`):

```json
{
  // BYOK API key for PR generation and AI operations (Gemini / OpenAI)
  "contextlens.apiKey": "",

  // Preferred AI provider for PR generation ("gemini", "openai", "none")
  "contextlens.aiProvider": "gemini",

  // Enable global keyboard shortcuts (Ctrl+Alt+N, Ctrl+Alt+X)
  "contextlens.enableShortcuts": true,

  // Remote backend API URL for team sync & dashboard inspection
  "contextlens.apiUrl": "https://us-central1-contextlens-backend-001.cloudfunctions.net/api",

  // Proactive token refresh interval in minutes (5–55)
  "contextlens.tokenRefreshMinutes": 45
}
```

---

## 🧪 Testing, Quality & Packaging

### Running Verification Locally
ContextLens maintains a comprehensive automated test suite with **89%+ verified line coverage**:

```bash
# Install root and workspace dependencies:
npm ci

# Run type checking across TypeScript configurations:
npm --prefix vscode-extension run test-compile

# Run unit tests with c8 code coverage:
npm run test:coverage

# Compile Webpack production bundle:
npm run package

# Build production VSIX package:
npm run package:vsix
```

### Continuous Integration (GitHub Actions)
Every pull request and push to `main` and `dev` runs through automated GitHub Actions pipelines:
- **Typecheck & Unit Tests:** Full coverage and compilation check.
- **MCP Bridge Smoke Test:** Verifies stdio JSON-RPC handshake with timeout bounds.
- **Secret Scanning:** Automated `gitleaks` verification.
- **Artifact Generation:** Automatically uploads coverage reports and `.vsix` packages.

---

## 🔒 Privacy & Zero-Cloud Guarantee

1. **100% Local-First Operation:** All core functionality (graph storage, symbol extraction, intent mining, MCP server, offline PR generation) runs completely offline without accounts.
2. **Zero Involuntary Cloud Sync:** Source code and diffs never leave the local environment unless cloud sync is explicitly enabled.
3. **Local Loopback MCP:** The helper server strictly binds to `127.0.0.1` and authenticates requests via rotating bearer tokens.
4. **Credential Redaction:** The redaction pipeline scrubs high-entropy tokens, passwords, and API keys before they can enter graph metadata or logs.

---

## 📄 License

MIT © [Noventra Labs](https://github.com/Noventra-Labs)
