---
name: 4d-language
description: Write and fix 4D method language (.4dm) with LSP-aware conventions — declarations, ORDA usage, shared/exposed modifiers. Use when editing 4D code or resolving language issues.
---

# 4D method language

## When to use

- Authoring or refactoring `.4dm` code
- Fixing syntax / type issues the 4D language server reports
- Choosing ORDA vs classic patterns

## Guidance

1. Read a nearby `.4dm` file for style before writing new code.
2. Prefer project-local helpers and existing class APIs over inventing globals.
3. For ORDA: `Class extends DataClass` / `Entity` / `EntitySelection` / `DataStoreImplementation` as appropriate.
4. For HTTP handlers: shared/singleton classes with methods referenced from `HTTPHandlers.json`.
5. Trust catalog table/attribute names from `catalog.4DCatalog` — do not invent fields.

## Anti-patterns

- JavaScript/TypeScript syntax
- Ignoring existing naming (`cs.`, `ds.`, local `$` vars)
- Broad rewrites when a small fix was requested
