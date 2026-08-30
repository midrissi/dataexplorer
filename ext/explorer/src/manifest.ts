import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readmeDe from '../README.de.md?raw'
import readmeEs from '../README.es.md?raw'
import readmeFr from '../README.fr.md?raw'
import readmeIt from '../README.it.md?raw'
import readme from '../README.md?raw'
import readmeNl from '../README.nl.md?raw'
import { FOURD_PROJECT_FILE_ICONS } from './fourd-file-icons'
import { MEDIA_FILE_ICONS } from './media-file-icons'
import { explorerMessages } from './messages'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const contributes: ExtensionManifest = {
  id: '4d.explorer',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['browser', 'desktop'],
  icon: 'folder-tree',
  ...docs,
  messages: explorerMessages,
  contributes: {
    views: {
      sidebar: [{ id: '4d.explorer', title: 'views.sidebar', icon: 'folder' }],
    },
    editors: [
      {
        id: '4d.explorer.image',
        label: 'editors.image',
        filenamePatterns: [
          '**/*.png',
          '**/*.jpg',
          '**/*.jpeg',
          '**/*.gif',
          '**/*.webp',
          '**/*.bmp',
          '**/*.ico',
          '**/*.svg',
          '**/*.tif',
          '**/*.tiff',
          '**/*.avif',
        ],
        priority: 40,
      },
      {
        id: '4d.explorer.pdf',
        label: 'editors.pdf',
        filenamePatterns: ['**/*.pdf'],
        priority: 40,
      },
      {
        id: '4d.explorer.csv',
        label: 'editors.csv',
        filenamePatterns: ['**/*.csv', '**/*.tsv'],
        priority: 40,
      },
      {
        id: '4d.explorer.markdown',
        label: 'editors.markdown',
        filenamePatterns: ['**/*.md', '**/*.markdown', '**/*.mdown'],
        priority: 40,
        documentHistory: true,
      },
    ],
    commands: [
      { id: '4d.explorer.refresh', title: 'Refresh Explorer', category: 'Explorer' },
      { id: '4d.explorer.openFile', title: 'Open File', category: 'Explorer' },
      { id: '4d.explorer.reveal', title: 'Reveal in Explorer', category: 'Explorer' },
      {
        id: '4d.explorer.revealInOs',
        title: 'Reveal in File Manager',
        category: 'Explorer',
      },
      {
        id: '4d.explorer.collapseAll',
        title: 'Collapse Folders in Explorer',
        category: 'Explorer',
      },
      { id: '4d.explorer.newFile', title: 'New File…', category: 'Explorer' },
      { id: '4d.explorer.newFolder', title: 'New Folder…', category: 'Explorer' },
      { id: '4d.explorer.newMethod', title: 'New Method…', category: 'Explorer' },
      { id: '4d.explorer.newClass', title: 'New Class…', category: 'Explorer' },
      { id: '4d.explorer.rename', title: 'Rename…', category: 'Explorer' },
      { id: '4d.explorer.delete', title: 'Delete…', category: 'Explorer' },
      { id: '4d.explorer.exclude', title: 'Exclude from Explorer', category: 'Explorer' },
      { id: '4d.explorer.copy', title: 'Copy', category: 'Explorer' },
      { id: '4d.explorer.cut', title: 'Cut', category: 'Explorer' },
      { id: '4d.explorer.paste', title: 'Paste', category: 'Explorer' },
      { id: '4d.explorer.move', title: 'Move', category: 'Explorer' },
      { id: '4d.explorer.openWith', title: 'Open With…', category: 'Explorer' },
      { id: '4d.explorer.ensureDir', title: 'Ensure Directory', category: 'Explorer' },
      { id: '4d.explorer.ensureEntry', title: 'Create Missing Entry', category: 'Explorer' },
    ],
    settings: [{ id: '4d.explorer', title: 'settings.title', order: 10 }],
    fileIcons: [...MEDIA_FILE_ICONS, ...FOURD_PROJECT_FILE_ICONS],
    configuration: {
      properties: {
        excludeGlobs: {
          type: 'array',
          default: [
            '**/.git/**',
            '**/node_modules/**',
            '**/DerivedData/**',
            '**/Data/**',
            '**/Libraries/**',
            '**/userPreferences.*/**',
            '**/.DS_Store',
          ],
          description: 'config.excludeGlobs.description',
          order: 0,
        },
        autoReveal: {
          type: 'boolean',
          default: true,
          description: 'config.autoReveal.description',
          order: 10,
        },
        sortFoldersFirst: {
          type: 'boolean',
          default: true,
          description: 'config.sortFoldersFirst.description',
          order: 20,
        },
        indentGuides: {
          type: 'boolean',
          default: true,
          description: 'config.indentGuides.description',
          order: 30,
        },
        indentSize: {
          type: 'string',
          default: 'md',
          enum: ['xs', 'sm', 'md', 'lg', 'xl'],
          enumLabels: [
            'config.indentSize.xs',
            'config.indentSize.sm',
            'config.indentSize.md',
            'config.indentSize.lg',
            'config.indentSize.xl',
          ],
          description: 'config.indentSize.description',
          order: 40,
        },
      },
    },
  },
}
