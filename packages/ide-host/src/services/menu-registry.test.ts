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
        title: 'Open Demo',
        category: 'Demo',
        group: 'navigation',
        order: 1,
      },
    ])
  })
})
