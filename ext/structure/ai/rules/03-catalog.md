---

name: 4d-catalog
description: Hard constraints for Project/Sources/catalog.4DCatalog (XML structure).
---

# catalog.4DCatalog — hard constraints

File: `Project/Sources/catalog.4DCatalog` (XML). Root element is `<base>` with `<schema>` and `<table>` / `<relation>` children.

## Preserve identity

- Keep existing `uuid` and numeric `id` values on tables and fields unless the user explicitly asks to regenerate structure.
- Soft-deleted tables may appear as `(Name)` with trash markers — do not “clean” them unless asked.
- Relations reference fields by name/uuid — update or remove relations when endpoints change; do not leave dangling related_field refs.

## Field types (numeric `type` attribute)

| Code | Meaning                                 |
| ---- | --------------------------------------- |
| 1    | Boolean                                 |
| 3    | Integer                                 |
| 4    | Longint                                 |
| 5    | Long64                                  |
| 6    | Real                                    |
| 8    | Date                                    |
| 9    | Time                                    |
| 10   | Alpha / Text (`limiting_length` common) |
| 12   | Picture                                 |
| 18   | Blob                                    |
| 21   | Object                                  |

## Anti-patterns

- Inventing table names that do not match intended ORDA dataclasses
- Stripping `uuid` attributes
- Rewriting the whole catalog when a single table/field change was requested
- Emitting JSON instead of the XML catalog format
- Using dataclass names in `roles.json` that are not tables in this catalog

## Reference

Use the `catalog` skill for add/rename/relation workflows.
