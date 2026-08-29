# 4D-taalserver

Start en communiceert met de 4D Language Server (tool4d) voor IntelliSense, diagnostiek en gerelateerde LSP-functies.

## Functies

- LSP automatisch starten bij het openen van een project (configureerbaar)
- Sessiehergebruik per project
- Uitvoerkanaallogboek voor LSP-verkeer
- Statusbalk: tool4d-detectie en LSP-verbindingsstatus

## Vereisten

Desktop (Tauri) met een gevonden of geconfigureerde `tool4d`-binary. Browsermodus gebruikt een stubsessie.

## Instellingen

Als deze extensie is ingeschakeld, toont **Instellingen → tool4d**:

- Pad naar `tool4d` / `tool4d.app` (leeg = automatische detectie)
- Automatisch starten bij het openen van een project
- Lijst met language-serverprocessen (stoppen / alles stoppen)

**Instellingen → Uitvoer** blijft de uitgebreidheid van LSP-logboeken bepalen.
