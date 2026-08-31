import { describe, expect, test } from 'bun:test'
import {
  collectLayoutSessionIds,
  createTerminalGroup,
  leafTerminalLayout,
  removeSessionFromGroups,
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

  test('removeSessionFromGroups drops empty groups and keeps siblings', () => {
    const groupA = createTerminalGroup(
      splitTerminalLayout(leafTerminalLayout('a'), 'a', 'b', 'right'),
      'g-a'
    )
    const groupB = createTerminalGroup(leafTerminalLayout('c'), 'g-b')
    const next = removeSessionFromGroups([groupA, groupB], 'c')
    expect(next).toHaveLength(1)
    expect(next[0]?.id).toBe('g-a')
    const kept = next[0]
    expect(kept ? collectLayoutSessionIds(kept.layout) : []).toEqual(['a', 'b'])
  })
})
