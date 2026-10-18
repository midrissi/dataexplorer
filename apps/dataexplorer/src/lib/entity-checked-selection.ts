import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Entity } from '~/store'

/** Stable key for batch actions / deleteMany (prefers REST `__KEY`). */
export function entityCheckedKey(
  entity: Pick<Entity, 'id' | '__KEY'> | Record<string, unknown>
): string {
  const key = (entity as { __KEY?: unknown }).__KEY
  const id = (entity as { id?: unknown }).id
  return String(key ?? id ?? '')
}

export type PageCheckState = boolean | 'indeterminate'

/** Pure helper for header / toolbar tri-state checkbox. */
export function pageCheckStateFor(
  pageKeys: readonly string[],
  checkedKeys: ReadonlySet<string>
): PageCheckState {
  if (pageKeys.length === 0) return false
  let checkedOnPage = 0
  for (const key of pageKeys) {
    if (checkedKeys.has(key)) checkedOnPage += 1
  }
  if (checkedOnPage === 0) return false
  if (checkedOnPage === pageKeys.length) return true
  return 'indeterminate'
}

/**
 * Multi-check state for entity list rows (table + cards).
 * Independent of the single “active” entity shown in the detail panel.
 * Cleared when `queryFingerprint` changes (new query / entity set).
 * Keeps entity snapshots so Copy JSON still works for off-page checks.
 */
export function useEntityCheckedKeys(pageKeys: readonly string[], queryFingerprint: string) {
  const [checkedKeys, setCheckedKeys] = useState<Set<string>>(() => new Set())
  const snapshotsRef = useRef(new Map<string, Entity>())
  const anchorRef = useRef<string | null>(null)

  // biome-ignore lint/correctness/useExhaustiveDependencies: queryFingerprint is the intentional clear trigger
  useEffect(() => {
    setCheckedKeys(new Set())
    snapshotsRef.current = new Map()
    anchorRef.current = null
  }, [queryFingerprint])

  const remember = useCallback((entity: Entity) => {
    const key = entityCheckedKey(entity)
    if (key) snapshotsRef.current.set(key, entity)
  }, [])

  const toggle = useCallback(
    (
      key: string,
      opts?: {
        shiftKey?: boolean
        checked?: boolean
        entity?: Entity
        pageEntities?: readonly Entity[]
      }
    ) => {
      if (!key) return
      const pageIndex = pageKeys.indexOf(key)
      if (opts?.entity) remember(opts.entity)

      if (opts?.shiftKey && anchorRef.current != null && pageIndex >= 0) {
        const anchorIndex = pageKeys.indexOf(anchorRef.current)
        if (anchorIndex >= 0) {
          const lo = Math.min(anchorIndex, pageIndex)
          const hi = Math.max(anchorIndex, pageIndex)
          const range = pageKeys.slice(lo, hi + 1)
          const rangeSet = new Set(range)
          if (opts.pageEntities) {
            for (const entity of opts.pageEntities) {
              const k = entityCheckedKey(entity)
              if (k && rangeSet.has(k)) remember(entity)
            }
          }
          setCheckedKeys((prev) => {
            const next = new Set(prev)
            for (const k of range) next.add(k)
            return next
          })
          return
        }
      }

      setCheckedKeys((prev) => {
        const next = new Set(prev)
        const shouldCheck = opts?.checked ?? !next.has(key)
        if (shouldCheck) {
          next.add(key)
        } else {
          next.delete(key)
          snapshotsRef.current.delete(key)
        }
        return next
      })
      anchorRef.current = key
    },
    [pageKeys, remember]
  )

  const setPageChecked = useCallback(
    (checked: boolean, pageEntities?: readonly Entity[]) => {
      if (checked && pageEntities) {
        for (const entity of pageEntities) remember(entity)
      }
      setCheckedKeys((prev) => {
        const next = new Set(prev)
        if (checked) {
          for (const key of pageKeys) next.add(key)
          anchorRef.current = pageKeys[0] ?? null
        } else {
          for (const key of pageKeys) {
            next.delete(key)
            snapshotsRef.current.delete(key)
          }
          anchorRef.current = null
        }
        return next
      })
    },
    [pageKeys, remember]
  )

  const clear = useCallback(() => {
    setCheckedKeys(new Set())
    snapshotsRef.current = new Map()
    anchorRef.current = null
  }, [])

  const removeKeys = useCallback((keys: Iterable<string>) => {
    setCheckedKeys((prev) => {
      let changed = false
      const next = new Set(prev)
      for (const key of keys) {
        if (next.delete(key)) {
          changed = true
          snapshotsRef.current.delete(key)
        }
      }
      return changed ? next : prev
    })
  }, [])

  /** Prefer live page payloads, fall back to remembered snapshots for off-page keys. */
  const getCheckedEntities = useCallback(
    (pageEntities: readonly Entity[]): Entity[] => {
      const byKey = new Map<string, Entity>()
      for (const entity of pageEntities) {
        const key = entityCheckedKey(entity)
        if (key && checkedKeys.has(key)) byKey.set(key, entity)
      }
      for (const key of checkedKeys) {
        if (byKey.has(key)) continue
        const snap = snapshotsRef.current.get(key)
        if (snap) byKey.set(key, snap)
      }
      return [...byKey.values()]
    },
    [checkedKeys]
  )

  /** Refresh snapshots when the current page entities change (pagination). */
  const syncPageSnapshots = useCallback(
    (pageEntities: readonly Entity[]) => {
      for (const entity of pageEntities) {
        const key = entityCheckedKey(entity)
        if (key && checkedKeys.has(key)) snapshotsRef.current.set(key, entity)
      }
    },
    [checkedKeys]
  )

  const pageCheckState = useMemo(
    () => pageCheckStateFor(pageKeys, checkedKeys),
    [checkedKeys, pageKeys]
  )

  return {
    checkedKeys,
    checkedCount: checkedKeys.size,
    pageCheckState,
    toggle,
    setPageChecked,
    clear,
    removeKeys,
    getCheckedEntities,
    syncPageSnapshots,
  }
}
