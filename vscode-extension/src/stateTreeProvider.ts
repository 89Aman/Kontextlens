import * as vscode from 'vscode';
import { EpisodeStore } from './episodeStore';
import { GraphStore } from './graph/graphStore';
import { isCapturePaused } from './watchers';

/**
 * TreeDataProvider for the ContextLens sidebar view in VS Code.
 * 100% Local: Displays active project, episode state, graph statistics, and quick actions.
 */
export class StateTreeProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<vscode.TreeItem | undefined | null | void> = new vscode.EventEmitter<vscode.TreeItem | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<vscode.TreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

  constructor() {
    EpisodeStore.get().onDidChange(() => {
      this.refresh();
    });
  }

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: vscode.TreeItem): Promise<vscode.TreeItem[]> {
    if (element) {
      return [];
    }

    if (!vscode.workspace.workspaceFolders?.length) {
      const item = new vscode.TreeItem('Open a folder to start tracking');
      item.iconPath = new vscode.ThemeIcon('folder-opened');
      item.command = {
        command: 'vscode.openFolder',
        title: 'Open Folder',
      };
      return [item];
    }

    const items: vscode.TreeItem[] = [];
    const store = EpisodeStore.get();
    const root = store.getActiveWorkspaceRoot();
    const episode = store.getActiveEpisode(root || undefined);

    // ── Local Status Badge ───────────────────────────────────────────────
    const statusBadge = new vscode.TreeItem('Core Engine', vscode.TreeItemCollapsibleState.None);
    statusBadge.description = '100% Local (Zero Cloud)';
    statusBadge.iconPath = new vscode.ThemeIcon('pass-filled');
    items.push(statusBadge);

    // ── Capture State ────────────────────────────────────────────────────
    const captureItem = new vscode.TreeItem('Capture', vscode.TreeItemCollapsibleState.None);
    const paused = isCapturePaused();
    captureItem.description = paused ? 'Paused' : 'Active';
    captureItem.iconPath = new vscode.ThemeIcon(paused ? 'debug-pause' : 'play');
    captureItem.command = { command: 'contextlens.pauseCapture', title: 'Toggle Capture' };
    items.push(captureItem);

    // ── Active Episode ───────────────────────────────────────────────────
    if (!episode) {
      const noEpisode = new vscode.TreeItem('Active Episode', vscode.TreeItemCollapsibleState.None);
      noEpisode.description = 'None';
      noEpisode.iconPath = new vscode.ThemeIcon('info');
      items.push(noEpisode);

      const newEpAction = new vscode.TreeItem('New Episode', vscode.TreeItemCollapsibleState.None);
      newEpAction.command = { command: 'contextlens.newEpisode', title: 'New Episode' };
      newEpAction.iconPath = new vscode.ThemeIcon('add');
      items.push(newEpAction);
    } else {
      const epItem = new vscode.TreeItem(`Episode: ${episode.name}`, vscode.TreeItemCollapsibleState.None);
      epItem.description = `Branch: ${episode.branchName}`;
      epItem.iconPath = new vscode.ThemeIcon('git-branch');
      items.push(epItem);

      const elapsed = store.getElapsedTime(root || undefined);
      if (elapsed) {
        const timeItem = new vscode.TreeItem('Duration', vscode.TreeItemCollapsibleState.None);
        timeItem.description = elapsed;
        timeItem.iconPath = new vscode.ThemeIcon('clock');
        items.push(timeItem);
      }

      const filesItem = new vscode.TreeItem('Changed Files', vscode.TreeItemCollapsibleState.None);
      filesItem.description = `${episode.changedFiles.length} file(s)`;
      filesItem.iconPath = new vscode.ThemeIcon('file');
      items.push(filesItem);

      const closeAction = new vscode.TreeItem('Close Episode', vscode.TreeItemCollapsibleState.None);
      closeAction.command = { command: 'contextlens.closeEpisode', title: 'Close Episode' };
      closeAction.iconPath = new vscode.ThemeIcon('close');
      items.push(closeAction);
    }

    // ── Local Knowledge Graph Stats ──────────────────────────────────────
    if (root) {
      try {
        const graph = GraphStore.get(root).getGraph();
        const graphItem = new vscode.TreeItem('Local Graph', vscode.TreeItemCollapsibleState.None);
        graphItem.description = `${graph.nodes.length} nodes · ${graph.edges.length} edges`;
        graphItem.iconPath = new vscode.ThemeIcon('symbol-structure');
        items.push(graphItem);
      } catch {}
    }

    return items;
  }
}
