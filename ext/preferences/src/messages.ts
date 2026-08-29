import { defineExtensionMessages } from '@4d/ide-extension-api'

const en = {
  'meta.displayName': 'IDE Preferences',
  'meta.description': 'Settings UI and tooling preferences for the 4D IDE.',
  readme: `# IDE Preferences

Application settings UI for the 4D IDE (editor behavior, output verbosity, Extensions view).

## Features

- Full-width Settings panel (activity bar → Settings)
- General preferences (dirty-tab confirm, reopen last project, file associations)
- Output verbosity across extensions
- Extensions activity-bar view (Extension Manager)

Language-server / tool4d settings live in the **4D Language Server** extension (\`4d.lsp\`), not here.
`,
  'views.settings': 'Settings',
  'views.extensions': 'Extensions',
  'commands.category': 'Preferences',
  'commands.extensionsCategory': 'Extensions',
  'commands.open': 'Open Settings',
  'commands.showExtensions': 'Extensions: Show Extensions',
  'settings.general': 'General',
  'settings.generalDescription': 'Editor behavior and file associations',
  'settings.output': 'Output',
  'settings.outputDescription': 'Extension logging verbosity',
}

export const preferencesMessages = defineExtensionMessages(en, {
  fr: {
    'meta.displayName': 'Préférences de l’IDE',
    'meta.description': 'Interface des réglages et préférences d’outils de l’IDE 4D.',
    readme: `# Préférences de l’IDE

Interface des réglages de l’IDE 4D (comportement de l’éditeur, verbosité de sortie, vue Extensions).

## Fonctionnalités

- Panneau Réglages pleine largeur (barre d’activités → Réglages)
- Préférences générales (confirmation des onglets modifiés, réouverture du dernier projet, associations de fichiers)
- Verbosité de sortie des extensions
- Vue Extensions dans la barre d’activités (gestionnaire d’extensions)

Les réglages du serveur de langage / tool4d se trouvent dans l’extension **Serveur de langage 4D** (\`4d.lsp\`).
`,
    'views.settings': 'Réglages',
    'views.extensions': 'Extensions',
    'commands.category': 'Préférences',
    'commands.open': 'Ouvrir les réglages',
    'commands.showExtensions': 'Extensions : afficher les extensions',
    'settings.general': 'Général',
    'settings.generalDescription': 'Comportement de l’éditeur et associations de fichiers',
    'settings.output': 'Sortie',
    'settings.outputDescription': 'Verbosité des journaux d’extensions',
  },
  nl: {
    'meta.displayName': 'IDE-voorkeuren',
    'meta.description': 'Instellingen-UI en toolvoorkeuren voor de 4D-IDE.',
    readme: `# IDE-voorkeuren

Toepassingsinstellingen voor de 4D-IDE (editorgedrag, uitvoeruitgebreidheid, Extensies-weergave).

## Functies

- Instellingenpaneel over de volle breedte (activiteitenbalk → Instellingen)
- Algemene voorkeuren
- Uitvoeruitgebreidheid van extensies
- Extensies-weergave in de activiteitenbalk

Language-server- / tool4d-instellingen staan in de extensie **4D-taalserver** (\`4d.lsp\`).
`,
    'views.settings': 'Instellingen',
    'views.extensions': 'Extensies',
    'commands.category': 'Voorkeuren',
    'commands.open': 'Instellingen openen',
    'commands.showExtensions': 'Extensies: extensies tonen',
    'settings.general': 'Algemeen',
    'settings.generalDescription': 'Editorgedrag en bestandskoppelingen',
    'settings.output': 'Uitvoer',
    'settings.outputDescription': 'Uitgebreidheid van extensielogboeken',
  },
  de: {
    'meta.displayName': 'IDE-Einstellungen',
    'meta.description': 'Einstellungsoberfläche und Werkzeugpräferenzen der 4D-IDE.',
    readme: `# IDE-Einstellungen

Anwendungseinstellungen der 4D-IDE (Editorverhalten, Ausgabeausführlichkeit, Erweiterungsansicht).

## Funktionen

- Einstellungsbereich über die volle Breite (Aktivitätsleiste → Einstellungen)
- Allgemeine Einstellungen
- Ausgabeausführlichkeit der Erweiterungen
- Erweiterungsansicht in der Aktivitätsleiste

Language-Server- / tool4d-Einstellungen befinden sich in der Erweiterung **4D-Sprachserver** (\`4d.lsp\`).
`,
    'views.settings': 'Einstellungen',
    'views.extensions': 'Erweiterungen',
    'commands.category': 'Einstellungen',
    'commands.open': 'Einstellungen öffnen',
    'commands.showExtensions': 'Erweiterungen: Erweiterungen anzeigen',
    'settings.general': 'Allgemein',
    'settings.generalDescription': 'Editorverhalten und Dateizuordnungen',
    'settings.output': 'Ausgabe',
    'settings.outputDescription': 'Protokollausführlichkeit der Erweiterungen',
  },
  es: {
    'meta.displayName': 'Preferencias del IDE',
    'meta.description': 'Interfaz de ajustes y preferencias de herramientas del IDE 4D.',
    readme: `# Preferencias del IDE

Ajustes de la aplicación del IDE 4D (comportamiento del editor, verbosidad de salida, vista Extensiones).

## Características

- Panel de ajustes a ancho completo (barra de actividades → Ajustes)
- Preferencias generales
- Verbosidad de salida de las extensiones
- Vista Extensiones en la barra de actividades

Los ajustes del servidor de lenguaje / tool4d están en la extensión **Servidor de lenguaje 4D** (\`4d.lsp\`).
`,
    'views.settings': 'Ajustes',
    'views.extensions': 'Extensiones',
    'commands.category': 'Preferencias',
    'commands.open': 'Abrir ajustes',
    'commands.showExtensions': 'Extensiones: mostrar extensiones',
    'settings.general': 'General',
    'settings.generalDescription': 'Comportamiento del editor y asociaciones de archivos',
    'settings.output': 'Salida',
    'settings.outputDescription': 'Verbosidad de los registros de extensiones',
  },
  it: {
    'meta.displayName': 'Preferenze IDE',
    'meta.description': 'UI delle impostazioni e preferenze degli strumenti dell’IDE 4D.',
    readme: `# Preferenze IDE

Impostazioni dell’applicazione dell’IDE 4D (comportamento dell’editor, verbosità di output, vista Estensioni).

## Funzionalità

- Pannello Impostazioni a tutta larghezza (barra delle attività → Impostazioni)
- Preferenze generali
- Verbosità di output delle estensioni
- Vista Estensioni nella barra delle attività

Le impostazioni del language server / tool4d sono nell’estensione **Language server 4D** (\`4d.lsp\`).
`,
    'views.settings': 'Impostazioni',
    'views.extensions': 'Estensioni',
    'commands.category': 'Preferenze',
    'commands.open': 'Apri impostazioni',
    'commands.showExtensions': 'Estensioni: mostra estensioni',
    'settings.general': 'Generale',
    'settings.generalDescription': 'Comportamento dell’editor e associazioni di file',
    'settings.output': 'Output',
    'settings.outputDescription': 'Verbosità dei log delle estensioni',
  },
})
