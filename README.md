## Terminal Output Saver

VS Code extension that captures the most recent Integrated Terminal output and stores timestamped snapshots in a `.terminal-snapshots` folder. Inspired by the Notebook Snapshots extension structure.

### What it does
- Tracks output written to VS Code terminals (no shell hooks required)
- One-click command to save the latest buffered output with an optional note
- Keeps snapshots organized by terminal name and timestamp with a JSON manifest
- Automatic retention cleanup based on count and age settings
- Quick-pick to open any saved snapshot folder

### Commands
- `Terminal Output Saver: Save Terminal Output` (`tos.saveTerminalOutput`)
- `Terminal Output Saver: Open Snapshot Folder` (`tos.openSnapshotFolder`)

### Snapshot layout
```
.terminal-snapshots/
└── my-terminal_20251215T170000Z/
    ├── manifest.json     # metadata about the saved output
    └── output.txt        # captured terminal text (last buffered output)
```

### Settings
```json
{
  "tos.retention.keepMostRecent": 50,
  "tos.retention.maxAgeDays": 180
}
```

### Usage
1. Use the Integrated Terminal as usual. Output is buffered in memory.
2. Run `Terminal Output Saver: Save Terminal Output` (Command Palette).
3. Pick a snapshot from `Terminal Output Saver: Open Snapshot Folder` to open it in your file manager.

### Notes
- If the terminal output exceeds the in-memory limit (default ~200 KB), only the most recent portion is kept and marked as truncated in the manifest.
- Snapshots are stored in the first workspace folder when available; otherwise they fall back to your home directory under `.terminal-snapshots`.


