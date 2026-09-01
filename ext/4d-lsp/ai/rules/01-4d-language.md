---
name: 4d-language
description: Hard constraints for 4D method language (.4dm) used with the 4D LSP.
---

# 4D language (.4dm) — hard constraints

- Syntax is **4D method language**, not JavaScript or TypeScript.
- Prefer patterns and naming already used in neighboring `.4dm` files in the same project.
- Class file name under `Classes/` must match the class name.
- Use `#DECLARE` / typed parameters when the local project already does.
- Do not invent commands; prefer symbols the LSP / project already uses.
- Keep `exposed` / `shared` modifiers consistent with ORDA and HTTP handler conventions in the project.

## Anti-patterns

- Emitting JS/TS into `.4dm`
- Silent renames of public `exposed` APIs
- Ignoring LSP diagnostics the user asked to fix
