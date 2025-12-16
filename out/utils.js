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
exports.log = exports.getFileAgeDays = exports.fileExists = exports.readJsonFile = exports.writeJsonFile = exports.ensureDir = exports.getBufferLimit = exports.sanitizeName = exports.getSnapshotsRoot = exports.getConfig = exports.createTimestamp = void 0;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const DEFAULT_BUFFER_LIMIT = 200000; // ~200 KB of recent output
function createTimestamp() {
    return new Date().toISOString().replace(/[:.]/g, '');
}
exports.createTimestamp = createTimestamp;
function getConfig() {
    const config = vscode.workspace.getConfiguration('tos');
    return {
        keepMostRecent: config.get('retention.keepMostRecent', 50),
        maxAgeDays: config.get('retention.maxAgeDays', 180)
    };
}
exports.getConfig = getConfig;
function getSnapshotsRoot() {
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (workspaceFolder) {
        return vscode.Uri.joinPath(workspaceFolder.uri, '.terminal-snapshots');
    }
    return vscode.Uri.file(path.join(os.homedir(), '.terminal-snapshots'));
}
exports.getSnapshotsRoot = getSnapshotsRoot;
function sanitizeName(name) {
    const trimmed = name.trim() || 'terminal';
    return trimmed.replace(/[^a-zA-Z0-9-_]/g, '-');
}
exports.sanitizeName = sanitizeName;
function getBufferLimit() {
    return DEFAULT_BUFFER_LIMIT;
}
exports.getBufferLimit = getBufferLimit;
async function ensureDir(uri) {
    try {
        await vscode.workspace.fs.stat(uri);
    }
    catch {
        await vscode.workspace.fs.createDirectory(uri);
    }
}
exports.ensureDir = ensureDir;
async function writeJsonFile(uri, data) {
    const jsonString = JSON.stringify(data, null, 2);
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(jsonString));
}
exports.writeJsonFile = writeJsonFile;
async function readJsonFile(uri) {
    const data = await vscode.workspace.fs.readFile(uri);
    return JSON.parse(new TextDecoder().decode(data));
}
exports.readJsonFile = readJsonFile;
async function fileExists(uri) {
    try {
        await vscode.workspace.fs.stat(uri);
        return true;
    }
    catch {
        return false;
    }
}
exports.fileExists = fileExists;
async function getFileAgeDays(uri) {
    try {
        const stat = await vscode.workspace.fs.stat(uri);
        const now = Date.now();
        return (now - stat.ctime) / (1000 * 60 * 60 * 24);
    }
    catch {
        return 0;
    }
}
exports.getFileAgeDays = getFileAgeDays;
function log(outputChannel, message, level = 'info') {
    const timestamp = new Date().toISOString();
    const prefix = level.toUpperCase();
    outputChannel.appendLine(`[${timestamp}] ${prefix}: ${message}`);
    if (level === 'error') {
        console.error(message);
    }
    else if (level === 'warn') {
        console.warn(message);
    }
    else {
        console.log(message);
    }
}
exports.log = log;
//# sourceMappingURL=utils.js.map