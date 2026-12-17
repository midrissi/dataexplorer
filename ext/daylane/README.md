# Daylane

Interactive **showcase** user extension for 4D Code — a daily kanban board for sticky tasks. Pack it, then install the `.4de` from **Extensions → Install from file**.

## Lanes

| Lane      | Purpose                       |
| --------- | ----------------------------- |
| **Later** | Parking lot / inbox           |
| **Today** | Focus list for the day        |
| **Doing** | What you’re actively shipping |
| **Done**  | Finished                      |

Drag stickers between lanes, or use the ← → controls. New tasks get a random palette color (override in settings).

## Pack & install

```bash
cd ext/daylane
bun run pack
```

Then in 4D Code: **Extensions** → install `4d-ide-daylane_0.3.2.4de` → **Reload**.

### Develop unpacked (recommended)

1. Build once so `dist/extension.js` (+ `dist/extension.manifest.json`) exist:

   ```bash
   cd ext/daylane && bun run pack
   ```
2. In 4D Code: **Extensions** → **Load unpacked folder…** → pick `ext/daylane`.
3. While developing, rebuild when you change sources (`bunx 4dext build .` or pack). 4D Code watches `dist/` and auto-reloads — no pack CLI inside 4D Code.

Look for the **Dev** badge on the extension.

Sidebar ⋯ menu: rename / delete. Explorer rename & delete stay in sync with the list.

## Files

`*.4dnotes` — JSON board documents (legacy notes without `column` migrate automatically).
