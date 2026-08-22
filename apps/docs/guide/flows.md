---
title: Flows
---

# Flows

**Flows** is a visual canvas for building and running data and request pipelines against the connected 4D REST server. Wire blocks together, debug with breakpoints, and optionally let **Flows AI** edit the graph with tools. See [named parts](/guide/parts#flows).

![Flows canvas](/screenshots/43-flows.png)

Open from:

- Status bar **Flows** control
- Command palette (**Flows**)
- Welcome screen **Operators tour** (loads a starter template)
- Assistant navigation tools

Flows are saved **per database** (`BASEID`) on this device. File-backed flows (desktop / mobile) keep only a path reference in that store; edits auto-save to the JSON file in a [trusted folder](/guide/trusted-folders).

## Workspace

The editor has four areas:

| Area | Purpose |
|------|---------|
| **Library** | Saved flows for this database — search, duplicate, delete, clear all; import / export / copy JSON. On desktop and mobile, **Open from trusted folder** and **Save to trusted folder** use a file picker (folders + explorer, no preview pane) with a type filter (**JSON** or **All files**). File-backed flows keep only a path reference in the store; edits auto-save to the JSON file. |
| **Canvas** | Start and End anchors plus connected blocks; drag from the palette, drop on an edge to insert |
| **Outline / Nodes** | Search and multi-select blocks; add from the palette |
| **Dock** | Inspector, run log, and Flows AI — collapse or expand from the toolbar |

Double-click a block name (or use the pencil) to rename. Select a block or edge, then **Delete** / **Backspace** to remove it. **Auto-organize** lays the graph out.

File-backed flows show a drive icon. Open it for the path, **Open in Files**, and **Reload**. Removing a file-backed flow asks whether to unlink it from the library or also delete the JSON file. **Clear all** unlinks file-backed flows without deleting files.

Disable a block to skip it at run time. Open **Method** and **HTTP** nodes in the [Method Executor](/guide/method-executor) or [HTTP Client](/guide/http-client) when you want the full request UI.

## Templates

From an empty canvas or **New flow**, start with:

| Template | What it shows |
|----------|----------------|
| **Operators tour** | Map, filter, take — a stream pipeline with notes |
| **Operators · Combine** | ForkJoin two parallel branches into one array |
| **Operators · Accumulate** | Scan running totals vs Reduce a single sum |
| **Operators · Slice** | Distinct, skip, and take last |
| **Evaluate & logic** | Set variables → evaluate → If true/false |
| **Query data** | Set vars → REST list + evaluate summary |
| **HTTP · Ping `$info`** | `GET /rest/$info` on the current server |
| **Trusted files** | List a trusted-folder alias (desktop / mobile) |

## Blocks

Palette categories:

| Category | Blocks |
|----------|--------|
| **Inputs** | Inject (payload, including `$faker` numbers), Interval (`{ counter, timestamp }`), Timestamp |
| **Data** | List (one or more dataclasses), Create, Generate, Update, Purge (query / entity set / full dataclass), CSV import |
| **Network** | HTTP, Method (catalog / singleton / dataclass / entity) |
| **Code** | Set variables, Evaluate (sandboxed TypeScript `main()`), AI prompt |
| **Logic** | If, For, Delay |
| **Operators** | RxJS-style Map, Filter, Take, Merge, ForkJoin, Buffer, Debounce, and related operators |
| **Files** | File (`{{$files.alias}}` on desktop / mobile) |
| **Misc** | Start, End, Log, Timing timeline, Note (Markdown — skipped at run) |

Start and End are always present and cannot be removed. **Inputs** blocks are sources: they have no inbound port and fire when you run the flow (Interval keeps emitting until its count is reached or you stop).

Templated fields resolve [environment variables](/guide/environments) at run time (`{{vars…}}`, `{{nodes.id.stdout}}`, `$faker`, `$this`, …). CSV imports support dataInit-style `$rel_*` relation columns, dependency-ordered waves, and optional skip-when-not-empty.

## Run and debug

The run toolbar:

- **Run** / **Pause** / **Resume** / **Stop**
- **Step over**
- Per-block **breakpoints**, with a global enable/disable (step over still pauses)
- **Follow current step** pans the canvas to the running block
- Status bar **Flows** control expands with progress while a run is active

The **Log** dock shows run output. At a breakpoint, add **watches** and evaluate expressions (`inputs.in`, `vars`, `nodes…`) in the run console.

REST traffic from HTTP / Method / data blocks appears in [Console → Network](/guide/console).

### Run on server

When the base exposes `FlowRunner` and the flow has no client-only nodes (CSV and File need the [desktop or mobile](/guide/trusted-folders) app), **Run on server** executes on 4D instead of in the browser.

## Flows AI

The **AI** dock tab creates and edits the current flow with tools (add blocks, wire CSV imports, refactor) instead of dumping JSON. Configure an LLM in [Settings](/guide/settings) — the same providers as the [AI assistant](/guide/assistant).

Starter prompts include adding a timing block, CSV + photos from trusted folders, and simplifying a complicated graph.

## Related

- [Environment variables](/guide/environments) — templates inside block fields
- [Trusted folders](/guide/trusted-folders) — File and CSV blocks
- [HTTP Client](/guide/http-client) and [Method Executor](/guide/method-executor) — open a node in the full editor
- [AI assistant](/guide/assistant) — chat tools can open the Flows tab
- [Console panel](/guide/console) — network log for flow HTTP
