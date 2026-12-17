import { ResizableHandle } from '@4d/ide-host'
import { cn } from '@4d/ui'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Files, GitCommitHorizontal } from 'lucide-react'
import { useMemo, useRef } from 'react'
import type { GitCommitEntry, GitCommitFile, GitCommitStats } from './git-types'
import { HistoryDetailActions } from './history-detail-actions'
import { HistoryDetailFileRow } from './history-detail-file-row'
import { HistoryDetailHeader } from './history-detail-header'
import type { ScmCommitLink } from './scm-remote-url'
import { useGitT } from './use-git-t'

/** min-h-6 + py-0.5 + gap between rows */
const FILE_ROW_HEIGHT_PX = 28

export function HistoryDetailPane({
  commit,
  files,
  stats,
  scmLinks,
  busy,
  messageHeight,
  onMessageHeightResize,
  onMessageHeightReset,
  focusPath,
  onOpenChanges,
  onOpenFileAtCommit,
  onCheckout,
  onCherryPick,
  onRevert,
  onOpenFile,
}: {
  commit: GitCommitEntry | null
  files: GitCommitFile[]
  stats: GitCommitStats | null
  scmLinks: ScmCommitLink[]
  busy: boolean
  messageHeight: number
  onMessageHeightResize: (delta: number, containerHeight: number) => void
  onMessageHeightReset: () => void
  /** When set (file history), prioritize this path and offer Open Changes. */
  focusPath?: string
  onOpenChanges?: () => void
  onOpenFileAtCommit?: () => void
  onCheckout: () => void
  onCherryPick: () => void
  onRevert: () => void
  onCopySha?: () => void
  onOpenFile: (path: string) => void
}) {
  const t = useGitT()
  const splitRef = useRef<HTMLDivElement>(null)
  const filesScrollRef = useRef<HTMLDivElement>(null)

  const orderedFiles = useMemo(() => {
    if (!focusPath) return files
    return [...files].sort((a, b) => {
      const aHit = a.path === focusPath || a.origPath === focusPath ? 0 : 1
      const bHit = b.path === focusPath || b.origPath === focusPath ? 0 : 1
      return aHit - bHit
    })
  }, [files, focusPath])

  const fileVirtualizer = useVirtualizer({
    count: orderedFiles.length,
    getScrollElement: () => filesScrollRef.current,
    estimateSize: () => FILE_ROW_HEIGHT_PX,
    overscan: 12,
    getItemKey: (index) => {
      const file = orderedFiles[index]
      return file ? `${file.statusLetter}:${file.path}` : index
    },
  })

  if (!commit) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <div
          className={cn(
            'flex size-12 items-center justify-center rounded-2xl',
            'border-border bg-muted/30 text-muted-foreground border border-dashed'
          )}
        >
          <GitCommitHorizontal className="size-5" aria-hidden />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium">{t('ui.selectCommit')}</p>
          <p className="text-muted-foreground max-w-[14rem] text-[11px] leading-relaxed">
            {t('ui.selectCommitHint')}
          </p>
        </div>
      </div>
    )
  }

  const virtualFiles = fileVirtualizer.getVirtualItems()

  return (
    <div ref={splitRef} className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="min-h-0 shrink-0 overflow-hidden" style={{ height: messageHeight }}>
        <div className="h-full overflow-auto">
          <div className="space-y-3 p-3">
            <HistoryDetailHeader
              commit={commit}
              stats={stats}
              fileCount={files.length}
              scmLinks={scmLinks}
            />
            <HistoryDetailActions
              busy={busy}
              onOpenChanges={onOpenChanges}
              onOpenFileAtCommit={onOpenFileAtCommit}
              onCheckout={onCheckout}
              onCherryPick={onCherryPick}
              onRevert={onRevert}
            />
          </div>
        </div>
      </div>

      <ResizableHandle
        axis="vertical"
        ariaLabel={t('ui.resizeCommitMessage')}
        onResize={(delta) => {
          onMessageHeightResize(delta, splitRef.current?.clientHeight ?? 0)
        }}
        onDoubleClick={onMessageHeightReset}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="border-border/60 flex shrink-0 items-center gap-2 border-b px-3 py-1.5">
          <Files className="text-muted-foreground size-3" aria-hidden />
          <span className="text-muted-foreground text-[10px] font-semibold tracking-wider uppercase">
            {t('ui.files')}
          </span>
          <span
            className={cn(
              'ml-auto inline-flex min-w-5 items-center justify-center rounded-full',
              'bg-muted text-muted-foreground px-1.5 py-px font-mono text-[10px] tabular-nums'
            )}
          >
            {files.length}
          </span>
        </div>

        <div ref={filesScrollRef} className="min-h-0 flex-1 overflow-auto px-1.5 py-1.5">
          {orderedFiles.length === 0 ? (
            <p className="text-muted-foreground px-2 py-6 text-center text-[11px]">
              {t('ui.noCommitFiles')}
            </p>
          ) : (
            <div className="relative w-full" style={{ height: fileVirtualizer.getTotalSize() }}>
              {virtualFiles.map((virtualRow) => {
                const file = orderedFiles[virtualRow.index]
                if (!file) return null
                return (
                  <div
                    key={virtualRow.key}
                    className="absolute top-0 right-0 left-0"
                    style={{
                      height: FILE_ROW_HEIGHT_PX,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    <HistoryDetailFileRow
                      file={file}
                      emphasized={
                        Boolean(focusPath) &&
                        (file.path === focusPath || file.origPath === focusPath)
                      }
                      onOpen={() => onOpenFile(file.path)}
                    />
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
