import type { ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'
import { FOURD_PROJECT_FILE_ICONS } from './fourd-file-icons'
import { MEDIA_FILE_ICONS } from './media-file-icons'

export const contributes: ExtensionManifest = {
  id: '4d.explorer',
  displayName: 'Project Explorer',
  description: 'Browse and open files in the active 4D project.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'folder-tree',
  readme,
  contributes: {
    views: {
      sidebar: [{ id: '4d.explorer', title: 'Explorer', icon: 'folder' }],
    },
    editors: [
      {
        id: '4d.explorer.image',
        label: 'Image Preview',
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
        label: 'PDF Preview',
        filenamePatterns: ['**/*.pdf'],
        priority: 40,
      },
      {
        id: '4d.explorer.csv',
        label: 'CSV Preview',
        filenamePatterns: ['**/*.csv', '**/*.tsv'],
        priority: 40,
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
      { id: '4d.explorer.copy', title: 'Copy', category: 'Explorer' },
      { id: '4d.explorer.cut', title: 'Cut', category: 'Explorer' },
      { id: '4d.explorer.paste', title: 'Paste', category: 'Explorer' },
      { id: '4d.explorer.move', title: 'Move', category: 'Explorer' },
      { id: '4d.explorer.openWith', title: 'Open With…', category: 'Explorer' },
    ],
    settings: [{ id: '4d.explorer', title: 'Explorer', order: 10 }],
    fileIcons: [...MEDIA_FILE_ICONS, ...FOURD_PROJECT_FILE_ICONS],
    configuration: {
      properties: {
        excludeGlobs: {
          type: 'array',
          default: ['**/.git/**', '**/node_modules/**', '**/DerivedData/**', '**/.DS_Store'],
          description:
            'Glob patterns for files and folders hidden in the project tree (one pattern per line). Examples: **/.git/**, **/node_modules/**, DerivedData/**',
          order: 0,
        },
        autoReveal: {
          type: 'boolean',
          default: true,
          description: 'Reveal the active file in the project tree',
          order: 10,
        },
        sortFoldersFirst: {
          type: 'boolean',
          default: true,
          description: 'Sort folders before files in the tree',
          order: 20,
        },
      },
    },
  },
}
