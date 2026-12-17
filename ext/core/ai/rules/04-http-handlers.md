---

name: 4d-http-handlers
description: Hard constraints for Project/Sources/HTTPHandlers.json.
---

# HTTPHandlers.json — hard constraints

File: `Project/Sources/HTTPHandlers.json` — a **JSON array** of handler objects.

## Handler object

```json
{
  "id": "optional-id",
  "class": "HandlerClassName",
  "method": "methodName",
  "pattern": "/api/resource/:id",
  "verbs": "GET,POST"
}
```

Or regex routing:

```json
{
  "class": "HandlerClassName",
  "method": "methodName",
  "regexPattern": "^/api/v\\d+/.*$",
  "verbs": "GET"
}
```

## Hard rules

- `verbs` is a **comma-separated string** (`"GET,POST"`), never a JSON array.
- Allowed verbs: `GET`, `POST`, `PUT`, `DELETE`.
- Prefer one style project-wide: either `pattern` **or** `regexPattern` (do not mix casually).
- Handler classes must be usable as HTTP handlers: typically `shared` / `singleton` with matching method names in `Classes/`.
- `class` and `method` must match real `.4dm` symbols — create or update the class when adding a route.

## Anti-patterns

- `"verbs": ["GET", "POST"]`
- Inventing routes without a handler class/method
- Duplicate pattern+verb entries
- Invalid JSON (comments, trailing commas)

## Reference

Schema: `ai/schemas/http-handlers.schema.json` — skill: `http-handlers`.
