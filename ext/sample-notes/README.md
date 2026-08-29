# Daylane

Interactive **showcase** user extension for the 4D IDE — a daily kanban board for sticky tasks. Pack it, then install the `.4dext` from **Extensions → Install from file**.

## Lanes

| Lane | Purpose |
| --- | --- |
| **Later** | Parking lot / inbox |
| **Today** | Focus list for the day |
| **Doing** | What you’re actively shipping |
| **Done** | Finished |

Drag stickers between lanes, or use the ← → controls. New tasks get a random palette color (override in settings).

## Pack & install

```bash
cd ext/sample-notes
bun run pack
```

Then in the IDE: **Extensions** → install `4d-ide-sample-notes_0.3.1.4dext` → **Reload**.

### Develop unpacked (recommended)

1. Build once so `dist/extension.js` (+ `dist/extension.manifest.json`) exist:
   ```bash
   cd ext/sample-notes && bun run pack
   ```
2. In the IDE: **Extensions** → **Load unpacked folder…** → pick `ext/sample-notes`.
3. While developing, rebuild when you change sources (`bunx 4dext build .` or pack). The IDE watches `dist/` and auto-reloads — no pack CLI inside the IDE.

Look for the **Dev** badge on the extension.

Sidebar ⋯ menu: rename / delete. Explorer rename & delete stay in sync with the list.

## Files

`*.4dnotes` — JSON board documents (legacy notes without `column` migrate automatically).
