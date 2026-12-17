import { cn } from '@4d/ui'
import type { GitCommitFile } from './git-types'
import { type ScmStatusKind, scmStatusBadgeClass, splitRepoPath } from './scm-change-meta'

function commitFileKind(file: GitCommitFile): ScmStatusKind {
  switch (file.status) {
    case 'added':
      return 'added'
    case 'deleted':
      return 'deleted'
    case 'renamed':
    case 'copied':
      return 'renamed'
    case 'unmerged':
      return 'conflict'
    case 'modified':
    case 'typechange':
      return 'modified'
    default:
      return 'unknown'
  }
}

export function HistoryDetailFileRow({
  file,
  emphasized,
  onOpen,
}: {
  file: GitCommitFile
  emphasized?: boolean
  onOpen: () => void
}) {
  const kind = commitFileKind(file)
  const letter = file.statusLetter || '?'
  const { dir, name } = splitRepoPath(file.path)

  return (
    <button
      type="button"
      className={cn(
        'group flex min-h-6 w-full items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-left text-[11px]',
        'hover:bg-muted/70 focus-visible:ring-ring transition-colors outline-none focus-visible:ring-2',
        emphasized && 'bg-primary/8 ring-primary/20 ring-1 ring-inset'
      )}
      title={file.origPath ? `${file.origPath} → ${file.path}` : file.path}
      onClick={onOpen}
    >
      <span
        className={cn(
          'inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] font-mono text-[9px] font-semibold',
          scmStatusBadgeClass(kind)
        )}
        title={file.status}
      >
        {letter}
      </span>
      <span className="min-w-0 flex-1 truncate leading-snug">
        <span className="text-foreground font-medium">{name}</span>
        {dir ? <span className="text-muted-foreground ml-1 text-[10px]">{dir}</span> : null}
      </span>
    </button>
  )
}
