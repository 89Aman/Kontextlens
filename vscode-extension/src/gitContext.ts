import * as vscode from 'vscode';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Represents git metadata and repository state captured for developer context.
 */
export interface GitContextData {
  /** Current active git branch name, or null if outside git or detached. */
  branch: string | null;
  /** Uncommitted working directory diff output. */
  diff: string | null;
  /** Absolute path to the currently focused editor file. */
  activeFile: string | null;
  /** Extracted TODO, FIXME, or HACK code markers from active document. */
  markers: string[];
  /** Whether the workspace directory is a valid git repository. */
  isGitRepo: boolean;
}

/**
 * Service for asynchronously inspecting local git status, diffs, and editor markers.
 */
export class GitContext {
  /**
   * Retrieves active git metadata, branch names, diffs, and inline code markers.
   *
   * @param workspaceRoot - Optional root directory override to inspect.
   * @returns Promise resolving to GitContextData containing repository state.
   */
  static async getContext(workspaceRoot?: string): Promise<GitContextData> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      return {
        branch: null,
        diff: null,
        activeFile: null,
        markers: [],
        isGitRepo: false
      };
    }

    let cwd = workspaceRoot;
    if (!cwd) {
      const activeEditor = vscode.window.activeTextEditor;
      if (activeEditor) {
        const folder = vscode.workspace.getWorkspaceFolder(activeEditor.document.uri);
        if (folder) cwd = folder.uri.fsPath;
      }
      if (!cwd) cwd = workspaceFolders[0].uri.fsPath;
    }
    let isGitRepo = true;
    let branch = null;
    let diff = null;

    try {
      const { stdout } = await execAsync('git rev-parse --is-inside-work-tree', { cwd });
      if (stdout.trim() !== 'true') {
        isGitRepo = false;
      }
    } catch {
      isGitRepo = false;
    }

    if (isGitRepo) {
      try {
        const { stdout: branchOut } = await execAsync('git rev-parse --abbrev-ref HEAD', { cwd });
        branch = branchOut.trim();
      } catch (e) {
        console.error('Git branch execution failed', e);
      }

      try {
        const { stdout: diffOut } = await execAsync('git diff', { cwd, maxBuffer: 1024 * 1024 * 5 });
        diff = diffOut.trim();
      } catch (e) {
        console.error('Git diff execution failed', e);
      }
    }

    let activeFile = null;
    const markers: string[] = [];
    const editor = vscode.window.activeTextEditor;
    if (editor) {
      activeFile = editor.document.uri.fsPath;
      if (editor.document.lineCount < 5000) {
        const text = editor.document.getText();
        const lines = text.split('\n');
        lines.forEach((line, index) => {
          if (/(TODO|FIXME|HACK)/.test(line)) {
            markers.push(`Line ${index + 1}: ${line.trim()}`);
          }
        });
      }
    }

    return {
      branch,
      diff,
      activeFile,
      markers,
      isGitRepo
    };
  }
}
