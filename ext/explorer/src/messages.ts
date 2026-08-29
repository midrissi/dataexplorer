import { defineExtensionMessages } from '@4d/ide-extension-api'

const en = {
  'meta.displayName': 'Project Explorer',
  'meta.description': 'Browse and open files in the active 4D project.',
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
