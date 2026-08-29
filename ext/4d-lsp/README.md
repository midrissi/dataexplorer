# 4D Language Server

Starts and talks to the 4D Language Server (tool4d) for IntelliSense, diagnostics, and related LSP features.

## Features

- Auto-start LSP when a project opens (configurable)
- Session reuse per project
- Output channel logging for LSP traffic
- Status bar: tool4d discovery (`right`) and LSP connection state

## Requirements

Desktop (Tauri) with a discovered or configured `tool4d` binary. Browser mode uses a stub session.

## Settings

When this extension is enabled, **Settings → tool4d** exposes:

- Path to `tool4d` / `tool4d.app` (empty = auto-discovery)
- Auto-start on project open
- Running language-server process list (stop / stop all)

**Settings → Output** still controls LSP log verbosity.

Disable this extension in the Extensions view to hide the tool4d settings section and status-bar warnings (e.g. `tool4d: not found`).
