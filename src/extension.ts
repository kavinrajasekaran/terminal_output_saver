import * as vscode from 'vscode';
import { TerminalSnapshotService } from './snapshotService';
import { OutputChannel, Terminal } from './types';
import { log } from './utils';

let outputChannel: OutputChannel;
let snapshotService: TerminalSnapshotService;

export function activate(context: vscode.ExtensionContext) {
    outputChannel = vscode.window.createOutputChannel('Terminal Output Saver');
    context.subscriptions.push(outputChannel);

    snapshotService = new TerminalSnapshotService(outputChannel);

    log(outputChannel, 'Terminal Output Saver is now active');

    const disposables: vscode.Disposable[] = [];

    type TerminalDataEvent = { terminal: Terminal; data: string };

    // Track terminal output as it is written
    const terminalDataListener =
        (vscode.window as any).onDidWriteTerminalData?.((event: TerminalDataEvent) => {
            snapshotService.recordOutput(event.terminal, event.data);
        });

    if (terminalDataListener) {
        disposables.push(terminalDataListener);
    } else {
        log(outputChannel, 'onDidWriteTerminalData API not available; snapshots need VS Code 1.83+', 'warn');
    }

    // Save snapshot command
    disposables.push(
        vscode.commands.registerCommand('tos.saveTerminalOutput', async () => {
            try {
                const terminal = vscode.window.activeTerminal;
                if (!terminal) {
                    vscode.window.showErrorMessage('No active terminal found.');
                    return;
                }

                const note = await vscode.window.showInputBox({
                    prompt: 'Optional note for this terminal snapshot'
                });

                await snapshotService.saveSnapshot(terminal, note);
            } catch (error) {
                const message = `Error saving terminal output: ${error}`;
                log(outputChannel, message, 'error');
                vscode.window.showErrorMessage(message);
            }
        })
    );

    // Open snapshot folder command
    disposables.push(
        vscode.commands.registerCommand('tos.openSnapshotFolder', async () => {
            try {
                const snapshots = await snapshotService.listSnapshots();
                if (snapshots.length === 0) {
                    vscode.window.showInformationMessage('No terminal snapshots found.');
                    return;
                }

                const selected = await vscode.window.showQuickPick(
                    snapshots.map(snapshot => ({
                        label: snapshot.name,
                        description: new Date(snapshot.manifest.createdAt).toLocaleString(),
                        detail: `${snapshot.manifest.bytes} bytes, ${snapshot.manifest.lineCount} lines`,
                        path: snapshot.path
                    })),
                    { placeHolder: 'Select a snapshot to open' }
                );

                if (selected) {
                    const uri = vscode.Uri.file(selected.path);
                    await vscode.env.openExternal(uri);
                    log(outputChannel, `Opened snapshot folder: ${selected.path}`);
                }
            } catch (error) {
                const message = `Error opening snapshot folder: ${error}`;
                log(outputChannel, message, 'error');
                vscode.window.showErrorMessage(message);
            }
        })
    );

    setupRetentionCleanup(context);

    context.subscriptions.push(...disposables);
    log(outputChannel, 'All commands registered and retention cleanup scheduled');
}

function setupRetentionCleanup(context: vscode.ExtensionContext) {
    snapshotService.runRetentionCleanup();

    const cleanupInterval = setInterval(() => {
        snapshotService.runRetentionCleanup();
    }, 24 * 60 * 60 * 1000);

    context.subscriptions.push({
        dispose: () => clearInterval(cleanupInterval)
    });
}

export function deactivate() {
    if (outputChannel) {
        log(outputChannel, 'Terminal Output Saver is being deactivated');
        outputChannel.dispose();
    }
}

