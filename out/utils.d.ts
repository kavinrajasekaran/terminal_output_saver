import * as vscode from 'vscode';
import { SnapshotConfig } from './types';
export declare function createTimestamp(): string;
export declare function getConfig(): SnapshotConfig;
export declare function getSnapshotsRoot(): vscode.Uri;
export declare function sanitizeName(name: string): string;
export declare function getBufferLimit(): number;
export declare function ensureDir(uri: vscode.Uri): Promise<void>;
export declare function writeJsonFile(uri: vscode.Uri, data: any): Promise<void>;
export declare function readJsonFile<T>(uri: vscode.Uri): Promise<T>;
export declare function fileExists(uri: vscode.Uri): Promise<boolean>;
export declare function getFileAgeDays(uri: vscode.Uri): Promise<number>;
export declare function log(outputChannel: vscode.OutputChannel, message: string, level?: 'info' | 'warn' | 'error'): void;
//# sourceMappingURL=utils.d.ts.map