import { describe, expect, it } from 'bun:test'
import { createCreateEntityProgressStore } from '~/components/CreateEntityProgress'

describe('createCreateEntityProgressStore', () => {
  it('notifies subscribers and can clear', () => {
    const store = createCreateEntityProgressStore()
    let ticks = 0
    const stop = store.subscribe(() => {
      ticks += 1
    })
    store.set({ phase: 'preparing', current: 10, total: 100 })
    expect(store.getSnapshot()?.current).toBe(10)
    store.set({ phase: 'preparing', current: 20, total: 100 })
    expect(ticks).toBe(2)
    store.set(null)
    expect(store.getSnapshot()).toBeNull()
    stop()
    store.set({ phase: 'creating', current: 1, total: 1 })
    expect(ticks).toBe(3)
  })
})
