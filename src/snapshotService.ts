import * as vscode from 'vscode';
import {
    TerminalSnapshotManifest,
    SnapshotFolder,
    TerminalBuffer,
    Terminal,
    OutputChannel
} from './types';
import {
    createTimestamp,
    getConfig,
    getSnapshotsRoot,
    ensureDir,
    writeJsonFile,
    readJsonFile,
    fileExists,
    getFileAgeDays,
    sanitizeName,
    getBufferLimit,
    log
} from './utils';

const OUTPUT_FILENAME = 'output.txt';
const MANIFEST_FILENAME = 'manifest.json';

export class TerminalSnapshotService {
    private outputChannel: OutputChannel;
    private buffers = new WeakMap<Terminal, TerminalBuffer>();

    constructor(outputChannel: OutputChannel) {
        this.outputChannel = outputChannel;
    }

    recordOutput(terminal: Terminal, data: string): void {
        const existing = this.buffers.get(terminal) || { content: '', truncated: false };
        const combined = existing.content + data;
        const limit = getBufferLimit();

        let content = combined;
        let truncated = existing.truncated;

        if (combined.length > limit) {
            content = combined.slice(-limit);
            truncated = true;
        }

        this.buffers.set(terminal, { content, truncated });
    }

    async saveSnapshot(terminal: Terminal, note?: string): Promise<void> {
        const buffer = this.buffers.get(terminal);
        if (!buffer || buffer.content.trim().length === 0) {
            vscode.window.showWarningMessage('No terminal output captured yet.');
            return;
        }

        try {
            const timestamp = createTimestamp();
            const root = getSnapshotsRoot();
            const safeName = sanitizeName(terminal.name || 'terminal');
            const snapshotName = `${safeName}_${timestamp}`;
            const snapshotDir = vscode.Uri.joinPath(root, snapshotName);

            await ensureDir(root);
            await ensureDir(snapshotDir);

            const outputPath = vscode.Uri.joinPath(snapshotDir, OUTPUT_FILENAME);
            await vscode.workspace.fs.writeFile(outputPath, new TextEncoder().encode(buffer.content));

            const processId = await terminal.processId;
            const manifest: TerminalSnapshotManifest = {
                version: '1',
                createdAt: new Date().toISOString(),
                terminalName: terminal.name,
                processId: processId ?? undefined,
                bytes: Buffer.byteLength(buffer.content, 'utf8'),
                lineCount: buffer.content.split(/\r?\n/).length,
                note,
                truncated: buffer.truncated
            };

            const manifestPath = vscode.Uri.joinPath(snapshotDir, MANIFEST_FILENAME);
            await writeJsonFile(manifestPath, manifest);

            log(this.outputChannel, `Terminal output snapshot saved to ${snapshotDir.fsPath}`);
            await this.runRetentionCleanup();

            vscode.window.showInformationMessage(`Terminal output saved: ${snapshotName}`);
        } catch (error) {
            const message = `Failed to save terminal output: ${error}`;
            log(this.outputChannel, message, 'error');
            vscode.window.showErrorMessage(message);
        }
    }

    async listSnapshots(): Promise<SnapshotFolder[]> {
        try {
            const root = getSnapshotsRoot();
            if (!await fileExists(root)) {
                return [];
            }

            const entries = await vscode.workspace.fs.readDirectory(root);
            const snapshots: SnapshotFolder[] = [];

            for (const [name, type] of entries) {
                if (type !== vscode.FileType.Directory) {
                    continue;
                }

                const snapshotDir = vscode.Uri.joinPath(root, name);
                const manifestPath = vscode.Uri.joinPath(snapshotDir, MANIFEST_FILENAME);

                if (!await fileExists(manifestPath)) {
                    continue;
                }

                try {
                    const manifest = await readJsonFile<TerminalSnapshotManifest>(manifestPath);
                    snapshots.push({
                        name,
                        path: snapshotDir.fsPath,
                        manifest
                    });
                } catch (error) {
                    log(this.outputChannel, `Error reading manifest for ${name}: ${error}`, 'warn');
                }
            }

            snapshots.sort((a, b) =>
                new Date(b.manifest.createdAt).getTime() - new Date(a.manifest.createdAt).getTime()
            );

            return snapshots;
        } catch (error) {
            log(this.outputChannel, `Error listing terminal snapshots: ${error}`, 'error');
            return [];
        }
    }

    async runRetentionCleanup(): Promise<void> {
        try {
            const config = getConfig();
            const snapshots = await this.listSnapshots();

            if (snapshots.length === 0) {
                return;
            }

            const toDelete: SnapshotFolder[] = [];

            if (snapshots.length > config.keepMostRecent) {
                toDelete.push(...snapshots.slice(config.keepMostRecent));
            }

            for (const snapshot of snapshots) {
                const age = await getFileAgeDays(vscode.Uri.file(snapshot.path));
                if (age > config.maxAgeDays) {
                    toDelete.push(snapshot);
                }
            }

            const uniqueToDelete = Array.from(new Set(toDelete.map(s => s.path)))
                .map(pathToDelete => toDelete.find(s => s.path === pathToDelete)!)
                .filter(Boolean);

            for (const snapshot of uniqueToDelete) {
                try {
                    await vscode.workspace.fs.delete(vscode.Uri.file(snapshot.path), { recursive: true });
                    log(this.outputChannel, `Deleted old snapshot: ${snapshot.name}`);
                } catch (error) {
                    log(this.outputChannel, `Failed to delete snapshot ${snapshot.name}: ${error}`, 'warn');
                }
            }

            if (uniqueToDelete.length > 0) {
                log(this.outputChannel, `Retention cleanup removed ${uniqueToDelete.length} snapshots`);
            }
        } catch (error) {
            log(this.outputChannel, `Error during retention cleanup: ${error}`, 'error');
        }
    }
}

