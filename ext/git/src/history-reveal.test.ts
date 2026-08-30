import { describe, expect, test } from 'bun:test'
import { getLatestHistoryReveal, matchCommitHash, revealCommitInHistory } from './history-reveal'

describe('matchCommitHash', () => {
  const commits = [
    { hash: 'd55d67dabcdef0123456789abcdef012345678' },
    { hash: 'c6f867f1111111111111111111111111111111' },
  ]

  test('matches full hash', () => {
    expect(matchCommitHash(commits, commits[0]?.hash)).toBe(commits[0]?.hash)
  })

  test('matches abbreviated hash', () => {
    expect(matchCommitHash(commits, 'c6f867f')).toBe(commits[1]?.hash)
  })

  test('returns null when missing', () => {
    expect(matchCommitHash(commits, 'deadbeef')).toBeNull()
  })
})

describe('revealCommitInHistory', () => {
  test('stores pending reveal on globalThis for remount pickup', () => {
    const request = revealCommitInHistory('c6f867f1111111111111111111111111111111', 'commits')
    expect(request?.tab).toBe('commits')
    expect(getLatestHistoryReveal()?.hash).toBe(request?.hash)
    expect(getLatestHistoryReveal()?.id).toBe(request?.id)
  })
})
