# `@4d/ide-extension-pack`

Build and compress IDE extensions into installable **`.4dext`** files (gzip JSON), for web and desktop.

## Format

A `.4dext` file is a **gzip** stream whose payload is:

```json
{
  "format": "4dext",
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

The IDE installs **only** gzip `.4dext` files (not plain JSON). When `main` is set, the host evaluates that CommonJS bundle and calls `activate`.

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
4dext pack .           # bundles runtime → dist/extension.js, then packs .4dext
4dext build .          # bundle only
4dext pack . --no-build
```

Peers are **external** (provided by the IDE): `react`, `@4d/ide-extension-api`, `@4d/ide-host`, `@4d/ui`, `lucide-react`.

Override the entry with `"4dext": { "entry": "src/activate.tsx" }` in `package.json` / `4dext.json`.

## Metadata-only packages

Omit `src/runtime.tsx` and pack contributes/README only (no `main`).

## CLI

```bash
bun run --filter @4d/ide-sample-notes pack
# or
bun packages/ide-extension-pack/src/cli.ts pack ./ext/sample-notes
```

Default `-o` is `{{name}}_{{version}}.4dext` (Mustache).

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
