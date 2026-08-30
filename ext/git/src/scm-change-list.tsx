import { useMemo } from 'react'
import type { GitChange } from './git-types'
import { ScmChangeRow } from './scm-change-row'
import { useScmPathSelection } from './use-scm-path-selection'

/**
 * SCM change list with VS Code–style multi-select.
 * Actions on a selected row apply to the whole selection when size > 1.
 */
export function ScmChangeList({
  changes,
  staged,
  onOpen,
  onStage,
  onUnstage,
  onDiscard,
}: {
  changes: GitChange[]
  staged: boolean
  onOpen: (path: string) => void
  onStage: (paths: string[]) => void
  onUnstage: (paths: string[]) => void
  onDiscard: (paths: string[]) => void
}) {
  const paths = useMemo(() => changes.map((change) => change.path), [changes])
  const { selected, firstSelected, select, actionPaths } = useScmPathSelection(paths)

  return (
    <div>
      {changes.map((change) => {
        const targets = actionPaths(change.path)
        const isSelected = selected.has(change.path)
        // Pin actions on the first selected row while multi-selecting (VS Code).
        const pinActions = Boolean(firstSelected === change.path && selected.size > 1)

        return (
          <ScmChangeRow
            key={change.path}
            change={change}
            staged={staged}
            selected={isSelected}
            showActions={pinActions}
            actionCount={targets.length}
            onSelect={(mods) => select(change.path, mods)}
            onOpen={() => onOpen(change.path)}
            onStage={() => onStage(targets)}
            onUnstage={() => onUnstage(targets)}
            onDiscard={() => onDiscard(targets)}
          />
        )
      })}
    </div>
  )
}
