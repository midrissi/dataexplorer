---
title: Mobile apps
---

# Mobile apps

Data Explorer is also available as native **iOS** and **Android** apps (Tauri). You connect to a 4D REST server from the **Connection screen**; browsing, query, Console dock, Flows, HTTP Client, and REST Export use the same named parts as the web app, adapted for touch. See [Anatomy](/guide/parts#mobile-dock).

### Highlights

- Connection profiles with optional TLS skip for local/dev servers
- Safe-area aware chrome; **Mobile dock** (Console / Terminal) as a full-screen overlay
- Share / save downloads via the system share sheet (iOS) or Downloads (Android)
- Touch-sized controls in the ORDA Terminal composer (REPL / Code, Run, snippet tabs)
- **Sign in** on the connection URL copies a 4D browser session via `dataexplorer://copy-session`

Desktop and web docs in this guide apply unless noted as desktop-only (window menus, auto-updater) or web-only (Docker hosting).

## Copy a browser session

On the connection form, fill the **Server URL** then tap **Sign in**. The app opens `/rest/$singleton/CopySession/copySession` in the system browser. After you confirm, the page returns to Data Explorer through the `dataexplorer://copy-session` deep link and fills the connection cookies.

Add the `CopySession` shared singleton class to your 4D project (use **Download CopySession class** from the Sign in menu). Keep `dataexplorer://*` in the class’s trusted URL list.

---
