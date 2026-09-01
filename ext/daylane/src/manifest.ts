import type { ExtensionManifest } from '@4d/ide-extension-api'
import { daylaneMessages } from './messages'

export const contributes: ExtensionManifest = {
  id: 'user.daylane',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.3.2',
  publisher: 'Local',
  environments: ['browser', 'desktop'],
  icon: 'kanban',
  messages: daylaneMessages,
  contributes: {
    ai: {
      packs: [{ id: 'user.daylane', path: 'ai', priority: 40 }],
    },
    validation: [
      {
        id: '4dnotes',
        pattern: '**/*.4dnotes',
        strategy: 'schema',
        schema: 'ai/schemas/4dnotes.schema.json',
        hint: 'Daylane board JSON — version 1 object with lists[] and notes[]; must parse as valid JSON.',
      },
    ],
    languages: [
      {
        id: 'json',
        extensions: ['.4dnotes'],
        aliases: ['JSON'],
      },
    ],
    editors: [
      {
        id: 'user.daylane',
        label: 'meta.displayName',
        filenamePatterns: ['**/*.4dnotes'],
        priority: 20,
        documentHistory: true,
      },
    ],
    views: {
      sidebar: [{ id: 'user.daylane', title: 'sidebar.title', icon: 'kanban' }],
    },
    commands: [
      {
        id: 'user.daylane.newFile',
        title: 'commands.newFile',
        category: 'commands.category',
      },
      {
        id: 'user.daylane.openFile',
        title: 'commands.openFile',
        category: 'commands.category',
      },
      {
        id: 'user.daylane.addNote',
        title: 'commands.addNote',
        category: 'commands.category',
      },
      {
        id: 'user.daylane.focusSidebar',
        title: 'commands.focusSidebar',
        category: 'commands.category',
      },
      {
        id: 'user.daylane.insertQuickNote',
        title: 'commands.insertQuickNote',
        category: 'commands.category',
      },
    ],
    keybindings: [
      {
        command: 'user.daylane.addNote',
        key: 'cmd+shift+n',
      },
      {
        command: 'user.daylane.focusSidebar',
        key: 'cmd+shift+alt+n',
      },
    ],
    menus: {
      'explorer/context': [
        {
          command: 'user.daylane.newFile',
          when: 'explorerResourceIsFolder',
          group: '1_notes',
          order: 1,
        },
        {
          command: 'user.daylane.openFile',
          when: 'resourceExtname == .4dnotes',
          group: '1_notes',
          order: 1,
        },
        {
          command: 'user.daylane.insertQuickNote',
          when: 'resourceExtname == .4dnotes',
          group: '1_notes',
          order: 2,
        },
      ],
    },
    fileIcons: [
      {
        pattern: '**/Notes',
        icon: 'sticky-note',
        color: 'text-sky-600 dark:text-sky-400',
        priority: 30,
        when: 'directory',
      },
      {
        pattern: '**/*.4dnotes',
        icon: 'kanban',
        color: 'text-sky-600 dark:text-sky-400',
        priority: 40,
      },
    ],
    explorerFolders: [
      {
        name: 'Notes',
        path: 'Project/Notes',
        base: 'package',
        labelKey: 'explorer.folder.notes',
        after: 'WebFolder',
      },
    ],
    statusBar: [{ id: 'user.daylane', alignment: 'right', priority: 5 }],
    settings: [{ id: 'user.daylane', title: 'meta.displayName', order: 90 }],
    configuration: {
      title: 'meta.displayName',
      properties: {
        showTimestamps: {
          type: 'boolean',
          default: true,
          description: 'settings.showTimestamps',
          order: 1,
        },
        confirmDelete: {
          type: 'boolean',
          default: true,
          description: 'settings.confirmDelete',
          order: 2,
        },
        defaultColor: {
          type: 'string',
          default: 'random',
          enum: ['random', 'amber', 'sky', 'emerald', 'rose', 'violet'],
          enumLabels: [
            'settings.color.random',
            'settings.color.amber',
            'settings.color.sky',
            'settings.color.emerald',
            'settings.color.rose',
            'settings.color.violet',
          ],
          description: 'settings.defaultColor',
          order: 3,
        },
      },
    },
  },
}
