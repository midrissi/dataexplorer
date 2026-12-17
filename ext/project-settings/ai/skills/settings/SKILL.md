---

name: settings
description: Edit Project/Sources/settings.4DSettings (XML preferences for database, web, server, compiler). Use for targeted preference changes — never wholesale rewrites from memory.
---

# Configure settings.4DSettings

XML preferences file. Often large; edit surgically.

## When to use

- Toggling web / REST / CORS / publish-at-startup style flags
- Adjusting a known preference the user named
- Reviewing current settings before changing them

## Procedure

1. Read the existing file (or the relevant XML section).
2. Change only the attributes/elements required.
3. Keep surrounding structure, comments (if any), and unrelated sections intact.
4. Use `"true"` / `"false"` string forms when matching existing boolean attributes.

## Anti-patterns

- Regenerating the entire settings file from a short checklist
- Emitting JSON
- Guessing nested element names — prefer copying from the live file
- Disabling security / network surfaces without an explicit ask

## Notes

4D Code’s settings UI may only surface a subset of flags. The on-disk XML can contain many more sections — preserve them.
