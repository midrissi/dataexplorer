import { describe, expect, test } from 'bun:test'
import { historyTipKey, sameCommitHashes } from './history-tip-key'

describe('historyTipKey', () => {
  test('ignores working-tree fields not in the pick', () => {
    expect(
      historyTipKey({
        repoRoot: '/r',
        headOid: 'abc',
        branch: 'main',
      })
    ).toBe(historyTipKey({ repoRoot: '/r', headOid: 'abc', branch: 'main' }))
  })

  test('changes when HEAD oid moves', () => {
    const a = historyTipKey({ repoRoot: '/r', headOid: 'aaa', branch: 'main' })
    const b = historyTipKey({ repoRoot: '/r', headOid: 'bbb', branch: 'main' })
    expect(a).not.toBe(b)
  })
})

describe('sameCommitHashes', () => {
  test('compares by hash sequence', () => {
    expect(sameCommitHashes([{ hash: 'a' }, { hash: 'b' }], [{ hash: 'a' }, { hash: 'b' }])).toBe(
      true
    )
    expect(sameCommitHashes([{ hash: 'a' }], [{ hash: 'a' }, { hash: 'b' }])).toBe(false)
    expect(sameCommitHashes([{ hash: 'a' }], [{ hash: 'b' }])).toBe(false)
  })
})
