import { describe, expect, test } from 'bun:test'
import {
  collectLayoutSessionIds,
  leafTerminalLayout,
  removeSessionFromLayout,
  splitTerminalLayout,
} from './terminal-layout'

describe('terminal layout', () => {
  test('split places new session beside target', () => {
    const root = leafTerminalLayout('a')
    const split = splitTerminalLayout(root, 'a', 'b', 'right')
    expect(split.type).toBe('branch')
    if (split.type !== 'branch') return
    expect(split.direction).toBe('horizontal')
    expect(collectLayoutSessionIds(split)).toEqual(['a', 'b'])
  })

  test('remove collapses to remaining leaf', () => {
    const split = splitTerminalLayout(leafTerminalLayout('a'), 'a', 'b', 'right')
    const next = removeSessionFromLayout(split, 'a')
    expect(next).toEqual(leafTerminalLayout('b'))
  })

  test('remove last returns null', () => {
    expect(removeSessionFromLayout(leafTerminalLayout('a'), 'a')).toBeNull()
  })
})
