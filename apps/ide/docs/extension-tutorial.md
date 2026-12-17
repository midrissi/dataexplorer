# Extension development tutorial

This guide walks through authoring a **user extension** for 4D Code: declare contributions, implement `activate`, iterate with an unpacked folder, then ship a `.4de` package.

For API details, see [Extension API reference](./extension-api.md).

## Quick start — `4dext init`

Scaffold a new extension interactively (checks Bun, target folder, and TTY):

```bash
# from the monorepo root (writes under ext/ by convention)
bunx 4dext init ./ext/my-ext

# or non-interactive
bunx 4dext init ./ext/my-ext --yes --name "My Ext" --id user.my-ext
```

The wizard asks for id, display name, publisher, icon, environments, and whether to include a **sidebar**, **custom editor**, and **settings** section. It then writes `package.json`, `src/manifest.ts`, `src/runtime.tsx`, messages, and optional panes.

Next:

```bash
cd ext/my-ext
bun run build
# 4D Code → Extensions → Load unpacked folder… → ext/my-ext
```

See also [`@4d/ide-extension-pack` README](../../../packages/ide-extension-pack/README.md).

## Concepts

| Term              | Meaning                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Manifest**      | `ExtensionManifest` — id, display name, environments, `contributes`, optional `messages`                              |
| **Activate**      | `activate(ctx: ExtensionContext)` — register editors, views, commands, providers                                      |
| **Built-in**      | Linked into 4D Code via `apps/ide/src/lib/extension-loader.ts` (e.g. Explorer, Git)                                   |
| **User / packed** | Installed `.4de` or **Load unpacked folder…**; runtime is a CommonJS bundle evaluated by the host                     |
| **Peers**         | Modules the host injects into packed code: `react`, `@4d/ide-extension-api`, `@4d/ide-host`, `@4d/ui`, `lucide-react` |

Built-ins and user extensions share the same contract. Daylane (`ext/daylane`) is the canonical **user** extension; Explorer / Git are examples of **built-ins**.

## Prerequisites

- Monorepo tooling: **Bun**
- Desktop 4D Code for unpacked load and native FS (`bun run tauri:dev` from `apps/ide`)
- Familiarity with React + TypeScript

## Recommended folder layout

```
my-ext/
  package.json
  README.md                 # Extension Manager (English)
  README.es.md              # optional localized READMEs (fr, de, nl, it, …)
  CHANGELOG.md
  src/
    runtime.tsx             # pack entry — re-export activate / deactivate
    index.tsx               # activate / deactivate implementation
    manifest.ts             # export contributes: ExtensionManifest
    messages/
      en.ts
      es.ts                 # …
      index.ts              # defineExtensionMessages(...)
    my-editor-pane.tsx
    my-sidebar-view.tsx
  dist/                     # created by 4dext build / pack
    extension.js
    extension.manifest.json
```

### `package.json` (minimal)

```json
{
  "name": "@acme/my-ext",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "pack": "4dext pack .",
    "build": "4dext build ."
  },
  "dependencies": {
    "@4d/ide-extension-api": "workspace:*",
    "@4d/ide-host": "workspace:*",
    "@4d/ui": "workspace:*",
    "lucide-react": "1.24.0",
    "react": "19.2.7"
  },
  "devDependencies": {
    "@4d/ide-extension-pack": "workspace:*",
    "@types/react": "19.2.17",
    "typescript": "7.0.2"
  }
}
```

Override the runtime entry if needed:

```json
{
  "4dext": {
    "entry": "src/activate.tsx"
  }
}
```

## Step 1 — Manifest

Export a full `ExtensionManifest` as `contributes` (historical name; the object **is** the manifest).

```ts
// src/manifest.ts
import type { ExtensionManifest } from '@4d/ide-extension-api'
import { messages } from './messages'

export const contributes: ExtensionManifest = {
  id: 'user.my-ext', // stable; used for config keys and i18n
  displayName: 'meta.displayName', // message key or literal
  description: 'meta.description',
  version: '0.1.0',
  publisher: 'Local',
  environments: ['browser', 'desktop'], // required
  icon: 'sticky-note', // Lucide id
  messages,
  contributes: {
    languages: [{ id: 'json', extensions: ['.myext'], aliases: ['JSON'] }],
    editors: [
      {
        id: 'user.my-ext',
        label: 'meta.displayName',
        filenamePatterns: ['**/*.myext'],
        priority: 20,
        documentHistory: true, // host undo/redo for custom editors
      },
    ],
    views: {
      sidebar: [{ id: 'user.my-ext', title: 'sidebar.title', icon: 'sticky-note' }],
    },
    commands: [
      {
        id: 'user.my-ext.newFile',
        title: 'commands.newFile',
        category: 'commands.category',
      },
    ],
    keybindings: [{ command: 'user.my-ext.newFile', key: 'cmd+shift+m' }],
    menus: {
      'explorer/context': [
        {
          command: 'user.my-ext.newFile',
          when: 'explorerResourceIsFolder',
          group: '1_notes',
          order: 1,
        },
      ],
    },
    settings: [{ id: 'user.my-ext', title: 'meta.displayName', order: 90 }],
    configuration: {
      title: 'meta.displayName',
      properties: {
        defaultColor: {
          type: 'string',
          default: 'sky',
          enum: ['sky', 'emerald', 'rose'],
          enumLabels: [
            'config.defaultColor.sky',
            'config.defaultColor.emerald',
            'config.defaultColor.rose',
          ],
          description: 'config.defaultColor.description',
          order: 10,
        },
      },
    },
    statusBar: [{ id: 'user.my-ext', alignment: 'left', priority: 10 }],
  },
}
```

### Contribution tips

- Prefer **message keys** for titles/labels (`commands.newFile`) and put strings in `messages`.
- Configuration keys become `extensionId.propertyName` (e.g. `user.my-ext.defaultColor`).
- Titles resolve as: extension `config.<property>` → host `settings.field.<fullKey>` → humanized camelCase.
- Enum select labels may be message keys **or** host keys such as `output.verbosity.info`.
- `environments` must be explicit. Unsupported hosts never activate the extension. Effective environments are intersected with `extensionDependencies` (a browser+desktop extension that depends on a desktop-only package becomes desktop-only).

## Step 2 — Messages (i18n)

Supported locales: `en`, `fr`, `nl`, `de`, `es`, `it`.

```ts
// src/messages/en.ts
export const en: Record<string, string> = {
  'meta.displayName': 'My Ext',
  'meta.description': 'Does useful things.',
  'sidebar.title': 'My Ext',
  'commands.category': 'My Ext',
  'commands.newFile': 'New My Ext file…',
  'config.defaultColor.description': 'Default sticker color',
  'config.defaultColor.sky': 'Sky',
  'config.defaultColor.emerald': 'Emerald',
  'config.defaultColor.rose': 'Rose',
}

// src/messages/index.ts
import { defineExtensionMessages } from '@4d/ide-extension-api'
import { en } from './en'
import { es } from './es'

export const messages = defineExtensionMessages(en, { es /* fr, de, nl, it */ })
```

In React UI, use the host hook (works for built-ins and packed peers):

```ts
import { useExtensionTranslation } from '@4d/ide-host'

const t = useExtensionTranslation('user.my-ext')
return <span>{t('sidebar.title')}</span>
```

Inside `activate`, use `ctx.i18n.t('commands.newFile')` or `translateExtensionMessage('user.my-ext', key)`.

Optional: ship `README.es.md` (etc.). The packer / host pick `locale → en → readme`.

## Step 3 — Activate

```ts
// src/runtime.tsx — pack entry
export { activate, deactivate } from './index'
```

```tsx
// src/index.tsx
import { createUri, type ExtensionContext, toDisposable } from '@4d/ide-extension-api'
import { ConfigurationForm, configurationStore, useWorkbenchStore } from '@4d/ide-host'
import { MyEditorPane } from './my-editor-pane'
import { MySidebarView } from './my-sidebar-view'

export { contributes } from './manifest'

const EXT_ID = 'user.my-ext'

export async function activate(ctx: ExtensionContext): Promise<void> {
  // Settings UI for contributes.configuration
  ctx.settings.registerSection(EXT_ID, ({ extensionId }) => (
    <ConfigurationForm extensionId={extensionId} />
  ))

  ctx.window.registerEditorProvider(EXT_ID, MyEditorPane)
  ctx.window.registerViewProvider('sidebar', EXT_ID, MySidebarView)

  ctx.subscriptions.push(
    ctx.commands.registerCommand(`${EXT_ID}.newFile`, async () => {
      const project = ctx.project.getInfo()
      if (!project) {
        ctx.window.showErrorMessage(ctx.i18n.t('errors.noProject'))
        return
      }
      const path = `${project.projectDir}/Notes/Board.myext`
      await ctx.fs.mkdir(`${project.projectDir}/Notes`, { recursive: true })
      if (!(await ctx.fs.exists(path))) {
        await ctx.fs.writeTextFile(path, '{}\n')
      }
      await ctx.project.refresh()
      await ctx.window.openEditor(createUri(path), {
        editorId: EXT_ID,
        languageId: 'json',
      })
    })
  )

  // Always dispose listeners via subscriptions
  ctx.subscriptions.push(
    ctx.documents.onDidChange(() => {
      /* refresh status, etc. */
    })
  )
}

export function deactivate(): void {}
```

### Editor pane contract

```tsx
import type { EditorPaneProps } from '@4d/ide-extension-api'
import { useSyncedEditorViewState } from '@4d/ide-host'

export function MyEditorPane({
  document,
  onChange,
  onSave,
  viewState,
  onViewStateChange,
  history,
}: EditorPaneProps) {
  // When documentHistory: true, sync selection / UI state with host undo
  useSyncedEditorViewState(history, viewState, onViewStateChange)

  return (
    <textarea
      value={document.content}
      onChange={(e) => onChange(e.target.value, { coalesce: 'typing' })}
      onBlur={() => void onSave()}
    />
  )
}
```

### Sidebar / panel views

```tsx
import type { ViewPaneProps } from '@4d/ide-extension-api'

export function MySidebarView({ project }: ViewPaneProps) {
  if (!project) return <p>Open a project</p>
  return <p>{project.name}</p>
}
```

## Step 4 — Develop unpacked (fast loop)

Unpacked load requires the **desktop** 4D Code.

1. Build once so `dist/extension.js` exists:

   ```bash
   cd ext/daylane   # or your folder
   bunx 4dext build .
   # or: bun run pack
   ```

2. In 4D Code: **Extensions** → **Load unpacked folder…** → select the extension root (the folder that contains `package.json` / `src`).

3. Look for the **Dev** badge. The host watches `dist/` and reloads when you rebuild.

4. While coding:

   ```bash
   bunx 4dext build .
   ```

Do **not** need to reinstall a `.4de` on every change when using unpacked mode.

## Step 5 — Pack a `.4de`

```bash
cd my-ext
bun run pack
# → e.g. acme-my-ext_0.1.0.4de
```

What `4dext pack` does:

1. Bundles `src/runtime.tsx` → `dist/extension.js` (peers left external).
2. Loads the manifest from `src/manifest.ts` (or `4dext.json`).
3. Collects README / CHANGELOG / `dist/*` into `files`.
4. Writes a **gzip** envelope (`.4de`). Plain JSON is rejected by 4D Code.

Useful commands:

```bash
4dext pack .                         # build + pack
4dext pack . --no-build              # pack existing dist/
4dext pack . -o dist/{{id}}.4de    # Mustache: name, version, id, displayName
4dext build .                        # bundle only
4dext prepare .                      # build + write dist/extension.manifest.json (unpacked)
4dext inspect ./my-ext_0.1.0.4de   # print summary
```

From the monorepo root / 4D Code app:

```bash
bun run --filter @4d/ide-daylane pack
# or
bun packages/ide-extension-pack/src/cli.ts pack ./ext/daylane
```

### Install the package

1. **Extensions** → **Install from file…** → pick the `.4de`
2. **Reload** when the banner asks
3. Enable the extension if needed

Uninstall from the same Extensions UI (user packages only).

## Built-in vs user extensions

|                | Built-in                                | User (`.4de` / unpacked)                                                                                                                                                 |
| -------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Registration   | `loadBuiltInExtensions()` in `apps/ide` | Extension Manager install / load                                                                                                                                         |
| Entry          | Direct ESM import of `activate`         | Evaluate `main` CommonJS with host `require` map                                                                                                                         |
| `@4d/ide-host` | Full package                            | **Curated peer** (`configurationStore`, `ConfigurationForm`, `useWorkbenchStore`, `useExtensionTranslation`, `useSyncedEditorViewState`, `translateExtensionMessage`, …) |
| Hot reload     | Vite HMR for 4D Code sources            | Rebuild `dist/` (unpacked) or reinstall pack                                                                                                                             |

If a packed extension imports a host symbol that is **not** on the peer map, activation crashes (`undefined is not a function`). Prefer `@4d/ide-extension-api` for core services; only use documented peer exports from `@4d/ide-host`.

## Checklist before shipping

- [ ] Stable `id` (do not rename after users install)
- [ ] `environments` declared
- [ ] `messages.en` covers every contribution title / description key you use
- [ ] `activate` pushes disposables onto `ctx.subscriptions`
- [ ] Editors call `onChange` / `onSave`; custom history editors use `useSyncedEditorViewState`
- [ ] `4dext pack` succeeds; `4dext inspect` shows `main: dist/extension.js`
- [ ] Install + reload smoke test on desktop
- [ ] Optional: Spanish (and other) locale bags for UI strings

## Learn by reading

| Extension                                     | Why                                                                                  |
| --------------------------------------------- | ------------------------------------------------------------------------------------ |
| [`ext/daylane`](../../../ext/daylane)         | Full user extension: editor, sidebar, menus, settings, status bar, i18n, pack script |
| [`ext/explorer`](../../../ext/explorer)       | Built-in tree, context menus, configuration                                          |
| [`ext/git`](../../../ext/git)                 | SCM view, diff/merge editors, palette modes, process, output verbosity               |
| [`ext/preferences`](../../../ext/preferences) | Settings + Extensions manager surfaces                                               |

## Related packages

- [`packages/ide-extension-api`](../../../packages/ide-extension-api) — types + helpers
- [`packages/ide-extension-pack`](../../../packages/ide-extension-pack) — `4dext` CLI and format
- [`packages/ide-host`](../../../packages/ide-host) — workbench, configuration form, i18n peers
