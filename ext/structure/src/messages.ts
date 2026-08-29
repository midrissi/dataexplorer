import { defineExtensionMessages } from '@4d/ide-extension-api'

const en = {
  'meta.displayName': 'Structure Editor',
  'meta.description': 'Editor for catalog.4DCatalog structure documents.',
  readme: `# Structure Editor

Visual / structured editing for the 4D catalog (\`catalog.4DCatalog\`) and related structure views.

## Features

- Dedicated editor contribution for structure documents
- Integrates with the workbench editor resolver by filename pattern

Open a catalog file from the Explorer to use this editor when registered.
`,
  'editors.structure': 'Structure',
  'commands.category': 'Structure',
  'commands.open': 'Open Structure',
  'settings.title': 'Structure',
  'config.showFieldTypes.description': 'Show field types in the structure editor',
}

export const structureMessages = defineExtensionMessages(en, {
  fr: {
    'meta.displayName': 'Éditeur de structure',
    'meta.description': 'Éditeur des documents de structure catalog.4DCatalog.',
    readme: `# Éditeur de structure

Édition visuelle / structurée du catalogue 4D (\`catalog.4DCatalog\`) et des vues de structure associées.

## Fonctionnalités

- Contribution d’éditeur dédiée aux documents de structure
- Intégration au résolveur d’éditeurs du workbench par motif de nom de fichier

Ouvrez un fichier catalogue depuis l’Explorateur pour utiliser cet éditeur.
`,
    'editors.structure': 'Structure',
    'commands.category': 'Structure',
    'commands.open': 'Ouvrir la structure',
    'settings.title': 'Structure',
    'config.showFieldTypes.description': 'Afficher les types de champs dans l’éditeur de structure',
  },
  nl: {
    'meta.displayName': 'Structuureditor',
    'meta.description': 'Editor voor catalog.4DCatalog-structuurdocumenten.',
    readme: `# Structuureditor

Visuele / gestructureerde bewerking van de 4D-catalogus (\`catalog.4DCatalog\`) en gerelateerde structuurweergaven.

## Functies

- Toegewijde editorbijdrage voor structuurdocumenten
- Integreert met de workbench-editorresolver via bestandsnaampatroon

Open een catalogusbestand vanuit de Verkenner om deze editor te gebruiken.
`,
    'editors.structure': 'Structuur',
    'commands.category': 'Structuur',
    'commands.open': 'Structuur openen',
    'settings.title': 'Structuur',
    'config.showFieldTypes.description': 'Veldtypen tonen in de structuureditor',
  },
  de: {
    'meta.displayName': 'Struktureditor',
    'meta.description': 'Editor für catalog.4DCatalog-Strukturdokumente.',
    readme: `# Struktureditor

Visuelle / strukturierte Bearbeitung des 4D-Katalogs (\`catalog.4DCatalog\`) und zugehöriger Strukturansichten.

## Funktionen

- Dedizierter Editorbeitrag für Strukturdokumente
- Integration in den Workbench-Editor-Resolver über Dateinamensmuster

Öffnen Sie eine Katalogdatei im Explorer, um diesen Editor zu verwenden.
`,
    'editors.structure': 'Struktur',
    'commands.category': 'Struktur',
    'commands.open': 'Struktur öffnen',
    'settings.title': 'Struktur',
    'config.showFieldTypes.description': 'Feldtypen im Struktureditor anzeigen',
  },
  es: {
    'meta.displayName': 'Editor de estructura',
    'meta.description': 'Editor de documentos de estructura catalog.4DCatalog.',
    readme: `# Editor de estructura

Edición visual / estructurada del catálogo 4D (\`catalog.4DCatalog\`) y vistas de estructura relacionadas.

## Características

- Contribución de editor dedicada a documentos de estructura
- Se integra con el resolvedor de editores del workbench por patrón de nombre

Abra un archivo de catálogo desde el Explorador para usar este editor.
`,
    'editors.structure': 'Estructura',
    'commands.category': 'Estructura',
    'commands.open': 'Abrir estructura',
    'settings.title': 'Estructura',
    'config.showFieldTypes.description': 'Mostrar tipos de campo en el editor de estructura',
  },
  it: {
    'meta.displayName': 'Editor di struttura',
    'meta.description': 'Editor per i documenti di struttura catalog.4DCatalog.',
    readme: `# Editor di struttura

Modifica visiva / strutturata del catalogo 4D (\`catalog.4DCatalog\`) e delle viste di struttura correlate.

## Funzionalità

- Contributo editor dedicato ai documenti di struttura
- Si integra con il resolver degli editor del workbench tramite pattern di nome file

Apri un file catalogo da Esplora per usare questo editor.
`,
    'editors.structure': 'Struttura',
    'commands.category': 'Struttura',
    'commands.open': 'Apri struttura',
    'settings.title': 'Struttura',
    'config.showFieldTypes.description': 'Mostra i tipi di campo nell’editor di struttura',
  },
})
