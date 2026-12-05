import * as vscode from 'vscode';
import { EpisodeStore } from './episodeStore';
import { StateTreeProvider } from './stateTreeProvider';
import { Telemetry } from './telemetry';
import { startWatchers, setCapturePaused, isCapturePaused } from './watchers';
import { ContextLensStatusBar } from './statusBar';

export function activate(context: vscode.ExtensionContext) {
  Telemetry.log('Extension activated');

  // Initialize local episode store
  EpisodeStore.initialize(context);

  // Register sidebar tree view
  const stateTreeProvider = new StateTreeProvider();
  vscode.window.registerTreeDataProvider('contextlens.stateTree', stateTreeProvider);

  // Status bar
  const statusBar = new ContextLensStatusBar(context);

  EpisodeStore.get().onDidChange(() => {
    statusBar.render();
    stateTreeProvider.refresh();
  });

  // Start autonomous local watchers (git branch, commit, file save)
  startWatchers({
    context,
    episodeStore: EpisodeStore.get(),
    stateTreeProvider,
    statusBar
  });

  // Ensure workspace project is initialized locally
  if (vscode.workspace.workspaceFolders?.length) {
    EpisodeStore.get().ensureProject().catch((err: any) => {
      console.error('[ContextLens] ensureProject failed on activation:', err);
    });
  }
  statusBar.render();
  stateTreeProvider.refresh();

  // ── Auto-resolve when folder opened ──────────────────────────────────────
  context.subscriptions.push(
    vscode.workspace.onDidChangeWorkspaceFolders(async () => {
      if (vscode.workspace.workspaceFolders?.length) {
        await EpisodeStore.get().ensureProject();
      }
      statusBar.render();
      stateTreeProvider.refresh();
    })
  );

  // ── Command: Status Bar Action (QuickPick) ──────────────────────────────
  context.subscriptions.push(
    vscode.commands.registerCommand('contextlens.statusBarAction', async () => {
      const store = EpisodeStore.get();
      const activeEp = store.getActiveEpisode();
      const paused = isCapturePaused();

      const items: Array<{ label: string; description?: string; action: () => Promise<void> | Thenable<unknown> | void }> = [];

      if (activeEp) {
        items.push({
          label: '$(close) Close Active Episode',
          description: `Finalize "${activeEp.name}" and archive symbols`,
          action: () => vscode.commands.executeCommand('contextlens.closeEpisode')
        });
      }

      items.push({
        label: '$(add) New Episode',
        description: 'Start a new contextual tracking session',
        action: () => vscode.commands.executeCommand('contextlens.newEpisode')
      });

      items.push({
        label: paused ? '$(play) Resume Capture' : '$(debug-pause) Pause Capture',
        description: paused ? 'Resume tracking saves and commits' : 'Temporarily suspend tracking',
        action: () => vscode.commands.executeCommand('contextlens.pauseCapture')
      });

      const selection = await vscode.window.showQuickPick(items, {
        placeHolder: activeEp ? `Active Episode: "${activeEp.name}"` : 'ContextLens: Ready',
        title: 'ContextLens Actions'
      });

      if (selection) {
        await selection.action();
      }
    })
  );

  // ── Command: New Episode ─────────────────────────────────────────────────
  context.subscriptions.push(
    vscode.commands.registerCommand('contextlens.newEpisode', async () => {
      const name = await vscode.window.showInputBox({
        prompt: 'Episode label? (e.g. "Add Rate Limiting")',
        placeHolder: 'Describe the coding task',
      });
      if (name) {
        await EpisodeStore.get().createEpisode(name);
        vscode.window.showInformationMessage(`ContextLens: Episode started — "${name}"`);
        Telemetry.log('New Episode Created', { name });
      }
    })
  );

  // ── Command: Close Episode ───────────────────────────────────────────────
  context.subscriptions.push(
    vscode.commands.registerCommand('contextlens.closeEpisode', async () => {
      await EpisodeStore.get().closeEpisode();
      vscode.window.showInformationMessage('ContextLens: Episode closed and symbols compacted.');
      Telemetry.log('Episode Closed');
    })
  );

  // ── Command: Pause / Resume Capture ──────────────────────────────────────
  context.subscriptions.push(
    vscode.commands.registerCommand('contextlens.pauseCapture', async () => {
      const paused = setCapturePaused(!isCapturePaused());
      statusBar.render();
      stateTreeProvider.refresh();
      Telemetry.log(paused ? 'Capture Paused' : 'Capture Resumed');
      if (paused) {
        vscode.window.showInformationMessage('ContextLens: Capture paused. Saves and commits are not tracked.');
      } else {
        vscode.window.showInformationMessage('ContextLens: Capture resumed.');
      }
    })
  );

  // ── Deactivation ──────────────────────────────────────────────────────────
  context.subscriptions.push({
    dispose: () => {
      statusBar.hide();
      statusBar.dispose();
    }
  });
}

export function deactivate() {}
