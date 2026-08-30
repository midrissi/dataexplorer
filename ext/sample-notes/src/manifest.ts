import type { ExtensionManifest } from '@4d/ide-extension-api'
import { daylaneMessages } from './messages'

export const contributes: ExtensionManifest = {
  id: 'user.sample-notes',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.3.2',
  publisher: 'Local',
  environments: ['browser', 'desktop'],
  icon: 'kanban',
  messages: daylaneMessages,
  contributes: {
    languages: [
      {
        id: 'json',
        extensions: ['.4dnotes'],
        aliases: ['JSON'],
      },
    ],
    editors: [
      {
        id: 'user.sample-notes',
        label: 'meta.displayName',
        filenamePatterns: ['**/*.4dnotes'],
        priority: 20,
        documentHistory: true,
      },
    ],
    views: {
      sidebar: [{ id: 'user.sample-notes', title: 'sidebar.title', icon: 'kanban' }],
    },
    commands: [
      {
        id: 'user.sample-notes.newFile',
        title: 'commands.newFile',
        category: 'commands.category',
      },
      {
        id: 'user.sample-notes.openFile',
        title: 'commands.openFile',
        category: 'commands.category',
      },
      {
        id: 'user.sample-notes.addNote',
        title: 'commands.addNote',
        category: 'commands.category',
      },
      {
        id: 'user.sample-notes.focusSidebar',
        title: 'commands.focusSidebar',
        category: 'commands.category',
      },
      {
        id: 'user.sample-notes.insertQuickNote',
        title: 'commands.insertQuickNote',
        category: 'commands.category',
      },
    ],
    keybindings: [
      {
        command: 'user.sample-notes.addNote',
        key: 'cmd+shift+n',
      },
      {
        command: 'user.sample-notes.focusSidebar',
        key: 'cmd+shift+alt+n',
      },
    ],
    menus: {
      'explorer/context': [
        {
          command: 'user.sample-notes.newFile',
          when: 'explorerResourceIsFolder',
          group: '1_notes',
          order: 1,
        },
        {
          command: 'user.sample-notes.openFile',
          when: 'resourceExtname == .4dnotes',
          group: '1_notes',
          order: 1,
        },
        {
          command: 'user.sample-notes.insertQuickNote',
          when: 'resourceExtname == .4dnotes',
          group: '1_notes',
          order: 2,
        },
      ],
    },
    fileIcons: [
      {
        pattern: '**/*.4dnotes',
        icon: 'kanban',
        color: 'text-sky-600 dark:text-sky-400',
        priority: 40,
      },
    ],
    statusBar: [{ id: 'user.sample-notes', alignment: 'right', priority: 5 }],
    settings: [{ id: 'user.sample-notes', title: 'meta.displayName', order: 90 }],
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
