import { defineExtensionMessages } from '@4d/ide-extension-api'

const en = {
  'meta.displayName': '4D Method Editor',
  'meta.description': 'Monaco editor for .4dm methods with LSP integration.',
  readme: `# 4D Method Editor

Monaco-based editor for \`.4dm\` methods and related 4D sources.

## Features

- Syntax highlighting and editor integration for 4D methods
- Works with the language server for completions and diagnostics when LSP is available
- Supports multiple editor groups (same file in several panes)

## File associations

Primarily \`.4dm\` method files under \`Project/Sources\`.
`,
  'editors.method': '4D Method',
  'commands.category': '4D',
  'commands.debugCategory': 'Debug',
  'commands.format': 'Format Document',
  'commands.debugStart': 'Start Debugging',
  'commands.debugStop': 'Stop Debugging',
  'views.debug': 'Debug',
  'debug.label': '4D Debugger',
  'settings.title': 'Method Editor',
  'config.formatOnSave.description': 'Format .4dm files automatically on save',
  'config.minimap.description': 'Show the editor minimap',
  'config.wordWrap.description': 'Wrap long lines in the method editor',
  'debug.attach': 'Attach',
  'debug.stop': 'Stop',
  'debug.stepOver': 'Step Over',
  'debug.stepIn': 'Step In',
  'debug.callStack': 'Call Stack',
}

export const methodMessages = defineExtensionMessages(en, {
  fr: {
    'meta.displayName': 'Éditeur de méthodes 4D',
    'meta.description': 'Éditeur Monaco pour les méthodes .4dm, avec intégration LSP.',
    readme: `# Éditeur de méthodes 4D

Éditeur Monaco pour les méthodes \`.4dm\` et les sources 4D associées.

## Fonctionnalités

- Coloration syntaxique et intégration éditeur pour les méthodes 4D
- Fonctionne avec le serveur de langage pour les complétions et diagnostics lorsque le LSP est disponible
- Prend en charge plusieurs groupes d’éditeurs (même fichier dans plusieurs volets)

## Associations de fichiers

Principalement les fichiers de méthodes \`.4dm\` sous \`Project/Sources\`.
`,
    'editors.method': 'Méthode 4D',
    'commands.debugCategory': 'Débogage',
    'commands.format': 'Formater le document',
    'commands.debugStart': 'Démarrer le débogage',
    'commands.debugStop': 'Arrêter le débogage',
    'views.debug': 'Débogage',
    'debug.label': 'Débogueur 4D',
    'settings.title': 'Éditeur de méthodes',
    'config.formatOnSave.description':
      'Formater les fichiers .4dm automatiquement à l’enregistrement',
    'config.minimap.description': 'Afficher la minimap de l’éditeur',
    'config.wordWrap.description': 'Revenir à la ligne dans l’éditeur de méthodes',
    'debug.attach': 'Attacher',
    'debug.stop': 'Arrêter',
    'debug.stepOver': 'Pas à pas principal',
    'debug.stepIn': 'Pas à pas détaillé',
    'debug.callStack': 'Pile d’appels',
  },
  nl: {
    'meta.displayName': '4D-method-editor',
    'meta.description': 'Monaco-editor voor .4dm-methods met LSP-integratie.',
    readme: `# 4D-method-editor

Monaco-editor voor \`.4dm\`-methods en gerelateerde 4D-bronnen.

## Functies

- Syntaxisaccentuering en editorintegratie voor 4D-methods
- Werkt met de language server voor aanvullingen en diagnostiek wanneer LSP beschikbaar is
- Ondersteunt meerdere editorgroepen (hetzelfde bestand in meerdere deelvensters)

## Bestandskoppelingen

Vooral \`.4dm\`-methodbestanden onder \`Project/Sources\`.
`,
    'editors.method': '4D-method',
    'commands.debugCategory': 'Foutopsporing',
    'commands.format': 'Document opmaken',
    'commands.debugStart': 'Foutopsporing starten',
    'commands.debugStop': 'Foutopsporing stoppen',
    'views.debug': 'Foutopsporing',
    'debug.label': '4D-debugger',
    'settings.title': 'Method-editor',
    'config.formatOnSave.description': 'Maak .4dm-bestanden automatisch op bij opslaan',
    'config.minimap.description': 'Toon de minimap van de editor',
    'config.wordWrap.description': 'Lange regels in de method-editor afbreken',
    'debug.attach': 'Koppelen',
    'debug.stop': 'Stoppen',
    'debug.stepOver': 'Stap over',
    'debug.stepIn': 'Stap in',
    'debug.callStack': 'Aanroepstack',
  },
  de: {
    'meta.displayName': '4D-Methodeneditor',
    'meta.description': 'Monaco-Editor für .4dm-Methoden mit LSP-Integration.',
    readme: `# 4D-Methodeneditor

Monaco-basierter Editor für \`.4dm\`-Methoden und zugehörige 4D-Quellen.

## Funktionen

- Syntaxhervorhebung und Editorintegration für 4D-Methoden
- Arbeitet mit dem Language Server für Vervollständigungen und Diagnosen, wenn LSP verfügbar ist
- Unterstützt mehrere Editorgruppen (dieselbe Datei in mehreren Bereichen)

## Dateizuordnungen

Vor allem \`.4dm\`-Methodendateien unter \`Project/Sources\`.
`,
    'editors.method': '4D-Methode',
    'commands.debugCategory': 'Debuggen',
    'commands.format': 'Dokument formatieren',
    'commands.debugStart': 'Debugging starten',
    'commands.debugStop': 'Debugging beenden',
    'views.debug': 'Debuggen',
    'debug.label': '4D-Debugger',
    'settings.title': 'Methodeneditor',
    'config.formatOnSave.description': '.4dm-Dateien beim Speichern automatisch formatieren',
    'config.minimap.description': 'Minimap des Editors anzeigen',
    'config.wordWrap.description': 'Lange Zeilen im Methodeneditor umbrechen',
    'debug.attach': 'Anfügen',
    'debug.stop': 'Stopp',
    'debug.stepOver': 'Schritt über',
    'debug.stepIn': 'Schritt in',
    'debug.callStack': 'Aufrufliste',
  },
  es: {
    'meta.displayName': 'Editor de métodos 4D',
    'meta.description': 'Editor Monaco para métodos .4dm con integración LSP.',
    readme: `# Editor de métodos 4D

Editor basado en Monaco para métodos \`.4dm\` y fuentes 4D relacionadas.

## Características

- Resaltado de sintaxis e integración del editor para métodos 4D
- Funciona con el servidor de lenguaje para completados y diagnósticos cuando LSP está disponible
- Admite varios grupos de editores (el mismo archivo en varios paneles)

## Asociaciones de archivos

Principalmente archivos de método \`.4dm\` en \`Project/Sources\`.
`,
    'editors.method': 'Método 4D',
    'commands.debugCategory': 'Depuración',
    'commands.format': 'Formatear documento',
    'commands.debugStart': 'Iniciar depuración',
    'commands.debugStop': 'Detener depuración',
    'views.debug': 'Depuración',
    'debug.label': 'Depurador 4D',
    'settings.title': 'Editor de métodos',
    'config.formatOnSave.description': 'Formatear archivos .4dm automáticamente al guardar',
    'config.minimap.description': 'Mostrar el minimapa del editor',
    'config.wordWrap.description': 'Ajustar líneas largas en el editor de métodos',
    'debug.attach': 'Adjuntar',
    'debug.stop': 'Detener',
    'debug.stepOver': 'Paso a paso',
    'debug.stepIn': 'Paso a paso interno',
    'debug.callStack': 'Pila de llamadas',
  },
  it: {
    'meta.displayName': 'Editor di metodi 4D',
    'meta.description': 'Editor Monaco per metodi .4dm con integrazione LSP.',
    readme: `# Editor di metodi 4D

Editor basato su Monaco per metodi \`.4dm\` e origini 4D correlate.

## Funzionalità

- Evidenziazione della sintassi e integrazione dell’editor per i metodi 4D
- Funziona con il language server per completamenti e diagnostica quando LSP è disponibile
- Supporta più gruppi di editor (stesso file in più riquadri)

## Associazioni di file

Principalmente file di metodo \`.4dm\` in \`Project/Sources\`.
`,
    'editors.method': 'Metodo 4D',
    'commands.debugCategory': 'Debug',
    'commands.format': 'Formatta documento',
    'commands.debugStart': 'Avvia debug',
    'commands.debugStop': 'Interrompi debug',
    'views.debug': 'Debug',
    'debug.label': 'Debugger 4D',
    'settings.title': 'Editor di metodi',
    'config.formatOnSave.description': 'Formatta i file .4dm automaticamente al salvataggio',
    'config.minimap.description': 'Mostra la minimappa dell’editor',
    'config.wordWrap.description': 'A capo automatico nell’editor di metodi',
    'debug.attach': 'Collega',
    'debug.stop': 'Stop',
    'debug.stepOver': 'Passo successivo',
    'debug.stepIn': 'Passo interno',
    'debug.callStack': 'Stack delle chiamate',
  },
})
