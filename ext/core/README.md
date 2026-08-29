# Core

Visual editors for project security and HTTP routing:

- **roles.json** — roles, privileges, and ORDA permissions
- **HTTPHandlers.json** — ordered HTTP request handlers

Depends on the **4D Language Server** (`4d.lsp`) for the project catalog (`database/catalog`), same as the VS Code 4D tools extension. The catalog is fetched and cached when the extension loads (and when a project opens). Editors show load errors and a **Reload catalog** control; you can still type resource / class / method names manually when the catalog is unavailable.

Open the files from the Explorer, or use **Core: Open Roles** / **Core: Open HTTP Handlers** from the command palette.
