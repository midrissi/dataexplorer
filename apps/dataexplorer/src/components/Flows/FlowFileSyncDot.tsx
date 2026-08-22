import { cn } from '@4d/ui'
import type { FlowFileStatus } from '~/lib/flows'

export type FlowFileSyncKind = 'ok' | 'loading' | 'error' | 'offline'

export function flowFileSyncKind(
  status: FlowFileStatus | undefined,
  options: { native: boolean; folderFound: boolean }
): FlowFileSyncKind {
  if (!options.native) return 'offline'
  if (status === 'loading') return 'loading'
  if (status === 'error') return 'error'
  if (!options.folderFound) return 'offline'
  return 'ok'
}

const KIND_DOT: Record<FlowFileSyncKind, string> = {
  ok: 'bg-emerald-500 shadow-[0_0_8px_2px] shadow-emerald-500/70',
  loading: 'bg-sky-500 shadow-[0_0_8px_2px] shadow-sky-400/60',
  error: 'bg-destructive shadow-[0_0_8px_2px] shadow-destructive/70',
  offline: 'bg-zinc-400 shadow-[0_0_6px_1px] shadow-zinc-400/40 dark:bg-zinc-500',
}

const KIND_PING: Record<FlowFileSyncKind, string | null> = {
  ok: null,
  loading: 'bg-sky-400/70',
  error: 'bg-destructive/50',
  offline: null,
}

export function FlowFileSyncDot({
  kind,
  size = 'sm',
  className,
}: {
  kind: FlowFileSyncKind
  size?: 'sm' | 'md'
  className?: string
}) {
  const ping = KIND_PING[kind]
  const dim = size === 'md' ? 'h-2.5 w-2.5' : 'h-2 w-2'
  const pingDim = size === 'md' ? 'h-2.5 w-2.5' : 'h-2 w-2'
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center', dim, className)}
    >
      {ping ? (
        <span
          className={cn(
            'absolute inline-flex animate-ping rounded-full',
            pingDim,
            ping,
            kind === 'loading' && 'duration-1000'
          )}
          aria-hidden
        />
      ) : null}
      <span
        className={cn(
          'relative inline-flex rounded-full',
          dim,
          KIND_DOT[kind],
          kind === 'loading' && 'animate-pulse'
        )}
        aria-hidden
      />
    </span>
  )
}
