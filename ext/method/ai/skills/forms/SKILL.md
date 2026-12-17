---

name: forms
description: Create or edit 4D project and table forms — form.4DForm JSON, form methods, and ObjectMethods. Use when changing UI layouts under Forms/ or TableForms/.
---

# Configure 4D forms

## When to use

- Adding or editing project / table forms
- Changing form objects, events, or object methods
- Wiring data sources or tips

## Locations

```
Forms/<FormName>/form.4DForm
Forms/<FormName>/method.4dm
Forms/<FormName>/ObjectMethods/<Object>.4dm

TableForms/<tableId>/<FormName>/form.4DForm
  (+ method.4dm, ObjectMethods/…)
```

`tableId` = catalog table `id`.

## form.4DForm essentials

- JSON document with `pages` array (`pages[0]` often `null`).
- Objects live under `pages[n].objects.<ObjectName>` with `type`, geometry, optional `dataSource`, `method`, `events`.
- Tooltips may use `{ "$ref": "/SOURCES/tips.json#/…" }` — keep tips.json in sync via `sources-json` when adding refs.
- Top-level `method` usually `"method.4dm"`.

## Procedure

1. Copy structure from a similar existing form in the project.
2. Keep object names stable when they already have ObjectMethods files.
3. For table forms, verify catalog table id and attribute names used in `dataSource`.
4. Prefer surgical JSON edits over regenerating large forms.

## Anti-patterns

- Inventing object `type` values not seen in the project
- Wrong `TableForms/<id>` for the catalog table
- Leaving broken tip `$ref`s
- XML form format in Project mode

## Reference

Minimal skeleton: `ai/examples/form.example.json`
