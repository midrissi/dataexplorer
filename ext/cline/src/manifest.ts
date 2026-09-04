import type { ExtensionManifest } from '@4d/ide-extension-api'
import { clineMessages } from './messages'

export const EXT_ID = 'user.cline'
export const SIDEBAR_ID = 'user.cline'
export const REVIEW_EDITOR_ID = 'user.cline.review'
export const SIDECAR_EXECUTABLE_ID = 'user.cline.sidecar'
export const COMMIT_MESSAGE_PROVIDER_ID = 'user.cline.commitMessage'

export const contributes: ExtensionManifest = {
  id: EXT_ID,
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: 'Local',
  environments: ['desktop'],
  icon: 'bot',
  messages: clineMessages,
  contributes: {
    ai: {
      packs: [{ id: 'user.cline', path: 'ai', priority: 100 }],
    },
    views: {
      sidebar: [{ id: SIDEBAR_ID, title: 'sidebar.title', icon: 'bot' }],
    },
    editors: [
      {
        id: REVIEW_EDITOR_ID,
        label: 'review.label',
        filenamePatterns: ['**/.cline-review/**'],
        priority: 50,
      },
    ],
    commands: [
      {
        id: 'user.cline.focusSidebar',
        title: 'commands.focusSidebar',
        category: 'commands.category',
      },
      {
        id: 'user.cline.newSession',
        title: 'commands.newSession',
        category: 'commands.category',
      },
      {
        id: 'user.cline.addToChat',
        title: 'commands.addToChat',
        category: 'commands.category',
      },
    ],
    titleBar: [
      {
        id: 'user.cline.open',
        title: 'commands.focusSidebar',
        icon: 'bot',
        command: 'user.cline.focusSidebar',
        alignment: 'right',
        priority: 20,
      },
    ],
    executables: [
      {
        id: SIDECAR_EXECUTABLE_ID,
        path: 'dist/sidecar',
        title: 'executables.sidecar',
      },
    ],
    scm: {
      commitMessage: [
        { id: COMMIT_MESSAGE_PROVIDER_ID, title: 'scm.commitMessage', priority: 100 },
      ],
    },
    settings: [{ id: EXT_ID, title: 'meta.displayName', order: 85 }],
    menus: {
      'explorer/context': [
        {
          command: 'user.cline.addToChat',
          when: '!explorerResourceIsFolder',
          group: 'navigation',
          order: 50,
        },
      ],
    },
    configuration: {
      title: 'meta.displayName',
      properties: {
        provider: {
          type: 'string',
          default: 'anthropic',
          enum: ['anthropic', 'openai-native', 'openrouter'],
          enumLabels: ['Anthropic', 'OpenAI', 'OpenRouter'],
          description: 'settings.provider',
          order: 1,
          setup: true,
        },
        model: {
          type: 'string',
          default: 'claude-sonnet-4-6',
          description: 'settings.modelHint',
          order: 2,
          setup: true,
        },
        apiKey: {
          type: 'string',
          default: '',
          description: 'settings.apiKey',
          order: 3,
          setup: true,
          secret: true,
        },
        fastModel: {
          type: 'string',
          default: '',
          description: 'settings.fastModel',
          order: 4,
        },
        routing: {
          type: 'string',
          default: 'auto',
          enum: ['auto', 'fixed', 'alwaysStrong', 'alwaysFast'],
          enumLabels: [
            'settings.routing.auto',
            'settings.routing.fixed',
            'settings.routing.alwaysStrong',
            'settings.routing.alwaysFast',
          ],
          description: 'settings.routing',
          order: 5,
        },
        compaction: {
          type: 'boolean',
          default: true,
          description: 'settings.compaction',
          order: 6,
        },
        showCost: {
          type: 'boolean',
          default: true,
          description: 'settings.showCost',
          order: 7,
        },
      },
    },
  },
}
