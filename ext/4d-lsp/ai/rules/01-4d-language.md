---

name: 4d-language
description: Hard constraints for 4D method language (.4dm) used with the 4D LSP.
---

# 4D language (.4dm) — hard constraints

- Syntax is **4D method language**, not JavaScript or TypeScript.
- Prefer patterns and naming already used in neighboring `.4dm` files in the same project.
- Class file name under `Classes/` must match the class name.
- Project methods: declare args and return with `#DECLARE($arg : Text)->$result : Text`. Do **not** use `$1`/`$0` or `C_TEXT`/`C_LONGINT`/`C_REAL` compiler directives for new methods.
- Class methods: `Function name($arg : Text)->$result : Text` (not `#DECLARE`).
- `var` statements: **one variable per line** (`var $name : Text`). Never `var $a; $b : Text` or `var $a : Real; $b : Integer`.
- String literals cannot span lines. Do not break a concatenation with `+` at the start of the next line. Use `$s:=$s+"…"`.
- Do not invent commands; prefer symbols the LSP / project already uses.
- Keep `exposed` / `shared` modifiers consistent with ORDA and HTTP handler conventions in the project.
- After writing `.4dm`, call **validate_4dm** and fix reported errors.

## Anti-patterns

- Emitting JS/TS into `.4dm`
- Silent renames of public `exposed` APIs
- Ignoring LSP diagnostics the user asked to fix
- Multiline quoted strings or mixed-type `var …; …` declarations
