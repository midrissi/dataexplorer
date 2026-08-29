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
    "readme": "# …",
    "files": { "CHANGELOG.md": "…" },
    "contributes": { }
  }
}
```

The IDE installs **only** gzip `.4dext` files (not plain JSON).

## Authoring layout

```
my-ext/
  4dext.json          # preferred (or extension.json / package.json)
  README.md           # inlined as readme
  CHANGELOG.md        # inlined into files
```

Example `4dext.json`:

```json
{
  "id": "user.my-ext",
  "displayName": "My Ext",
  "version": "0.1.0",
  "publisher": "Local",
  "description": "…",
  "icon": "sticky-note",
  "contributes": {
    "commands": [{ "id": "user.my-ext.hello", "title": "Hello" }]
  },
  "4dext": {
    "readme": "README.md",
    "files": ["CHANGELOG.md"]
  }
}
```

## CLI

```bash
# Pack (from any ext/* package)
bun run pack
# → 4d-ide-<ext>_<version>.4dext in the package directory (default)

# Or via CLI
bun packages/ide-extension-pack/src/cli.ts pack ./ext/sample-notes

# Custom output
4dext pack . -o dist/my-ext.4dext

# Inspect
bun packages/ide-extension-pack/src/cli.ts inspect ./ext/sample-notes/4d-ide-sample-notes_0.1.0.4dext
```

Default `-o` is `{{name}}_{{version}}.4dext` (Mustache). Override with `-o`; tags: `{{name}}`, `{{version}}`, `{{id}}`, `{{displayName}}`.

Install in the IDE: **Extensions** → **Install from file** → choose the `.4dext`.

Sample authoring folder: [`ext/sample-notes`](../../ext/sample-notes). Built-in `ext/*` packages pack from their `src/manifest` `contributes` export.

## Library

```ts
import {
  encodeExtensionPackage,
  decodeExtensionPackage,
} from '@4d/ide-extension-pack'
/** Bun/CLI only — do not import from the Vite app bundle. */
import { packExtensionDir } from '@4d/ide-extension-pack/pack-dir'

const bytes = await encodeExtensionPackage(manifest)
const result = await decodeExtensionPackage(bytes)
```
