import { Button, cn } from '@4d/ui'
import { FoldVertical, ListCollapse, UnfoldVertical } from 'lucide-react'
import type { ScmTreeExpandState } from './scm-tree'
import { useGitT } from './use-git-t'

/**
 * Toolbar expand/collapse-all for SCM tree folders (tri-state).
 * collapsed → expand all; expanded / mixed → collapse all.
 */
export function ScmTreeExpandToggle({
  state,
  disabled,
  onToggle,
  className,
}: {
  state: ScmTreeExpandState
  disabled?: boolean
  onToggle: () => void
  className?: string
}) {
  const t = useGitT()
  const label = state === 'collapsed' ? t('ui.expandAllFolders') : t('ui.collapseAllFolders')

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('size-7', className)}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={state === 'expanded'}
      data-state={state}
      onClick={onToggle}
    >
      {state === 'collapsed' ? (
        <UnfoldVertical className="text-muted-foreground size-3.5" aria-hidden />
      ) : state === 'mixed' ? (
        <ListCollapse className="text-muted-foreground size-3.5" aria-hidden />
      ) : (
        <FoldVertical className="size-3.5" aria-hidden />
      )}
    </Button>
  )
}
