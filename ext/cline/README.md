# Cline for 4D Code

Desktop user extension that embeds the [Cline](https://cline.bot/) SDK via a local sidecar.

## Develop (unpacked)

```bash
cd ext/cline
bun install
bun run build
```

In 4D Code: **Extensions → Load unpacked folder…** → select `ext/cline`.

Rebuild after source changes; the host watches `dist/`.

## 4D AI pack

Cline aggregates **AI packs from every enabled extension** (`contributes.ai` + embedded builtins).

- This extension: [`ai/`](./ai/) — agent persona + project orientation
- Domain packs: `ext/core/ai` (roles, HTTPHandlers), `ext/structure/ai` (catalog), `ext/method/ai` (`.4dm`/forms), `ext/4d-lsp/ai` (language), `ext/project-settings/ai`, `ext/daylane/ai` (`.4dnotes`)

Edit markdown under the owning extension’s `ai/` folder. See [`ai/README.md`](./ai/README.md). Markdown-only changes apply on the next sidecar start; rebuild (`bun run build`) when changing TypeScript under `sidecar/` or `src/`.

## Pack

```bash
bun run pack
```

Install the `.4de` from Extension Manager. The install review dialog lists the bundled sidecar and optional API key setup. The `ai/` pack is extracted with the extension so the sidecar can read it from disk.

## Modes

Act / Plan / Yolo / Zen — Cline `AgentMode` values only.

## Notes

- Desktop only (sidecar + PTY).
- Shell tool output can be mirrored into the integrated terminal.
- Git **Generate** uses the contributed SCM commit-message provider.
