---

name: 4d-roles-json
description: Hard schema constraints for Project/Sources/roles.json.
---

# roles.json — hard constraints

File: `Project/Sources/roles.json` (ORDA roles / privileges / permissions).

## Required top-level shape

```json
{
  "forceLogin": false,
  "restrictedByDefault": false,
  "privileges": [],
  "roles": [],
  "permissions": { "allowed": [] }
}
```

`forceLogin` and `restrictedByDefault` are booleans. Preserve existing flags unless the user asks to change them.

## Privileges — objects only

`privileges` is an array of **objects**. Never write a string array.

```json
{
  "privilege": "canViewEmployee",
  "id": "optional-stable-id",
  "includes": []
}
```

- Required: `privilege` (string name).
- Optional: `id` (string), `includes` (string array of **other privilege names**).

## Roles — objects only

`roles` is an array of **objects**. Never write a string array. `role` is a **string**, never an array.

```json
{
  "role": "admin",
  "id": "optional-stable-id",
  "privileges": ["canViewEmployee", "canEditEmployee"]
}
```

- Required: `role` (string).
- Optional: `id`, `privileges` (string array of **privilege names**).

## Permissions

`permissions.allowed` is an array of objects:

```json
{
  "applyTo": "Employee",
  "type": "dataclass",
  "read": ["canViewEmployee"],
  "create": ["canEditEmployee"],
  "update": ["canEditEmployee"],
  "drop": ["canManageEmployee"],
  "execute": [],
  "promote": []
}
```

- Required: `applyTo`, `type`.
- Action fields (`read`, `create`, `update`, `drop`, `execute`, `promote`) are string arrays of **privilege names** (not role names unless a privilege shares that name).
- Supported `type` values: `dataclass`, `method`, `attribute`, `datastore`, `singleton`, `singletonMethod`, `dsMethod`, `dataclassMethod`, `entityMethod`, `entityselMethod`.
- Datastore-wide: `"applyTo": "ds", "type": "datastore"`.

## Forbidden anti-patterns

```json
{
  "privileges": ["can_view_employee"],
  "roles": ["admin", "guest"]
}
```

That shape is **invalid**. Always use privilege/role **objects**.

Also forbidden:

- Comments or markdown inside the JSON file
- `"role": ["admin"]` (must be a string)
- Replacing the whole file when a small edit was requested
- Permission action lists that reference names that do not exist in `privileges`

## Reference

- Schema: `ai/schemas/roles.schema.json`
- Valid example: `ai/examples/roles.example.json`
- For full edit playbooks, use the `roles` skill.
