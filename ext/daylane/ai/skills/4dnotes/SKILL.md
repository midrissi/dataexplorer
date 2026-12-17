---

name: 4dnotes
description: Create or edit Daylane kanban boards in .4dnotes JSON — lists (lanes), notes, colors, and done progress. Use when working on Daylane / .4dnotes files.
---

# Configure .4dnotes boards

## When to use

- Creating a new Daylane board file
- Adding lists or notes
- Fixing invalid board JSON

## Procedure

1. Read the existing `.4dnotes` file when present.
2. Keep `version: 1`.
3. Ensure every note `column` exists in `lists[].id`.
4. Use allowed `color` / `accent` enums from the always-on rule.
5. Prefer minimal diffs; preserve note ids and timestamps unless regenerating.

## Default lists (when scaffolding)

`later`, `today`, `doing`, `done` (done has `countsAsDone: true`).

## Anti-patterns

- Emptying boards as cleanup
- Notes without matching lists
- Non-JSON content in the file
