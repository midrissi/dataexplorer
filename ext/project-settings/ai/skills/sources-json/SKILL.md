---

name: sources-json
description: Edit 4D Sources sidecar JSON — dependencies.json, folders.json, menus.json, lists.json, filters.json, tips.json. Use when changing explorer folders, menus, lists, formats, or form tip strings.
---

# Configure Sources JSON sidecars

## When to use

- Component dependencies
- Explorer folder grouping / trash
- Menus, choice lists, format filters
- Tip / tooltip strings referenced by forms

## Files

| File                | Typical shape                   |
| ------------------- | ------------------------------- |
| `dependencies.json` | `{ "dependencies": { … } }`     |
| `folders.json`      | Folder tree / `trash` grouping  |
| `menus.json`        | `bars[]` with items / links     |
| `lists.json`        | Named lists + items             |
| `filters.json`      | Format string maps              |
| `tips.json`         | String map; form `$ref` targets |

## Procedure

1. Read the existing file — preserve unknown keys.
2. Apply a minimal JSON diff.
3. If forms reference new tip ids, update `tips.json` and the form `$ref` together (`forms` skill).
4. Ensure valid JSON (no comments, no trailing commas).

## Anti-patterns

- Emptying files as cleanup
- Breaking form `$ref` targets
- Inventing menu links to missing methods/forms
- Changing `dependencies.json` versions without being asked
