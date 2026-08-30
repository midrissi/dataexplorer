# `@4d/ide-extension-pack`

Build and compress 4D Code extensions into installable **`.4de`** files (gzip JSON), for web and desktop.

## Scaffold a new extension

```bash
4dext init              # interactive prompts
4dext init ./ext/hello  # choose folder up front
4dext init hello --yes  # non-interactive defaults
```

The wizard checks Bun / target directory / TTY (or `--yes`), then writes a React + TypeScript scaffold (`manifest`, `activate`, optional sidebar / editor / settings, messages, `pack` scripts).

## Format

A `.4de` file is a **gzip** stream whose payload is:

```json
{
  "format": "4de",
  "version": 1,
  "packedAt": 1710000000000,
  "extension": {
    "id": "user.my-ext",
    "displayName": "My Ext",
    "version": "0.1.0",
    "publisher": "Local",
    "icon": "sticky-note",
    "main": "dist/extension.js",
    "readme": "# …",
    "files": { "CHANGELOG.md": "…", "dist/extension.js": "…" },
    "contributes": { }
  }
}
```

4D Code installs **only** gzip `.4de` files (not plain JSON). When `main` is set, the host evaluates that CommonJS bundle and calls `activate`.

## Authoring a React extension

```
my-ext/
  src/runtime.tsx      # export activate / deactivate
  src/manifest.ts      # or 4dext.json with contributes
  README.md
  README.fr.md         # optional localized README (also de, es, it, nl)
  CHANGELOG.md
```

```bash
4dext pack .           # bundles runtime → dist/extension.js, then packs .4de
4dext build .          # bundle only
4dext pack . --no-build
4dext init             # scaffold a new extension (interactive)
```

Peers are **external** (provided by 4D Code): `react`, `@4d/ide-extension-api`, `@4d/ide-host`, `@4d/ui`, `lucide-react`.

Override the entry with `"4dext": { "entry": "src/activate.tsx" }` in `package.json` / `4dext.json`.

## Metadata-only packages

Omit `src/runtime.tsx` and pack contributes/README only (no `main`).

## CLI

```bash
bun run --filter @4d/ide-daylane pack
# or
bun packages/ide-extension-pack/src/cli.ts pack ./ext/daylane
```

Default `-o` is `{{name}}_{{version}}.4de` (Mustache).

Install: **Extensions** → **Install from file**.

## Library

```ts
import {
  encodeExtensionPackage,
  decodeExtensionPackage,
} from '@4d/ide-extension-pack'
/** Bun/CLI only — do not import from the Vite app bundle. */
import { packExtensionDir } from '@4d/ide-extension-pack/pack-dir'
import { buildExtensionRuntime } from '@4d/ide-extension-pack/build-runtime'
```
