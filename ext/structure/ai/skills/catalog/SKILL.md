---

name: catalog
description: Edit 4D ORDA structure in Project/Sources/catalog.4DCatalog (tables, fields, relations, primary keys). Use when adding or changing dataclasses, attributes, or relations.
---

# Configure catalog.4DCatalog

XML structure file defining tables (dataclasses), fields, primary keys, and relations.

## When to use

- Adding / renaming tables or fields
- Changing field types or constraints
- Adding or fixing relations
- Aligning ORDA class names with structure

## Procedure

### 1. Read the catalog

Note existing `uuid` / `id` values, naming style, and relation patterns. Soft-deleted tables may use `(Name)` — leave them unless asked.

### 2. Edit carefully

- New tables/fields need unique `uuid` and unused numeric `id` values within the file.
- Set `type` using the field-type table in the always-on catalog rule.
- Keep `<primary_key>` in sync with the PK field.
- Relations: update `related_field` ends when renaming fields; remove relations when tables disappear.

### 3. Follow up in the project

- ORDA classes often live as `Classes/<Table>.4dm` and `Classes/<Table>Entity.4dm`.
- Roles `applyTo` and table forms under `TableForms/<tableId>/` depend on catalog names/ids.

### 4. Validate

- Well-formed XML with root `<base>`.
- No duplicate table names or field ids within a table.
- Explain structural impact (data, REST, forms).

## Anti-patterns

- Stripping UUIDs
- Full-file rewrite for a one-field change
- JSON instead of XML
- Field type codes that do not match 4D’s numeric map

## Field type quick reference

`1` Boolean · `3` Integer · `4` Long · `5` Long64 · `6` Real · `8` Date · `9` Time · `10` Alpha · `12` Picture · `18` Blob · `21` Object
