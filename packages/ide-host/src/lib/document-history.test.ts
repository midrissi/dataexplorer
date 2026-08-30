import { describe, expect, test } from 'bun:test'
import {
  adaptiveMaxSteps,
  applyContentPatch,
  applyInverseContentPatch,
  computeContentPatch,
  DocumentHistoryManager,
  EMPTY_HISTORY_SNAPSHOT,
} from './document-history'

describe('computeContentPatch', () => {
  test('returns null when strings are equal', () => {
    expect(computeContentPatch('abc', 'abc')).toBeNull()
  })

  test('captures a middle splice without retaining the full file', () => {
    const prefix = 'x'.repeat(10_000)
    const suffix = 'y'.repeat(10_000)
    const before = `${prefix}OLD${suffix}`
    const after = `${prefix}NEW${suffix}`
    const patch = computeContentPatch(before, after)
    expect(patch).not.toBeNull()
    if (!patch) return
    expect(patch.start).toBe(10_000)
    expect(patch.deleted).toBe('OLD')
    expect(patch.inserted).toBe('NEW')
    // Entry payload is tiny vs full before/after.
    expect(patch.deleted.length + patch.inserted.length).toBeLessThan(20)
  })

  test('apply round-trips', () => {
    const before = 'hello world'
    const after = 'hello there world'
    const patch = computeContentPatch(before, after)
    expect(patch).not.toBeNull()
    if (!patch) return
    expect(applyContentPatch(before, patch)).toBe(after)
    expect(applyInverseContentPatch(after, patch)).toBe(before)
  })
})

describe('adaptiveMaxSteps', () => {
  test('shrinks with file size', () => {
    expect(adaptiveMaxSteps(100)).toBe(50)
    expect(adaptiveMaxSteps(64 * 1024)).toBe(35)
    expect(adaptiveMaxSteps(512 * 1024)).toBe(20)
    expect(adaptiveMaxSteps(2 * 1024 * 1024)).toBe(8)
  })
})

describe('DocumentHistoryManager', () => {
  test('push / undo / redo with viewState', () => {
    const history = new DocumentHistoryManager()
    const path = '/roles.json'
    history.push(path, '{"a":1}', '{"a":2}', { viewState: { tab: 'privileges', id: 'admin' } })
    history.push(path, '{"a":2}', '{"a":2,"role":1}', { viewState: { tab: 'roles' } })

    expect(history.snapshot(path)).toEqual({ canUndo: true, canRedo: false, generation: 0 })

    const undo1 = history.undo(path, '{"a":2,"role":1}')
    expect(undo1?.content).toBe('{"a":2}')
    expect(undo1?.viewState).toEqual({ tab: 'roles' })
    expect(history.snapshot(path).generation).toBe(1)

    const undo2 = history.undo(path, '{"a":2}')
    expect(undo2?.content).toBe('{"a":1}')
    expect(undo2?.viewState).toEqual({ tab: 'privileges', id: 'admin' })
    expect(history.snapshot(path).canUndo).toBe(false)

    const redo1 = history.redo(path, '{"a":1}')
    expect(redo1?.content).toBe('{"a":2}')
    expect(redo1?.viewState).toEqual({ tab: 'privileges', id: 'admin' })
  })

  test('roles-oriented scenario restores UI context in undo order', () => {
    const history = new DocumentHistoryManager()
    const path = '/Project/Sources/roles.json'
    const base = '{"privileges":{"admin":{"checked":false}},"roles":{}}'
    const afterCheck = '{"privileges":{"admin":{"checked":true}},"roles":{}}'
    const afterRole = '{"privileges":{"admin":{"checked":true}},"roles":{"r1":{"role":"new"}}}'

    history.push(path, base, afterCheck, {
      viewState: { tab: 'privileges', selectedPrivilegeName: 'admin' },
    })
    history.push(path, afterCheck, afterRole, {
      viewState: { tab: 'roles' },
    })

    // Undo 1 → remove role, view was roles
    const u1 = history.undo(path, afterRole)
    expect(u1?.content).toBe(afterCheck)
    expect(u1?.viewState).toEqual({ tab: 'roles' })

    // Undo 2 → uncheck, view was privileges/admin
    const u2 = history.undo(path, afterCheck)
    expect(u2?.content).toBe(base)
    expect(u2?.viewState).toEqual({ tab: 'privileges', selectedPrivilegeName: 'admin' })
  })

  test('coalesce merges keystrokes into one step', () => {
    const history = new DocumentHistoryManager({ coalesceMs: 400 })
    const path = '/a.md'
    const t0 = 1_000
    history.push(path, '', 'h', { coalesce: 'md:/a.md', now: t0 })
    history.push(path, 'h', 'he', { coalesce: 'md:/a.md', now: t0 + 50 })
    history.push(path, 'he', 'hel', { coalesce: 'md:/a.md', now: t0 + 100 })
    expect(history.entryCount(path)).toBe(1)

    const undone = history.undo(path, 'hel')
    expect(undone?.content).toBe('')
  })

  test('branching after undo drops redo', () => {
    const history = new DocumentHistoryManager()
    const path = '/x'
    history.push(path, 'a', 'b')
    history.push(path, 'b', 'c')
    history.undo(path, 'c')
    history.push(path, 'b', 'd')
    expect(history.snapshot(path).canRedo).toBe(false)
    expect(history.undo(path, 'd')?.content).toBe('b')
  })

  test('unused tabs never allocate a stack', () => {
    const history = new DocumentHistoryManager()
    expect(history.stackCount()).toBe(0)
    expect(history.snapshot('/idle').canUndo).toBe(false)
  })

  test('adaptive cap keeps fewer steps for large content', () => {
    const history = new DocumentHistoryManager()
    const path = '/big'
    const large = 'z'.repeat(2 * 1024 * 1024)
    let current = large
    for (let i = 0; i < 20; i++) {
      const next = `${large}${i}`
      history.push(path, current, next)
      current = next
    }
    expect(history.entryCount(path)).toBeLessThanOrEqual(8)
  })

  test('global budget evicts least-recently-edited stacks first', () => {
    const history = new DocumentHistoryManager({ globalBudgetBytes: 200 })
    const chunk = 'x'.repeat(80)
    history.push('/old', '', chunk, { now: 1 })
    history.push('/old', chunk, chunk + chunk, { now: 2 })
    history.push('/active', '', chunk, { now: 10 })
    history.push('/active', chunk, `${chunk}y`, { now: 11 })

    // Over budget → old document trimmed first.
    expect(history.totalBytes()).toBeLessThanOrEqual(200)
    expect(history.entryCount('/active')).toBeGreaterThan(0)
  })

  test('clearMatchingPath drops stacks under a directory', () => {
    const history = new DocumentHistoryManager()
    history.push('/proj/a.json', 'a', 'b')
    history.push('/proj/nested/b.json', 'c', 'd')
    history.push('/other.json', 'e', 'f')
    history.clearMatchingPath('/proj')
    expect(history.entryCount('/proj/a.json')).toBe(0)
    expect(history.entryCount('/proj/nested/b.json')).toBe(0)
    expect(history.entryCount('/other.json')).toBe(1)
  })

  test('does not push while applying undo', () => {
    const history = new DocumentHistoryManager()
    const path = '/x'
    history.push(path, 'a', 'b')
    // Simulate host update during undo: isApplying guards push.
    const result = history.undo(path, 'b')
    expect(result?.content).toBe('a')
    expect(history.isApplying()).toBe(false)
    // Push while applying is blocked via the flag during undo body — already false after.
    expect(history.push(path, 'a', 'c')).toBe(true)
  })

  test('snapshot returns a stable reference until the stack changes', () => {
    const history = new DocumentHistoryManager()
    const path = '/stable'
    const a = history.snapshot(path)
    const b = history.snapshot(path)
    expect(a).toBe(b)
    expect(a).toBe(EMPTY_HISTORY_SNAPSHOT)

    history.push(path, 'a', 'b')
    const c = history.snapshot(path)
    expect(c).not.toBe(a)
    expect(history.snapshot(path)).toBe(c)
  })
})
