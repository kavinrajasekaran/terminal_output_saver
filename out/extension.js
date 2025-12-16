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
exports.deactivate = exports.activate = void 0;
const vscode = __importStar(require("vscode"));
const snapshotService_1 = require("./snapshotService");
const utils_1 = require("./utils");
let outputChannel;
let snapshotService;
function activate(context) {
    outputChannel = vscode.window.createOutputChannel('Terminal Output Saver');
    context.subscriptions.push(outputChannel);
    snapshotService = new snapshotService_1.TerminalSnapshotService(outputChannel);
    (0, utils_1.log)(outputChannel, 'Terminal Output Saver is now active');
    const disposables = [];
    // Track terminal output as it is written
    const terminalDataListener = vscode.window.onDidWriteTerminalData?.((event) => {
        snapshotService.recordOutput(event.terminal, event.data);
    });
    if (terminalDataListener) {
        disposables.push(terminalDataListener);
    }
    else {
        (0, utils_1.log)(outputChannel, 'onDidWriteTerminalData API not available; snapshots need VS Code 1.83+', 'warn');
    }
    // Save snapshot command
    disposables.push(vscode.commands.registerCommand('tos.saveTerminalOutput', async () => {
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
        }
        catch (error) {
            const message = `Error saving terminal output: ${error}`;
            (0, utils_1.log)(outputChannel, message, 'error');
            vscode.window.showErrorMessage(message);
        }
    }));
    // Open snapshot folder command
    disposables.push(vscode.commands.registerCommand('tos.openSnapshotFolder', async () => {
        try {
            const snapshots = await snapshotService.listSnapshots();
            if (snapshots.length === 0) {
                vscode.window.showInformationMessage('No terminal snapshots found.');
                return;
            }
            const selected = await vscode.window.showQuickPick(snapshots.map(snapshot => ({
                label: snapshot.name,
                description: new Date(snapshot.manifest.createdAt).toLocaleString(),
                detail: `${snapshot.manifest.bytes} bytes, ${snapshot.manifest.lineCount} lines`,
                path: snapshot.path
            })), { placeHolder: 'Select a snapshot to open' });
            if (selected) {
                const uri = vscode.Uri.file(selected.path);
                await vscode.env.openExternal(uri);
                (0, utils_1.log)(outputChannel, `Opened snapshot folder: ${selected.path}`);
            }
        }
        catch (error) {
            const message = `Error opening snapshot folder: ${error}`;
            (0, utils_1.log)(outputChannel, message, 'error');
            vscode.window.showErrorMessage(message);
        }
    }));
    setupRetentionCleanup(context);
    context.subscriptions.push(...disposables);
    (0, utils_1.log)(outputChannel, 'All commands registered and retention cleanup scheduled');
}
exports.activate = activate;
function setupRetentionCleanup(context) {
    snapshotService.runRetentionCleanup();
    const cleanupInterval = setInterval(() => {
        snapshotService.runRetentionCleanup();
    }, 24 * 60 * 60 * 1000);
    context.subscriptions.push({
        dispose: () => clearInterval(cleanupInterval)
    });
}
function deactivate() {
    if (outputChannel) {
        (0, utils_1.log)(outputChannel, 'Terminal Output Saver is being deactivated');
        outputChannel.dispose();
    }
}
exports.deactivate = deactivate;
//# sourceMappingURL=extension.js.map