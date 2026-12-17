---

name: 4dnotes
description: Hard constraints for Daylane .4dnotes board JSON documents.
---

# .4dnotes — hard constraints

Daylane boards are JSON files with extension `.4dnotes`.

## Document shape

```json
{
  "version": 1,
  "lists": [],
  "notes": []
}
```

### lists[]

```json
{
  "id": "today",
  "label": "Today",
  "hint": "Focus list",
  "accent": "sky",
  "collapsed": false,
  "countsAsDone": false
}
```

- `accent`: `muted` | `sky` | `amber` | `emerald` | `rose` | `violet`
- `countsAsDone`: when true, notes in this list count toward done progress

### notes[]

```json
{
  "id": "note-id",
  "title": "Title",
  "body": "Markdown-ish body",
  "color": "amber",
  "column": "today",
  "done": false,
  "pinned": false,
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

- `color`: `amber` | `sky` | `emerald` | `rose` | `violet`
- `column` must match a `lists[].id`
- `done` is legacy; keep in sync with list `countsAsDone` membership when editing

## Anti-patterns

- Inventing a different top-level schema
- Notes whose `column` is not in `lists`
- Invalid JSON (comments, trailing commas)
- Renaming `.4dnotes` to unrelated extensions

## Validation

Before finishing an edit, ensure the full file is **valid JSON** matching `schemas/4dnotes.schema.json` in this pack. The IDE rejects agent writes that fail Daylane parsing (e.g. `"Invalid JSON"`).
