# ContextLens VS Code Extension (v1.2.0)

**The 100% Local-First AI Context Engine & Persistent Knowledge Graph for VS Code.**

Capture coding intent, extract language symbols with zero tokens in <5ms, and maintain an evolving local decision graph—completely offline, private, and zero cloud.

[![VS Code](https://img.shields.io/badge/VS%20Code-1.80%2B-007ACC?style=flat-square&logo=visual-studio-code)](https://code.visualstudio.com)
[![Coverage: 92%](https://img.shields.io/badge/Coverage-92%25-brightgreen.svg?style=flat-square)](#-testing--quality)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

---

## 🚀 Key Highlights & Capabilities

- **Zero-Cloud Local Core:** All state is saved inside `.contextlens/` (automatically gitignored). No accounts, servers, or subscriptions.
- **Pass 1 Deterministic Extractor:** Parses symbols (functions, classes, interfaces, types) across TypeScript, JavaScript, Python, and Go in `<5ms` using **0 LLM tokens**.
- **Passive Intent Mining:** Automatically converts code comments (`// WHY:`, `// DECISION:`, `// NOTE:`, `// ARCH:`) and git commit bodies into first-class graph decision nodes.
- **Two-Tier Symbol Compaction:** Prunes leaf symbol nodes to `.contextlens/archive/<episodeId>.json` upon episode closure, keeping the active graph lean (<100 KB).
- **Built-In Redaction Engine:** Automatically strips high-entropy credentials, tokens, and secrets (OpenAI, GitHub, AWS, Google) before saving context.
- **Interactive Sidebar & Status Bar:** View changed files, active branch, session elapsed time, and local graph size in real time.

---

## ⌨️ Command Palette Commands (`Ctrl+Shift+P` / `Cmd+Shift+P`)

| Command | Title | Shortcut | Description |
|---|---|:---:|---|
| `contextlens.newEpisode` | **ContextLens: New Episode** | `Ctrl + Alt + N` | Start a new contextual tracking session |
| `contextlens.closeEpisode` | **ContextLens: Close Episode** | `Ctrl + Alt + X` | Close the active episode and compact symbols |
| `contextlens.pauseCapture` | **ContextLens: Pause / Resume Capture** | — | Temporarily suspend file save and commit tracking |
| `contextlens.statusBarAction` | **ContextLens: Status Bar Menu** | — | Open quick pick menu from status bar |

---

## ⚙️ Configuration Settings

Configure extension behaviors through VS Code Settings (`Ctrl+,`):

* **`contextlens.enableShortcuts`** (`boolean`, default: `true`):
  Enable global keyboard shortcuts (`Ctrl+Alt+N`, `Ctrl+Alt+X`).

---

## 🧪 Testing & Quality

```bash
# Run unit tests with c8 coverage:
npm run test:coverage

# Compile bundle:
npm run compile
```
