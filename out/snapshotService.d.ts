import { SnapshotFolder, Terminal, OutputChannel } from './types';
export declare class TerminalSnapshotService {
    private outputChannel;
    private buffers;
    constructor(outputChannel: OutputChannel);
    recordOutput(terminal: Terminal, data: string): void;
    saveSnapshot(terminal: Terminal, note?: string): Promise<void>;
    listSnapshots(): Promise<SnapshotFolder[]>;
    runRetentionCleanup(): Promise<void>;
}
//# sourceMappingURL=snapshotService.d.ts.map