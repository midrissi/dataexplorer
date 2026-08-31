import { describe, expect, test } from 'bun:test'
import { collectLayoutSessionIds, leafTerminalLayout, splitTerminalLayout } from './terminal-layout'

describe('terminal session list grouping', () => {
  test('split layout lists leaves in order for tree rows', () => {
    const layout = splitTerminalLayout(
      splitTerminalLayout(leafTerminalLayout('a'), 'a', 'b', 'right'),
      'b',
      'c',
      'right'
    )
    expect(collectLayoutSessionIds(layout)).toEqual(['a', 'b', 'c'])
  })
})
