import { cn, ScrollArea } from '@4d/ui'
import { Files, GitCommitHorizontal } from 'lucide-react'
import type { GitCommitEntry, GitCommitFile, GitCommitStats } from './git-types'
import { HistoryDetailActions } from './history-detail-actions'
import { HistoryDetailFileRow } from './history-detail-file-row'
import { HistoryDetailHeader } from './history-detail-header'
import type { ScmCommitLink } from './scm-remote-url'
import { useGitT } from './use-git-t'

export function HistoryDetailPane({
  commit,
  files,
  stats,
  scmLinks,
  busy,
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
  if (!commit) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <div
          className={cn(
            'flex size-12 items-center justify-center rounded-2xl',
            'border border-border border-dashed bg-muted/30 text-muted-foreground'
          )}
        >
          <GitCommitHorizontal className="size-5" aria-hidden />
        </div>
        <div className="space-y-1">
          <p className="font-medium text-xs">{t('ui.selectCommit')}</p>
          <p className="max-w-[14rem] text-[11px] text-muted-foreground leading-relaxed">
            {t('ui.selectCommitHint')}
          </p>
        </div>
      </div>
    )
  }

  const orderedFiles = focusPath
    ? [...files].sort((a, b) => {
        const aHit = a.path === focusPath || a.origPath === focusPath ? 0 : 1
        const bHit = b.path === focusPath || b.origPath === focusPath ? 0 : 1
        return aHit - bHit
      })
    : files

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="max-h-[50%] min-h-0 shrink overflow-hidden">
        <ScrollArea className="h-full">
          <div className="space-y-3 border-border border-b p-3">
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
        </ScrollArea>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-2 border-border/60 border-b px-3 py-1.5">
          <Files className="size-3 text-muted-foreground" aria-hidden />
          <span className="font-semibold text-[10px] text-muted-foreground uppercase tracking-wider">
            {t('ui.files')}
          </span>
          <span
            className={cn(
              'ml-auto inline-flex min-w-5 items-center justify-center rounded-full',
              'bg-muted px-1.5 py-px font-mono text-[10px] text-muted-foreground tabular-nums'
            )}
          >
            {files.length}
          </span>
        </div>

        <ScrollArea className="min-h-0 flex-1">
          <div className="space-y-px px-1.5 py-1.5">
            {orderedFiles.length === 0 ? (
              <p className="px-2 py-6 text-center text-[11px] text-muted-foreground">
                {t('ui.noCommitFiles')}
              </p>
            ) : (
              orderedFiles.map((file) => (
                <HistoryDetailFileRow
                  key={`${file.statusLetter}:${file.path}`}
                  file={file}
                  emphasized={
                    Boolean(focusPath) && (file.path === focusPath || file.origPath === focusPath)
                  }
                  onOpen={() => onOpenFile(file.path)}
                />
              ))
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  )
}
