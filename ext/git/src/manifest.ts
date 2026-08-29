import type { ExtensionManifest } from '@4d/ide-extension-api'
import { gitMessages } from './messages'

export const EXT_ID = '4d.git'
export const DIFF_EDITOR_ID = '4d.git.diff'
export const HISTORY_PANEL_ID = '4d.git.history'
export const STATUS_BRANCH_ID = '4d.git.branch'
export const STATUS_SYNC_ID = '4d.git.syncStatus'
export const BRANCHES_PALETTE_MODE_ID = '4d.git.branches'

export const contributes: ExtensionManifest = {
  id: EXT_ID,
  displayName: 'Git',
  description: 'Source Control — changes, branches, history, stash, and remotes.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'git-branch',
  messages: gitMessages,
  contributes: {
    views: {
      sidebar: [{ id: EXT_ID, title: 'Source Control', icon: 'git-branch' }],
      panel: [{ id: HISTORY_PANEL_ID, title: 'Git History', icon: 'history' }],
    },
    editors: [
      {
        id: DIFF_EDITOR_ID,
        label: 'Git Diff',
        filenamePatterns: ['**/.git/4d-ide-diffs/**'],
        priority: 100,
      },
    ],
    statusBar: [
      {
        id: STATUS_BRANCH_ID,
        alignment: 'left',
        priority: 100,
      },
      {
        id: STATUS_SYNC_ID,
        alignment: 'left',
        priority: 95,
      },
    ],
    paletteModes: [
      {
        id: BRANCHES_PALETTE_MODE_ID,
        title: 'palette.checkoutBranch',
        hint: 'palette.checkoutBranchHint',
        placeholder: 'palette.placeholderBranches',
        icon: 'git-branch',
      },
    ],
    commands: [
      { id: '4d.git.refresh', title: 'Refresh', category: 'commands.category' },
      { id: '4d.git.commit', title: 'Commit', category: 'commands.category' },
      { id: '4d.git.amend', title: 'Commit (Amend)', category: 'commands.category' },
      { id: '4d.git.stage', title: 'Stage', category: 'commands.category' },
      { id: '4d.git.unstage', title: 'Unstage', category: 'commands.category' },
      { id: '4d.git.stageAll', title: 'Stage All Changes', category: 'commands.category' },
      { id: '4d.git.unstageAll', title: 'Unstage All', category: 'commands.category' },
      { id: '4d.git.discard', title: 'Discard Changes', category: 'commands.category' },
      { id: '4d.git.openDiff', title: 'Open Changes', category: 'commands.category' },
      { id: '4d.git.fetch', title: 'Fetch', category: 'commands.category' },
      { id: '4d.git.pull', title: 'Pull', category: 'commands.category' },
      { id: '4d.git.push', title: 'Push', category: 'commands.category' },
      { id: '4d.git.sync', title: 'Sync', category: 'commands.category' },
      {
        id: '4d.git.checkout',
        title: 'commands.checkout',
        category: 'commands.category',
      },
      { id: '4d.git.createBranch', title: 'Create Branch…', category: 'commands.category' },
      { id: '4d.git.stash', title: 'Stash', category: 'commands.category' },
      { id: '4d.git.stashPop', title: 'Pop Stash', category: 'commands.category' },
      { id: '4d.git.showHistory', title: 'Show Git History', category: 'commands.category' },
      { id: '4d.git.cherryPick', title: 'Cherry-Pick Commit', category: 'commands.category' },
      { id: '4d.git.revert', title: 'Revert Commit', category: 'commands.category' },
      { id: '4d.git.blame', title: 'Toggle Git Blame', category: 'commands.category' },
      { id: '4d.git.focusSidebar', title: 'Focus Source Control', category: 'commands.category' },
      { id: '4d.git.init', title: 'Initialize Repository', category: 'commands.category' },
    ],
    keybindings: [
      { command: '4d.git.commit', key: 'cmd+enter', when: 'gitCommitBox' },
      { command: '4d.git.focusSidebar', key: 'cmd+shift+g' },
    ],
    menus: {
      'explorer/context': [
        {
          command: '4d.git.openDiff',
          group: '2_git',
          when: '!explorerResourceIsFolder',
        },
        {
          command: '4d.git.stage',
          group: '2_git',
          when: '!explorerResourceIsFolder',
        },
        {
          command: '4d.git.discard',
          group: '2_git',
          when: '!explorerResourceIsFolder',
        },
        {
          command: '4d.git.blame',
          group: '2_git',
          when: '!explorerResourceIsFolder',
        },
      ],
    },
    settings: [{ id: EXT_ID, title: 'Git', order: 25 }],
    configuration: {
      properties: {
        path: {
          type: 'string',
          default: 'git',
          description: 'Path to the git executable (basename must be git).',
          order: 0,
        },
        autofetchSeconds: {
          type: 'number',
          default: 0,
          description: 'Auto-fetch interval in seconds (0 disables).',
          order: 10,
        },
        confirmDiscard: {
          type: 'boolean',
          default: true,
          description: 'Confirm before discarding local changes.',
          order: 20,
        },
        confirmForcePush: {
          type: 'boolean',
          default: true,
          description: 'Confirm before force-with-lease push.',
          order: 30,
        },
        outputVerbosity: {
          type: 'string',
          enum: ['off', 'info', 'verbose', 'trace'],
          enumLabels: ['Off', 'Info', 'Verbose', 'Trace'],
          default: 'info',
          description:
            'How much Git CLI activity is written to the Output panel. Verbose logs every command with expandable stdout/stderr.',
          order: 40,
        },
      },
    },
  },
}
