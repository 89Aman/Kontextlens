import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { GitContext } from './gitContext';
import { EpisodeStore } from './episodeStore';
import { EventDeduplicator } from './EventDeduplicator';
import { GraphStore } from './graph/graphStore';
import { Pass1Extractor } from './graph/extractor';

const execAsync = promisify(exec);

export interface WatcherDeps {
  context: vscode.ExtensionContext;
  episodeStore: EpisodeStore;
  stateTreeProvider: any;
  statusBar: any;
}

const lastBranches: Record<string, string | null> = {};
const lastCommitMessages: Record<string, string> = {};
const branchCooldowns: Record<string, boolean> = {};
const commitDebounces: Record<string, ReturnType<typeof setTimeout> | null> = {};
let watchersInitialized = false;
const deduplicator = new EventDeduplicator();

/** When paused, automatic capture (saves/commits/branch episodes) is suppressed. */
let capturePaused = false;

/** Toggle automatic capture on/off. Returns the new state. */
export function setCapturePaused(paused: boolean): boolean {
  capturePaused = paused;
  return capturePaused;
}

/** Whether automatic capture is currently paused. */
export function isCapturePaused(): boolean {
  return capturePaused;
}

// ─── MAIN ENTRY POINT ─────────────────────────────────────

export async function startWatchers(
  deps: WatcherDeps
): Promise<void> {
  if (watchersInitialized) return;

  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) return;

  watchersInitialized = true;

  for (const folder of folders) {
    const workspaceRoot = folder.uri.fsPath;
    const gitDir = path.join(workspaceRoot, '.git');

    if (fs.existsSync(gitDir)) {
      watchBranch(gitDir, workspaceRoot, deps);
      watchCommits(gitDir, workspaceRoot, deps);
      await deps.episodeStore.ensureProject(workspaceRoot);
      await autoInitEpisode(deps, workspaceRoot);
    } else {
      watchForGitInit(workspaceRoot, deps);
    }
  }

  watchFileSaves(deps);
  watchFolderChanges(deps);
  startStaleEpisodeDetector(deps);
}

function watchGitFile(filePath: string, onChange: () => void): vscode.Disposable {
  let watcher: fs.FSWatcher | null = null;
  let disposed = false;
  const arm = () => {
    if (disposed || !fs.existsSync(filePath)) return;
    try {
      watcher?.close();
      watcher = fs.watch(filePath, (eventType) => {
        onChange();
        if (eventType === 'rename') {
          setTimeout(arm, 50); // Re-bind after atomic git lock rename
        }
      });
      watcher.on('error', () => {
        watcher?.close();
        if (!disposed) {
          setTimeout(arm, 100);
        }
      });
    } catch {
      // Ignore transient git lock errors
    }
  };
  arm();
  return {
    dispose: () => {
      disposed = true;
      try {
        watcher?.close();
      } catch {}
    }
  };
}

// ─── WATCHER 1: BRANCH ────────────────────────────────────

function watchBranch(gitDir: string, workspaceRoot: string, deps: WatcherDeps): void {
  const headFile = path.join(gitDir, 'HEAD');
  if (!fs.existsSync(headFile)) return;

  const subscription = watchGitFile(headFile, () => {
    if (branchCooldowns[workspaceRoot]) return;
    branchCooldowns[workspaceRoot] = true;

    // Wait 2s for rebase/merge to finish
    setTimeout(async () => {
      branchCooldowns[workspaceRoot] = false;
      try {
        const git = await GitContext.getContext(workspaceRoot);
        const branch = git.branch;

        if (!branch || branch === 'HEAD') return;
        if (!lastBranches[workspaceRoot]) { lastBranches[workspaceRoot] = branch; return; }
        if (branch === lastBranches[workspaceRoot]) return;

        lastBranches[workspaceRoot] = branch;

        // Pause capture → track branch but do not auto-create/close episodes
        if (capturePaused) return;

        const episodeStore = deps.episodeStore;
        if (episodeStore.getActiveEpisode(workspaceRoot)) {
          await episodeStore.closeEpisodeSilent(workspaceRoot);
        }

        const episodeName = await generateSmartEpisodeName(branch, workspaceRoot);
        await episodeStore.autoCreateEpisode(episodeName, branch, workspaceRoot);

        deps.stateTreeProvider.refresh();
        deps.statusBar.render();
      } catch { /* silent */ }
    }, 2000);
  });

  deps.context.subscriptions.push(subscription);
}

// ─── WATCHER 2: COMMITS ───────────────────────────────────

function watchCommits(gitDir: string, workspaceRoot: string, deps: WatcherDeps): void {
  const file = path.join(gitDir, 'COMMIT_EDITMSG');
  if (!fs.existsSync(file)) return;

  try {
    lastCommitMessages[workspaceRoot] = fs.readFileSync(file, 'utf8').trim();
  } catch { lastCommitMessages[workspaceRoot] = ''; }

  const subscription = watchGitFile(file, () => {
    if (commitDebounces[workspaceRoot]) clearTimeout(commitDebounces[workspaceRoot]);

    commitDebounces[workspaceRoot] = setTimeout(async () => {
      try {
        const raw = fs.readFileSync(file, 'utf8').trim();
        const message = raw
          .split('\n')
          .filter((l: string) => !l.startsWith('#'))
          .join('\n')
          .trim();

        if (!message || message === lastCommitMessages[workspaceRoot]) return;
        lastCommitMessages[workspaceRoot] = message;

        if (capturePaused) return;

        const episodeStore = deps.episodeStore;
        const episode = episodeStore.getActiveEpisode(workspaceRoot);
        if (!episodeStore.getProjectId(workspaceRoot) || !episode) return;

        // Pass 1 deterministic graph extraction on commit (Zero Tokens)
        try {
          const changedFiles = episode ? episode.changedFiles : [];
          const extracted = Pass1Extractor.extractFromCommit(message, changedFiles, episode?.id);
          const graphStore = GraphStore.get(workspaceRoot);
          graphStore.addNodes(extracted.nodes);
          graphStore.addEdges(extracted.edges);
          graphStore.save();
        } catch (graphErr) {
          console.warn('[ContextLens] Commit graph extraction failed:', graphErr);
        }

        deps.stateTreeProvider.refresh();
        deps.statusBar.render();

      } catch { /* silent */ }
    }, 1000); // 1s debounce
  });

  deps.context.subscriptions.push(subscription);
}

// ─── WATCHER 3: FILE SAVES ────────────────────────────────

function watchFileSaves(deps: WatcherDeps): void {
  deps.context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument(async (doc) => {
      try {
        if (capturePaused) return;

        const folder = vscode.workspace.getWorkspaceFolder(doc.uri);
        if (!folder) return;
        const workspaceRoot = folder.uri.fsPath;
        const episodeStore = deps.episodeStore;
        if (!episodeStore.getActiveEpisode(workspaceRoot)) return;

        const ext = path.extname(doc.uri.fsPath);
        const codeExts = ['.ts', '.tsx', '.js', '.jsx', '.py', '.go', '.java', '.kt', '.swift', '.rs', '.rb', '.php', '.cs', '.c', '.cpp', '.h', '.hpp', '.vue', '.svelte', '.dart', '.lua', '.sh', '.bash', '.zsh', '.yaml', '.yml', '.json', '.toml', '.md', '.sql', '.graphql', '.proto'];
        if (!codeExts.includes(ext)) return;

        deduplicator.debounce('file_save', doc.uri.fsPath, () => {
          const relativePath = path.relative(workspaceRoot, doc.uri.fsPath);
          episodeStore.addChangedFile(relativePath, workspaceRoot);

          // Pass 1 deterministic graph extraction on file save (<5ms, Zero Tokens)
          try {
            const activeEp = episodeStore.getActiveEpisode(workspaceRoot);
            const content = doc.getText();
            const extracted = Pass1Extractor.extractFromFileSave(relativePath, content, activeEp?.id);
            const graphStore = GraphStore.get(workspaceRoot);
            graphStore.addNodes(extracted.nodes);
            graphStore.addEdges(extracted.edges);
            graphStore.save();
          } catch (graphErr) {
            console.warn('[ContextLens] File save graph extraction failed:', graphErr);
          }

          deps.stateTreeProvider.refresh();
        });

      } catch { /* silent */ }
    })
  );
}

// ─── WATCHER 4: FOLDER CHANGES ─────────────────────────────

function watchFolderChanges(deps: WatcherDeps): void {
  deps.context.subscriptions.push(
    vscode.workspace.onDidChangeWorkspaceFolders(async (e) => {
      if (e.added.length > 0) {
        for (const folder of e.added) {
          const workspaceRoot = folder.uri.fsPath;
          const gitDir = path.join(workspaceRoot, '.git');
          if (fs.existsSync(gitDir)) {
            watchBranch(gitDir, workspaceRoot, deps);
            watchCommits(gitDir, workspaceRoot, deps);
            await deps.episodeStore.ensureProject(workspaceRoot);
            await autoInitEpisode(deps, workspaceRoot);
          } else {
            watchForGitInit(workspaceRoot, deps);
          }
        }
        deps.stateTreeProvider.refresh();
        deps.statusBar.render();
      }
    })
  );
}

// ─── WATCHER 5: GIT INIT ───────────────────────────────────

function watchForGitInit(workspaceRoot: string, deps: WatcherDeps): void {
  const watcher = fs.watch(workspaceRoot, async (event, filename) => {
    if (filename === '.git') {
      const gitDir = path.join(workspaceRoot, '.git');
      if (fs.existsSync(gitDir)) {
        watcher.close();
        await startWatchers(deps);
      }
    }
  });
  deps.context.subscriptions.push({ dispose: () => watcher.close() });
}

// ─── AUTO INIT ──────────────────────────────────────────────

export async function autoInitEpisode(deps: WatcherDeps, workspaceRoot?: string): Promise<void> {
  try {
    const episodeStore = deps.episodeStore;
    const root = workspaceRoot || episodeStore.getActiveWorkspaceRoot();
    if (!root) return;

    if (capturePaused) return;

    if (episodeStore.getActiveEpisode(root)) {
      lastBranches[root] = episodeStore.getActiveEpisode(root)?.branchName || null;
      return;
    }

    if (!episodeStore.getProjectId(root)) return;

    const git = await GitContext.getContext(root);
    const branchName = git.branch || null;
    lastBranches[root] = branchName;

    if (branchName) {
      const episodeName = await generateSmartEpisodeName(branchName, root);
      await episodeStore.autoCreateEpisode(episodeName, branchName, root);
    }
  } catch { /* silent */ }
}

// ─── STALE EPISODE DETECTOR ─────────────────────────────────

function startStaleEpisodeDetector(deps: WatcherDeps): void {
  const CHECK_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

  const timer = setInterval(async () => {
    try {
      const episodeStore = deps.episodeStore;
      const folders = vscode.workspace.workspaceFolders;
      if (!folders) return;

      for (const folder of folders) {
        const root = folder.uri.fsPath;
        const episode = episodeStore.getActiveEpisode(root);
        if (!episode) continue;

        if (episodeStore.isStale(root)) {
          const elapsed = episodeStore.getElapsedTime(root) || 'a long time';
          const action = await vscode.window.showWarningMessage(
            `ContextLens: Episode "${episode.name}" in ${folder.name} has been open for ${elapsed} with no activity. Close it?`,
            'Close Episode',
            'Keep Open'
          );

          if (action === 'Close Episode') {
            await episodeStore.closeEpisode(root);
            deps.stateTreeProvider.refresh();
            deps.statusBar.render();
          }
        }
      }
    } catch { /* silent */ }
  }, CHECK_INTERVAL_MS);

  deps.context.subscriptions.push({
    dispose: () => clearInterval(timer),
  });
}

// ─── HELPERS ──────────────────────────────────────────────

async function generateSmartEpisodeName(branch: string, workspaceRoot?: string): Promise<string> {
  let cleanBranch = branch
    .replace(/^(feat|fix|feature|bugfix|hotfix|chore|refactor|docs|style|test|ci|perf)\//i, '')
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleanBranch.length > 0) {
    cleanBranch = cleanBranch.charAt(0).toUpperCase() + cleanBranch.slice(1);
  }

  if (cleanBranch === branch || !cleanBranch) {
    return branch;
  }

  try {
    const root = workspaceRoot || EpisodeStore.get().getActiveWorkspaceRoot();
    if (root) {
      const { stdout } = await execAsync('git log -1 --pretty=%s', { cwd: root });
      const lastCommit = stdout.trim();

      if (lastCommit && lastCommit.length < 60 && lastCommit.toLowerCase() !== cleanBranch.toLowerCase()) {
        return `${cleanBranch} — ${lastCommit}`;
      }
    }
  } catch { /* fallback to branch name only */ }

  return cleanBranch;
}
