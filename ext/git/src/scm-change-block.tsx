import type { ReactNode } from 'react'
import type { GitChange } from './git-types'
import { ScmChangeList, type ScmViewMode } from './scm-change-list'
import { ScmChangeSection, ScmSectionAction } from './scm-change-section'

/** Section + change list; tree fold state is owned by the SCM view (global toggle). */
export function ScmChangeBlock({
  sectionId,
  title,
  count,
  tone,
  changes,
  staged,
  viewMode,
  expandAllUntracked,
  collapsedDirs,
  onCollapsedDirsChange,
  trailingActions,
  onOpen,
  onStage,
  onUnstage,
  onDiscard,
}: {
  /** Stable id for persisting fold state across reloads (`staged`, `working`, …). */
  sectionId: string
  title: string
  count: number
  tone?: 'default' | 'success' | 'danger'
  changes: GitChange[]
  staged: boolean
  viewMode: ScmViewMode
  expandAllUntracked?: boolean
  collapsedDirs?: ReadonlySet<string>
  onCollapsedDirsChange?: (next: Set<string>) => void
  trailingActions?: ReactNode
  onOpen: (path: string) => void
  onStage: (paths: string[]) => void
  onUnstage: (paths: string[]) => void
  onDiscard: (paths: string[]) => void
}) {
  return (
    <ScmChangeSection title={title} count={count} tone={tone} actions={trailingActions}>
      <ScmChangeList
        changes={changes}
        staged={staged}
        viewMode={viewMode}
        sectionId={sectionId}
        expandAllUntracked={expandAllUntracked}
        collapsedDirs={viewMode === 'tree' ? collapsedDirs : undefined}
        onCollapsedDirsChange={viewMode === 'tree' ? onCollapsedDirsChange : undefined}
        onOpen={onOpen}
        onStage={onStage}
        onUnstage={onUnstage}
        onDiscard={onDiscard}
      />
    </ScmChangeSection>
  )
}

export { ScmSectionAction }
