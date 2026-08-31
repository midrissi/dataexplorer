import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readmeDe from '../README.de.md?raw'
import readmeEs from '../README.es.md?raw'
import readmeFr from '../README.fr.md?raw'
import readmeIt from '../README.it.md?raw'
import readme from '../README.md?raw'
import readmeNl from '../README.nl.md?raw'
import { gitMessages } from './messages'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const EXT_ID = '4d.git'
export const DIFF_EDITOR_ID = '4d.git.diff'
export const MERGE_EDITOR_ID = '4d.git.merge'
export const HISTORY_PANEL_ID = '4d.git.history'
export const STATUS_BRANCH_ID = '4d.git.branch'
export const STATUS_SYNC_ID = '4d.git.syncStatus'
export const BRANCHES_PALETTE_MODE_ID = '4d.git.branches'

export const contributes: ExtensionManifest = {
  id: EXT_ID,
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['desktop'],
  icon: 'git-branch',
  ...docs,
  messages: gitMessages,
  contributes: {
    views: {
      sidebar: [{ id: EXT_ID, title: 'views.sidebar', icon: 'git-branch' }],
      panel: [{ id: HISTORY_PANEL_ID, title: 'views.history', icon: 'history' }],
    },
    editors: [
      {
        id: DIFF_EDITOR_ID,
        label: 'editors.diff',
        filenamePatterns: ['**/.git/4d-ide-diffs/**'],
        priority: 100,
      },
      {
        id: MERGE_EDITOR_ID,
        label: 'editors.merge',
        filenamePatterns: ['**/.git/4d-ide-merges/**'],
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
      { id: '4d.git.refresh', title: 'ui.refresh', category: 'commands.category' },
      { id: '4d.git.commit', title: 'ui.commit', category: 'commands.category' },
      { id: '4d.git.amend', title: 'commands.amend', category: 'commands.category' },
      { id: '4d.git.stage', title: 'ui.stage', category: 'commands.category' },
      { id: '4d.git.unstage', title: 'ui.unstage', category: 'commands.category' },
      { id: '4d.git.stageAll', title: 'commands.stageAll', category: 'commands.category' },
      { id: '4d.git.unstageAll', title: 'ui.unstageAll', category: 'commands.category' },
      { id: '4d.git.discard', title: 'ui.discardChanges', category: 'commands.category' },
      { id: '4d.git.discardAll', title: 'commands.discardAll', category: 'commands.category' },
      { id: '4d.git.openDiff', title: 'ui.openChanges', category: 'commands.category' },
      { id: '4d.git.openMerge', title: 'commands.openMerge', category: 'commands.category' },
      {
        id: '4d.git.compareConflict',
        title: 'ui.mergeCompareChanges',
        category: 'commands.category',
      },
      { id: '4d.git.fetch', title: 'ui.fetch', category: 'commands.category' },
      { id: '4d.git.pull', title: 'ui.pull', category: 'commands.category' },
      { id: '4d.git.push', title: 'ui.push', category: 'commands.category' },
      { id: '4d.git.sync', title: 'ui.sync', category: 'commands.category' },
      {
        id: '4d.git.checkout',
        title: 'commands.checkout',
        category: 'commands.category',
      },
      { id: '4d.git.createBranch', title: 'ui.createBranch', category: 'commands.category' },
      { id: '4d.git.stash', title: 'ui.stash', category: 'commands.category' },
      { id: '4d.git.stashPop', title: 'ui.popStash', category: 'commands.category' },
      { id: '4d.git.showHistory', title: 'commands.showHistory', category: 'commands.category' },
      {
        id: '4d.git.revealCommit',
        title: 'commands.revealCommit',
        category: 'commands.category',
      },
      { id: '4d.git.cherryPick', title: 'commands.cherryPick', category: 'commands.category' },
      { id: '4d.git.revert', title: 'commands.revert', category: 'commands.category' },
      { id: '4d.git.blame', title: 'commands.blame', category: 'commands.category' },
      { id: '4d.git.focusSidebar', title: 'commands.focusSidebar', category: 'commands.category' },
      { id: '4d.git.init', title: 'ui.initRepo', category: 'commands.category' },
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
    settings: [{ id: EXT_ID, title: 'settings.title', order: 25 }],
    configuration: {
      properties: {
        path: {
          type: 'string',
          default: 'git',
          description: 'config.path.description',
          order: 0,
        },
        autofetchSeconds: {
          type: 'number',
          default: 180,
          description: 'config.autofetchSeconds.description',
          order: 10,
        },
        confirmDiscard: {
          type: 'boolean',
          default: true,
          description: 'config.confirmDiscard.description',
          order: 20,
        },
        confirmForcePush: {
          type: 'boolean',
          default: true,
          description: 'config.confirmForcePush.description',
          order: 30,
        },
        outputVerbosity: {
          type: 'string',
          enum: ['off', 'info', 'verbose', 'trace'],
          enumLabels: [
            'output.verbosity.off',
            'output.verbosity.info',
            'output.verbosity.verbose',
            'output.verbosity.trace',
          ],
          default: 'info',
          description: 'config.outputVerbosity.description',
          order: 40,
        },
        scmViewAsTree: {
          type: 'boolean',
          default: false,
          description: 'config.scmViewAsTree.description',
          order: 50,
        },
        blameEditorDecoration: {
          type: 'boolean',
          default: false,
          description: 'config.blameEditorDecoration.description',
          order: 60,
        },
      },
    },
  },
}
