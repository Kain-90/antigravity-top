# antigravity-top

English | [简体中文](README.zh-CN.md)

**antigravity-top** (`Top`) is a real-time auxiliary-pane monitor for Antigravity Desktop. It brings 5-hour and 7-day model quotas, active chat context window breakdown, full-transcript inspection, and local API cost estimation into one side panel.

https://github.com/user-attachments/assets/70ef1223-3062-456e-9ac9-5a4d189fb2e8

## Features

- **Overview**: Displays 5h/7d remaining quotas and reset countdowns per model pool, active context usage with a 5-category stacked bar, and local 5h/7d estimated API costs. Supports custom visibility and section ordering in Settings.
- **Quota**: Shows subscription tier, per-pool quota bars with elapsed-time markers, included model chips, and correlated local 5h/7d request counts and estimated cost.
- **Context**: Tracks prompt token usage against the model context limit, threshold alerts for `/compact`, per-tool output totals, context growth timeline with crosshairs, multi-model breakdown, largest entries, and collapsible chat totals. Clicking any category segment or timeline point opens the full-height **Context Inspector** overlay to search, filter, and read raw messages and tool payloads.
- **Usage**: Scans local chat transcripts across `Last 5h`, `Today`, `Last 7d`, and `All time` windows, breaking down uncached input, cache read, and output costs, optional 5h/daily USD alerts, cost-over-time bars, per-model distribution, and clickable top chats.

## Requirements

- Antigravity Desktop
- Node.js 18+ (zero external npm dependencies)

## Installation

Clone this repository into your Antigravity plugins directory:

```bash
git clone https://github.com/Kain-90/antigravity-top.git ~/.gemini/config/plugins/antigravity-top
```

Open Antigravity Desktop, enable `antigravity-top` in **Customizations** if needed, and toggle **Top** from the top-right auxiliary pane menu.

## Customization

- **In-panel Settings**: Click the gear icon in the top-right corner of **Top** to configure context limit, warning/critical thresholds, 5h/daily cost alerts, overview items and order, and UI language (`zh` / `en`).
- **Live-reloading source edits**: Edit `sidecars/top/design.json`, `sidecars/top/index.html`, `sidecars/top/styles.css`, `sidecars/top/app.js`, or any module in `sidecars/top/js/`. The panel detects asset timestamp changes and reloads automatically.

## Privacy & Security

- Runs 100% locally on your machine with zero telemetry or external network requests.
- Reads local conversation logs (`~/.gemini/*/brain/<id>/.system_generated/logs/transcript*.jsonl`) in read-only mode.
- Queries the local Antigravity Language Server over loopback (`127.0.0.1` / `localhost`) using the session CSRF token solely to read official quota status.

## Project Structure

```text
antigravity-top/
├── plugin.json                # Plugin manifest
├── LICENSE                    # MIT License
├── DESIGN.md                  # Visual & interaction contract (Quiet Precision)
├── README.md
├── README.zh-CN.md
├── assets/
│   └── logo.svg
└── sidecars/
    └── top/
        ├── sidecar.json       # Sidecar entrypoint & aux-pane view config
        ├── package.json
        ├── design.json        # Default UI configuration
        ├── main.mjs           # Async Node HTTP/RPC sidecar backend
        ├── analyzer.mjs       # Transcript parser, cost estimator & inspector indexer
        ├── index.html
        ├── styles.css
        ├── app.js             # Frontend entrypoint & polling orchestration
        └── js/                # Modular frontend source files (assembled in memory by main.mjs)
```

See [DESIGN.md](DESIGN.md) for the UI architecture, color system, and copy guidelines.

## License

MIT — see [LICENSE](LICENSE).
