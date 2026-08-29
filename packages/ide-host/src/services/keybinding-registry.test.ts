import { describe, expect, it } from 'bun:test'
import {
  listContributedKeybindings,
  matchKeybinding,
  parseKeybindingKey,
} from './keybinding-registry'

describe('parseKeybindingKey', () => {
  it('parses cmd+shift+n', () => {
    expect(parseKeybindingKey('cmd+shift+n')).toEqual({
      key: 'n',
      meta: true,
      ctrl: false,
      alt: false,
      shift: true,
    })
  })

  it('parses cmd+shift+alt+n', () => {
    expect(parseKeybindingKey('cmd+shift+alt+n')).toEqual({
      key: 'n',
      meta: true,
      ctrl: false,
      alt: true,
      shift: true,
    })
  })
})

describe('listContributedKeybindings', () => {
  it('collects from manifests', () => {
    const list = listContributedKeybindings([
      {
        id: 'demo',
        displayName: 'Demo',
        contributes: {
          keybindings: [{ command: 'demo.run', key: 'ctrl+k' }],
        },
      },
    ])
    expect(list).toHaveLength(1)
    expect(list[0]?.command).toBe('demo.run')
  })
})

describe('matchKeybinding', () => {
  it('matches meta+shift on mac', () => {
    const binding = {
      command: 'x',
      key: 'n',
      meta: true,
      ctrl: false,
      alt: false,
      shift: true,
    }
    const event = {
      key: 'n',
      code: 'KeyN',
      metaKey: true,
      ctrlKey: false,
      altKey: false,
      shiftKey: true,
    } as KeyboardEvent
    expect(matchKeybinding(event, binding, true)).toBe(true)
    expect(matchKeybinding(event, binding, false)).toBe(false)
  })
})
