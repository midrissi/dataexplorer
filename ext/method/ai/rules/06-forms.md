---

name: 4d-forms
description: Hard constraints for 4D project and table forms (form.4DForm + methods).
---

# Forms — hard constraints

## Locations

- Project forms: `Project/Sources/Forms/<FormName>/form.4DForm`
- Table forms: `Project/Sources/TableForms/<tableId>/<FormName>/form.4DForm`
- Form method: sibling `method.4dm`
- Object methods: `ObjectMethods/<ObjectName>.4dm`

`<tableId>` must match the catalog table numeric `id`.

## form.4DForm

- Format is **JSON** (not XML).
- Typical top-level keys: margins/markers, `events[]`, `method`, `pageFormat`, `pages`.
- `pages[0]` is often `null`; page 1+ hold `objects` maps.
- Object entries use `type`, geometry (`top`/`left`/`width`/`height`), optional `dataSource`, `method`, `events`, tooltips (`$ref` into `tips.json`).

## Hard rules

- Prefer copying structure from a neighboring form over inventing object types.
- Keep `method` / object `method` paths relative to the form folder.
- Preserve existing object names when doing small edits (object methods are keyed by name).
- Do not invent table form folders for tables that do not exist in the catalog.

## Anti-patterns

- XML form files in Project mode
- Broken `$ref` targets into missing `tips.json` keys
- Rewriting an entire multi-page form when one object change was requested

## Reference

Skill: `forms`. Example: `ai/examples/form.example.json`.
