import * as vscode from 'vscode';
import * as path from 'path';
import * as os from 'os';
import { SnapshotConfig } from './types';

const DEFAULT_BUFFER_LIMIT = 200_000; // ~200 KB of recent output

export function createTimestamp(): string {
    return new Date().toISOString().replace(/[:.]/g, '');
}

export function getConfig(): SnapshotConfig {
    const config = vscode.workspace.getConfiguration('tos');
    return {
        keepMostRecent: config.get('retention.keepMostRecent', 50),
        maxAgeDays: config.get('retention.maxAgeDays', 180)
    };
}

export function getSnapshotsRoot(): vscode.Uri {
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (workspaceFolder) {
        return vscode.Uri.joinPath(workspaceFolder.uri, '.terminal-snapshots');
    }
    return vscode.Uri.file(path.join(os.homedir(), '.terminal-snapshots'));
}

export function sanitizeName(name: string): string {
    const trimmed = name.trim() || 'terminal';
    return trimmed.replace(/[^a-zA-Z0-9-_]/g, '-');
}

export function getBufferLimit(): number {
    return DEFAULT_BUFFER_LIMIT;
}

export async function ensureDir(uri: vscode.Uri): Promise<void> {
    try {
        await vscode.workspace.fs.stat(uri);
    } catch {
        await vscode.workspace.fs.createDirectory(uri);
    }
}

export async function writeJsonFile(uri: vscode.Uri, data: any): Promise<void> {
    const jsonString = JSON.stringify(data, null, 2);
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(jsonString));
}

export async function readJsonFile<T>(uri: vscode.Uri): Promise<T> {
    const data = await vscode.workspace.fs.readFile(uri);
    return JSON.parse(new TextDecoder().decode(data));
}

export async function fileExists(uri: vscode.Uri): Promise<boolean> {
    try {
        await vscode.workspace.fs.stat(uri);
        return true;
    } catch {
        return false;
    }
}

export async function getFileAgeDays(uri: vscode.Uri): Promise<number> {
    try {
        const stat = await vscode.workspace.fs.stat(uri);
        const now = Date.now();
        return (now - stat.ctime) / (1000 * 60 * 60 * 24);
    } catch {
        return 0;
    }
}

export function log(outputChannel: vscode.OutputChannel, message: string, level: 'info' | 'warn' | 'error' = 'info'): void {
    const timestamp = new Date().toISOString();
    const prefix = level.toUpperCase();
    outputChannel.appendLine(`[${timestamp}] ${prefix}: ${message}`);

    if (level === 'error') {
        console.error(message);
    } else if (level === 'warn') {
        console.warn(message);
    } else {
        console.log(message);
    }
}


