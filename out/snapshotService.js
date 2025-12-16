"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TerminalSnapshotService = void 0;
const vscode = __importStar(require("vscode"));
const utils_1 = require("./utils");
const OUTPUT_FILENAME = 'output.txt';
const MANIFEST_FILENAME = 'manifest.json';
class TerminalSnapshotService {
    constructor(outputChannel) {
        this.buffers = new WeakMap();
        this.outputChannel = outputChannel;
    }
    recordOutput(terminal, data) {
        const existing = this.buffers.get(terminal) || { content: '', truncated: false };
        const combined = existing.content + data;
        const limit = (0, utils_1.getBufferLimit)();
        let content = combined;
        let truncated = existing.truncated;
        if (combined.length > limit) {
            content = combined.slice(-limit);
            truncated = true;
        }
        this.buffers.set(terminal, { content, truncated });
    }
    async saveSnapshot(terminal, note) {
        const buffer = this.buffers.get(terminal);
        if (!buffer || buffer.content.trim().length === 0) {
            vscode.window.showWarningMessage('No terminal output captured yet.');
            return;
        }
        try {
            const timestamp = (0, utils_1.createTimestamp)();
            const root = (0, utils_1.getSnapshotsRoot)();
            const safeName = (0, utils_1.sanitizeName)(terminal.name || 'terminal');
            const snapshotName = `${safeName}_${timestamp}`;
            const snapshotDir = vscode.Uri.joinPath(root, snapshotName);
            await (0, utils_1.ensureDir)(root);
            await (0, utils_1.ensureDir)(snapshotDir);
            const outputPath = vscode.Uri.joinPath(snapshotDir, OUTPUT_FILENAME);
            await vscode.workspace.fs.writeFile(outputPath, new TextEncoder().encode(buffer.content));
            const processId = await terminal.processId;
            const manifest = {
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
            await (0, utils_1.writeJsonFile)(manifestPath, manifest);
            (0, utils_1.log)(this.outputChannel, `Terminal output snapshot saved to ${snapshotDir.fsPath}`);
            await this.runRetentionCleanup();
            vscode.window.showInformationMessage(`Terminal output saved: ${snapshotName}`);
        }
        catch (error) {
            const message = `Failed to save terminal output: ${error}`;
            (0, utils_1.log)(this.outputChannel, message, 'error');
            vscode.window.showErrorMessage(message);
        }
    }
    async listSnapshots() {
        try {
            const root = (0, utils_1.getSnapshotsRoot)();
            if (!await (0, utils_1.fileExists)(root)) {
                return [];
            }
            const entries = await vscode.workspace.fs.readDirectory(root);
            const snapshots = [];
            for (const [name, type] of entries) {
                if (type !== vscode.FileType.Directory) {
                    continue;
                }
                const snapshotDir = vscode.Uri.joinPath(root, name);
                const manifestPath = vscode.Uri.joinPath(snapshotDir, MANIFEST_FILENAME);
                if (!await (0, utils_1.fileExists)(manifestPath)) {
                    continue;
                }
                try {
                    const manifest = await (0, utils_1.readJsonFile)(manifestPath);
                    snapshots.push({
                        name,
                        path: snapshotDir.fsPath,
                        manifest
                    });
                }
                catch (error) {
                    (0, utils_1.log)(this.outputChannel, `Error reading manifest for ${name}: ${error}`, 'warn');
                }
            }
            snapshots.sort((a, b) => new Date(b.manifest.createdAt).getTime() - new Date(a.manifest.createdAt).getTime());
            return snapshots;
        }
        catch (error) {
            (0, utils_1.log)(this.outputChannel, `Error listing terminal snapshots: ${error}`, 'error');
            return [];
        }
    }
    async runRetentionCleanup() {
        try {
            const config = (0, utils_1.getConfig)();
            const snapshots = await this.listSnapshots();
            if (snapshots.length === 0) {
                return;
            }
            const toDelete = [];
            if (snapshots.length > config.keepMostRecent) {
                toDelete.push(...snapshots.slice(config.keepMostRecent));
            }
            for (const snapshot of snapshots) {
                const age = await (0, utils_1.getFileAgeDays)(vscode.Uri.file(snapshot.path));
                if (age > config.maxAgeDays) {
                    toDelete.push(snapshot);
                }
            }
            const uniqueToDelete = Array.from(new Set(toDelete.map(s => s.path)))
                .map(pathToDelete => toDelete.find(s => s.path === pathToDelete))
                .filter(Boolean);
            for (const snapshot of uniqueToDelete) {
                try {
                    await vscode.workspace.fs.delete(vscode.Uri.file(snapshot.path), { recursive: true });
                    (0, utils_1.log)(this.outputChannel, `Deleted old snapshot: ${snapshot.name}`);
                }
                catch (error) {
                    (0, utils_1.log)(this.outputChannel, `Failed to delete snapshot ${snapshot.name}: ${error}`, 'warn');
                }
            }
            if (uniqueToDelete.length > 0) {
                (0, utils_1.log)(this.outputChannel, `Retention cleanup removed ${uniqueToDelete.length} snapshots`);
            }
        }
        catch (error) {
            (0, utils_1.log)(this.outputChannel, `Error during retention cleanup: ${error}`, 'error');
        }
    }
}
exports.TerminalSnapshotService = TerminalSnapshotService;
//# sourceMappingURL=snapshotService.js.map