import * as vscode from 'vscode';
import { EpisodeStore } from './episodeStore';
import { isCapturePaused } from './watchers';

/**
 * Manages the ContextLens status bar item.
 * Clean, lightweight indicator for active local episode and capture status.
 */
export class ContextLensStatusBar {
  private statusBarItem: vscode.StatusBarItem;

  constructor(context: vscode.ExtensionContext) {
    this.statusBarItem = vscode.window.createStatusBarItem(
      'contextlens.status',
      vscode.StatusBarAlignment.Left,
      100
    );
    this.statusBarItem.name = 'ContextLens';
    this.statusBarItem.command = 'contextlens.statusBarAction';
    context.subscriptions.push(this.statusBarItem);

    this.render();
  }

  /**
   * Updates the status bar text and tooltip based on the current local state.
   */
  public render(): void {
    const ep = EpisodeStore.get().getActiveEpisode();
    const pausedSuffix = isCapturePaused() ? ' · ⏸ Paused' : '';

    if (!ep) {
      this.statusBarItem.text = `$(check) ContextLens: Ready${pausedSuffix}`;
      this.statusBarItem.tooltip = 'ContextLens: Click to view actions.';
      this.statusBarItem.color = undefined;
      this.statusBarItem.show();
      return;
    }

    const elapsed = EpisodeStore.get().getElapsedTime() || '';
    const elapsedSuffix = elapsed ? ` (${elapsed})` : '';
    this.statusBarItem.text = `$(lens) ContextLens: ${ep.name}${elapsedSuffix}${pausedSuffix}`;
    this.statusBarItem.tooltip = `Active Episode: "${ep.name}" on branch "${ep.branchName}"\nFiles changed: ${ep.changedFiles.length}\nClick for options.`;
    this.statusBarItem.color = undefined;
    this.statusBarItem.show();
  }

  public hide(): void {
    this.statusBarItem.hide();
  }

  public dispose(): void {
    this.statusBarItem.dispose();
  }
}
