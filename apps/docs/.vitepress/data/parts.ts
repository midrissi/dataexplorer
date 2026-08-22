export type PartGroup = 'screens' | 'workspace' | 'editors' | 'dock' | 'overlays'

export type AnatomyKind =
  | 'workspace'
  | 'header'
  | 'sidebar'
  | 'tab-bar'
  | 'status-bar'
  | 'dataclass'
  | 'method'
  | 'http'
  | 'flows'
  | 'dock'
  | 'home'
  | 'simple'

export type UiPart = {
  id: string
  name: string
  purpose: string
  children?: UiPart[]
}

export type UiScreen = {
  id: string
  title: string
  group: PartGroup
  purpose: string
  screenshot?: string
  guide?: string
  host?: 'all' | 'desktop' | 'mobile'
  anatomy?: AnatomyKind
  parts: UiPart[]
}

export const PART_GROUPS: { id: PartGroup; label: string }[] = [
  { id: 'screens', label: 'Screens' },
  { id: 'workspace', label: 'Workspace' },
  { id: 'editors', label: 'Editors' },
  { id: 'dock', label: 'Dock' },
  { id: 'overlays', label: 'Overlays' },
]

/** Parts explorer catalog: editors only (not setup screens, chrome, dock, or overlays). */
export const PARTS_CATALOG_GROUPS: { id: PartGroup; label: string }[] = PART_GROUPS.filter(
  (g) => g.id === 'editors'
)

export const uiScreens: UiScreen[] = [
  {
    id: 'connection-screen',
    title: 'Connection screen',
    group: 'screens',
    host: 'desktop',
    purpose: 'Pick or create a REST server before the workspace opens.',
    guide: '/guide/macos-desktop',
    anatomy: 'simple',
    parts: [
      { id: 'server-list', name: 'Server list', purpose: 'Saved connection cards' },
      {
        id: 'connection-form',
        name: 'Connection form',
        purpose: 'Server URL, credentials, and SSL options',
      },
      {
        id: 'sign-in',
        name: 'Sign-in',
        purpose: 'Copy a browser session into the app (Copy session)',
      },
    ],
  },
  {
    id: 'access-key-screen',
    title: 'Access key screen',
    group: 'screens',
    purpose: 'Enter a REST access key when the catalog returns 401.',
    screenshot: '/screenshots/01-access-key.png',
    guide: '/guide/getting-started',
    anatomy: 'simple',
    parts: [
      { id: 'access-key-field', name: 'Access key', purpose: 'Secret used to authenticate REST' },
      { id: 'validate', name: 'Validate', purpose: 'Connect and load the catalog' },
    ],
  },
  {
    id: 'loading-screen',
    title: 'Loading screen',
    group: 'screens',
    purpose: 'Catalog and dataclass metadata load progress.',
    screenshot: '/screenshots/46-loading-screen.png',
    anatomy: 'simple',
    parts: [
      {
        id: 'loading-steps',
        name: 'Loading steps',
        purpose: 'Connecting, then loading dataclasses',
      },
    ],
  },
  {
    id: 'empty-catalog',
    title: 'Empty catalog',
    group: 'screens',
    purpose: 'Shown when the server exposes no dataclasses.',
    screenshot: '/screenshots/47-empty-catalog.png',
    anatomy: 'simple',
    parts: [
      { id: 'empty-message', name: 'Empty message', purpose: 'Explains that nothing is exposed' },
    ],
  },
  {
    id: 'workspace',
    title: 'Workspace',
    group: 'workspace',
    purpose:
      'The connected app chrome: Header, Sidebar, Tab bar, Editor, optional Console dock, and Status bar.',
    guide: '/guide/interface',
    anatomy: 'workspace',
    parts: [
      {
        id: 'header',
        name: 'Header',
        purpose: 'Brand, Search bar, Mode toggle, Connection menu',
      },
      {
        id: 'sidebar',
        name: 'Sidebar',
        purpose: 'Dataclass list — cards, table, or icons',
      },
      {
        id: 'tab-bar',
        name: 'Tab bar',
        purpose: 'Open editors as tabs above the Editor',
      },
      {
        id: 'editor',
        name: 'Editor',
        purpose:
          'Active tab body — Home, Dataclass browser, Flows, Settings, and the other editors',
      },
      {
        id: 'console-dock',
        name: 'Console dock',
        purpose: 'Optional bottom panel — Console and Terminal (not the Flows dock)',
      },
      {
        id: 'status-bar',
        name: 'Status bar',
        purpose: 'Sidebar toggle, Console, Terminal, Flows, Env, Tools, Assistant, theme',
      },
    ],
  },
  {
    id: 'header',
    title: 'Header',
    group: 'workspace',
    purpose: 'Global search, mode, and connection — always visible in the workspace.',
    guide: '/guide/interface',
    anatomy: 'header',
    parts: [
      { id: 'brand', name: 'Brand', purpose: 'Logo; opens Home' },
      { id: 'database-chip', name: 'Database chip', purpose: 'Connected database identity' },
      { id: 'search-bar', name: 'Search bar', purpose: 'Opens the Command palette' },
      { id: 'mode-toggle', name: 'Mode toggle', purpose: 'Read only or Edit' },
      {
        id: 'connection-menu',
        name: 'Connection menu',
        purpose: 'Switch, Edit, Refresh, Disconnect',
      },
    ],
  },
  {
    id: 'sidebar',
    title: 'Sidebar',
    group: 'workspace',
    purpose: 'Dataclass catalog on the left of the workspace.',
    screenshot: '/screenshots/14-sidebar-collapsed.png',
    guide: '/guide/sidebar',
    anatomy: 'sidebar',
    parts: [
      { id: 'dataclass-search', name: 'Dataclass search', purpose: 'Filter the catalog by name' },
      {
        id: 'dataclass-list',
        name: 'Dataclass list',
        purpose: 'Cards, Table, or Icons of exposed dataclasses',
      },
      {
        id: 'dataclass-row',
        name: 'Dataclass row',
        purpose: 'Icon, name, AI menu, and customize',
      },
      {
        id: 'customize-dataclass',
        name: 'Customize dataclass',
        purpose: 'Icon, color, and description dialog',
      },
      { id: 'collapsed-sidebar', name: 'Collapsed Sidebar', purpose: 'Icon rail when shrunk' },
    ],
  },
  {
    id: 'tab-bar',
    title: 'Tab bar',
    group: 'workspace',
    purpose: 'Open editors as tabs above the main content.',
    guide: '/guide/tabs',
    anatomy: 'tab-bar',
    parts: [
      {
        id: 'tab',
        name: 'Tab',
        purpose: 'Pin, close, and context menu (Selection tools, close others)',
      },
      { id: 'tab-overflow', name: 'Tab overflow', purpose: 'Extra tabs when the bar is full' },
      {
        id: 'tab-overview',
        name: 'Tab overview',
        purpose: 'Mobile full-screen tab picker',
      },
    ],
  },
  {
    id: 'status-bar',
    title: 'Status bar',
    group: 'workspace',
    purpose: 'Quick actions and status along the bottom of the workspace.',
    guide: '/guide/interface',
    anatomy: 'status-bar',
    parts: [
      { id: 'sidebar-toggle', name: 'Sidebar toggle', purpose: 'Collapse or expand the Sidebar' },
      { id: 'console-control', name: 'Console', purpose: 'Open the Console dock on Console' },
      { id: 'terminal-control', name: 'Terminal', purpose: 'Open the Console dock on Terminal' },
      {
        id: 'flows-control',
        name: 'Flows',
        purpose: 'Open the Flows editor; shows Run progress while a flow runs',
      },
      {
        id: 'env-switcher',
        name: 'Env switcher',
        purpose: 'Active environments, hover preview, Manage',
      },
      { id: 'lists-switcher', name: 'Lists switcher', purpose: 'Open named $lists' },
      { id: 'files-control', name: 'Files', purpose: 'Open the Files editor (Trusted folders)' },
      {
        id: 'ai-tasks',
        name: 'AI tasks',
        purpose: 'Background generate and ask history when an LLM is configured',
      },
      {
        id: 'chord-buffer',
        name: 'Chord buffer',
        purpose: 'Shows the first key while waiting for a chord shortcut',
      },
      { id: 'version', name: 'Version', purpose: 'Opens Release notes' },
      { id: 'assistant-control', name: 'Assistant', purpose: 'Toggle the Assistant panel' },
      { id: 'palette-control', name: 'Command palette', purpose: 'Open the Command palette' },
      { id: 'shortcuts-control', name: 'Shortcuts', purpose: 'Open the Shortcuts sheet' },
      { id: 'structure-control', name: 'Structure', purpose: 'Open the Structure graph' },
      {
        id: 'tools-menu',
        name: 'Tools menu',
        purpose: 'Methods, HTTP, Flows, REST Export, Schema Builder, Metadata',
      },
      { id: 'profile-switcher', name: 'Profile switcher', purpose: 'Switch UI profile' },
      { id: 'settings-control', name: 'Settings', purpose: 'Open Settings' },
      { id: 'language-control', name: 'Language', purpose: 'Change UI language' },
      { id: 'theme-picker', name: 'Theme picker', purpose: 'Pick a color theme' },
      { id: 'light-dark-toggle', name: 'Light/dark toggle', purpose: 'Light or dark appearance' },
      { id: 'online-status', name: 'Online status', purpose: 'Network reachability (contextual)' },
      {
        id: 'viewport-warning',
        name: 'Viewport warning',
        purpose: 'Narrow window hint (contextual)',
      },
      { id: 'ssl-warning', name: 'SSL warning', purpose: 'Desktop TLS warning (contextual)' },
      { id: 'update', name: 'Update', purpose: 'Desktop updater (contextual)' },
    ],
  },
  {
    id: 'home',
    title: 'Home',
    group: 'editors',
    purpose: 'Welcome dashboard when no dataclass tab is required.',
    screenshot: '/screenshots/02-welcome-home.png',
    guide: '/guide/home',
    anatomy: 'home',
    parts: [
      {
        id: 'quick-actions',
        name: 'Quick actions',
        purpose: 'Command palette, Structure, Operators tour',
      },
      { id: 'database-statistics', name: 'Database statistics', purpose: 'Counts and sizes' },
      {
        id: 'server-info',
        name: 'Server info',
        purpose: 'Live $info metrics and entity-set rows (Selection tools)',
      },
      { id: 'charts', name: 'Charts', purpose: 'Entity distribution' },
      { id: 'all-dataclasses', name: 'All dataclasses', purpose: 'Open any dataclass tab' },
      { id: 'tips-shortcuts', name: 'Tips & shortcuts', purpose: 'Common keyboard shortcuts' },
    ],
  },
  {
    id: 'dataclass-browser',
    title: 'Dataclass browser',
    group: 'editors',
    purpose: 'Browse, query, and edit entities for one dataclass.',
    screenshot: '/screenshots/04-dataclass-view.png',
    guide: '/guide/browsing',
    anatomy: 'dataclass',
    parts: [
      { id: 'split', name: 'Split', purpose: 'Resizable Entity list | Entity viewer' },
      {
        id: 'dataclass-toolbar',
        name: 'Dataclass toolbar',
        purpose:
          'Refresh, New, Structure, Top/limit, Cards/Table, Display fields, Selection tools, AI, Methods',
      },
      {
        id: 'query-bar',
        name: 'Query bar',
        purpose: 'Filter, sort, attributes, limit — expands to the Query builder',
        children: [
          { id: 'filter', name: 'Filter', purpose: '$filter expression' },
          { id: 'order-by', name: 'Order by', purpose: '$orderby' },
          { id: 'attributes', name: 'Attributes', purpose: '$attributes (also list columns)' },
          { id: 'top-limit', name: 'Top / Limit', purpose: '$top / $limit' },
          { id: 'entity-set-id', name: 'Entity set ID', purpose: 'Bind $entityset' },
          { id: 'parameters', name: 'Parameters', purpose: 'Typed filter parameters' },
          { id: 'plan-path', name: 'Plan & path', purpose: '$queryplan / $querypath' },
          { id: 'query-history', name: 'Query history', purpose: 'Recent runs for this dataclass' },
          { id: 'run', name: 'Run', purpose: 'Execute the query' },
          { id: 'reset', name: 'Reset', purpose: 'Clear the builder' },
        ],
      },
      { id: 'query-plan', name: 'Query plan', purpose: 'Visual $queryplan / $querypath tree' },
      {
        id: 'entity-list',
        name: 'Entity list',
        purpose: 'Cards or Table of the current page, with pagination and card menu',
      },
      {
        id: 'display-fields',
        name: 'Display fields',
        purpose: 'Choose and reorder list columns or card fields',
      },
      {
        id: 'entity-viewer',
        name: 'Entity viewer',
        purpose: 'Detail for the selected entity',
        children: [
          {
            id: 'viewer-toolbar',
            name: 'Viewer toolbar',
            purpose: 'Form / Tree / JSON, edit, save',
          },
          { id: 'form-view', name: 'Form', purpose: 'Type-aware attribute editing' },
          { id: 'tree-view', name: 'Tree', purpose: 'Nested objects and relations' },
          { id: 'json-view', name: 'JSON', purpose: 'Raw JSON in the code editor' },
          {
            id: 'metadata-panel',
            name: 'Metadata panel',
            purpose: '__KEY, __STAMP, and system keys',
          },
          {
            id: 'related-entity',
            name: 'Related entity',
            purpose: 'Deferred relation opened inline',
          },
          {
            id: 'related-selection',
            name: 'Related selection',
            purpose: 'Related entity set in a nested grid',
          },
          { id: 'viewer-pagination', name: 'Viewer pagination', purpose: 'Previous / next entity' },
        ],
      },
      { id: 'create-entity', name: 'Create entity', purpose: 'New entity dialog' },
      {
        id: 'selection-tools',
        name: 'Selection tools',
        purpose: 'Analyze, Export, Import, Anonymize the current entity set',
        children: [
          { id: 'analyze', name: 'Analyze', purpose: 'Distinct values and $compute stats' },
          { id: 'export', name: 'Export', purpose: 'Download the selection in many formats' },
          { id: 'import', name: 'Import', purpose: 'Create or update from a file' },
          {
            id: 'anonymize',
            name: 'Anonymize',
            purpose: 'Field mapping, preview, Download / Import as new / Anonymize existing',
          },
        ],
      },
    ],
  },
  {
    id: 'structure-graph',
    title: 'Structure graph',
    group: 'editors',
    purpose: 'Relation graph of the REST catalog.',
    screenshot: '/screenshots/08-structure-graph.png',
    guide: '/guide/structure-graph',
    anatomy: 'simple',
    parts: [
      { id: 'graph-canvas', name: 'Graph canvas', purpose: 'Dataclass nodes and relation edges' },
      {
        id: 'structure-toolbar',
        name: 'Structure toolbar',
        purpose: 'Auto-organize, Show all / Selected / Hide relations',
      },
      { id: 'dataclass-node', name: 'Dataclass node', purpose: 'One exposed class' },
      { id: 'relation-edge', name: 'Relation edge', purpose: 'Link between dataclasses' },
      {
        id: 'structure-ai',
        name: 'AI menu',
        purpose: 'Generate data / Ask dataclass on selection',
      },
    ],
  },
  {
    id: 'method-executor',
    title: 'Method Executor',
    group: 'editors',
    purpose: 'Run exposed 4D / ORDA methods.',
    screenshot: '/screenshots/20-method-executor-get-first-car.png',
    guide: '/guide/method-executor',
    anatomy: 'method',
    parts: [
      {
        id: 'method-picker',
        name: 'Method picker',
        purpose: 'Datastore, Dataclass, Entity, or Entity selection scope',
      },
      { id: 'call-expression', name: 'Call expression', purpose: 'Readable ds.… method path' },
      { id: 'arguments', name: 'Arguments', purpose: 'Positional $1, $2, … values' },
      { id: 'execute', name: 'Execute', purpose: 'POST, or GET when allowed' },
      { id: 'method-favourites', name: 'Favourites', purpose: 'Saved method calls' },
      { id: 'method-history', name: 'History', purpose: 'Recent successful runs' },
      {
        id: 'result-panel',
        name: 'Result panel',
        purpose: 'Body, Headers, Plan; entity or selection preview; JSON',
      },
      { id: 'copy-as', name: 'Copy as', purpose: 'Runnable code in several languages' },
      { id: 'method-export', name: 'Export', purpose: 'Collection or OpenAPI for this call' },
    ],
  },
  {
    id: 'http-client',
    title: 'HTTP Client',
    group: 'editors',
    purpose: 'Build and send HTTP requests.',
    screenshot: '/screenshots/27-http-client.png',
    guide: '/guide/http-client',
    anatomy: 'http',
    parts: [
      {
        id: 'address-bar',
        name: 'Address bar',
        purpose: 'Method, Server, URL path, Send / Cancel',
      },
      {
        id: 'request-tabs',
        name: 'Request tabs',
        purpose: 'Params, Headers, Body, Settings',
        children: [
          { id: 'params', name: 'Params', purpose: 'Query string pairs' },
          { id: 'headers', name: 'Headers', purpose: 'Custom request headers' },
          { id: 'body', name: 'Body', purpose: 'None, form, urlencoded, raw, or binary / $files' },
          {
            id: 'http-settings',
            name: 'Settings',
            purpose: 'Cookies, timeout, TLS, query plan',
          },
        ],
      },
      { id: 'http-favourites', name: 'Favourites', purpose: 'Saved requests' },
      { id: 'http-history', name: 'History', purpose: 'Recent requests' },
      {
        id: 'response-panel',
        name: 'Response panel',
        purpose: 'Status, Preview / Raw / Plan, structured or binary body',
      },
    ],
  },
  {
    id: 'flows',
    title: 'Flows editor',
    group: 'editors',
    purpose: 'Visual data and request pipelines.',
    screenshot: '/screenshots/43-flows.png',
    guide: '/guide/flows',
    anatomy: 'flows',
    parts: [
      { id: 'empty-canvas', name: 'Empty canvas', purpose: 'Templates and new / import' },
      { id: 'library', name: 'Library', purpose: 'Saved flows for this database' },
      {
        id: 'canvas',
        name: 'Canvas',
        purpose: 'Start, End, blocks, and edges',
      },
      { id: 'palette', name: 'Palette', purpose: 'Add and outline blocks (Nodes)' },
      { id: 'inspector', name: 'Inspector', purpose: 'Configure the selected node or edge' },
      {
        id: 'run-toolbar',
        name: 'Run toolbar',
        purpose: 'Run, Pause, Resume, Stop, Step, breakpoints, follow step, Run on server',
      },
      { id: 'log', name: 'Log', purpose: 'Run output, console, and watches' },
      { id: 'flows-ai', name: 'Flows AI', purpose: 'Build and optimize graphs from a prompt' },
      {
        id: 'flows-dock',
        name: 'Flows dock',
        purpose: 'Library / Nodes / Inspector / Log / AI — not the Console dock',
      },
    ],
  },
  {
    id: 'settings',
    title: 'Settings',
    group: 'editors',
    purpose: 'Profiles and preferences hub.',
    screenshot: '/screenshots/09-settings-general.png',
    guide: '/guide/settings',
    anatomy: 'simple',
    parts: [
      { id: 'profiles', name: 'Profiles', purpose: 'Add, switch, import, and export profiles' },
      {
        id: 'dataclass-appearance',
        name: 'Dataclass Appearance',
        purpose: 'Icons and colors per dataclass',
      },
      {
        id: 'keyboard-shortcuts',
        name: 'Keyboard Shortcuts',
        purpose: 'Presets, chords, and Shortcut Radar',
      },
      { id: 'ai-setup', name: 'AI setup', purpose: 'LLM base URL, key, and model' },
      {
        id: 'assistant-tools',
        name: 'AI Assistant Tools',
        purpose: 'Enable or disable tool namespaces',
      },
      { id: 'widgets', name: 'Widgets', purpose: 'Built-in assistant widgets' },
      { id: 'appearance', name: 'Appearance', purpose: 'Theme and light / dark' },
      { id: 'code-editor', name: 'Code Editor', purpose: 'Monaco font, wrap, toolbar' },
      { id: 'default-views', name: 'Default Views', purpose: 'List, entity, sidebar, page size' },
      {
        id: 'misc',
        name: 'Misc',
        purpose: 'Console and flow log limits, disconnect confirm, relation key 0',
      },
    ],
  },
  {
    id: 'environments',
    title: 'Environments editor',
    group: 'editors',
    purpose: 'Reusable {{vars}} layers for templates.',
    screenshot: '/screenshots/40-environments-editor.png',
    guide: '/guide/environments',
    anatomy: 'simple',
    parts: [
      {
        id: 'env-scope-bar',
        name: 'Scope bar',
        purpose: 'Globals, Profile, or This database',
      },
      {
        id: 'variable-table',
        name: 'Variable table',
        purpose: 'Enabled, Variable, Initial, Current, Type',
      },
      { id: 'template-playground', name: 'Template playground', purpose: 'Test {{…}} resolution' },
      { id: 'pick-lists', name: 'Pick lists', purpose: 'Dataclass-backed $lists on This database' },
    ],
  },
  {
    id: 'lists',
    title: 'Lists editor',
    group: 'editors',
    purpose: 'Named $lists sources for templates.',
    screenshot: '/screenshots/44-lists-editor.png',
    anatomy: 'simple',
    parts: [
      { id: 'lists-scope-bar', name: 'Scope bar', purpose: 'Globals, Profile, or This database' },
      {
        id: 'list-table',
        name: 'List table',
        purpose: 'Hardcoded or dataclass-backed $lists.name',
      },
    ],
  },
  {
    id: 'files',
    title: 'Files editor',
    group: 'editors',
    purpose: 'Trusted folders for {{$files…}} uploads (desktop and mobile).',
    screenshot: '/screenshots/45-trusted-folders.png',
    guide: '/guide/trusted-folders',
    anatomy: 'simple',
    parts: [
      { id: 'folder-list', name: 'Folder list', purpose: 'Allowlisted aliases' },
      { id: 'explorer', name: 'Explorer', purpose: 'Browse files in a trusted folder' },
      { id: 'preview', name: 'Preview', purpose: 'File preview pane' },
      { id: 'add-folder', name: 'Add folder', purpose: 'Add a trusted folder' },
    ],
  },
  {
    id: 'rest-export',
    title: 'REST Export',
    group: 'editors',
    purpose: 'Build a Collection or OpenAPI toolkit from the catalog.',
    screenshot: '/screenshots/39-rest-export.png',
    guide: '/guide/rest-export',
    anatomy: 'simple',
    parts: [
      {
        id: 'selection-step',
        name: 'Selection',
        purpose: 'Dataclasses, singletons, dataclass mode',
      },
      { id: 'categories-step', name: 'Categories', purpose: 'Request groups to include' },
      { id: 'variables-step', name: 'Variables', purpose: 'Collection name, URL, login' },
      { id: 'preview-step', name: 'Preview', purpose: 'Folder tree, emojis, 4D docs, Export' },
    ],
  },
  {
    id: 'metadata-editor',
    title: 'Metadata editor',
    group: 'editors',
    purpose: 'Document the catalog for the Assistant.',
    screenshot: '/screenshots/18-assistant-metadata-editor.png',
    guide: '/guide/metadata-editor',
    anatomy: 'simple',
    parts: [
      { id: 'metadata-editor-tab', name: 'Editor', purpose: 'Visual descriptions' },
      { id: 'metadata-json-tab', name: 'JSON', purpose: 'Raw metadata document' },
      { id: 'generate-all', name: 'Generate all', purpose: 'AI descriptions for missing entries' },
      { id: 'missing-filter', name: 'Missing filter', purpose: 'Show undocumented items only' },
      { id: 'export-json', name: 'Export JSON', purpose: 'Download the metadata file' },
    ],
  },
  {
    id: 'schema-builder',
    title: 'Schema Builder',
    group: 'editors',
    purpose: 'Visual JSON Schema editor.',
    screenshot: '/screenshots/17-schema-builder.png',
    guide: '/guide/schema-builder',
    anatomy: 'simple',
    parts: [
      { id: 'schema-tree', name: 'Schema tree', purpose: 'Nested properties and types' },
      { id: 'schema-code', name: 'Code editor', purpose: 'JSON Schema source' },
      { id: 'copy-schema', name: 'Copy schema', purpose: 'Copy schema JSON' },
      { id: 'test-schema', name: 'Test schema', purpose: 'Validate sample JSON' },
    ],
  },
  {
    id: 'release-notes',
    title: 'Release notes',
    group: 'editors',
    purpose: 'Changelog for this version.',
    screenshot: '/screenshots/13-release-notes.png',
    guide: '/release-notes/',
    anatomy: 'simple',
    parts: [{ id: 'changelog', name: 'Changelog', purpose: 'Markdown release notes' }],
  },
  {
    id: 'console-dock',
    title: 'Console dock',
    group: 'dock',
    purpose: 'Shared bottom panel for Console and Terminal.',
    screenshot: '/screenshots/22-console-panel.png',
    guide: '/guide/console',
    anatomy: 'dock',
    parts: [
      { id: 'dock-header', name: 'Dock header', purpose: 'Console | Terminal tabs and resize' },
      {
        id: 'console',
        name: 'Console',
        purpose: 'Network log, app log, level filter, Open in HTTP Client, Copy as',
      },
      {
        id: 'terminal',
        name: 'Terminal',
        purpose: 'ORDA REPL / Code composer, output cells, snippets, history, Run',
        children: [
          { id: 'repl', name: 'REPL', purpose: 'One-liners; Enter runs' },
          { id: 'code-mode', name: 'Code', purpose: 'Named .js snippets; Shift+Enter runs' },
        ],
      },
    ],
  },
  {
    id: 'command-palette',
    title: 'Command palette',
    group: 'overlays',
    purpose: 'Commands, go-to, and tab switch overlay.',
    screenshot: '/screenshots/03-command-palette.png',
    guide: '/guide/command-palette',
    anatomy: 'simple',
    parts: [
      { id: 'command-list', name: 'Command list', purpose: 'Recent commands and categories' },
      { id: 'go-to-entity', name: 'Go to entity', purpose: 'Prefix : — jump by index' },
      { id: 'pick-dataclass', name: 'Pick dataclass', purpose: 'Prefix > — structure pick' },
      { id: 'open-dataclass', name: 'Open dataclass', purpose: 'Prefix / — open data' },
      { id: 'switch-tabs', name: 'Switch tabs', purpose: 'Prefix @ — tab grid' },
    ],
  },
  {
    id: 'assistant',
    title: 'Assistant',
    group: 'overlays',
    host: 'desktop',
    purpose: 'Natural-language chat with tools.',
    screenshot: '/screenshots/16-assistant-panel.png',
    guide: '/guide/assistant',
    anatomy: 'simple',
    parts: [
      { id: 'chat', name: 'Chat', purpose: 'Messages and tool traces' },
      { id: 'fullscreen', name: 'Fullscreen', purpose: 'Expand the panel' },
      { id: 'activity', name: 'Activity', purpose: 'Trace and copy' },
      { id: 'configure-llm', name: 'Configure LLM', purpose: 'Jump to AI setup' },
    ],
  },
  {
    id: 'shortcuts-sheet',
    title: 'Shortcuts sheet',
    group: 'overlays',
    purpose: 'Keyboard shortcut reference.',
    screenshot: '/screenshots/11-keyboard-shortcuts.png',
    guide: '/guide/keyboard-shortcuts',
    anatomy: 'simple',
    parts: [{ id: 'shortcut-list', name: 'Shortcut list', purpose: 'Grouped actions and keys' }],
  },
  {
    id: 'about',
    title: 'About',
    group: 'overlays',
    host: 'desktop',
    purpose: 'App about dialog.',
    anatomy: 'simple',
    parts: [{ id: 'about-body', name: 'About', purpose: 'Version and credits' }],
  },
  {
    id: 'catalog-sheet',
    title: 'Catalog sheet',
    group: 'overlays',
    host: 'mobile',
    purpose: 'Mobile overlay for the Dataclass list.',
    guide: '/guide/mobile',
    anatomy: 'simple',
    parts: [
      { id: 'mobile-catalog', name: 'Dataclass list', purpose: 'Same catalog as the Sidebar' },
    ],
  },
  {
    id: 'mobile-dock',
    title: 'Mobile dock',
    group: 'workspace',
    host: 'mobile',
    purpose: 'Status bar equivalent on phones.',
    guide: '/guide/mobile',
    anatomy: 'simple',
    parts: [
      { id: 'mobile-console', name: 'Console', purpose: 'Fullscreen Console dock' },
      { id: 'mobile-tools', name: 'Tools', purpose: 'Methods, HTTP, Flows, Export, Settings' },
    ],
  },
]

export function findPart(parts: UiPart[], id: string): UiPart | null {
  for (const part of parts) {
    if (part.id === id) return part
    if (part.children?.length) {
      const nested = findPart(part.children, id)
      if (nested) return nested
    }
  }
  return null
}

export function flattenParts(
  parts: UiPart[],
  prefix = ''
): { id: string; name: string; purpose: string; path: string }[] {
  const out: { id: string; name: string; purpose: string; path: string }[] = []
  for (const part of parts) {
    const path = prefix ? `${prefix} › ${part.name}` : part.name
    out.push({ id: part.id, name: part.name, purpose: part.purpose, path })
    if (part.children?.length) {
      out.push(...flattenParts(part.children, path))
    }
  }
  return out
}

export function countParts(parts: UiPart[]): number {
  return parts.reduce((n, p) => n + 1 + (p.children ? countParts(p.children) : 0), 0)
}

export const screenById = Object.fromEntries(uiScreens.map((s) => [s.id, s])) as Record<
  string,
  UiScreen
>
