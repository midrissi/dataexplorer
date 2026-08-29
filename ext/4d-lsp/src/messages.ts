import { defineExtensionMessages } from '@4d/ide-extension-api'

const en = {
  'meta.displayName': '4D Language Server',
  'meta.description': 'Connects the IDE to tool4d for IntelliSense and diagnostics.',
  readme: `# 4D Language Server

Starts and talks to the 4D Language Server (tool4d) for IntelliSense, diagnostics, and related LSP features.

## Features

- Auto-start LSP when a project opens (configurable)
- Session reuse per project
- Output channel logging for LSP traffic
- Status bar: tool4d discovery and LSP connection state

## Requirements

Desktop (Tauri) with a discovered or configured \`tool4d\` binary. Browser mode uses a stub session.

## Settings

When this extension is enabled, **Settings → tool4d** exposes:

- Path to \`tool4d\` / \`tool4d.app\` (empty = auto-discovery)
- Auto-start on project open
- Running language-server process list (stop / stop all)

**Settings → Output** still controls LSP log verbosity.
`,
  'lsp.label': '4D Language Server (tool4d)',
  'commands.category': 'Language Server',
  'commands.openSettings': 'Open tool4d Settings',
  'commands.startSession': 'Start tool4d Session',
  'settings.title': 'tool4d',
  'settings.description': 'Binary path and language server processes',
  'config.title': 'Language Server',
  'config.tool4dPath.description':
    'Custom path to tool4d or tool4d.app (leave empty for auto-discovery)',
  'config.autoStartLsp.description': 'Start the language server when a project is opened',
  'config.outputVerbosity.description': 'How much LSP traffic is written to the Output panel',
  'output.channel': '4D Language Server',
  'status.title': '4D Language Server',
  'status.idle': 'Idle',
  'status.disabled': 'Disabled',
  'status.connecting': 'Connecting…',
  'status.connected': 'Connected',
  'status.recovering': 'Recovering…',
  'status.unavailable': 'Unavailable',
  'status.aria': 'Language server: {summary}',
  'status.status': 'Status',
  'status.detail': 'Detail',
  'status.session': 'Session',
  'status.port': 'Port',
  'status.invalidPath': 'Invalid — {path}',
  'status.notFound': 'Not found',
  'status.notConfigured': 'Not configured',
  'status.openProjectFirst': 'Open a project first',
  'status.fixTool4dPath': 'Fix the tool4d path in settings',
  'status.starting': 'Starting…',
  'status.start': 'Start language server',
  'status.openSettings': 'Open tool4d settings',
}

export const lspMessages = defineExtensionMessages(en, {
  fr: {
    'meta.displayName': 'Serveur de langage 4D',
    'meta.description': 'Connecte l’IDE à tool4d pour l’IntelliSense et les diagnostics.',
    readme: `# Serveur de langage 4D

Démarre et dialogue avec le serveur de langage 4D (tool4d) pour l’IntelliSense, les diagnostics et les fonctions LSP associées.

## Fonctionnalités

- Démarrage automatique du LSP à l’ouverture d’un projet (configurable)
- Réutilisation de session par projet
- Journal du canal de sortie pour le trafic LSP
- Barre d’état : découverte de tool4d et état de connexion LSP

## Prérequis

Bureau (Tauri) avec un binaire \`tool4d\` découvert ou configuré. Le mode navigateur utilise une session factice.

## Réglages

Lorsque cette extension est activée, **Réglages → tool4d** propose :

- Chemin vers \`tool4d\` / \`tool4d.app\` (vide = découverte automatique)
- Démarrage automatique à l’ouverture du projet
- Liste des processus du serveur de langage (arrêter / tout arrêter)

**Réglages → Sortie** contrôle toujours la verbosité des journaux LSP.
`,
    'lsp.label': 'Serveur de langage 4D (tool4d)',
    'commands.category': 'Serveur de langage',
    'commands.openSettings': 'Ouvrir les réglages tool4d',
    'commands.startSession': 'Démarrer une session tool4d',
    'settings.description': 'Chemin du binaire et processus du serveur de langage',
    'config.title': 'Serveur de langage',
    'config.tool4dPath.description':
      'Chemin personnalisé vers tool4d ou tool4d.app (laisser vide pour la découverte automatique)',
    'config.autoStartLsp.description': 'Démarrer le serveur de langage à l’ouverture d’un projet',
    'config.outputVerbosity.description': 'Volume de trafic LSP écrit dans le panneau Sortie',
    'output.channel': 'Serveur de langage 4D',
    'status.title': 'Serveur de langage 4D',
    'status.idle': 'Inactif',
    'status.disabled': 'Désactivé',
    'status.connecting': 'Connexion…',
    'status.connected': 'Connecté',
    'status.recovering': 'Récupération…',
    'status.unavailable': 'Indisponible',
    'status.aria': 'Serveur de langage : {summary}',
    'status.status': 'État',
    'status.detail': 'Détail',
    'status.session': 'Session',
    'status.port': 'Port',
    'status.invalidPath': 'Invalide — {path}',
    'status.notFound': 'Introuvable',
    'status.notConfigured': 'Non configuré',
    'status.openProjectFirst': 'Ouvrez d’abord un projet',
    'status.fixTool4dPath': 'Corrigez le chemin tool4d dans les réglages',
    'status.starting': 'Démarrage…',
    'status.start': 'Démarrer le serveur de langage',
    'status.openSettings': 'Ouvrir les réglages tool4d',
  },
  nl: {
    'meta.displayName': '4D-taalserver',
    'meta.description': 'Verbindt de IDE met tool4d voor IntelliSense en diagnostiek.',
    readme: `# 4D-taalserver

Start en communiceert met de 4D Language Server (tool4d) voor IntelliSense, diagnostiek en gerelateerde LSP-functies.

## Functies

- LSP automatisch starten bij het openen van een project (configureerbaar)
- Sessiehergebruik per project
- Uitvoerkanaallogboek voor LSP-verkeer
- Statusbalk: tool4d-detectie en LSP-verbindingsstatus

## Vereisten

Desktop (Tauri) met een gevonden of geconfigureerde \`tool4d\`-binary. Browsermodus gebruikt een stubsessie.

## Instellingen

Als deze extensie is ingeschakeld, toont **Instellingen → tool4d**:

- Pad naar \`tool4d\` / \`tool4d.app\` (leeg = automatische detectie)
- Automatisch starten bij het openen van een project
- Lijst met language-serverprocessen (stoppen / alles stoppen)

**Instellingen → Uitvoer** blijft de uitgebreidheid van LSP-logboeken bepalen.
`,
    'lsp.label': '4D-taalserver (tool4d)',
    'commands.category': 'Taalserver',
    'commands.openSettings': 'tool4d-instellingen openen',
    'commands.startSession': 'tool4d-sessie starten',
    'settings.description': 'Binair pad en language-serverprocessen',
    'config.title': 'Taalserver',
    'config.tool4dPath.description':
      'Aangepast pad naar tool4d of tool4d.app (leeg laten voor automatische detectie)',
    'config.autoStartLsp.description': 'Start de language server wanneer een project wordt geopend',
    'config.outputVerbosity.description':
      'Hoeveel LSP-verkeer naar het Uitvoer-paneel wordt geschreven',
    'output.channel': '4D-taalserver',
    'status.title': '4D-taalserver',
    'status.idle': 'Inactief',
    'status.disabled': 'Uitgeschakeld',
    'status.connecting': 'Verbinden…',
    'status.connected': 'Verbonden',
    'status.recovering': 'Herstellen…',
    'status.unavailable': 'Niet beschikbaar',
    'status.aria': 'Taalserver: {summary}',
    'status.status': 'Status',
    'status.detail': 'Detail',
    'status.session': 'Sessie',
    'status.port': 'Poort',
    'status.invalidPath': 'Ongeldig — {path}',
    'status.notFound': 'Niet gevonden',
    'status.notConfigured': 'Niet geconfigureerd',
    'status.openProjectFirst': 'Open eerst een project',
    'status.fixTool4dPath': 'Corrigeer het tool4d-pad in de instellingen',
    'status.starting': 'Bezig met starten…',
    'status.start': 'Taalserver starten',
    'status.openSettings': 'tool4d-instellingen openen',
  },
  de: {
    'meta.displayName': '4D-Sprachserver',
    'meta.description': 'Verbindet die IDE mit tool4d für IntelliSense und Diagnosen.',
    readme: `# 4D-Sprachserver

Startet den 4D Language Server (tool4d) und kommuniziert mit ihm für IntelliSense, Diagnosen und zugehörige LSP-Funktionen.

## Funktionen

- LSP beim Öffnen eines Projekts automatisch starten (konfigurierbar)
- Sitzungswiederverwendung pro Projekt
- Ausgabekanal-Protokollierung für LSP-Verkehr
- Statusleiste: tool4d-Erkennung und LSP-Verbindungsstatus

## Anforderungen

Desktop (Tauri) mit entdeckter oder konfigurierter \`tool4d\`-Binärdatei. Der Browser-Modus verwendet eine Stub-Sitzung.

## Einstellungen

Wenn diese Erweiterung aktiviert ist, zeigt **Einstellungen → tool4d**:

- Pfad zu \`tool4d\` / \`tool4d.app\` (leer = automatische Erkennung)
- Autostart beim Öffnen eines Projekts
- Liste laufender Language-Server-Prozesse (stoppen / alle stoppen)

**Einstellungen → Ausgabe** steuert weiterhin die LSP-Protokollausführlichkeit.
`,
    'lsp.label': '4D-Sprachserver (tool4d)',
    'commands.category': 'Sprachserver',
    'commands.openSettings': 'tool4d-Einstellungen öffnen',
    'commands.startSession': 'tool4d-Sitzung starten',
    'settings.description': 'Binärpfad und Language-Server-Prozesse',
    'config.title': 'Sprachserver',
    'config.tool4dPath.description':
      'Benutzerdefinierter Pfad zu tool4d oder tool4d.app (leer lassen für automatische Erkennung)',
    'config.autoStartLsp.description': 'Language Server starten, wenn ein Projekt geöffnet wird',
    'config.outputVerbosity.description': 'Wie viel LSP-Verkehr ins Ausgabepanel geschrieben wird',
    'output.channel': '4D-Sprachserver',
    'status.title': '4D-Sprachserver',
    'status.idle': 'Leerlauf',
    'status.disabled': 'Deaktiviert',
    'status.connecting': 'Verbinden…',
    'status.connected': 'Verbunden',
    'status.recovering': 'Wiederherstellung…',
    'status.unavailable': 'Nicht verfügbar',
    'status.aria': 'Sprachserver: {summary}',
    'status.status': 'Status',
    'status.detail': 'Detail',
    'status.session': 'Sitzung',
    'status.port': 'Port',
    'status.invalidPath': 'Ungültig — {path}',
    'status.notFound': 'Nicht gefunden',
    'status.notConfigured': 'Nicht konfiguriert',
    'status.openProjectFirst': 'Öffnen Sie zuerst ein Projekt',
    'status.fixTool4dPath': 'Korrigieren Sie den tool4d-Pfad in den Einstellungen',
    'status.starting': 'Starten…',
    'status.start': 'Language Server starten',
    'status.openSettings': 'tool4d-Einstellungen öffnen',
  },
  es: {
    'meta.displayName': 'Servidor de lenguaje 4D',
    'meta.description': 'Conecta el IDE a tool4d para IntelliSense y diagnósticos.',
    readme: `# Servidor de lenguaje 4D

Inicia y habla con el servidor de lenguaje 4D (tool4d) para IntelliSense, diagnósticos y funciones LSP relacionadas.

## Características

- Inicio automático de LSP al abrir un proyecto (configurable)
- Reutilización de sesión por proyecto
- Registro del canal de salida para el tráfico LSP
- Barra de estado: descubrimiento de tool4d y estado de conexión LSP

## Requisitos

Escritorio (Tauri) con un binario \`tool4d\` descubierto o configurado. El modo navegador usa una sesión de prueba.

## Ajustes

Cuando esta extensión está activada, **Ajustes → tool4d** muestra:

- Ruta a \`tool4d\` / \`tool4d.app\` (vacío = descubrimiento automático)
- Inicio automático al abrir el proyecto
- Lista de procesos del servidor de lenguaje (detener / detener todos)

**Ajustes → Salida** sigue controlando la verbosidad de los registros LSP.
`,
    'lsp.label': 'Servidor de lenguaje 4D (tool4d)',
    'commands.category': 'Servidor de lenguaje',
    'commands.openSettings': 'Abrir ajustes de tool4d',
    'commands.startSession': 'Iniciar sesión tool4d',
    'settings.description': 'Ruta del binario y procesos del servidor de lenguaje',
    'config.title': 'Servidor de lenguaje',
    'config.tool4dPath.description':
      'Ruta personalizada a tool4d o tool4d.app (dejar vacío para el descubrimiento automático)',
    'config.autoStartLsp.description': 'Iniciar el servidor de lenguaje al abrir un proyecto',
    'config.outputVerbosity.description': 'Cuánto tráfico LSP se escribe en el panel de Salida',
    'output.channel': 'Servidor de lenguaje 4D',
    'status.title': 'Servidor de lenguaje 4D',
    'status.idle': 'Inactivo',
    'status.disabled': 'Desactivado',
    'status.connecting': 'Conectando…',
    'status.connected': 'Conectado',
    'status.recovering': 'Recuperando…',
    'status.unavailable': 'No disponible',
    'status.aria': 'Servidor de lenguaje: {summary}',
    'status.status': 'Estado',
    'status.detail': 'Detalle',
    'status.session': 'Sesión',
    'status.port': 'Puerto',
    'status.invalidPath': 'No válido — {path}',
    'status.notFound': 'No encontrado',
    'status.notConfigured': 'No configurado',
    'status.openProjectFirst': 'Abra primero un proyecto',
    'status.fixTool4dPath': 'Corrija la ruta de tool4d en los ajustes',
    'status.starting': 'Iniciando…',
    'status.start': 'Iniciar servidor de lenguaje',
    'status.openSettings': 'Abrir ajustes de tool4d',
  },
  it: {
    'meta.displayName': 'Language server 4D',
    'meta.description': 'Collega l’IDE a tool4d per IntelliSense e diagnostica.',
    readme: `# Language server 4D

Avvia e comunica con il 4D Language Server (tool4d) per IntelliSense, diagnostica e funzioni LSP correlate.

## Funzionalità

- Avvio automatico di LSP all’apertura di un progetto (configurabile)
- Riutilizzo della sessione per progetto
- Log del canale di output per il traffico LSP
- Barra di stato: rilevamento di tool4d e stato della connessione LSP

## Requisiti

Desktop (Tauri) con un binario \`tool4d\` rilevato o configurato. La modalità browser usa una sessione stub.

## Impostazioni

Quando questa estensione è abilitata, **Impostazioni → tool4d** mostra:

- Percorso di \`tool4d\` / \`tool4d.app\` (vuoto = rilevamento automatico)
- Avvio automatico all’apertura del progetto
- Elenco dei processi del language server (arresta / arresta tutti)

**Impostazioni → Output** continua a controllare la verbosità dei log LSP.
`,
    'lsp.label': 'Language server 4D (tool4d)',
    'commands.category': 'Language server',
    'commands.openSettings': 'Apri impostazioni tool4d',
    'commands.startSession': 'Avvia sessione tool4d',
    'settings.description': 'Percorso del binario e processi del language server',
    'config.title': 'Language server',
    'config.tool4dPath.description':
      'Percorso personalizzato a tool4d o tool4d.app (lasciare vuoto per il rilevamento automatico)',
    'config.autoStartLsp.description': 'Avvia il language server all’apertura di un progetto',
    'config.outputVerbosity.description': 'Quanto traffico LSP viene scritto nel pannello Output',
    'output.channel': 'Language server 4D',
    'status.title': 'Language server 4D',
    'status.idle': 'Inattivo',
    'status.disabled': 'Disattivato',
    'status.connecting': 'Connessione…',
    'status.connected': 'Connesso',
    'status.recovering': 'Ripristino…',
    'status.unavailable': 'Non disponibile',
    'status.aria': 'Language server: {summary}',
    'status.status': 'Stato',
    'status.detail': 'Dettaglio',
    'status.session': 'Sessione',
    'status.port': 'Porta',
    'status.invalidPath': 'Non valido — {path}',
    'status.notFound': 'Non trovato',
    'status.notConfigured': 'Non configurato',
    'status.openProjectFirst': 'Apri prima un progetto',
    'status.fixTool4dPath': 'Correggi il percorso tool4d nelle impostazioni',
    'status.starting': 'Avvio…',
    'status.start': 'Avvia language server',
    'status.openSettings': 'Apri impostazioni tool4d',
  },
})
