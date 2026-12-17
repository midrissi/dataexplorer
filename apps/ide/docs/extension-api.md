# Extension API reference

Most important types and services for IDE extension development. Source of truth: [`@4d/ide-extension-api`](../../../packages/ide-extension-api). Host helpers that packed extensions may import: curated peer from [`@4d/ide-host`](../../../packages/ide-host/src/services/user-extension-runtime.ts).

Companion: [Extension development tutorial](./extension-tutorial.md).

---

## Packages

| Package                  | Role                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| `@4d/ide-extension-api`  | Manifest types, `ExtensionContext`, URI helpers, disposables, message helpers                 |
| `@4d/ide-host`           | Workbench store, `ConfigurationForm`, translation hooks (built-in: full; packed: peer subset) |
| `@4d/ui`                 | Design-system components (`Button`, `Dialog`, `Select`, …)                                    |
| `react` / `lucide-react` | Provided as peers to packed bundles                                                           |

---

## Lifecycle

```ts
import type { ExtensionContext } from '@4d/ide-extension-api'

export async function activate(ctx: ExtensionContext): Promise<void> {
  /* … */
}
export function deactivate(): void {
  /* optional cleanup beyond subscriptions */
}
```

Push every registration / listener onto `ctx.subscriptions` so the host disposes them on deactivate/reload.

```ts
import { toDisposable, DisposableStore } from '@4d/ide-extension-api'

ctx.subscriptions.push(toDisposable(() => window.removeEventListener('focus', onFocus)))
```

---

## Manifest (`ExtensionManifest`)

| Field                         | Notes                                                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                          | Stable id (`user.my-ext`, `4d.git`). Prefix config keys.                                                                                         |
| `displayName` / `description` | Literal or message key                                                                                                                           |
| `version` / `publisher`       | Display only                                                                                                                                     |
| `environments`                | `'browser' \| 'desktop'` — required; unsupported hosts never activate. Effective environments are the intersection with `extensionDependencies`. |
| `icon`                        | Lucide id (`folder-tree`) or data URL (user packs)                                                                                               |
| `messages`                    | `ExtensionMessageCatalog`                                                                                                                        |
| `readme` / `readmeLocales`    | Extension Manager                                                                                                                                |
| `main`                        | Set by packer to `dist/extension.js` when a runtime exists                                                                                       |
| `extensionDependencies`       | Other extension ids that should activate first; also constrain effective host environments                                                       |
| `contributes`                 | See below                                                                                                                                        |

Export the manifest as `contributes` from the extension module (built-ins and `src/manifest.ts`).

### `contributes` summary

| Key                             | Purpose                                                                                                                      |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `editors`                       | Custom editor panes (`EditorContribution`)                                                                                   |
| `views.sidebar` / `views.panel` | Activity / bottom panel views                                                                                                |
| `commands`                      | Palette / menu command metadata                                                                                              |
| `keybindings`                   | `command` + `key` (+ optional `when`)                                                                                        |
| `menus['explorer/context']`     | Explorer context menu items                                                                                                  |
| `languages`                     | Language id + file extensions                                                                                                |
| `languageServers`               | LSP contribution metadata                                                                                                    |
| `configuration`                 | Settings schema (`properties`)                                                                                               |
| `settings`                      | Settings nav sections                                                                                                        |
| `statusBar`                     | Status bar slot alignment/priority                                                                                           |
| `paletteModes`                  | Command-palette submodes                                                                                                     |
| `fileIcons`                     | Explorer icon globs                                                                                                          |
| `debug`                         | Debug adapter type labels                                                                                                    |
| `terminal.profiles`             | Integrated terminal profiles (`+` menu)                                                                                      |
| `executables`                   | Native helpers relative to install root (`ctx.extensionPath` / `ctx.process`); optional `title` (message key) for install UI |
| `scm.commitMessage`             | Commit-message generators for the git panel                                                                                  |

`ctx.extensionPath` is the absolute install root (unpacked folder or extracted `.4de` cache).
`ctx.process.run` allows `git` and absolute paths under `extensionPath`. `ctx.process.spawn` starts long-running executables.
`ctx.scm.registerCommitMessageProvider` binds a `contributes.scm.commitMessage` id.
Configuration properties may set `setup: true` so the install review dialog can collect them.
Mark secrets with `secret: true` (password field with reveal) or name keys like `apiKey` / `password`.

Public command contracts used by user packs (do not import builtins): `4d.explorer.*`, `4d.git.*`, `4d.structure.open`, `4d.method.*`.

#### Terminal profiles

```ts
contributes: {
  terminal: {
    profiles: [{
      id: 'user.my-ext.shell',
      title: 'views.shell',       // message key or literal
      icon?: 'terminal',
      shell?: '/bin/zsh',         // omit = host default
      args?: ['-l'],
      cwd?: 'project' | 'sources', // @default 'project'
    }],
  },
}
```

Runtime control: `ctx.terminal` (create / sendText / show / dispose). Optional
`ctx.terminal.registerProfileProvider(id, provider)` for dynamic shell/cwd.

#### Editors

```ts
{
  id: 'user.my-ext',
  label: 'meta.displayName',
  languages?: string[],
  filenamePatterns?: string[],  // globs
  priority?: number,
  documentHistory?: boolean,    // host undo for custom editors (not Monaco text)
}
```

#### Menus (`explorer/context`)

`when` tokens (combinable with `&&`, negate with `!`):

- `explorerResourceIsFolder`
- `resourceExtname == .4dnotes`

#### Configuration property

```ts
{
  type: 'string' | 'number' | 'boolean' | 'array' | 'object',
  default?: unknown,
  description?: string,       // message key or literal
  enum?: unknown[],
  enumLabels?: string[],      // parallel to enum; message or host keys
  order?: number,
  editor?: 'text' | 'executable-path' | 'file-associations',
}
```

Stored keys: `{extensionId}.{propertyName}`.

---

## `ExtensionContext`

```ts
interface ExtensionContext {
  subscriptions: Disposable[]
  workspace: WorkspaceService
  window: WindowService
  commands: CommandsService
  documents: DocumentService
  project: ProjectService
  fs: FileSystemService
  process: ProcessService
  lsp: LspService
  debug: DebugService
  configuration: ConfigurationService
  settings: SettingsService
  output: OutputService
  terminal: TerminalService
  i18n: ExtensionI18nService
  env: ExtensionEnv
}
```

### `ctx.terminal` — integrated terminal (desktop PTY)

```ts
const term = await ctx.terminal.createTerminal({
  name: 'Build',
  profileId: 'user.my-ext.shell', // or shellPath / shellArgs / cwd
})
term.sendText('bun test')
term.show()
ctx.subscriptions.push(term)

ctx.terminal.registerProfileProvider('user.my-ext.shell', {
  async provide() {
    const project = ctx.project.getInfo()
    return project ? { cwd: project.rootPath, name: 'Project shell' } : undefined
  },
})
```

| Method                                     | Use                                             |
| ------------------------------------------ | ----------------------------------------------- |
| `createTerminal(options?)`                 | Spawn a session; opens the Terminal panel       |
| `getActiveTerminal()` / `getTerminals()`   | Lookup                                          |
| `onDidOpenTerminal` / `onDidCloseTerminal` | Lifecycle                                       |
| `registerProfileProvider(id, provider)`    | Dynamic spawn details for a contributed profile |

`Terminal`: `sendText`, `show`, `hide`, `dispose`. Desktop only — browser shell throws.

| Method                                                      | Use                                                 |
| ----------------------------------------------------------- | --------------------------------------------------- |
| `registerEditorProvider(id, Component)`                     | Bind React editor to contribution id                |
| `registerViewProvider('sidebar' \| 'panel', id, Component)` | Bind sidebar/panel view                             |
| `openEditor(uri, options?)`                                 | Open / focus a document                             |
| `reopenEditor(uri, options?)`                               | Switch editor/language for an open doc              |
| `showInformationMessage` / `showErrorMessage`               | Toasts / notices                                    |
| `setStatusBarItem(id, text, options?)`                      | Empty `text` clears; optional `command`, `severity` |
| `registerStatusBarItem(id, Component, options?)`            | Custom React status control                         |
| `showPanel(id)`                                             | Focus a panel view                                  |
| `registerFileDecorationProvider(provider)`                  | Explorer badges/colors                              |
| `registerPaletteMode(modeId, provider)`                     | Items for `contributes.paletteModes`                |

`OpenDocumentOptions`: `preview`, `selection`, `languageId`, `editorId`, `groupId`, `content` (virtual buffer).

### `ctx.commands`

```ts
ctx.commands.registerCommand(id, (...args) => {
  /* … */
})
await ctx.commands.executeCommand(id, ...args)
```

Command ids must match `contributes.commands` (and menus/keybindings).

### `ctx.documents`

| Method / event                                  | Use                           |
| ----------------------------------------------- | ----------------------------- |
| `get(uri)` / `getActiveDocument()`              | Current buffers               |
| `open(uri, options?)`                           | Ensure document exists        |
| `applyEdit(uri, newContent)`                    | Replace content (marks dirty) |
| `save` / `saveAll`                              | Persist                       |
| `setLanguageId`                                 | Change mode                   |
| `onDidChange`                                   | Content / dirty updates       |
| `markDeletedMatchingPath` / `closeMatchingPath` | Disk sync                     |

`EditorDocument`: `uri`, `languageId`, `content`, `isDirty`, `version`, `deletedFromDisk?`, `virtual?`.

### Editor / view React props

```ts
interface EditorPaneProps {
  document: EditorDocument
  onChange: (value: string, options?: { coalesce?: string }) => void
  onSave: () => void | Promise<void>
  viewState?: unknown
  onViewStateChange?: (state: unknown) => void
  history?: EditorHistory // when documentHistory: true
  groupId?: string // use with monacoModelUri for split panes
}

interface ViewPaneProps {
  project: ProjectInfo | null
}
```

### `ctx.project` / `ctx.workspace`

```ts
ctx.project.getInfo() // ProjectInfo | null
ctx.project.getTree()
await ctx.project.refresh()
ctx.project.resolveRelativePath(rel)

ctx.workspace.getProject()
ctx.workspace.onDidOpenProject / onDidCloseProject
await ctx.workspace.openProject(projectFilePath)
```

`ProjectInfo`: `rootPath`, `projectDir`, `projectFilePath`, `name`, `sourcesPath`.

### `ctx.fs`

```ts
await ctx.fs.readTextFile(path)
await ctx.fs.writeTextFile(path, text)
await ctx.fs.exists(path)
await ctx.fs.mkdir(path, { recursive: true })
await ctx.fs.remove(path, { recursive?: true })
await ctx.fs.rename(from, to)
await ctx.fs.copy(from, to)
ctx.fs.watch(path, (event) => { /* created | changed | deleted */ })
```

### `ctx.configuration` / `ctx.settings`

```ts
ctx.configuration.get<T>(key)
await ctx.configuration.update(key, value)
ctx.configuration.onDidChangeConfiguration((e) => { /* e.key, e.value */ })

ctx.settings.registerSection(sectionId, ({ extensionId }) => (
  <ConfigurationForm extensionId={extensionId} />
))
```

Packed/built-in code often also uses `configurationStore` from `@4d/ide-host` (same backing store).

### `ctx.i18n`

```ts
ctx.i18n.t('commands.newFile', { name: 'x' }) // {name} interpolation
ctx.i18n.register(extraCatalog) // Disposable
```

### `ctx.output`

```ts
const ch = ctx.output.createOutputChannel('My Ext')
ch.appendLine('hello', 'info', { detail: 1 })
ch.show()
```

Respect user verbosity settings when logging heavily (see Git / LSP `outputVerbosity`).

### `ctx.process` (desktop)

Allowlisted programs (e.g. `git`). Returns `{ stdout, stderr, exitCode }`.

### `ctx.env`

| Method                                          | Use                               |
| ----------------------------------------------- | --------------------------------- |
| `discoverTool4d()` / `validateTool4dPath(path)` | tool4d discovery                  |
| `getFileUrl(path)`                              | Tauri asset URL (null in browser) |
| `openExternalUrl(url)`                          | OS browser                        |
| `revealInFileManager(path)`                     | Finder / Explorer                 |

### `ctx.lsp`

Register language-server providers (`registerProvider`), start/stop native sessions, diagnostics, requests. See `LspLanguageProvider` / `LanguageServerContribution` in the API package. Used by `ext/4d-lsp`.

### `ctx.debug`

`start` / `stop` / `sendRequest` / `onEvent` for adapter sessions.

---

## URI helpers

```ts
import { createUri, uriToPath, uriEquals, monacoModelUri } from '@4d/ide-extension-api'

const uri = createUri('/abs/path/to/file.4dm')
uriToPath(uri)
monacoModelUri(filePath, groupId) // unique Monaco models per split group
```

---

## Messages helpers

```ts
import {
  defineExtensionMessages,
  defineExtensionReadme,
  EXTENSION_LOCALES,
  isExtensionLocale,
} from '@4d/ide-extension-api'

const messages = defineExtensionMessages(en, { fr, es, de, nl, it })
```

Locales: `en` | `fr` | `nl` | `de` | `es` | `it`.

---

## File decorations

```ts
ctx.window.registerFileDecorationProvider({
  provideFileDecoration(path) {
    return { badge: 'M', color: 'modified', tooltip: 'Modified' }
  },
})
```

---

## Palette modes

Declare in `contributes.paletteModes`, then:

```ts
ctx.window.registerPaletteMode('my.mode', {
  async provideItems(query) {
    return [{ id: 'a', label: 'Alpha', group: 'Local' }]
  },
  async accept(item) {
    /* … */
  },
})
```

Open via command `workbench.openPaletteMode` with the mode id (host-owned).

---

## Host peers (`@4d/ide-host`) for packed extensions

Safe imports from packed `dist/extension.js`:

| Export                                           | Purpose                                  |
| ------------------------------------------------ | ---------------------------------------- |
| `configurationStore`                             | `get` / `update` configuration           |
| `ConfigurationForm`                              | Auto UI from `contributes.configuration` |
| `useWorkbenchStore`                              | Tabs, sidebar, manifests (Zustand)       |
| `useExtensionTranslation(extensionId)`           | React `t(key)`                           |
| `translateExtensionMessage(id, key, params?)`    | Non-React translation                    |
| `useSyncedEditorViewState`                       | Sync view state with host undo           |
| `useDocumentHistory` / `useEditorViewStateField` | History helpers                          |
| `useNativeBridge` / `IdeNativeBridgeProvider`    | Desktop bridge (advanced)                |

Do **not** rely on other `@4d/ide-host` exports in packed code unless they are added to this peer map.

### Built-in-only convenience

Built-ins linked via Vite may import the full host (e.g. more workbench components). Prefer the API above so the same code can be packed later.

---

## UI (`@4d/ui`)

Prefer kit controls over raw HTML for settings and dialogs: `Button`, `Checkbox`, `Select`, `Dialog`, `Input`, `ClickToCopy`, etc. Packed extensions receive the full `@4d/ui` peer.

---

## Pack format (brief)

`.4de` = gzip JSON envelope:

```json
{
  "format": "4de",
  "version": 1,
  "packedAt": 1710000000000,
  "extension": { /* ExtensionManifest + files + main */ }
}
```

CLI: `4dext init | pack | build | prepare | inspect` — see [tutorial](./extension-tutorial.md#quick-start--4dext-init).

---

## Type import cheatsheet

```ts
import type {
  ExtensionContext,
  ExtensionManifest,
  EditorPaneProps,
  ViewPaneProps,
  EditorDocument,
  ProjectInfo,
  OpenDocumentOptions,
} from '@4d/ide-extension-api'

import { createUri, toDisposable, defineExtensionMessages } from '@4d/ide-extension-api'

import {
  ConfigurationForm,
  configurationStore,
  useExtensionTranslation,
  useSyncedEditorViewState,
  useWorkbenchStore,
  translateExtensionMessage,
} from '@4d/ide-host'
```
