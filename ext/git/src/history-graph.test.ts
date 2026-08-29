import { describe, expect, test } from 'bun:test'
import { formatCommitWhen, layoutCommitGraph } from './history-graph'
import type { GitCommitEntry } from './git-types'

function commit(
  hash: string,
  parents: string[],
  subject = 'msg'
): GitCommitEntry {
  return {
    hash,
    shortHash: hash.slice(0, 7),
    parents,
    author: 'Dev',
    email: 'd@x',
    date: '2024-01-01T00:00:00Z',
    subject,
    body: '',
  }
}

describe('layoutCommitGraph', () => {
  test('keeps linear history on a single lane', () => {
    const commits = [
      commit('c3', ['c2']),
      commit('c2', ['c1']),
      commit('c1', []),
    ]
    const layout = layoutCommitGraph(commits)
    expect(layout.laneByHash.get('c3')).toBe(0)
    expect(layout.laneByHash.get('c2')).toBe(0)
    expect(layout.laneByHash.get('c1')).toBe(0)
    expect(layout.laneCount).toBe(1)
  })

  test('caps lane count for long histories', () => {
    const commits = Array.from({ length: 80 }, (_, i) => {
      const hash = `h${i}`
      const parent = i < 79 ? `h${i + 1}` : ''
      // Force many “side” parents so naive algorithms explode
      return commit(hash, parent ? [parent, `side-${i}`] : [])
    })
    const layout = layoutCommitGraph(commits)
    expect(layout.laneCount).toBeLessThanOrEqual(8)
    expect(layout.laneCount * layout.laneWidth).toBeLessThanOrEqual(96)
  })
})

describe('formatCommitWhen', () => {
  test('formats relative times', () => {
    const now = Date.parse('2024-06-01T12:00:00Z')
    expect(formatCommitWhen('2024-06-01T11:59:30Z', now)).toBe('just now')
    expect(formatCommitWhen('2024-06-01T10:00:00Z', now)).toBe('2h ago')
    expect(formatCommitWhen('2024-05-20T12:00:00Z', now)).toBe('12d ago')
  })
})
