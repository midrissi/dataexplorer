# 4D AI pack for Cline

Cline owns the **agent persona** and light project orientation. Domain packs (roles, catalog, HTTP handlers, `.4dm`, forms, settings, Daylane, …) are contributed by **other extensions** via `contributes.ai`.

## This extension’s pack

```
ai/
  instructions/system.md   # Cline persona (system prompt base)
  rules/01-project-layout.md
  skills/4d-project/SKILL.md
```

## How multi-extension packs work

1. Each extension declares `contributes.ai.packs` (path relative to its install root).
2. Builtins also call `ctx.ai.contributePack` from `activate` (Vite embeds `ai/**`) so packs work without an install folder.
3. Cline calls `ctx.ai.resolvePackRootsForSidecar()`, materializes embedded packs under `~/.4d-code/ai-packs/`, and passes every root to the sidecar.
4. The sidecar merges all `rules/` and `skills/` directories and concatenates `instructions/*.md` for the system prompt.

## Editing

| Own                            | Edit under                                      |
| ------------------------------ | ----------------------------------------------- |
| Agent persona / layout         | `ext/cline/ai/`                                 |
| roles.json / HTTPHandlers.json | `ext/core/ai/`                                  |
| catalog.4DCatalog              | `ext/structure/ai/`                             |
| .4dm language                  | `ext/4d-lsp/ai/` (+ method pack for ORDA/forms) |
| Forms / classes playbooks      | `ext/method/ai/`                                |
| settings + Sources JSON        | `ext/project-settings/ai/`                      |
| .4dnotes                       | `ext/daylane/ai/`                               |

Markdown-only edits: restart chat / reload extension. Sidecar TypeScript changes: `bun run build` in `ext/cline`.
