<div align="center">

<img src="vscode-extension/resources/icon.png" alt="ContextLens" width="128" />

# KontextLens

**The 100% Local-First AI Context Engine & Persistent Knowledge Graph for VS Code.**

Capture coding intent, extract symbols with zero tokens in <5ms, and maintain an evolving local decision graph—completely offline, private, and zero cloud.

[![CI](https://github.com/Noventra-Labs/ContextLens/actions/workflows/ci.yml/badge.svg)](https://github.com/Noventra-Labs/ContextLens/actions/workflows/ci.yml)
[![Coverage: 92%](https://img.shields.io/badge/Coverage-92%25-brightgreen.svg?style=flat-square)](#-architecture--data-flow)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![VS Code](https://img.shields.io/badge/VS%20Code-1.80%2B-007ACC?style=flat-square&logo=visual-studio-code)](https://code.visualstudio.com)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20Local-success?style=flat-square)](#-privacy--zero-cloud-guarantee)
[![Release](https://img.shields.io/badge/Release-v1.2.0%20Stable-blue?style=flat-square)](https://github.com/Noventra-Labs/ContextLens/releases)

[Quick Start](#-quick-start) · [Architecture](#-architecture--data-flow) · [Features](#-core-features--engine-capabilities) · [Commands](#-vs-code-commands)

</div>

> [!NOTE]
> **ContextLens v1.2.0 Minimal Local Core**: Fast, lightweight (<35 KB) local-first context engine and knowledge graph for VS Code.

---

## 🤔 Why ContextLens Local Core?

Every coding session generates context that is lost between tasks. Traditional approaches attempt to sync your code to cloud servers or run expensive LLM passes on every keystroke.

**ContextLens Local Core** solves this with a lean, zero-cloud architecture:
- **Zero Cloud Dependence:** No accounts, no subscriptions, no cloud databases. All state lives inside your repository in `.contextlens/` (automatically gitignored).
- **Pass 1 Deterministic Extractor:** Extracts functions, classes, and types using AST/regex parsing in `<5ms` with **0 tokens**.
- **Passive Intent Mining:** Automatically discovers decisions from code comments (`// WHY:`, `// DECISION:`) and Git commit bodies.
- **Two-Tier Compaction:** Archives leaf symbols on episode close, keeping the active graph lean and fast (<100 KB).
- **Built-in Redaction:** Automatically scrubs API keys and tokens before storing context.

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

### 2. Start an Episode
Use `Ctrl+Alt+N` or click the status bar item to create a new episode (e.g. `"Add Rate Limiting"`).
ContextLens will automatically track modified files, branches, and code intent comments.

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
        B --> D[AST & Regex Symbol Parser\nTS, JS, Py, Go]
        B --> E[Commit Body Decision Miner]
    end

    subgraph Redaction ["Redaction Engine"]
        D --> R[Scrub Secrets / API Keys]
        E --> R
    end

    subgraph Storage ["Local On-Disk Storage (.contextlens/)"]
        R --> F[Active Graph: graph.json\nNodes, Edges, Decisions]
        F -->|Episode Close| H[Compaction Archive\narchive/episodeId.json]
    end

    subgraph UI ["VS Code UI"]
        F --> S[Status Bar]
        F --> T[ContextLens Sidebar TreeView]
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
- **Passive Intent Mining:** Automatically discovers architectural rationale from structured comment tags:
  ```typescript
  // WHY: Debounce save watcher by 500ms to eliminate disk thrashing during rapid keystrokes
  // DECISION: Prefer AST deterministic parsing over dynamic imports to avoid side-effects
  ```
  *Recognized tags:* `WHY:`, `DECISION:`, `NOTE:`, `REFACTOR:`, `ARCH:`, `FIX:`
- **Git Commit Mining:** Explanatory commit bodies (line 3 and beyond) are automatically linked as first-class `decision` nodes attached to the commit and active episode.

### 2. Two-Tier Local Knowledge Graph
All contextual state is stored in `<workspaceRoot>/.contextlens/` (automatically gitignored):
- **Active Graph (`.contextlens/graph.json`):** Tracks active `file`, `symbol`, `decision`, `commit`, and `episode` nodes alongside weighted relation edges.
- **Two-Tier Compaction Engine:** When an episode is closed, granular leaf symbol nodes (`sym:*`) are pruned and archived into `.contextlens/archive/<episodeId>.json`. High-level `decision`, `file`, and `episode` entities remain in the active graph, keeping `graph.json` under 100 KB across hundreds of sessions.

### 3. Built-In Redaction Engine
- Strips OpenAI, Anthropic, GitHub, AWS, and Google API keys and credentials before storing nodes or decisions.
- Automatically places a `.gitignore` containing `*` in `.contextlens/` to prevent sensitive workspace graph data from leaking into version control.

---

## ⌨️ VS Code Commands

| Command | Title | Shortcut | Description |
|---|---|:---:|---|
| `contextlens.newEpisode` | **ContextLens: New Episode** | `Ctrl + Alt + N` | Start a new contextual tracking session |
| `contextlens.closeEpisode` | **ContextLens: Close Episode** | `Ctrl + Alt + X` | Close the active episode and compact symbols |
| `contextlens.pauseCapture` | **ContextLens: Pause / Resume Capture** | — | Temporarily suspend file save and commit tracking |
| `contextlens.statusBarAction` | **ContextLens: Status Bar Menu** | — | Quick access menu to start/close/pause episodes |

---

## 🔒 Privacy & Zero-Cloud Guarantee

1. **Zero Outbound Telemetry or Network Traffic**: ContextLens does not dial home, does not use external APIs, and does not require credentials.
2. **Local Storage Scoped to Workspace**: All graph files live strictly in `<workspaceRoot>/.contextlens/`.
3. **Automatic Git Exclusion**: `.contextlens/` is automatically ignored in version control.

---

## 🧪 Testing & Verification

```bash
# Run unit tests:
npm test

# Run test coverage:
npm run test:coverage

# Compile bundle:
npm run compile

# Package VSIX:
npm run package:vsix
```

---

## 📄 License

MIT © [Noventra Labs](https://github.com/Noventra-Labs)
