# Release notes

---

## 1.5.x

### Overview

Version `1.5.x` adds **Flows** (visual canvas for data/request pipelines with run/debug, templates, library, import/export, and Flows AI); **Generate zip** / **Repeat each** for fast parent–child seeds; local SVG logos and portraits; Flows AI that **builds and optimizes** graphs; adds **AI actions & tasks** (dataclass Generate data / Ask dataclass with footer history); adds **Relations** (orbit canvas for many-to-one links, make center, unlink, history, and duplicate-with-select); adds **query plan & path**, **Copy as**, desktop **Copy session**, **image zoom**, **Docker** hosting, environment **template playground**, and entity-form upgrades (boolean fields, upload field, empty-before-insert); and polishes anonymize limits/preview, catalog counts/reload, online status, relation-key handling, mobile keyboard, console log filters, verbose flow logs (including collapse all), compact toasts, and desktop link handling.

### Features

#### Flows

- **Flows workspace** — Open from the footer **Flows** control, the command palette (**Flows**), or the welcome screen. Build pipelines on a canvas with Start/End anchors, a block palette, outline, and inspector.
- **Library** — Save flows per database; search, duplicate, delete, clear all; import / export / copy JSON.
- **Templates** — Start from Operators tour, Operators · Combine / Accumulate / Slice, Evaluate & logic, Query data, HTTP · Ping `$info`, or Trusted files.
- **Data & network blocks** — List (multi-dataclass), Create, Generate, Update, Purge (query / entity set / full dataclass), CSV import, HTTP, and Method (catalog / singleton / dataclass / entity).
- **Input blocks** — Inject a payload (including `$faker` numbers), Interval ticks (`{ counter, timestamp }`), and Timestamp sources that fire when the run starts (no inbound wire).
- **Code & logic** — Set variables, Evaluate (sandboxed TypeScript `main()`), If / For / **Repeat each** / Delay, Log, Timing timeline, Note (Markdown, skipped at run), and AI prompt blocks.
- **Stream operators** — RxJS-style Map, Filter, Take, Merge, ForkJoin, Buffer, Debounce, and related operators for pipeline composition. Palette and canvas tooltips link to the official RxJS docs for named operators.
- **Run & debug** — Run, pause/resume, stop, step over; per-block breakpoints with global enable/disable; follow the current step on the canvas; run log, watches, and evaluate-at-breakpoint console.
- **Verbose run log** — Optional **Verbose** next to dry run. Each block logs pending then done (or error) with duration, inputs, and outputs you can expand (same object tree as the Console). Duration and copy sit next to the line text. **Collapse all** (toolbar, overflow menu, or log context menu) folds expanded rows and object trees without clearing the log.
- **Note blocks** — Markdown notes are documentation only: they are skipped at run time and cannot be disabled or take a breakpoint.
- **Run on server** — When the base exposes `FlowRunner` and the flow has no client-only nodes; trusted-folder flows still require desktop or mobile.
- **Flows AI** — Dock chat to **create optimized flows** from a prompt and **refactor** the current graph (batched generate, zip FKs, repeatEach). Starter prompts include **Optimize for speed**. Configure an LLM in Settings.
- **Generate zip** — Sequential FKs: row `i` copies `entities[i]` from a previous generate (`from` path such as `nodes.addr.stdout.entities`, `attr` default `ID`). Count follows the parent list. Prefer this over `$pick` when each parent must get a guaranteed number of children.
- **Repeat each** — Logic block that repeats each inbound entity N times (literal or `{{$faker.number.int | between:10,50}}` per parent). Pair with Generate zip for “10–50 employees per company” without a `for` + create loop.
- **Per-row faker on Generate** — `$faker` / `$pick` field templates stay unresolved until each entity is created, so names, addresses, and media differ across the batch (createMany).
- **Auto-increment templates** — `{{$auto}}` and `{{$auto | min:1 | step:1}}` emit the next number in a per-field sequence (default start 1, step 1) across generate, createMany, and anonymize.
- **Local SVG logos and portraits** — `{{$faker.company.logo}}` and `{{$faker.image.personPortrait}}` resolve to compact SVG data URIs (optional `female` / `male` on portraits). No CDN fetch before `$upload`.
- **CSV & relations** — dataInit-style CSV imports with `$rel_*` relation columns, dependency-ordered waves, and optional skip-when-not-empty.
- **Catalog-aware AI fields** — Remap AI field keys onto real catalog attributes; fill related-entity foreign keys from `{{item.__KEY}}` when generating linked rows.

#### AI actions & tasks

- **AI actions menu** — On dataclass lists, sidebar rows, and the structure graph: **Generate data**, **Ask dataclass**, and generate filter/params (requires LLM).
- **AI tasks** — Footer history for background runs; cancel one or all; confirmation dialogs for destructive steps; activity/trace inspection.

#### Query & requests

- **Query plan & path** — Toggle `$queryplan` / `$querypath` in the Query Builder, HTTP Client, and Method Executor; inspect index vs sequential access, joins, timings, and JSON.
- **Copy as** — Copy the current or console network request as runnable code (4D `HTTPRequest`, cURL, JavaScript, Python, and other targets).

#### Desktop & hosting

- **Copy session** — Sign in via browser on the connection screen; confirm to send session cookies into the desktop app (install the downloadable `CopySession` class).
- **Docker** — Run the published image or build from `DataExplorer.zip` with `BACKEND_URL` (see Getting started).
- **Desktop zoom** — View menu Zoom In / Out / Reset.

#### Environments & templates

- **Template playground** — Environment switcher → **Test…** to evaluate templates, `$faker`, filters, and `$this` with examples.
- **Pipe filters** — Additional transforms including `capitalize`, `title`, trim variants, `take_before` / `take_after`, `remove` / `replace`, padding, and `default`.

#### Entity forms & media

- **Boolean fields** — Checkbox and bool-or-template editing for boolean attributes.
- **Upload field** — Image/blob fields with file pick, drag/drop, trusted-folder templates, and clear upload state.
- **Empty before insert** — Optionally delete all entities in the dataclass before batch create (confirmed).
- **Media upload concurrency** — Parallel, cached media materialization for multi-entity create, anonymize, and flows.
- **Treat relation key 0 as empty** — Settings option so deferred relations with key `0` show as empty instead of loading.

#### Relations

- **Relations canvas** — Explore a record’s many-to-one links on an orbit graph (center + ring). Open from the command palette (**Relations**), entity cards or table **⋯** menu, entity viewer, or terminal entity cells.
- **Select vs Make center** — Click a linked record to inspect it in the details panel without recentering; **Make center** expands that record’s N:1 neighborhood and recenters the canvas.
- **Spokes & unlink** — Click a relation spoke for edge details; **Unlink** clears the foreign key (with confirmation) without deleting the related record.
- **History & zoom** — Back/forward selection history; zoom in, out, and fit (toolbar, mouse wheel, or ⌘/Ctrl +/− / 0 when the canvas is focused).
- **Duplicate** — Confirm before duplicating a record onto the canvas; a success toast offers **Select** to focus the new record as the orbit center.
- **Row actions** — Entity list and card actions use a single **⋯** overflow menu (Relations, copy JSON, duplicate, delete).

#### Selection tools & media UX

- **Anonymize limit & preview** — Cap how many entities to anonymize; see limit vs entity-set vs dataclass totals; richer preview before run.
- **Image zoom** — Open pictures in a zoomable, pannable preview (+ / − / 0, wheel, drag).

#### Catalog & connectivity

- **Dataclass counts** — Load entity counts on demand (auto when the catalog is small) for Home totals and charts.
- **Reload catalog** — Clear cache and reload from empty / error states.
- **Online status** — Footer offline indicator; cloud AI and updates pause while LAN REST and local LLMs stay available.
- **Console log filter** — Multi-select levels (log, info, warn, error, network) with a tri-state **All logs** control.
- **Log retention** — Flow logs limit and Console limit: `0` keeps every entry until you clear the log.
- **Console remove entry** — Delete individual console or network log lines.
- **Reset selection** — Running a new query clears the previous multi-selection so results stay in sync.
- **Compact toasts** — Success and error toasts are denser, with inline actions beside the title when needed.

### Docs

- Guide pages for [Flows](https://midrissi.github.io/4d-dataexplorer/guide/flows.html) (Generate zip, Repeat each, verbose log, collapse all, Notes, RxJS docs), [Console](https://midrissi.github.io/4d-dataexplorer/guide/console.html) (log-level filter), [Trusted folders](https://midrissi.github.io/4d-dataexplorer/guide/trusted-folders.html) (icon grid), [AI actions & tasks](https://midrissi.github.io/4d-dataexplorer/guide/ai-actions.html), [Docker](https://midrissi.github.io/4d-dataexplorer/guide/getting-started.html#run-with-docker), query plan (Query builder / HTTP Client / Method Executor), Copy as, and Copy session (macOS desktop).

### Fixes

- **Generate uniqueness** — Generate no longer stamps one resolved faker value onto every cloned row.
- **Portrait templates** — `$faker.image.personPortrait` no longer depends on a remote image URL.
- **Mobile soft keyboard** — Editors stay above the on-screen keyboard so inputs remain visible while typing.
- **Console with many images** — Trusted-folder thumbnails no longer flood the console; icon view stays virtualized so large folders do not stall the UI.
- **Icon grid overlap** — Trusted-folder icon tiles keep a fixed thumbnail height, wrap filenames without splitting the extension, and show the type as a muted badge under the name (not on the image).
- **Desktop page zoom** — ⌘/Ctrl + trackpad inertia no longer zooms after you release the modifier; zoom only applies while the gesture started with ⌘ or Ctrl.
- **Desktop external links** — `https` / `http` / `mailto` links (including RxJS docs in operator tooltips) open once in the system browser. Rebuild the desktop app so opener permissions apply.

## 1.4.x

### Overview

Version `1.4.x` adds **environment variables** (globals, profile, and database layers with `{{templates}}`, pipe filters, and Faker-powered dynamics); adds **trusted folders** on desktop and mobile (`{{$files.alias}}` templates for 4D `$upload`); adds the **ORDA Terminal** (REPL and Code modes with snippet files) in a shared bottom dock with the Console; adds **REST Export** (Collection v2.1 and OpenAPI 3.1 from the catalog, HTTP Client, and Method Executor); adds **Selection tools** (analyze with `$distinct` / `$compute`, multi-format export/import, and Faker anonymize with download, import-as-new, or in-place update); adds **favourites** for HTTP Client and Method Executor; ships **iOS and Android** mobile apps; improves Method Executor (Advanced params/headers, default `$method=entityset`, result-panel errors, empty states, and mod-click tab shortcuts); improves console network logging (pending request body, open while pending, cancel); and polishes mobile HTTP Client and dock UX.

### Features

#### Environment variables

- **Environments editor** — Manage **Globals**, **Profile**, and **This database** scopes from Tools, the command palette (**Environments**), or the footer **Environment** switcher → **Manage…**.
- **Active environments** — One profile and one database environment active at a time; footer switcher selects them and previews the merged variable list (secrets stay masked until revealed).
- **Templates** — Insert `{{name}}` in HTTP Client, Method Executor, Query Builder, Create Entity, ORDA Terminal snippets, and other templated fields; values resolve at send/run time.
- **Pipe filters** — Liquid-style transforms (`upper`, `lower`, `replace`, `unwrap`, `substring`, `hash:md5`, …) plus generator options (`female` / `male`, `min` / `max` / `between`, `after` / `before`).
- **`$this` context** — Call-site object access (`{{$this.firstName}}`, `{{$this.headers.Authorization}}`, `{{$this.methodName}}`, …) for entity forms, HTTP Client, Method Executor, and Query Builder; multi-pass sibling resolve.
- **Dynamic variables** — Full Faker surface via `{{$faker.module.method}}` (e.g. `{{$faker.person.fullName}}`, `{{$faker.string.uuid}}`), plus clock aliases `{{$timestamp}}` / `{{$isoTimestamp}}`.
- **Helper templates** — `$pick` / `$sample` / `$unique` / `$repeat` / `$object` / `$vector` (and `$faker.helpers.*`) for lists, JSON objects, and embedding-style float arrays; `count:n`, `count:min,max`, or `count:>=n` / `count:<=n` for dynamic array length; `$vector | dims:n` (optional `normalize`); deep resolve rehydrates exact structured leaves.
- **Named Lists** — Define global, profile, or database-scoped hardcoded or dataclass-backed `$lists.name` sources; manage them from the footer **Lists** switcher and reuse their values in `$pick`, `$sample`, and `$unique` templates.
- **Chips & autocomplete** — Known variables highlight as chips; completions cover environment keys, aliases, helpers, and `$faker.*` paths; unresolved keys stay visible as `{{…}}`.
- **Export / Import** — Share environments as JSON from the editor toolbar.
- **Terminal API** — `app.environment` helpers plus `.env` / `.envs` dot commands.

#### Trusted folders

- **Device allowlist** — On desktop and mobile, add local folders (Home, Desktop, Documents, or Downloads) with an alias. Aliases stay on this device and are not part of profile export.
- **$files templates** — `{{$files.photos}}` picks a random file, `{{$files.photos/cat.jpg}}` a specific path, and `{{$files.photos/**/*.png}}` a glob match; optional `| ext:` and `| recursive:false`.
- **File manager** — List or icon view, resizable sidebar and preview, image preview, and persisted selection / expanded folders.
- **Copy templates** — Preview actions copy `$files` tokens with a click-to-copy tooltip that becomes Copied.
- **Confirm remove** — Removing a trusted folder asks for confirmation; files on disk are not deleted.
- **Keyboard navigation** — Arrow keys, Home/End, Enter, and Backspace in the explorer; ↓ from the filter field focuses the list.

#### ORDA Terminal

- **Bottom dock** — Console and Terminal share a resizable dock with a tab strip; open state and active tab persist per profile.
- **REPL** — Run `ds.*` expressions with Monaco highlighting, catalog-aware autocomplete (including inside `query("…")`), and ↑/↓ history.
- **Code mode** — Edit named `.js` snippet files inline; Enter for newline, Shift+Enter (or Run) to execute; `⌘/Ctrl+Enter` always runs.
- **Snippet pack** — Export/import gzip packs (`.orda-snippets.gz`); `.load` / `.run` / `.rm` with name completion.
- **Result cells** — Entities and selections open in tabs; binaries/images use existing viewers; REST traffic appears in Console → Network.
- **Dot commands** — `.help`, `.exit`, and related commands; compact help rendering.

#### REST Export

- **REST Export tab** — Open from Tools or the command palette; a four-step wizard (selection → categories → variables → preview) builds a Collection v2.1 or OpenAPI 3.1 toolkit from the live catalog.
- **Request catalog** — Auth, catalog, info, CRUD, entity sets, dataclass / entity / entitySelection functions, and singletons. Unexposed methods and directory login are off by default.
- **Preview** — Expand or collapse folders (including expand / collapse all), turn emojis on or off, Shift-click to apply or clear emojis by category, and optionally attach official 4D REST documentation to each request.
- **HTTP Client & Method Executor** — Export the current request or favourites as a collection or OpenAPI as well.

#### Mobile

- **iOS & Android apps** — Native shells with connection profiles, CORS-free HTTP, and safe-area layouts.
- **Touch dock** — Console/Terminal as overlays with larger hit targets; share sheet / Downloads for exports.
- **Mobile CI** — GitHub Actions builds and uploads mobile release artifacts (including Android signing support).

#### Method Executor

- **Advanced params & headers** — Params and Headers use the same underline tab editor as the HTTP Client; default query param `$method=entityset` is seeded for new method runs (UI is the source of truth for `$method`).
- **Result-panel errors** — Execution, network, and cancel errors appear in the result panel (status + error body), matching HTTP Client behaviour; validation messages stay under the config pane.
- **Empty states** — Clear “select a method” guidance in the config and result panes until a method is chosen; Execute stays outline-disabled until then.
- **Mod-click shortcuts** — `⌘/Ctrl+click` opens a Method Executor tab in the background; `⌘/Ctrl+Shift+click` opens the call in the HTTP Client (method list, favourites, history, and method picker).

#### Console & media

- **Network image preview** — Inline preview for image responses in the console network log.
- **Pending requests** — Request body is published as soon as the call starts; **Open in HTTP Client** is available while the entry is still pending.
- **Cancel in-flight requests** — Abort pending network calls from the console when supported.
- **Share / save** — Share or download binary objects and images via platform-native paths (fixes iOS WKWebView download failures).

#### Favourites & create flows

- **HTTP Client favourites** — Save, reopen, and export favourites (including collection / OpenAPI export).
- **Method Executor favourites** — Same favourites workflow for method calls.
- **Batch create entity** — Create multiple entities with templated field values resolved from the active environment map.

#### Selection tools

- **Entry points** — Selection tools menu on dataclass lists, tab context menus, Method Executor selection results, related entity sets, Home entity-set rows, and the command palette.
- **Analyze** — Distinct values (`$distinct`) and compute cards (`$compute=$all`) for one attribute on the current entity set.
- **Export / Import** — Extendable formats (JSON, JSON REST, JSONL, CSV, TSV, SQL, XML, YAML, Markdown, HTML); import creates or updates records in the open dataclass.
- **Anonymize** — Field mapping with Faker templates (including `|` filters), fixed values, keep, or empty; remove fields from the plan so they are omitted from payloads; optional seed; HTTP Client–style preview with auto-detected view mode.
- **Image anonymization** — Writable Image attributes accept Faker image templates such as `{{$faker.image.personPortrait | female}}`; generated portraits are fetched, uploaded through `$upload?$rawPict=true`, and replaced by 4D upload IDs before export or write actions.
- **Anonymize actions** — Download anonymized data, import as new records, or overwrite mapped fields on the current entity set (confirmed; `__KEY` / `__STAMP` plus changed fields only); progress covers fetch, Faker generation, parallel image uploads, and finalization, with cancellation while work is still pending.

#### UX

- **About dialog** — App about information from mobile/desktop chrome.
- **Panel heights** — Entity list and request panes remember height; console height clamps safely when the viewport size is unknown.
- **HTTP Client (mobile)** — Responsive request/response summary for narrow screens.
- **HTTP binary uploads** — Binary-body pickers accept browser and desktop-native drag/drop, infer the selected file’s `Content-Type`, and suggest `/rest/$upload?$rawPict=true` / `$binary=true` endpoints; Content-Type values autocomplete common MIME types.
- **HTTP Client notifications** — Responses containing `__WEBFORM.__NOTIFICATION` display the same typed notification alert and privilege stamp as Method Executor results.
- **Console URL decoding** — Optional toggle to decode percent-encoded URLs in the network log for easier reading.
- **Environment switcher** — Footer control refined for clearer active profile / database selection and Manage access.
- **Shared request editors** — HTTP Client and Method Executor share the Params/Headers key-value editor for consistent Advanced editing.
- **Keep-only gesture** — Shift+click a trash action in field mappings, variables, named lists, request history, favourites, or key/value rows to retain that item and remove its siblings after confirmation.

### Docs

- Guide pages for [Console](https://midrissi.github.io/4d-dataexplorer/guide/console.html), [ORDA Terminal](https://midrissi.github.io/4d-dataexplorer/guide/terminal.html), [REST Export](https://midrissi.github.io/4d-dataexplorer/guide/rest-export.html), [Environment variables](https://midrissi.github.io/4d-dataexplorer/guide/environments.html), [Trusted folders](https://midrissi.github.io/4d-dataexplorer/guide/trusted-folders.html), [Selection tools](https://midrissi.github.io/4d-dataexplorer/guide/selection-tools.html), and [Mobile apps](https://midrissi.github.io/4d-dataexplorer/guide/mobile.html).
- Home gallery includes the Environment editor and updated screenshots (including light / dark captures).

### Fixes

- **iOS downloads** — Snippet and settings exports use the native download/share path instead of `<a download>` (NSURLError -3000).
- **Dock tab restore** — Reloading with Terminal open no longer forces Console.
- **Entity reveal** — Opening an entity from the terminal uses primary-key lookup instead of `$filter` on `__KEY`.
- **Empty query params** — Collection export disables empty `$filter` / `$orderby` / `$attributes` by default so they are not sent until filled in.
- **OpenAPI responses** — Exported specs list known 4D REST statuses (200, 401, 402, 404, 500).
- **Request Docs tab** — Request documentation includes the official 4D REST page markdown, not only a short summary.
- **Dynamic name / range filters** — Gender and numeric / date bounds on `$faker.*` templates resolve through Faker options.
- **Faker `userName` alias** — Field suggestions and templates accept the Faker v8 `internet.userName` name as an alias of `internet.username`.
- **Docs templates** — Environment guide and home copy render `{{…}}` examples without breaking the VitePress Vue compiler.
- **Method Executor stale results** — Failed or cancelled runs no longer leave a previous success visible under the config pane; errors replace the result view.
- **Pending network body** — Console network entries no longer wait for completion before showing the outgoing request body.

## 1.3.x

### Overview

Version `1.3.x` introduces Data Explorer Desktop (Tauri + React) with persistent connection profiles, native window integration, and in-app auto-updates; adds a Method Executor for selecting and running exposed ORDA methods with typed arguments and specialized result views; adds an HTTP Client for composing and replaying REST requests; adds a resizable Console panel that logs application messages and every HTTP request; improves cross-platform connection handling with HTTP fetch support; extends binary data handling with deferred BLOB loading; optimizes structure graph rendering for large schemas; and refines assistant feedback and accessibility in key navigation surfaces.

### Features

#### Desktop app

- **Data Explorer Desktop** - New desktop application built with Tauri and React.
- **Saved connections** - Create, edit, and reuse connection profiles from a dedicated desktop connection screen.
- **Window and theme handling** - Better desktop startup behavior with improved window state and theme synchronization.
- **Auto-updater** - In-app update detection and process management with update notifications.
- **macOS release pipeline** - GitHub Actions workflow now packages and uploads macOS desktop artifacts.

#### Method Executor

- **Method Executor tab** - Configure and run exposed 4D methods from a dedicated tab; open from the command palette, dataclass and entity views, or the assistant.
- **Scoped method calls** - Call datastore, dataclass, entity, and entity-selection methods with ORDA-style expressions (`ds.method`, `ds.Table.method`, `ds.Table.entity(key).method`, `ds.Table.sel(key).method`).
- **Runtime arguments** - Build positional arguments as custom values, entity references, or entity selections; reorder, duplicate, and validate before execute.
- **Run history** - Reopen recent successful runs; ⌘/Ctrl+click keys in history to open the related entity or selection.
- **Result views** - Inspect JSON results, or open specialized entity and entity-selection previews automatically.

#### Console panel

- **Docked console** - Open a resizable bottom panel from the status bar or the command palette to inspect logs while browsing.
- **Network logging** - Every HTTP request is recorded with method, URL, status, duration, and response size; expand an entry to inspect headers and bodies (secrets redacted).
- **Open in HTTP Client** - Replay a captured network entry in the HTTP Client with sanitized method, URL, headers, and body when available.
- **Filters and controls** - Filter by level (all, log, info, warn, error, network), collapse all expanded rows, and clear the in-memory buffer; error and warning counts appear on the footer Console button.

#### HTTP Client

- **HTTP Client tab** - Compose and send HTTP requests from Tools or the command palette against the current server or a custom origin.
- **Request editor** - Method, server, and path autocomplete; Params, Headers, Body (none / form / urlencoded / raw / binary), and Settings.
- **Response inspector** - Status, timing, size, headers, cookies, and body after Send (⌘/Ctrl+Enter).
- **Desktop options** - Cookie session control, timeouts, redirect limits, and optional TLS skip on desktop builds.

#### Connectivity & data loading

- **HTTP fetch support** - Connection flows were updated to support fetch-based HTTP calls across environments.
- **Deferred BLOB loading** - Binary object loading is improved with on-demand BLOB retrieval in the entity viewer.

#### Structure graph & UI

- **Graph responsiveness** - Dataclass graph rendering now uses card-dimension estimation and optimized node highlight comparisons.
- **Assistant activity feedback** - Chatbot responses now show clearer loading states and an animated sparkles indicator.
- **Accessibility improvements** - Sidebar, tab bar, command palette, and related views received accessibility and semantic class-name refinements.

### Fixes

- **Binary object rendering** - Improved deferred binary handling paths in the entity viewer.
- **Connection editing stability** - Desktop connection edit/update flows were stabilized.
- **Coverage HTML layout** - Adjusted padding in generated coverage HTML output for cleaner rendering.

## 1.2.x

### Overview

Version `1.2.x` adds a visual field manager for displayed attributes (including nested relation paths), inline on-demand loading of related entities, a grouped metadata panel, a binary object viewer, ORDA language assistance in the query builder, an AI assistant with configurable tools, a JSON Schema Builder, Monaco-based code editors, entity set management in the query builder, the Assistant Metadata Editor, bulk entity mutations, access key authentication, structure graph enhancements including fit-to-view navigation, entity viewer loading and error states, and UI improvements across the assistant and query builder.

### Features

#### Display fields

- **Field manager** — Choose and reorder the attributes shown in table columns and cards from a single popover; selections are kept per tab.
- **Nested attributes** — Drill into relations to select nested attributes (e.g. `company.name`, and deeper) for both table and card views.
- **Per-view selection** — Maintain independent attribute lists for the table and card views; drag to reorder.
- **Save as default** — Save the current selection as the default for a dataclass, or reset back to defaults.

#### Entity viewer

- **Deferred relations** — Load related entities and related entity sets on demand, inline in the form and tree views.
- **Shared table for relations** — Related entity sets render in the same data grid used by the table view.
- **Metadata panel** — 4D system attributes (`__KEY`, `__STAMP`, `__TIMESTAMP`, …) are grouped into a collapsible metadata panel.
- **All attributes in details** — The details view always shows every attribute, even when the field manager limits the columns or fields in the list.
- **Expandable card fields** — Cards preview the first fields with a Show more / Show less toggle.
- **Binary object viewer** — Preview 4D private binary objects (blobs and pictures) directly in the entity form and viewer.
- **Loading indicators** — Entity data shows a loading state while fetching, including related entities and entity sets.
- **Error recovery** — When entities fail to load, an inline panel lets you try again, reset the query, or close the tab.
- **Deferred images** — Picture attributes load on demand in table cells and the entity viewer.
- **Cell tooltips** — Hover truncated table cells to reveal the full value.
- **Column sorting** — Sort entity tables by column, including related entity tables.

#### Assistant Metadata Editor

- **Metadata Editor tab** — Document dataclasses, attributes, methods, singletons, and catalog methods for the AI assistant; open from Tools, the command palette, or the assistant toolbar.
- **AI description generation** — Generate descriptions per field or in bulk for all missing entries; optional JSON Schema generation for method parameters.
- **Missing-description indicators** — Highlight items without documentation; filter the sidebar to show only missing entries.
- **JSON editor** — Edit the full metadata object directly; export the schema as a JSON file.

#### AI Assistant

- **Assistant panel** — AI chat panel with tools to query data, navigate tabs, run commands, and control the UI.
- **Configurable tools** — Enable or disable assistant tool namespaces and individual tools in Settings.
- **Fullscreen mode** — Expand the assistant panel to fill the screen; press Escape to exit.
- **Copy trace** — Copy the assistant activity trace to the clipboard from the activity panel.
- **Mermaid diagrams** — Improved rendering and error handling for Mermaid charts in assistant responses.

#### Data operations

- **Bulk entity create/update** — Create or update multiple entities in one call via the API and assistant datastore tools.

#### JSON Schema Builder

- **Schema Builder tab** — Visual editor for building JSON schemas; open from the Tools menu in the footer.
- **Object editor** — Expand or collapse nested objects and configure schema attributes.

#### Code editor

- **Monaco editor** — Code and JSON editors with schema completion throughout the app.
- **Editor preferences** — Configure font size, word wrap, and toolbar in Settings; applies to entity forms, the schema builder, and other editors.

#### Query & entity sets

- **ORDA language assistance** — Code completion, hover information, and signature help for ORDA query expressions, with type resolution against the catalog.
- **Entity set operations** — Combine entity sets (`AND` / `OR` / `EXCEPT` / `INTERSECT`) and release entity sets via the API and assistant tools.
- **Entity set binding** — Bind dataclass tabs to existing server entity set IDs; load, copy, and edit entity set IDs in the query builder.
- **Entity set caching** — Server-side entity sets are cached and released when tabs close.
- **Filter parameters** — Define typed filter parameters for parameterized filter expressions in the query builder.

#### Profiles & appearance

- **Quick profile switch** — Switch profiles from the footer without opening Settings; profile icon and color shown in the status bar.
- **Per-profile appearance** — Customize each profile with an icon and color.
- **Qodly theme** — New Qodly color theme with light and dark modes (Roboto typography, purple accent).

#### Structure graph

- **Method signatures** — Method signatures highlighted in the structure graph.
- **Attribute indicators** — Exposed attributes and relation handles visually highlighted on dataclass nodes.
- **Stable navigation** — Repeated dataclass clicks no longer clear the graph; viewport is validated and node selection is preserved.
- **Fit to view** — Recenter and zoom the structure graph to fit all visible nodes.

#### Authentication & localization

- **Access key login** — Sign in with a REST access key when the server requires authentication.
- **Internationalization** — Expanded translations across the assistant UI, query builder, and other components.

### Fixes

- **Tab state** — Per-tab state stays consistent when switching tabs (active tab synchronization); the active tab ID is validated before closing tabs or setting entity set IDs.
- **Profile shortcuts** — Shortcuts are merged with defaults when loading profiles so empty shortcut lists no longer wipe configured shortcuts.
- **Structure graph viewport** — Programmatic pan/zoom no longer corrupts saved viewport state.
- **List view editing** — Disabled in-table editing in list view to prevent accidental edits.
- **Tab activation order** — Closing a tab now activates the most recently used tab instead of the adjacent one.

---

## 1.1.x

### Overview

Version `1.1.x` delivers a refined 4D REST Explorer for browsing dataclasses and entities, with profile management, a global search bar, command-palette quick modes, keyboard shortcut refinements, language selection, and a focused set of capabilities for viewing and editing data.

### Features

#### Home & Navigation

- **Welcome screen** — Summary of your database: stats, entity counts, and charts (`bar` and `pie`)
- **Global search bar** — Search bar in the header; click or focus to open the command palette.
- **Command palette** — Open entities by ID, open a dataclass, or search dataclasses from one place
- **Recent commands** — Recently used commands appear at the top of the palette with a clock icon; history is stored per profile.
- **Quick modes** — From the palette search, type `:` to jump to an entity by index, `>` to pick a dataclass for the structure view, `/` to open a dataclass’s data, or `@` to switch between tabs.
- **Keyboard shortcuts** — Custom shortcuts for common actions (`command palette`, `settings`, `theme`, `structure`, etc.)
- **Tabbed interface** — Pin tabs, close others, or reorder by dragging
- **Release notes tab** — Open release notes from the status bar (footer); content is shown in a dedicated tab
- **Language** — Choose app language (English, French, Spanish) from the status bar (footer); release notes and UI follow the selected language.

#### Dataclass & Entities

- **Dataclass browser** — Work with several dataclasses in tabs and switch between card and table layout
- **Query builder** — Apply filter, sort, field selection, and limit; collapsible query panel
- **Entity list** — Paginated list in a resizable panel with entity count badges
- **Entity viewer** — Inspect entity `JSON` and create, edit, or delete entities (unless read-only is on)
- **Go to entity** — Open a given entity by ID from the command palette

#### Structure & Visualization

- **Structure graph** — Diagram of dataclasses and their links; highlight a dataclass from the tab context menu
- **Dataclass appearance** — Per-dataclass colors and icons in Settings

#### Profiles & settings

- **Profile management** — Create, rename, duplicate, and delete profiles in Settings. Each profile has its own theme, shortcuts, sidebar width, and other preferences.
- **Import / export** — Export all settings or selected profiles to a JSON file, and import settings or profiles from a file (with the option to choose which profiles to import).

#### Settings & Appearance

- **Appearance** — Several color themes (`Slate`, `Tangerine`, `Violet Bloom`, `Graphite`, `Aurora`, etc.)
- **Light / dark mode** — Follow system or switch manually
- **Default views** — Choose default layout (`cards` or `table`) and page size for new dataclass tabs
- **Keyboard shortcuts** — Turn shortcuts on or off and see the full list in Settings
- **Dataclass appearance** — Set colors and icons for each dataclass in the sidebar and tabs

#### Keyboard shortcuts

- **Shortcuts modal** — The "View" section is now shown in two columns for a more compact layout.
- **Record as chord** — The "Record as chord (two-key sequence)" option is now in the shortcut record modal, so you can choose chord mode when recording a shortcut.
- **Shortcut display** — Shortcut buttons in Settings use a lighter, border-only style (no background) for the key labels.

#### Safety & Modes

- **Read-only mode** — Header toggle to turn off create/edit/delete for safe browsing
- **Edit mode** — Create, update, and delete entities when enabled

### Technical

- **4D REST API** — Talks to your 4D server over REST and supports standard query parameters
- **Persistent state** — Tabs, sidebar width, and settings are stored per base (`BASEID`)
