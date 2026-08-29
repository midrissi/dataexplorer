import { defineExtensionMessages } from '@4d/ide-extension-api'

const en = {
  'meta.displayName': 'Project Settings',
  'meta.description': 'Editor for settings.4DSettings project preference files.',
  readme: `# Project Settings

Editor for \`settings.4DSettings\` project preference files.

## Features

- Dedicated pane for \`.4DSettings\` XML documents
- Higher priority than the generic text editor for matching paths

Open \`Project/Sources/settings.4DSettings\` (or any matching file) from the Explorer.
`,
  'editors.settings': '4D Settings',
}

export const projectSettingsMessages = defineExtensionMessages(en, {
  fr: {
    'meta.displayName': 'Réglages du projet',
    'meta.description': 'Éditeur des fichiers de préférences settings.4DSettings.',
    readme: `# Réglages du projet

Éditeur des fichiers de préférences \`settings.4DSettings\`.

## Fonctionnalités

- Volet dédié aux documents XML \`.4DSettings\`
- Priorité supérieure à l’éditeur de texte générique pour les chemins correspondants

Ouvrez \`Project/Sources/settings.4DSettings\` (ou tout fichier correspondant) depuis l’Explorateur.
`,
    'editors.settings': 'Réglages 4D',
  },
  nl: {
    'meta.displayName': 'Projectinstellingen',
    'meta.description': 'Editor voor settings.4DSettings-projectvoorkeuren.',
    readme: `# Projectinstellingen

Editor voor \`settings.4DSettings\`-projectvoorkeuren.

## Functies

- Toegewijd deelvenster voor \`.4DSettings\`-XML-documenten
- Hogere prioriteit dan de generieke teksteditor voor overeenkomende paden

Open \`Project/Sources/settings.4DSettings\` (of een overeenkomend bestand) vanuit de Verkenner.
`,
    'editors.settings': '4D-instellingen',
  },
  de: {
    'meta.displayName': 'Projekteinstellungen',
    'meta.description': 'Editor für settings.4DSettings-Projekteinstellungsdateien.',
    readme: `# Projekteinstellungen

Editor für \`settings.4DSettings\`-Projekteinstellungsdateien.

## Funktionen

- Dedizierter Bereich für \`.4DSettings\`-XML-Dokumente
- Höhere Priorität als der generische Texteditor für passende Pfade

Öffnen Sie \`Project/Sources/settings.4DSettings\` (oder eine passende Datei) im Explorer.
`,
    'editors.settings': '4D-Einstellungen',
  },
  es: {
    'meta.displayName': 'Ajustes del proyecto',
    'meta.description': 'Editor de archivos de preferencias settings.4DSettings.',
    readme: `# Ajustes del proyecto

Editor de archivos de preferencias \`settings.4DSettings\`.

## Características

- Panel dedicado a documentos XML \`.4DSettings\`
- Mayor prioridad que el editor de texto genérico para las rutas coincidentes

Abra \`Project/Sources/settings.4DSettings\` (o cualquier archivo coincidente) desde el Explorador.
`,
    'editors.settings': 'Ajustes 4D',
  },
  it: {
    'meta.displayName': 'Impostazioni di progetto',
    'meta.description': 'Editor per i file di preferenze settings.4DSettings.',
    readme: `# Impostazioni di progetto

Editor per i file di preferenze \`settings.4DSettings\`.

## Funzionalità

- Riquadro dedicato ai documenti XML \`.4DSettings\`
- Priorità maggiore rispetto all’editor di testo generico per i percorsi corrispondenti

Apri \`Project/Sources/settings.4DSettings\` (o qualsiasi file corrispondente) da Esplora.
`,
    'editors.settings': 'Impostazioni 4D',
  },
})
