# Intentional pins & known breaks

Revisit these on each upgrade. Prefer upgrading when feasible; pin only to keep
the local gate / Bun runtime green.

## Stay pinned until ready

| Package                | Stay on                          | Why                                                                                               |
| ---------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------- |
| `monaco-editor`        | version in `patchedDependencies` | Root patch (`patches/monaco-editor@…`)                                                            |
| `@monaco-editor/react` | version in `patchedDependencies` | Root patch                                                                                        |
| `@xyflow/react`        | latest **12.x**                  | v13 removes `applyNodeChanges` / `useStore` / `colorMode`; large FlowCanvas migration             |
| `isomorphic-dompurify` | latest **3.x**                   | v4 → jsdom 31 needs `undici.interceptors.decompress`; Bun’s undici lacks it → test crashes        |
| `entities` (override)  | **7.0.1**                        | Vue `@vue/compiler-core` needs `decode.fromCodePoint`; entities 8+ removed it → VitePress fails   |
| `parse5` (override)    | **8.0.0**                        | parse5 ≥8.0.1 / 8.1 need entities 8–9 (`HtmlEntityDecoder`); keep with entities 7 for jsdom tests |

## Usually safe majors (fix code, don’t pin)

| Package                                                                   | Notes                                                                                                                                                                                      |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `markdown-it` 15                                                          | Ships own types; remove `@types/markdown-it`. Default export is callable — import `{ type MarkdownIt }` for instances. `attrGet` → `string \| number \| null` — coerce with `String(...)`. |
| `mermaid` 13                                                              | Drop `htmlLabels` / `flowchart.htmlLabels` (SVG labels in core).                                                                                                                           |
| `@tauri-apps/plugin-updater`                                              | `allowDowngrades` removed from `CheckOptions` — delete option; tag-based check path may still cover SHA stamps.                                                                            |
| `@biomejs/biome` 2.6+                                                     | `biome migrate --write`. `useSortedClasses` → `useTailwindSortedClasses` + top-level `tailwind` config. New recommended rules may need opt-out or mass fix.                                |
| `dotenv` 18, `ag-grid` 37, `react-ace` 15, `@xterm/xterm` 6, `@cline/sdk` | Verify typecheck/tests; fix call sites.                                                                                                                                                    |

## Cargo / Tauri

- Semver `"2"` ranges: `cargo update` is enough for patch/minor within 2.x.
- Exact pins in `Cargo.toml` (e.g. `tauri-plugin-opener = "2.5.4"`): bump manually, then `cargo update`.
- Preserve mobile `rustls-tls` vs desktop `native-tls` + feature lists.
- Path plugins: `apps/mobile/src-tauri/plugins/{save-bytes,edge-to-edge}`.

## After upgrade sanity

```bash
bun outdated --filter '*'   # only intentional pins should remain “behind Latest”
```
