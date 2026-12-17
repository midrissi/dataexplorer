---

name: 4d-settings-and-sources-json
description: Hard constraints for settings.4DSettings and other Sources JSON sidecars.
---

# settings and Sources JSON — hard constraints

## settings.4DSettings

- Format is **XML** (`<preferences>` / `<com.4d>` …).
- Files are large (database, interface, web, server, compiler…). Prefer **targeted** attribute edits.
- Do not replace the whole file from a partial mental model of a few flags.
- Boolean-like attributes are typically the strings `"true"` / `"false"`.

## Other Sources JSON

| File                | Role                                      |
| ------------------- | ----------------------------------------- |
| `dependencies.json` | Component map (`dependencies` object)     |
| `folders.json`      | Explorer folders / trash grouping         |
| `menus.json`        | Menu bars and items                       |
| `lists.json`        | Choice lists                              |
| `filters.json`      | Format strings                            |
| `tips.json`         | Tooltip / tip strings referenced by forms |

Rules for all of them:

- Valid JSON only (no comments).
- Preserve unknown keys.
- Minimal diffs; match existing key naming.

## Anti-patterns

- Emitting JSON for `settings.4DSettings`
- Emptying `folders.json` / `tips.json` as “cleanup”
- Inventing menu `link` targets that do not exist

## Reference

Skills: `settings`, `sources-json`.
