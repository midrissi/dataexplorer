---

name: 4d-language
description: Write and fix 4D method language (.4dm) with LSP-aware conventions — declarations, ORDA usage, shared/exposed modifiers. Use when editing 4D code or resolving language issues.
---

# 4D method language

## When to use

- Authoring or refactoring `.4dm` code
- Fixing syntax / type issues the 4D language server reports
- Choosing ORDA vs classic patterns

## Guidance

1. Read a nearby `.4dm` file for style before writing new code.
2. Prefer project-local helpers and existing class APIs over inventing globals.
3. For ORDA: `Class extends DataClass` / `Entity` / `EntitySelection` / `DataStoreImplementation` as appropriate.
4. For HTTP handlers: shared/singleton classes with methods referenced from `HTTPHandlers.json`.
5. Trust catalog table/attribute names from `catalog.4DCatalog` — do not invent fields.
6. After creating or editing `.4dm`, call the **validate_4dm** tool and fix every error it reports.

## Syntax (required)

**Project methods** — declare parameters and the return value with `#DECLARE`. Do not use `$1` / `$0` or compiler `C_TEXT` / `C_LONGINT` / `C_REAL` directives.

```4d
#DECLARE($city : Text)->$markdown : Text

var $url; $resp : Text
var $status : Integer

$markdown:=""
```

**Class functions** — typed function signatures, not `#DECLARE` / `$1`:

```4d
Function weatherForCity($city : Text)->$markdown : Text
```

**`var`** — **one variable per statement**. Never list multiple names.

```4d
var $idxR : Real
var $idx : Integer
var $name : Text
```

```4d
// INVALID
var $idxR : Real; $idx : Integer
var $name; $country : Text
```

**Strings are single-line.** A quoted literal cannot span lines. Do not continue a string with `+` on the next line. Concatenate with a new assignment (or keep the whole expression on one line).

```4d
$url:="https://api.example.com/forecast?latitude="+String:C10($lat)
$url:=$url+"&timezone=auto"
```

```4d
// INVALID — multiline string / line-broken concatenation
$url:="https://api.example.com/forecast?latitude="+String:C10($lat)
+"&timezone=auto"
```

Comments are `//` to end of line only. Never leave an unclosed `"` — the rest of the file (including later `//` comments) is still inside the string.

## Anti-patterns

- JavaScript/TypeScript syntax (template literals, `const`, `=>`, backticks)
- Ignoring existing naming (`cs.`, `ds.`, local `$` vars)
- Broad rewrites when a small fix was requested
- `C_TEXT:C284($1; $0)` (or other `C_*`) for new method parameters
- Skipping **validate_4dm** after writing `.4dm`
