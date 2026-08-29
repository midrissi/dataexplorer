# Sample Notes

Example user extension under `ext/`. Install the packed `.4dext` via **Extensions → Install from file**.

## Pack

```bash
bun run pack
# → 4d-ide-sample-notes_0.1.0.4dext
```

User packages currently contribute manifest metadata (icon, README, files, contributes). Runtime `activate` for third-party code is not supported yet.
