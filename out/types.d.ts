import * as vscode from 'vscode';
export interface TerminalSnapshotManifest {
    version: string;
    createdAt: string;
    terminalName: string;
    processId?: number;
    bytes: number;
    lineCount: number;
    note?: string;
    truncated?: boolean;
}
export interface SnapshotFolder {
    name: string;
    path: string;
    manifest: TerminalSnapshotManifest;
}
export interface SnapshotConfig {
    keepMostRecent: number;
    maxAgeDays: number;
}
export interface TerminalBuffer {
    content: string;
    truncated: boolean;
}
export type Terminal = vscode.Terminal;
export type Uri = vscode.Uri;
export type OutputChannel = vscode.OutputChannel;
//# sourceMappingURL=types.d.ts.map