---

name: roles
description: Configure security roles and privileges in 4D projects by editing Project/Sources/roles.json. Use when defining roles, privileges, permissions, or generating sample access control.
---

# Configure 4D roles and privileges

Edit `Project/Sources/roles.json` only with the **object** shapes below. Plain string arrays for `privileges` or `roles` are invalid.

## When to use

- Adding or generating roles / privileges
- Changing access control for dataclasses or methods
- Reviewing or fixing an invalid `roles.json`

## Procedure

### 1. Read current state

Open the existing `roles.json` (and catalog if permissions target dataclasses). Note existing privilege names, role names, and permission patterns.

### 2. Plan

- Decide privilege names first (these are what permissions reference).
- Map roles → privilege lists.
- Map resources (`applyTo` + `type`) → action arrays of privilege names.
- Prefer minimal diffs unless the user asked for a full rewrite or random sample.

### 3. Write using these patterns

**Privilege**

```json
{
  "privilege": "canViewEmployee",
  "id": "priv-canViewEmployee",
  "includes": []
}
```

**Role** (`role` is a string)

```json
{
  "role": "admin",
  "id": "role-admin",
  "privileges": ["canViewEmployee", "canEditEmployee"]
}
```

**Permission**

```json
{
  "applyTo": "Employee",
  "type": "dataclass",
  "read": ["canViewEmployee"],
  "create": ["canEditEmployee"],
  "update": ["canEditEmployee"],
  "drop": ["canManageEmployee"]
}
```

Supported `type` values: `dataclass`, `method`, `attribute`, `datastore`, `singleton`, `singletonMethod`, `dsMethod`, `dataclassMethod`, `entityMethod`, `entityselMethod`.

### 4. Generating “random” or sample roles

When the user asks for random / sample roles:

1. Invent a coherent privilege graph (objects with `privilege` + optional `includes`).
2. Invent roles as objects that list those privilege names.
3. Add `permissions.allowed` entries whose action arrays only use privilege names from step 1.
4. Keep `forceLogin` / `restrictedByDefault` as booleans (reuse existing values when editing).
5. Ensure the file is valid JSON and matches `ai/schemas/roles.schema.json`.

### 5. Validate

- JSON parses with no comments.
- Every name in permission action arrays exists in `privileges[].privilege`.
- Every name in `roles[].privileges` exists in `privileges[].privilege`.
- Never emit `"privileges": ["a","b"]` or `"roles": ["admin"]` at the top level.

## Anti-patterns

- Top-level string arrays for privileges or roles
- `"role": ["admin"]` instead of `"role": "admin"`
- Permission lists that use role names when those names are not privileges
- Replacing unrelated roles when only one change was requested
- Markdown or commentary inside the `.json` file

## References

- Schema: `ai/schemas/roles.schema.json`
- Example: `ai/examples/roles.example.json`
