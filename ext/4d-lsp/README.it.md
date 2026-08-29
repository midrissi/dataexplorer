# Language server 4D

Avvia e comunica con il 4D Language Server (tool4d) per IntelliSense, diagnostica e funzioni LSP correlate.

## Funzionalità

- Avvio automatico di LSP all’apertura di un progetto (configurabile)
- Riutilizzo della sessione per progetto
- Log del canale di output per il traffico LSP
- Barra di stato: rilevamento di tool4d e stato della connessione LSP

## Requisiti

Desktop (Tauri) con un binario `tool4d` rilevato o configurato. La modalità browser usa una sessione stub.

## Impostazioni

Quando questa estensione è abilitata, **Impostazioni → tool4d** mostra:

- Percorso di `tool4d` / `tool4d.app` (vuoto = rilevamento automatico)
- Avvio automatico all’apertura del progetto
- Elenco dei processi del language server (arresta / arresta tutti)

**Impostazioni → Output** continua a controllare la verbosità dei log LSP.
