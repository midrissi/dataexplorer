import { describe, expect, test } from 'bun:test'
import type { GitCommitEntry } from './git-types'
import { formatCommitWhen, layoutCommitGraph } from './history-graph'

function commit(hash: string, parents: string[], subject = 'msg'): GitCommitEntry {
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
    const commits = [commit('c3', ['c2']), commit('c2', ['c1']), commit('c1', [])]
    const layout = layoutCommitGraph(commits)
    expect(layout.laneByHash.get('c3')).toBe(0)
    expect(layout.laneByHash.get('c2')).toBe(0)
    expect(layout.laneByHash.get('c1')).toBe(0)
    expect(layout.laneCount).toBe(1)
    expect(layout.rowsByHash.get('c3')?.parentLanes).toEqual([0])
    expect(layout.rowsByHash.get('c3')?.hasIncoming).toBe(false)
    expect(layout.rowsByHash.get('c2')?.hasIncoming).toBe(true)
  })

  test('places a side branch on a second lane with a merge link', () => {
    // newest first: merge M (parents main + side), then side tip, then main tip, …
    const commits = [
      commit('merge', ['main1', 'side1']),
      commit('side1', ['side0']),
      commit('main1', ['main0']),
      commit('side0', ['base']),
      commit('main0', ['base']),
      commit('base', []),
    ]
    const layout = layoutCommitGraph(commits)
    expect(layout.rowsByHash.get('merge')?.lane).toBe(0)
    expect(layout.rowsByHash.get('merge')?.parentLanes.length).toBe(2)
    expect(layout.rowsByHash.get('merge')?.parentLanes[0]).toBe(0)
    expect(layout.rowsByHash.get('merge')?.parentLanes[1]).not.toBe(0)
    expect(layout.laneCount).toBeGreaterThanOrEqual(2)
  })

  test('keeps a single lane when parents are outside the visible list', () => {
    // File / truncated history: each commit’s real parent is not in this page.
    const commits = [
      commit('c5', ['missing-a']),
      commit('c4', ['missing-b']),
      commit('c3', ['missing-c']),
      commit('c2', ['missing-d']),
      commit('c1', ['missing-e']),
    ]
    const layout = layoutCommitGraph(commits)
    expect(layout.laneCount).toBe(1)
    for (const entry of commits) {
      expect(layout.laneByHash.get(entry.hash)).toBe(0)
    }
    expect(layout.rowsByHash.get('c4')?.hasIncoming).toBe(true)
    expect(layout.rowsByHash.get('c5')?.throughLanes).toEqual([])
  })

  test('caps lane count for long histories', () => {
    const commits = Array.from({ length: 80 }, (_, i) => {
      const hash = `h${i}`
      const parent = i < 79 ? `h${i + 1}` : ''
      return commit(hash, parent ? [parent, `side-${i}`] : [])
    })
    const layout = layoutCommitGraph(commits)
    expect(layout.laneCount).toBeLessThanOrEqual(8)
    expect(layout.laneCount * layout.laneWidth).toBeLessThanOrEqual(88)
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
