---
name: methods-classes
description: Write or edit 4D .4dm classes, project methods, database methods, and triggers under Project/Sources. Use for ORDA DataClass/Entity code, shared HTTP handlers, and hooks.
---

# Edit 4D methods and classes (.4dm)

## When to use

- New or updated class / project method
- ORDA DataClass / Entity / Selection / DataStore code
- Shared singleton HTTP handler methods
- DatabaseMethods or Triggers

## Locations

- `Classes/<ClassName>.4dm` — file name = class name
- `Methods/<Name>.4dm`
- `DatabaseMethods/<hook>.4dm` (fixed hook names)
- `Triggers/table_<catalogTableId>.4dm`

## Patterns to mirror

**DataClass**

```4d
Class extends DataClass

exposed Function someApi()->$result : Object
  // …
```

**Entity**

```4d
Class extends Entity

Function _helper()
  // …
```

**HTTP / shared handler**

```4d
shared singleton Class constructor()

shared Function import()
  // …
```

**Trigger** (typical shape — match local project)

```4d
#DECLARE()->$error : Integer
// handle Trigger event
```

## Procedure

1. Read a neighboring `.4dm` for style (ORDA vs classic, `exposed`, naming).
2. Confirm catalog table names before adding ORDA classes.
3. For HTTP: keep class shared/singleton and update `HTTPHandlers.json` if exposing a new route.
4. Prefer minimal edits; do not convert whole modules to a new style unasked.

## Anti-patterns

- JavaScript/TypeScript in `.4dm`
- Wrong folder (`Methods` vs `Classes`)
- Class file name ≠ class name
- Inventing DatabaseMethods filenames
- Breaking REST `exposed` APIs without request

## Follow-ups

- Structure changes → `catalog`
- Routes → `http-handlers`
- Form object methods → `forms`
