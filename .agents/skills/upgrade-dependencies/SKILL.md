---

name: upgrade-dependencies
description: >-
Upgrade all monorepo dependencies — Bun/JS workspaces plus Tauri/Cargo for
desktop, mobile, and IDE. Use when asked to upgrade deps, bump packages,
update lockfiles, refresh Tauri plugins, or run a full dependency upgrade
including native crates.
---

# Upgrade dependencies

Upgrade **JS (Bun)** and **Rust (Cargo / Tauri)** in one pass. Prefer latest
exact versions; pin only when a major breaks Bun, patches, or app APIs (see
[pins.md](pins.md)).

## Checklist

```
Upgrade:
- [ ] 1. Baseline
- [ ] 2. Bun / JS workspaces
- [ ] 3. Repair rewrite damage
- [ ] 4. Cargo / Tauri (desktop, mobile, ide)
- [ ] 5. Align @tauri-apps/* JS ↔ crates
- [ ] 6. Tooling follow-ups (Biome migrate, etc.)
- [ ] 7. Local gate
- [ ] 8. Commit / push / CI (only if asked)
```

## 1. Baseline

From repo root:

```bash
bun --version
bun outdated --filter '*'
git status -sb
```

Note `package.json` → `patchedDependencies` and any intentional pins in [pins.md](pins.md).

## 2. Bun / JS workspaces

Exact pins match this repo (no `^` / `~` in most `package.json` files):

```bash
bun update --latest --recursive --exact
```

Then bump root overrides to match React:

- `overrides.@types/react` / `@types/react-dom` in root `package.json`
- Same versions in every workspace that lists those `devDependencies`

```bash
bun install
bun outdated --filter '*'
```

## 3. Repair rewrite damage

`bun update --latest` can rewrite workspace / peer ranges incorrectly.

- Restore `@4d/*` workspace deps to `workspace:*` (never `latest` / registry).
- Restore peer ranges that were intentionally `*` (e.g. `@4d/rest` peer on
  `@4d/orda-language-service`).
- Exact-ifying former `^` ranges is fine when the rest of the monorepo is exact.
- **Do not** drop or retarget `patchedDependencies` without regenerating patches.

## 4. Cargo / Tauri (desktop, mobile, IDE)

Update lockfiles (and path-plugin crates) in each Tauri app:

```bash
(cd apps/desktop/src-tauri && cargo update)
(cd apps/mobile/src-tauri && cargo update)
(cd apps/ide/src-tauri && cargo update)
```

Mobile also has path plugins — run `cargo update` from the app crate (it pulls
them). If a plugin has its own lock interest, update in-tree deps too:

```bash
(cd apps/mobile/src-tauri/plugins/save-bytes && cargo update 2>/dev/null || true)
(cd apps/mobile/src-tauri/plugins/edge-to-edge && cargo update 2>/dev/null || true)
```

When `Cargo.toml` pins an exact crate (e.g. `tauri-plugin-opener = "2.5.4"`),
bump the string to the latest compatible `2.x` on crates.io, then `cargo update`
again. Keep feature flags / `default-features` / TLS choices as written
(desktop `native-tls` vs mobile `rustls-tls` are intentional).

Quick compile smoke (skip full release builds unless asked):

```bash
(cd apps/desktop/src-tauri && cargo check)
(cd apps/ide/src-tauri && cargo check)
# mobile may need Android/iOS targets; prefer `cargo check --lib` when host-only
(cd apps/mobile/src-tauri && cargo check --lib)
```

## 5. Align `@tauri-apps/*` JS ↔ crates

After Cargo bumps, keep matching JS plugin packages on latest compatible `2.x`
in `apps/desktop`, `apps/mobile`, and `apps/ide` `package.json` (already covered
by step 2 if versions moved; re-check if Cargo went further).

API removals (e.g. updater `CheckOptions`) need code fixes — search call sites
before shipping.

## 6. Tooling follow-ups

- **Toolchains** (see `.cursor/rules/toolchain-current.mdc`): Node **LTS**
  (`lts/*`), Bun **latest**, Rust **stable**, Java **LTS** on Android CI.
  Refresh any hardcoded Node/Bun/Rust/Java pins to today’s channel.
- **Biome major**: `bunx biome migrate --write`, then
  `bun run format` / `bun run lint:fix` / `bun run check:fix`. Keep
  `biome.json` indent as spaces. Prefer turning off a new noisy recommended
  rule only when fixing all call sites is out of scope for the upgrade.
  **Never format `apps/docs/**/*.md`** — Biome 2.6 turns VitePress YAML
  frontmatter into `## title:` headings (already excluded in `biome.json`).
- **Avoid `biome-ignore`** unless truly mandatory (a11y SVG/media, intentional
  thenables, etc.). Prefer real code fixes (`toSorted`, typed casts, helpers).
- Drop `@types/*` packages when the library ships its own types (e.g.
  `markdown-it` ≥ 15).

## 7. Local gate

```bash
bun run format:check
bun run lint
bun run check
bun run typecheck
bun run test
```

Fix failures before commit. For major-break decisions, prefer the pin table in
[pins.md](pins.md) over a multi-day migration mid-upgrade — note pins in the
commit body.

## 8. Commit / push / CI

Only when the user asks:

- Conventional commit, e.g. `chore(deps): upgrade workspace and Tauri dependencies`
- Body: majors taken, intentional pins, Biome migrate if any
- Push the requested remote; watch CI (`gh run list` / `gh run watch`) and fix

## Do not

- Force-upgrade patched `monaco-editor` / `@monaco-editor/react` without a new patch
- Publish private `@4d/*` to npm or leave `"latest"` workspace refs
- Change Tauri TLS / feature flags casually
- Amend already-pushed commits; use a follow-up commit
