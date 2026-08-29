import { defineExtensionMessages } from '@4d/ide-extension-api'

const en = {
  'meta.displayName': 'Workbench',
  'meta.description': 'Core IDE shell provided by @4d/ide-host.',
  readme: `# Workbench

Core IDE shell provided by \`@4d/ide-host\`.

## Features

- Text editor fallback for any file
- Built-in languages: plaintext, JSON, XML (including \`.4DCatalog\` / \`.4DSettings\`)
- Tabs, editor groups / splits, command palette, title bar, status bar
- Project session persistence (open tabs, layout, dirty buffers)

## Note

The workbench extension is **required** and cannot be disabled or uninstalled.
`,
  'editors.text': 'Text Editor',
  'languages.plaintext': 'Plain Text',
}

export const workbenchMessages = defineExtensionMessages(en, {
  fr: {
    'meta.displayName': 'Workbench',
    'meta.description': 'Coque principale de l’IDE fournie par @4d/ide-host.',
    readme: `# Workbench

Coque principale de l’IDE fournie par \`@4d/ide-host\`.

## Fonctionnalités

- Éditeur de texte de repli pour tout fichier
- Langages intégrés : texte brut, JSON, XML (y compris \`.4DCatalog\` / \`.4DSettings\`)
- Onglets, groupes d’éditeurs / scissions, palette de commandes, barre de titre, barre d’état
- Persistance de session projet (onglets ouverts, disposition, tampons modifiés)

## Note

L’extension workbench est **requise** et ne peut pas être désactivée ni désinstallée.
`,
    'editors.text': 'Éditeur de texte',
    'languages.plaintext': 'Texte brut',
  },
  nl: {
    'meta.displayName': 'Workbench',
    'meta.description': 'Kern-IDE-schil geleverd door @4d/ide-host.',
    readme: `# Workbench

Kern-IDE-schil geleverd door \`@4d/ide-host\`.

## Functies

- Teksteditor als terugval voor elk bestand
- Ingebouwde talen: platte tekst, JSON, XML (inclusief \`.4DCatalog\` / \`.4DSettings\`)
- Tabbladen, editorgroepen / splitsingen, opdrachtpalet, titelbalk, statusbalk
- Projectsessieduurzaamheid (open tabbladen, indeling, gewijzigde buffers)

## Opmerking

De workbench-extensie is **vereist** en kan niet worden uitgeschakeld of verwijderd.
`,
    'editors.text': 'Teksteditor',
    'languages.plaintext': 'Platte tekst',
  },
  de: {
    'meta.displayName': 'Workbench',
    'meta.description': 'Kern-IDE-Hülle von @4d/ide-host.',
    readme: `# Workbench

Kern-IDE-Hülle von \`@4d/ide-host\`.

## Funktionen

- Texteditor-Fallback für beliebige Dateien
- Eingebaute Sprachen: Klartext, JSON, XML (einschließlich \`.4DCatalog\` / \`.4DSettings\`)
- Registerkarten, Editorgruppen / Splits, Befehlspalette, Titelleiste, Statusleiste
- Projektsitzungspersistenz (offene Registerkarten, Layout, geänderte Puffer)

## Hinweis

Die Workbench-Erweiterung ist **erforderlich** und kann nicht deaktiviert oder deinstalliert werden.
`,
    'editors.text': 'Texteditor',
    'languages.plaintext': 'Klartext',
  },
  es: {
    'meta.displayName': 'Workbench',
    'meta.description': 'Núcleo del IDE proporcionado por @4d/ide-host.',
    readme: `# Workbench

Núcleo del IDE proporcionado por \`@4d/ide-host\`.

## Características

- Editor de texto de respaldo para cualquier archivo
- Lenguajes integrados: texto plano, JSON, XML (incluidos \`.4DCatalog\` / \`.4DSettings\`)
- Pestañas, grupos de editores / divisiones, paleta de comandos, barra de título, barra de estado
- Persistencia de sesión del proyecto (pestañas abiertas, diseño, búferes modificados)

## Nota

La extensión workbench es **obligatoria** y no se puede desactivar ni desinstalar.
`,
    'editors.text': 'Editor de texto',
    'languages.plaintext': 'Texto sin formato',
  },
  it: {
    'meta.displayName': 'Workbench',
    'meta.description': 'Shell principale dell’IDE fornita da @4d/ide-host.',
    readme: `# Workbench

Shell principale dell’IDE fornita da \`@4d/ide-host\`.

## Funzionalità

- Editor di testo di riserva per qualsiasi file
- Linguaggi integrati: testo semplice, JSON, XML (inclusi \`.4DCatalog\` / \`.4DSettings\`)
- Schede, gruppi di editor / split, tavolozza comandi, barra del titolo, barra di stato
- Persistenza della sessione di progetto (schede aperte, layout, buffer modificati)

## Nota

L’estensione workbench è **obbligatoria** e non può essere disattivata o disinstallata.
`,
    'editors.text': 'Editor di testo',
    'languages.plaintext': 'Testo semplice',
  },
})
