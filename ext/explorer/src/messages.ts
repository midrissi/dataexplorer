import { defineExtensionMessages } from '@4d/ide-extension-api'

const en = {
  'meta.displayName': 'Project Explorer',
  'meta.description': 'Browse and open files in the active 4D project.',
  readme: `# Project Explorer

Browse and open files in the active 4D project.

## Features

- Project tree with folder expansion and reveal-active-file
- Database package folders (Project, Resources, WebFolder)
- Open files into editor groups (including drag-and-drop onto editors and folders)
- New file / folder / method / class, rename, delete, cut / copy / paste
- Open With… from the context menu
- Configurable exclude globs, folder-first sorting, and auto-reveal
- 4D-aware file icons for methods, classes, forms, and catalogs

## Settings

Open **Settings → Explorer** to adjust exclude patterns and tree behavior.
`,
  'views.sidebar': 'Explorer',
  'editors.image': 'Image Preview',
  'editors.pdf': 'PDF Preview',
  'editors.csv': 'CSV Preview',
  'settings.title': 'Explorer',
  'config.excludeGlobs.description':
    'Glob patterns for files and folders hidden in the project tree (one pattern per line). Examples: **/.git/**, **/node_modules/**, DerivedData/**',
  'config.autoReveal.description': 'Reveal the active file in the project tree',
  'config.sortFoldersFirst.description': 'Sort folders before files in the tree',
}

export const explorerMessages = defineExtensionMessages(en, {
  fr: {
    'meta.displayName': 'Explorateur de projet',
    'meta.description': 'Parcourir et ouvrir les fichiers du projet 4D actif.',
    readme: `# Explorateur de projet

Parcourez et ouvrez les fichiers du projet 4D actif.

## Fonctionnalités

- Arborescence avec expansion des dossiers et révélation du fichier actif
- Dossiers du package base (Project, Resources, WebFolder)
- Ouverture des fichiers dans des groupes d’éditeurs (y compris glisser-déposer)
- Nouveau fichier / dossier / méthode / classe, renommer, supprimer, couper / copier / coller
- Ouvrir avec… depuis le menu contextuel
- Motifs d’exclusion, tri dossiers en premier et révélation automatique
- Icônes de fichiers 4D pour méthodes, classes, formulaires et catalogues

## Réglages

Ouvrez **Réglages → Explorateur** pour ajuster les motifs d’exclusion et le comportement de l’arbre.
`,
    'views.sidebar': 'Explorateur',
    'editors.image': 'Aperçu d’image',
    'editors.pdf': 'Aperçu PDF',
    'editors.csv': 'Aperçu CSV',
    'settings.title': 'Explorateur',
    'config.excludeGlobs.description':
      'Motifs glob des fichiers et dossiers masqués dans l’arbre (un motif par ligne). Exemples : **/.git/**, **/node_modules/**, DerivedData/**',
    'config.autoReveal.description': 'Révéler le fichier actif dans l’arbre du projet',
    'config.sortFoldersFirst.description': 'Trier les dossiers avant les fichiers dans l’arbre',
  },
  nl: {
    'meta.displayName': 'Projectverkenner',
    'meta.description': 'Blader door en open bestanden in het actieve 4D-project.',
    readme: `# Projectverkenner

Blader door en open bestanden in het actieve 4D-project.

## Functies

- Projectboom met mapuitvouwen en actief bestand tonen
- Databasepakketmappen (Project, Resources, WebFolder)
- Bestanden openen in editorgroepen (inclusief slepen en neerzetten)
- Nieuw bestand / map / method / class, hernoemen, verwijderen, knippen / kopiëren / plakken
- Openen met… vanuit het contextmenu
- Uitsluitingspatronen, mappen eerst sorteren en automatisch tonen
- 4D-bestandsiconen voor methods, classes, formulieren en catalogi

## Instellingen

Open **Instellingen → Verkenner** om uitsluitingspatronen en boomgedrag aan te passen.
`,
    'views.sidebar': 'Verkenner',
    'editors.image': 'Afbeeldingsvoorbeeld',
    'editors.pdf': 'PDF-voorbeeld',
    'editors.csv': 'CSV-voorbeeld',
    'settings.title': 'Verkenner',
    'config.excludeGlobs.description':
      'Globpatronen voor bestanden en mappen die in de projectboom verborgen zijn (één patroon per regel).',
    'config.autoReveal.description': 'Toon het actieve bestand in de projectboom',
    'config.sortFoldersFirst.description': 'Sorteer mappen vóór bestanden in de boom',
  },
  de: {
    'meta.displayName': 'Projekt-Explorer',
    'meta.description': 'Dateien im aktiven 4D-Projekt durchsuchen und öffnen.',
    readme: `# Projekt-Explorer

Dateien im aktiven 4D-Projekt durchsuchen und öffnen.

## Funktionen

- Projektbaum mit Ordnererweiterung und Anzeige der aktiven Datei
- Datenbankpaket-Ordner (Project, Resources, WebFolder)
- Dateien in Editorgruppen öffnen (einschließlich Drag-and-Drop)
- Neue Datei / Ordner / Methode / Klasse, umbenennen, löschen, ausschneiden / kopieren / einfügen
- Öffnen mit… im Kontextmenü
- Ausschlussmuster, Ordner zuerst sortieren und automatische Anzeige
- 4D-Dateisymbole für Methoden, Klassen, Formulare und Kataloge

## Einstellungen

Öffnen Sie **Einstellungen → Explorer**, um Ausschlussmuster und Baumverhalten anzupassen.
`,
    'views.sidebar': 'Explorer',
    'editors.image': 'Bildvorschau',
    'editors.pdf': 'PDF-Vorschau',
    'editors.csv': 'CSV-Vorschau',
    'settings.title': 'Explorer',
    'config.excludeGlobs.description':
      'Glob-Muster für Dateien und Ordner, die im Projektbaum ausgeblendet werden (ein Muster pro Zeile).',
    'config.autoReveal.description': 'Aktive Datei im Projektbaum anzeigen',
    'config.sortFoldersFirst.description': 'Ordner vor Dateien im Baum sortieren',
  },
  es: {
    'meta.displayName': 'Explorador de proyecto',
    'meta.description': 'Examinar y abrir archivos del proyecto 4D activo.',
    readme: `# Explorador de proyecto

Examine y abra archivos del proyecto 4D activo.

## Características

- Árbol del proyecto con expansión de carpetas y revelación del archivo activo
- Carpetas del paquete de base de datos (Project, Resources, WebFolder)
- Abrir archivos en grupos de editores (incluido arrastrar y soltar)
- Archivo / carpeta / método / clase nuevo, renombrar, eliminar, cortar / copiar / pegar
- Abrir con… desde el menú contextual
- Patrones de exclusión, carpetas primero y revelación automática
- Iconos de archivo 4D para métodos, clases, formularios y catálogos

## Ajustes

Abra **Ajustes → Explorador** para ajustar los patrones de exclusión y el comportamiento del árbol.
`,
    'views.sidebar': 'Explorador',
    'editors.image': 'Vista previa de imagen',
    'editors.pdf': 'Vista previa PDF',
    'editors.csv': 'Vista previa CSV',
    'settings.title': 'Explorador',
    'config.excludeGlobs.description':
      'Patrones glob de archivos y carpetas ocultos en el árbol (un patrón por línea).',
    'config.autoReveal.description': 'Revelar el archivo activo en el árbol del proyecto',
    'config.sortFoldersFirst.description': 'Ordenar carpetas antes que archivos en el árbol',
  },
  it: {
    'meta.displayName': 'Esplora progetto',
    'meta.description': 'Sfoglia e apri i file del progetto 4D attivo.',
    readme: `# Esplora progetto

Sfoglia e apri i file del progetto 4D attivo.

## Funzionalità

- Albero del progetto con espansione delle cartelle e rivelazione del file attivo
- Cartelle del pacchetto database (Project, Resources, WebFolder)
- Apertura dei file nei gruppi di editor (incluso il trascinamento)
- Nuovo file / cartella / metodo / classe, rinomina, elimina, taglia / copia / incolla
- Apri con… dal menu contestuale
- Pattern di esclusione, cartelle prima e rivelazione automatica
- Icone file 4D per metodi, classi, form e cataloghi

## Impostazioni

Apri **Impostazioni → Esplora** per regolare i pattern di esclusione e il comportamento dell’albero.
`,
    'views.sidebar': 'Esplora',
    'editors.image': 'Anteprima immagine',
    'editors.pdf': 'Anteprima PDF',
    'editors.csv': 'Anteprima CSV',
    'settings.title': 'Esplora',
    'config.excludeGlobs.description':
      'Pattern glob di file e cartelle nascosti nell’albero (un pattern per riga).',
    'config.autoReveal.description': 'Rivela il file attivo nell’albero del progetto',
    'config.sortFoldersFirst.description': 'Ordina le cartelle prima dei file nell’albero',
  },
})
