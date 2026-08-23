import { JobProgress, JobProgressCount } from '@4d/ui'
import { Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { memo, useCallback, useRef, useSyncExternalStore } from 'react'
import { useTranslation } from '~/i18n'

export type CreateEntityProgressState = {
  phase: 'emptying' | 'preparing' | 'creating' | 'refreshing'
  current?: number
  total?: number
}

export type CreateEntityProgressStore = {
  getSnapshot: () => CreateEntityProgressState | null
  subscribe: (listener: () => void) => () => void
  set: (next: CreateEntityProgressState | null) => void
}

/** Store so bulk-create progress can update without re-rendering the dialog form. */
export function createCreateEntityProgressStore(): CreateEntityProgressStore {
  let value: CreateEntityProgressState | null = null
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => value,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set: (next) => {
      value = next
      for (const listener of listeners) listener()
    },
  }
}

export function CreateEntityProgressLive({
  store,
  dataclassName,
  onCancel,
}: {
  store: CreateEntityProgressStore
  dataclassName: string
  onCancel?: () => void
}) {
  const progress = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  if (!progress) return null
  return (
    <CreateEntityProgress progress={progress} dataclassName={dataclassName} onCancel={onCancel} />
  )
}

export const CreateEntityProgress = memo(function CreateEntityProgress({
  progress,
  dataclassName,
  className,
  onCancel,
}: {
  progress: CreateEntityProgressState
  dataclassName: string
  className?: string
  onCancel?: () => void
}) {
  const { t } = useTranslation()
  const current = progress.current ?? 0
  const total = progress.total ?? 0
  const indeterminate = progress.phase === 'emptying' || progress.phase === 'refreshing'
  const shortLabel =
    progress.phase === 'emptying'
      ? t('createEntity.progressEmptying', { dataclass: dataclassName })
      : progress.phase === 'preparing'
        ? t('createEntity.progressPreparing')
        : progress.phase === 'creating'
          ? t('createEntity.progressCreating')
          : t('createEntity.progressRefreshing')
  const Icon =
    progress.phase === 'emptying'
      ? Trash2
      : progress.phase === 'refreshing'
        ? RefreshCw
        : progress.phase === 'preparing'
          ? Loader2
          : Plus
  const spinning = progress.phase === 'preparing' || progress.phase === 'refreshing'

  return (
    <JobProgress
      className={className}
      spinning={spinning}
      icon={<Icon className="size-3.5" />}
      label={
        indeterminate ? (
          shortLabel
        ) : (
          <>
            <span>{shortLabel}</span>
            <JobProgressCount>
              {t('createEntity.progressCount', { current, total })}
            </JobProgressCount>
          </>
        )
      }
      labelKey={progress.phase}
      ariaLabel={shortLabel}
      current={current}
      total={total}
      indeterminate={indeterminate}
      onCancel={onCancel}
      cancelLabel={t('createEntity.cancel')}
    />
  )
})

/** Coalesce bulk progress callbacks to one store write per animation frame. */
export function useCreateEntityProgressPusher(store: CreateEntityProgressStore) {
  const rafRef = useRef(0)
  const pendingRef = useRef<CreateEntityProgressState | null>(null)

  const flush = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
    const pending = pendingRef.current
    pendingRef.current = null
    if (pending) store.set(pending)
  }, [store])

  const clear = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
    pendingRef.current = null
    store.set(null)
  }, [store])

  const push = useCallback(
    (next: CreateEntityProgressState) => {
      pendingRef.current = next
      if (rafRef.current) return
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0
        const queued = pendingRef.current
        pendingRef.current = null
        if (queued) store.set(queued)
      })
    },
    [store]
  )

  return { push, flush, clear }
}
