import { describe, expect, it } from 'bun:test'
import { listExplorerContextMenuCommands, matchMenuWhen } from './menu-registry'

describe('matchMenuWhen', () => {
  it('allows empty when', () => {
    expect(matchMenuWhen(undefined, { path: '/a.txt', kind: 'file' })).toBe(true)
  })

  it('matches resourceExtname', () => {
    expect(
      matchMenuWhen('resourceExtname == .4dnotes', { path: '/Notes/a.4dnotes', kind: 'file' })
    ).toBe(true)
    expect(
      matchMenuWhen('resourceExtname == .4dnotes', { path: '/Notes/a.txt', kind: 'file' })
    ).toBe(false)
  })

  it('matches folder and negation', () => {
    expect(matchMenuWhen('explorerResourceIsFolder', { path: '/Notes', kind: 'directory' })).toBe(
      true
    )
    expect(
      matchMenuWhen('!explorerResourceIsFolder', { path: '/Notes/a.4dnotes', kind: 'file' })
    ).toBe(true)
  })
})

describe('listExplorerContextMenuCommands', () => {
  it('resolves titles from command contributions', () => {
    const items = listExplorerContextMenuCommands(
      [
        {
          id: 'demo',
          displayName: 'Demo',
          contributes: {
            commands: [{ id: 'demo.open', title: 'Open Demo', category: 'Demo' }],
            menus: {
              'explorer/context': [
                {
                  command: 'demo.open',
                  when: 'resourceExtname == .demo',
                  group: 'navigation',
                  order: 1,
                },
              ],
            },
          },
        },
      ],
      { path: '/x.demo', kind: 'file' }
    )
    expect(items).toEqual([
      {
        commandId: 'demo.open',
        extensionId: 'demo',
        title: 'Open Demo',
        category: 'Demo',
        group: 'navigation',
        order: 1,
      },
    ])
  })

  it('keeps i18n message keys for the host to translate', () => {
    const items = listExplorerContextMenuCommands(
      [
        {
          id: '4d.git',
          displayName: 'Git',
          contributes: {
            commands: [
              { id: '4d.git.discard', title: 'Discard Changes', category: 'commands.category' },
            ],
            menus: {
              'explorer/context': [
                {
                  command: '4d.git.discard',
                  when: '!explorerResourceIsFolder',
                  group: '1_git',
                  order: 1,
                },
              ],
            },
          },
        },
      ],
      { path: '/a.4dm', kind: 'file' }
    )
    expect(items[0]?.category).toBe('commands.category')
    expect(items[0]?.extensionId).toBe('4d.git')
  })
})
