---

name: 4d-project
description: Orient in a 4D Project-mode workspace and route work to the right contributed skills (catalog, roles, HTTP handlers, methods, forms, settings, Daylane).
---

# Orient in a 4D project

## When to use

- First look at an unfamiliar 4D project
- Choosing which file / skill to use

## Steps

1. Confirm Project mode: `Project/Sources/` (and usually `catalog.4DCatalog`).
2. List tables from the catalog before inventing ORDA types or permission targets.
3. Route by topic (skills contributed by other extensions when enabled):
   - Structure → `catalog`
   - Access control → `roles`
   - HTTP routes → `http-handlers`
   - `.4dm` code → `methods-classes` / `4d-language`
   - UI → `forms`
   - Preferences / menus / tips → `settings` / `sources-json`
   - Daylane boards → `4dnotes`
4. Prefer reading a neighboring file for style before writing new content.
5. After creating or editing `.4dm`, call **validate_4dm** (4D LSP) and fix reported errors.

## Do not

- Assume npm / `src/` layouts unless this workspace clearly mixes stacks.
- Invent catalog table names for permissions or forms.
- Use `$1`/`$0` or `C_TEXT` for new project methods — use `#DECLARE`.
