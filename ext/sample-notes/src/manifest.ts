import type { ExtensionManifest } from '@4d/ide-extension-api'

export const contributes: ExtensionManifest = {
  id: 'user.sample-notes',
  displayName: 'Daylane',
  description:
    'Daily kanban for sticky tasks — Later → Today → Doing → Done. Drag stickers across lanes to stay productive.',
  version: '0.3.2',
  publisher: 'Local',
  environments: ['browser', 'desktop'],
  icon: 'kanban',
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
        label: 'Daylane',
        filenamePatterns: ['**/*.4dnotes'],
        priority: 20,
        documentHistory: true,
      },
    ],
    views: {
      sidebar: [{ id: 'user.sample-notes', title: 'Daylane', icon: 'kanban' }],
    },
    commands: [
      {
        id: 'user.sample-notes.newFile',
        title: 'New Daylane Board',
        category: 'Daylane',
      },
      {
        id: 'user.sample-notes.openFile',
        title: 'Open Daylane Board',
        category: 'Daylane',
      },
      {
        id: 'user.sample-notes.addNote',
        title: 'Add Task to Today',
        category: 'Daylane',
      },
      {
        id: 'user.sample-notes.focusSidebar',
        title: 'Focus Daylane Sidebar',
        category: 'Daylane',
      },
      {
        id: 'user.sample-notes.insertQuickNote',
        title: 'Insert Quick Task',
        category: 'Daylane',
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
    settings: [{ id: 'user.sample-notes', title: 'Daylane', order: 90 }],
    configuration: {
      title: 'Daylane',
      properties: {
        showTimestamps: {
          type: 'boolean',
          default: true,
          description: 'Show last-updated timestamps on task stickers',
          order: 1,
        },
        confirmDelete: {
          type: 'boolean',
          default: true,
          description: 'Ask before deleting a task',
          order: 2,
        },
        defaultColor: {
          type: 'string',
          default: 'random',
          enum: ['random', 'amber', 'sky', 'emerald', 'rose', 'violet'],
          enumLabels: ['Random', 'Amber', 'Sky', 'Emerald', 'Rose', 'Violet'],
          description: 'Color for newly created task stickers',
          order: 3,
        },
      },
    },
  },
}
