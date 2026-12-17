---

name: http-handlers
description: Configure HTTP routes in Project/Sources/HTTPHandlers.json — map URL patterns to shared/singleton class methods. Use when adding or changing API endpoints.
---

# Configure HTTPHandlers.json

JSON **array** of route objects. Docs: https://developer.4d.com/docs/WebServer/http-request-handler

## When to use

- Adding or changing HTTP endpoints
- Mapping verbs to class methods
- Reviewing route conflicts

## Procedure

### 1. Examine existing handlers

Note pattern style (`pattern` vs `regexPattern`), verb usage, and handler class names.

### 2. Ensure the handler class exists

HTTP handlers need a **shared / singleton** class under `Classes/` with the target method. Create or update the `.4dm` file when adding a route (see `methods-classes`).

### 3. Add the route

Literal pattern:

```json
{
  "id": "users-list",
  "class": "APIUsersHandler",
  "method": "listUsers",
  "pattern": "/api/users",
  "verbs": "GET"
}
```

Regex:

```json
{
  "class": "ImportHttpShared",
  "method": "import",
  "regexPattern": "/import/[^/]+$",
  "verbs": "POST"
}
```

### 4. Rules

- `verbs` is a comma-separated **string**, not an array.
- Verbs: `GET`, `POST`, `PUT`, `DELETE`.
- Stay consistent with the project’s pattern style.
- Avoid duplicate pattern+verb pairs.

## Anti-patterns

- `"verbs": ["GET"]`
- Routes pointing at missing classes/methods
- Mixing pattern styles without reason
- Reordering the whole file casually (clients may not care, but diffs get noisy)

## Reference

- Schema: `ai/schemas/http-handlers.schema.json`
- Example: `ai/examples/http-handlers.example.json`
