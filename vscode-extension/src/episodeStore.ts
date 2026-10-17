import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { GitContext } from './gitContext';
import { GraphStore } from './graph/graphStore';
import { randomUUID } from 'crypto';

/**
 * Represents a single development episode or task tracked by ContextLens.
 */
export interface Episode {
  /** Unique identifier for the episode. */
  id: string;
  /** Human-readable label for the task. */
  name: string;
  /** Number of AI calls/decisions logged during this episode. */
  callCount: number;
  /** List of file paths modified during this episode. */
  changedFiles: string[];
  /** Optional notes or metadata associated with the episode. */
  note: string;
  /** The branch this episode is associated with. */
  branchName: string;
  /** Timestamp (ms) when this episode was created. */
  startedAt: number;
  /** Timestamp (ms) of the last recorded activity (save, commit, decision). */
  lastActivityAt: number;
}

/**
 * Manages the state of "episodes" (development tasks) within the VS Code workspace.
 * 100% Local-first: persists state in workspaceState and `.contextlens/episodes.json`.
 */
export class EpisodeStore {
  private static instance: EpisodeStore;
  private activeEpisodes: Record<string, Episode> = {};
  private projectIds: Record<string, string> = {};
  private projectNames: Record<string, string> = {};
  private episodeHistories: Record<string, any[]> = {};
  private onDidChangeEmitter = new vscode.EventEmitter<void>();
  public readonly onDidChange = this.onDidChangeEmitter.event;

  private constructor(private context: vscode.ExtensionContext) {
    this.load();
  }

  /**
   * Initializes the singleton instance of EpisodeStore.
   */
  static initialize(context: vscode.ExtensionContext) {
    if (!EpisodeStore.instance) {
      EpisodeStore.instance = new EpisodeStore(context);
    }
  }

  /**
   * Returns the singleton instance of EpisodeStore.
   */
  static get(): EpisodeStore {
    return EpisodeStore.instance;
  }

  // ── Persistence ────────────────────────────────────────────────────────────

  private load() {
    this.activeEpisodes = this.context.workspaceState.get<Record<string, Episode>>('contextlens.activeEpisodes') ?? {};
    this.projectIds = this.context.workspaceState.get<Record<string, string>>('contextlens.projectIds') ?? {};
    this.projectNames = this.context.workspaceState.get<Record<string, string>>('contextlens.projectNames') ?? {};

    const legacyEpisode = this.context.workspaceState.get<Episode>('contextlens.activeEpisode');
    const legacyProjId = this.context.workspaceState.get<string>('contextlens.projectId');
    const legacyProjName = this.context.workspaceState.get<string>('contextlens.projectName');
    const folders = vscode.workspace.workspaceFolders;
    if (folders && folders.length > 0) {
      const root = folders[0].uri.fsPath;
      if (legacyEpisode && !this.activeEpisodes[root]) this.activeEpisodes[root] = legacyEpisode;
      if (legacyProjId && !this.projectIds[root]) this.projectIds[root] = legacyProjId;
      if (legacyProjName && !this.projectNames[root]) this.projectNames[root] = legacyProjName;
    }
  }

  private saveToLocalJson(root: string): void {
    try {
      const dir = path.join(root, '.contextlens');
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const filePath = path.join(dir, 'episodes.json');
      let data: any = { activeEpisode: null, history: [] };
      if (fs.existsSync(filePath)) {
        try {
          data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        } catch {}
      }
      if (!Array.isArray(data.history)) data.history = [];
      if (this.episodeHistories[root]) {
        data.history = this.episodeHistories[root];
      }
      data.activeEpisode = this.activeEpisodes[root] || null;
      data.updatedAt = Date.now();
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
      console.error('[ContextLens] Failed to save local episodes.json:', err);
    }
  }

  private appendEpisodeHistory(root: string, ep: Episode): void {
    if (!this.episodeHistories[root]) {
      this.episodeHistories[root] = this.getLocalEpisodes(root).history;
    }
    this.episodeHistories[root].push({ ...ep, closedAt: Date.now(), status: 'closed' });
  }

  private save(workspaceRoot?: string) {
    this.context.workspaceState.update('contextlens.activeEpisodes', this.activeEpisodes);
    this.context.workspaceState.update('contextlens.projectIds', this.projectIds);
    this.context.workspaceState.update('contextlens.projectNames', this.projectNames);

    const targetRoots = workspaceRoot ? [workspaceRoot] : (vscode.workspace.workspaceFolders || []).map(f => f.uri.fsPath);
    for (const r of targetRoots) {
      this.saveToLocalJson(r);
    }
    this.onDidChangeEmitter.fire();
  }

  // ── Getters ────────────────────────────────────────────────────────────────

  public getActiveWorkspaceRoot(): string | null {
    const activeEditor = vscode.window.activeTextEditor;
    if (activeEditor) {
      const folder = vscode.workspace.getWorkspaceFolder(activeEditor.document.uri);
      if (folder) return folder.uri.fsPath;
    }
    return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? null;
  }

  public getActiveEpisode(workspaceRoot?: string): Episode | null {
    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    return root ? (this.activeEpisodes[root] || null) : null;
  }

  public getProjectId(workspaceRoot?: string): string | null {
    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    return root ? (this.projectIds[root] || null) : null;
  }

  public getProjectName(workspaceRoot?: string): string | null {
    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    return root ? (this.projectNames[root] || null) : null;
  }

  public getLocalEpisodes(workspaceRoot?: string): { activeEpisode: Episode | null; history: any[] } {
    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    if (!root) return { activeEpisode: null, history: [] };

    if (this.episodeHistories[root]) {
      return {
        activeEpisode: this.activeEpisodes[root] || null,
        history: this.episodeHistories[root],
      };
    }

    try {
      const filePath = path.join(root, '.contextlens', 'episodes.json');
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw);
        const history = Array.isArray(parsed.history) ? parsed.history : [];
        this.episodeHistories[root] = history;
        return {
          activeEpisode: this.activeEpisodes[root] || parsed.activeEpisode || null,
          history,
        };
      }
    } catch {}

    this.episodeHistories[root] = [];
    return {
      activeEpisode: this.activeEpisodes[root] || null,
      history: [],
    };
  }

  public getElapsedTime(workspaceRoot?: string): string | null {
    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    if (!root) return null;
    const ep = this.activeEpisodes[root];
    if (!ep?.startedAt) return null;
    const ms = Date.now() - ep.startedAt;
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    return `${minutes}m`;
  }

  public isStale(workspaceRoot?: string): boolean {
    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    if (!root) return false;
    const ep = this.activeEpisodes[root];
    if (!ep?.lastActivityAt) return false;
    const STALE_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 hours
    return (Date.now() - ep.lastActivityAt) > STALE_THRESHOLD_MS;
  }

  // ── Project auto-resolve ───────────────────────────────────────────────────

  public async ensureProject(workspaceRoot?: string): Promise<string | null> {
    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    if (!root) return null;

    if (this.projectIds[root]) {
      return this.projectIds[root];
    }

    const folder = vscode.workspace.workspaceFolders?.find(f => f.uri.fsPath === root);
    const folderName = folder ? folder.name : path.basename(root);
    const localId = `local_${folderName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

    this.projectIds[root] = localId;
    this.projectNames[root] = folderName;
    this.save(root);
    return localId;
  }

  // ── Episode lifecycle ──────────────────────────────────────────────────────

  public async createEpisode(name: string, workspaceRoot?: string): Promise<void> {
    const trimmedName = name.trim();
    if (!trimmedName) {
      vscode.window.showErrorMessage('ContextLens: Episode name cannot be empty.');
      return;
    }

    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    if (!root) return;

    // Safety guard: if an episode is currently active, close and compact it first
    if (this.activeEpisodes[root]) {
      await this.closeEpisode(root);
    }

    let branchName = 'main';
    try {
      const gitCtx = await GitContext.getContext(root);
      if (gitCtx.branch) branchName = gitCtx.branch;
    } catch {}

    const now = Date.now();
    await this.ensureProject(root);
    const localEpisodeId = `ep_${now}_${Math.random().toString(36).slice(2, 7)}`;
    this.activeEpisodes[root] = {
      id: localEpisodeId,
      name: trimmedName,
      callCount: 0,
      changedFiles: [],
      note: '',
      branchName,
      startedAt: now,
      lastActivityAt: now,
    };

    const graphStore = GraphStore.get(root);
    graphStore.addNode({
      id: localEpisodeId,
      label: trimmedName,
      type: 'episode',
      timestamp: now,
      metadata: { branchName }
    });
    graphStore.save();

    this.save(root);
  }

  public async closeEpisode(workspaceRoot?: string): Promise<void> {
    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    if (!root) return;
    const ep = this.activeEpisodes[root];

    if (!ep) {
      delete this.activeEpisodes[root];
      this.save(root);
      return;
    }

    this.appendEpisodeHistory(root, ep);

    try {
      GraphStore.get(root).compactEpisodeSymbols(ep.id);
    } catch (err) {
      console.warn('[ContextLens] Symbol compaction failed:', err);
    }

    delete this.activeEpisodes[root];
    this.save(root);
  }

  public async closeEpisodeSilent(workspaceRoot?: string): Promise<void> {
    return this.closeEpisode(workspaceRoot);
  }

  public async autoCreateEpisode(name: string, branchName: string, workspaceRoot?: string): Promise<void> {
    const trimmedName = name.trim();
    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    if (!root || !trimmedName) return;

    if (this.activeEpisodes[root]) {
      await this.closeEpisodeSilent(root);
    }

    await this.ensureProject(root);
    const localEpisodeId = randomUUID();
    const now = Date.now();

    this.activeEpisodes[root] = {
      id: localEpisodeId,
      name: trimmedName,
      callCount: 0,
      changedFiles: [],
      note: '',
      branchName: branchName || 'main',
      startedAt: now,
      lastActivityAt: now,
    };

    const graphStore = GraphStore.get(root);
    graphStore.addNode({
      id: localEpisodeId,
      label: trimmedName,
      type: 'episode',
      timestamp: now,
      metadata: { branchName: branchName || 'main' }
    });
    graphStore.save();

    this.save(root);
  }

  public addChangedFile(filePath: string, workspaceRoot?: string) {
    const root = workspaceRoot || this.getActiveWorkspaceRoot();
    if (!root) return;
    const ep = this.activeEpisodes[root];
    if (!ep) return;

    const relPath = (path.isAbsolute(filePath) ? path.relative(root, filePath) : filePath).replace(/\\/g, '/');
    if (relPath && !relPath.startsWith('..') && !path.isAbsolute(relPath) && !ep.changedFiles.includes(relPath)) {
      ep.changedFiles.push(relPath);
      ep.lastActivityAt = Date.now();

      const graphStore = GraphStore.get(root);
      const fileNodeId = `file:${relPath}`;
      graphStore.addNode({
        id: fileNodeId,
        label: relPath,
        type: 'file',
        sourceEpisode: ep.id,
        timestamp: Date.now()
      });
      graphStore.addEdge({
        source: ep.id,
        target: fileNodeId,
        relation: 'modifies',
        confidence: 'EXTRACTED',
        confidenceScore: 1.0,
        sourceEpisode: ep.id
      });
      graphStore.save();

      this.save(root);
    }
  }
}
