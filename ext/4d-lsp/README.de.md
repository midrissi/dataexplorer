# 4D-Sprachserver

Startet den 4D Language Server (tool4d) und kommuniziert mit ihm für IntelliSense, Diagnosen und zugehörige LSP-Funktionen.

## Funktionen

- LSP beim Öffnen eines Projekts automatisch starten (konfigurierbar)
- Sitzungswiederverwendung pro Projekt
- Ausgabekanal-Protokollierung für LSP-Verkehr
- Statusleiste: tool4d-Erkennung und LSP-Verbindungsstatus

## Anforderungen

Desktop (Tauri) mit entdeckter oder konfigurierter `tool4d`-Binärdatei. Der Browser-Modus verwendet eine Stub-Sitzung.

## Einstellungen

Wenn diese Erweiterung aktiviert ist, zeigt **Einstellungen → tool4d**:

- Pfad zu `tool4d` / `tool4d.app` (leer = automatische Erkennung)
- Autostart beim Öffnen eines Projekts
- Liste laufender Language-Server-Prozesse (stoppen / alle stoppen)

**Einstellungen → Ausgabe** steuert weiterhin die LSP-Protokollausführlichkeit.
