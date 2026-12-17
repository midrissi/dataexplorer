---

## title: Console panel

# Console panel

The **Console** is a tab in the **Console dock** that shows application logs and every HTTP request Data Explorer makes. It shares the dock with the [ORDA Terminal](/guide/terminal). [Named parts](/guide/parts#console-dock).

![Console panel](/screenshots/22-console-panel.png)

## Open & resize

- Status bar **Console** control, command palette (**Open Console**), or `⌘ `` ` / `Ctrl+`` ` (default preset)
- Drag the top edge of the dock to resize; double-click the handle to reset height
- Height and open state are saved per profile; the active dock tab (Console vs Terminal) is restored on reload

## Network log

Each REST call appears as a compact row: method, status, path, duration, size, and host.

- Expand a row to inspect request/response headers and bodies (secrets are redacted)
- **Open in HTTP Client** — send icon on the row seeds the [HTTP Client](/guide/http-client) for replay
- **Copy as** — code icon copies the request as runnable code (4D `HTTPRequest` / `HTTP Request`, cURL, HTTP, JavaScript, Python, and other languages and libraries)
- Image responses can preview inline when the body is an image MIME type
- Filter by level: multi-select **log**, **info**, **warn**, **error**, and **network**, plus a tri-state **All logs** control (all on, mixed, or all off)
- **Collapse all** expanded rows and object trees; **Clear** empties the in-memory buffer
- Retention is the last N entries (Settings → **Console limit**). `0` means unlimited; you can still clear the log yourself
- Error and warning counts appear on the Status bar **Console** control

Use the console when debugging failed REST calls, inspecting payloads, or tracing what the app requested while you browse or run terminal snippets.

## Tips

- Terminal `ds.*` calls use the same logging fetch — open **Console → Network** to see the HTTP traffic behind a snippet
- On mobile, the dock fills the screen as an overlay; use **Done** / close to return to browsing

---
