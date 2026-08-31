# Cline for 4D Code

Desktop user extension that embeds the [Cline](https://cline.bot/) SDK via a local sidecar.

## Develop (unpacked)

```bash
cd ext/cline
bun install
bun run build
```

In 4D Code: **Extensions → Load unpacked folder…** → select `ext/cline`.

Rebuild after source changes; the host watches `dist/`.

## Pack

```bash
bun run pack
```

Install the `.4de` from Extension Manager. The install review dialog lists the bundled sidecar and optional API key setup.

## Modes

Act / Plan / Yolo / Zen — Cline `AgentMode` values only.

## Notes

- Desktop only (sidecar + PTY).
- Shell tool output can be mirrored into the integrated terminal.
- Git **Generate** uses the contributed SCM commit-message provider.
