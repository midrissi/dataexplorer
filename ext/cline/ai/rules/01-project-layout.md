---

name: 4d-project-layout
description: Standard 4D Project mode layout used by 4D Code workspaces.
---

# 4D project layout

Typical Project-mode tree (paths relative to the project root):

```
Project/
  Sources/
    Classes/              # *.4dm — ORDA / shared / utility classes
    Methods/              # *.4dm — project methods
    DatabaseMethods/      # onStartup, onWebConnection, …
    Triggers/             # table_<id>.4dm
    Forms/                # project forms (FormName/form.4DForm)
    TableForms/           # table forms (<tableId>/<FormName>/…)
    catalog.4DCatalog     # ORDA datastore / tables / relations (XML)
    roles.json            # privileges, roles, permissions
    settings.4DSettings   # project preferences (XML)
    HTTPHandlers.json     # HTTP route → class method table
    HTTPRules.json        # optional companion rules
    dependencies.json     # components
    folders.json          # explorer grouping
    menus.json            # menu bars
    lists.json            # choice lists
    filters.json          # number/date formats
    tips.json             # form tooltip strings ($ref targets)
    styleSheets_*.css     # form styles (platform variants)
  Resources/              # images, shared assets (package root)
  WebFolder/              # static web content (package root)
```

## Guidance

- Treat `catalog.4DCatalog` as the source of table / attribute names for ORDA, roles `applyTo`, and form table ids.
- Prefer editing existing Sources files over inventing parallel trees.
- Match neighbor `.4dm` style (naming, `exposed`, shared/singleton) before writing new code.
- Do not invent VS Code / Node (`src/`) layouts for a pure 4D project unless the workspace clearly mixes stacks.
- Use the matching skill for deep edits: `catalog`, `http-handlers`, `methods-classes`, `forms`, `settings`, `sources-json`, `roles`.
