import { Button } from '@4d/ui'
import { useMemo, useState } from 'react'
import type { GitChange } from './git-types'
import { ScmChangeRow } from './scm-change-row'
import { ScmFolderRow } from './scm-folder-row'
import {
  buildScmListItems,
  pageScmListItems,
  SCM_FOLDER_COLLAPSE_MIN,
  SCM_LIST_PAGE_SIZE,
  type ScmListItem,
  scmItemActionPaths,
  scmItemKey,
} from './scm-list-items'
import {
  buildScmTree,
  flattenScmTree,
  type ScmTreeFlatRow,
  scmTreeRowKey,
  scmTreeRowPaths,
} from './scm-tree'
import { ScmTreeDirRow } from './scm-tree-dir-row'
import { loadScmListExpandedDirs, saveScmListExpandedDirs } from './scm-view-state'
import { useGitT } from './use-git-t'
import { type ScmSelectModifiers, useScmPathSelection } from './use-scm-path-selection'

export type ScmViewMode = 'list' | 'tree'

/**
 * SCM change list with VS Code–style multi-select.
 * Supports flat list (with large-untracked collapse) and path tree view.
 */
export function ScmChangeList({
  changes,
  staged,
  viewMode = 'list',
  sectionId,
  expandAllUntracked,
  collapsedDirs,
  onCollapsedDirsChange,
  onOpen,
  onStage,
  onUnstage,
  onDiscard,
}: {
  changes: GitChange[]
  staged: boolean
  viewMode?: ScmViewMode
  /** Persists list-mode folder expand state when set. */
  sectionId?: string
  /** When true, never collapse untracked directories into a single row (list mode). */
  expandAllUntracked?: boolean
  /** Controlled tree collapse (tree mode). When omitted, state is local. */
  collapsedDirs?: ReadonlySet<string>
  onCollapsedDirsChange?: (next: Set<string>) => void
  onOpen: (path: string) => void
  onStage: (paths: string[]) => void
  onUnstage: (paths: string[]) => void
  onDiscard: (paths: string[]) => void
}) {
  if (viewMode === 'tree') {
    return (
      <ScmTreeChangeList
        changes={changes}
        staged={staged}
        collapsedDirs={collapsedDirs}
        onCollapsedDirsChange={onCollapsedDirsChange}
        onOpen={onOpen}
        onStage={onStage}
        onUnstage={onUnstage}
        onDiscard={onDiscard}
      />
    )
  }
  return (
    <ScmFlatChangeList
      changes={changes}
      staged={staged}
      sectionId={sectionId}
      expandAllUntracked={expandAllUntracked}
      onOpen={onOpen}
      onStage={onStage}
      onUnstage={onUnstage}
      onDiscard={onDiscard}
    />
  )
}

function ScmFlatChangeList({
  changes,
  staged,
  sectionId,
  expandAllUntracked,
  onOpen,
  onStage,
  onUnstage,
  onDiscard,
}: {
  changes: GitChange[]
  staged: boolean
  sectionId?: string
  expandAllUntracked?: boolean
  onOpen: (path: string) => void
  onStage: (paths: string[]) => void
  onUnstage: (paths: string[]) => void
  onDiscard: (paths: string[]) => void
}) {
  const _t = useGitT()
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(() =>
    sectionId ? loadScmListExpandedDirs(sectionId) : new Set()
  )
  const [pageLimit, setPageLimit] = useState(SCM_LIST_PAGE_SIZE)

  const items = useMemo(
    () =>
      buildScmListItems(changes, {
        collapseMin: SCM_FOLDER_COLLAPSE_MIN,
        expandAll: expandAllUntracked,
        expandedDirs,
      }),
    [changes, expandAllUntracked, expandedDirs]
  )

  const { visible, hiddenFileCount } = useMemo(
    () => pageScmListItems(items, pageLimit),
    [items, pageLimit]
  )

  const keys = useMemo(() => visible.map(scmItemKey), [visible])
  const keyToPaths = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const item of visible) {
      map.set(scmItemKey(item), gitPathsForItem(item))
    }
    return map
  }, [visible])

  const { selected, firstSelected, select, actionPaths } = useScmPathSelection(keys)

  const expandFolder = (path: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev)
      next.add(path)
      if (sectionId) saveScmListExpandedDirs(sectionId, next)
      return next
    })
  }

  const resolveTargets = (key: string): string[] => {
    const selectedKeys = actionPaths(key)
    const paths: string[] = []
    for (const selectedKey of selectedKeys) {
      const resolved = keyToPaths.get(selectedKey)
      if (resolved) paths.push(...resolved)
      else if (selectedKey.startsWith('dir:')) paths.push(selectedKey.slice(4))
      else paths.push(selectedKey)
    }
    return paths
  }

  return (
    <div>
      {visible.map((item) => {
        const key = scmItemKey(item)
        const targets = resolveTargets(key)
        const isSelected = selected.has(key)
        const pinActions = Boolean(firstSelected === key && selected.size > 1)

        if (item.kind === 'folder') {
          const folderActionCount = selected.size > 1 && isSelected ? targets.length : item.count
          return (
            <ScmFolderRow
              key={key}
              path={item.path}
              count={item.count}
              selected={isSelected}
              showActions={pinActions}
              actionCount={folderActionCount}
              staged={staged}
              onSelect={(mods: ScmSelectModifiers) => select(key, mods)}
              onExpand={() => expandFolder(item.path)}
              onStage={() => onStage(targets)}
              onUnstage={() => onUnstage(targets)}
              onDiscard={() => onDiscard(targets)}
            />
          )
        }

        return (
          <ScmChangeRow
            key={key}
            change={item.change}
            staged={staged}
            selected={isSelected}
            showActions={pinActions}
            actionCount={targets.length}
            onSelect={(mods: ScmSelectModifiers) => select(key, mods)}
            onOpen={() => onOpen(item.change.path)}
            onStage={() => onStage(targets)}
            onUnstage={() => onUnstage(targets)}
            onDiscard={() => onDiscard(targets)}
          />
        )
      })}

      {hiddenFileCount > 0 ? (
        <ShowMoreButton
          count={hiddenFileCount}
          onClick={() => setPageLimit((n) => n + SCM_LIST_PAGE_SIZE)}
        />
      ) : null}
    </div>
  )
}

function ScmTreeChangeList({
  changes,
  staged,
  collapsedDirs: collapsedDirsProp,
  onCollapsedDirsChange,
  onOpen,
  onStage,
  onUnstage,
  onDiscard,
}: {
  changes: GitChange[]
  staged: boolean
  collapsedDirs?: ReadonlySet<string>
  onCollapsedDirsChange?: (next: Set<string>) => void
  onOpen: (path: string) => void
  onStage: (paths: string[]) => void
  onUnstage: (paths: string[]) => void
  onDiscard: (paths: string[]) => void
}) {
  const [collapsedDirsLocal, setCollapsedDirsLocal] = useState<Set<string>>(() => new Set())
  const collapsedDirs = collapsedDirsProp ?? collapsedDirsLocal
  const setCollapsedDirs = onCollapsedDirsChange ?? setCollapsedDirsLocal
  const [pageLimit, setPageLimit] = useState(SCM_LIST_PAGE_SIZE)

  const tree = useMemo(() => buildScmTree(changes), [changes])
  const rows = useMemo(() => flattenScmTree(tree, { collapsedDirs }), [tree, collapsedDirs])

  const { visible, hiddenFileCount } = useMemo(() => {
    if (rows.length <= pageLimit) return { visible: rows, hiddenFileCount: 0 }
    const visibleRows = rows.slice(0, pageLimit)
    let hidden = 0
    for (const row of rows.slice(pageLimit)) {
      hidden += row.kind === 'file' ? 1 : row.node.fileCount
    }
    return { visible: visibleRows, hiddenFileCount: hidden }
  }, [rows, pageLimit])

  const keys = useMemo(() => visible.map(scmTreeRowKey), [visible])
  const keyToPaths = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const row of visible) {
      map.set(scmTreeRowKey(row), gitPathsForTreeRow(row))
    }
    return map
  }, [visible])

  const { selected, firstSelected, select, actionPaths } = useScmPathSelection(keys)

  const toggleDir = (path: string) => {
    const next = new Set(collapsedDirs)
    if (next.has(path)) next.delete(path)
    else next.add(path)
    setCollapsedDirs(next)
  }

  const resolveTargets = (key: string): string[] => {
    const selectedKeys = actionPaths(key)
    const paths: string[] = []
    for (const selectedKey of selectedKeys) {
      const resolved = keyToPaths.get(selectedKey)
      if (resolved) paths.push(...resolved)
      else if (selectedKey.startsWith('tree:')) paths.push(selectedKey.slice(5))
      else paths.push(selectedKey)
    }
    return paths
  }

  return (
    <div>
      {visible.map((row) => {
        const key = scmTreeRowKey(row)
        const targets = resolveTargets(key)
        const isSelected = selected.has(key)
        const pinActions = Boolean(firstSelected === key && selected.size > 1)

        if (row.kind === 'dir') {
          const expanded = !collapsedDirs.has(row.node.path)
          const folderActionCount =
            selected.size > 1 && isSelected ? targets.length : row.node.fileCount
          return (
            <ScmTreeDirRow
              key={key}
              path={row.node.path}
              name={row.node.name}
              count={row.node.fileCount}
              depth={row.depth}
              expanded={expanded}
              selected={isSelected}
              showActions={pinActions}
              actionCount={folderActionCount}
              staged={staged}
              onSelect={(mods) => select(key, mods)}
              onToggle={() => toggleDir(row.node.path)}
              onStage={() => onStage(targets)}
              onUnstage={() => onUnstage(targets)}
              onDiscard={() => onDiscard(targets)}
            />
          )
        }

        return (
          <ScmChangeRow
            key={key}
            change={row.node.change}
            staged={staged}
            selected={isSelected}
            showActions={pinActions}
            actionCount={targets.length}
            depth={row.depth}
            hidePath
            onSelect={(mods) => select(key, mods)}
            onOpen={() => onOpen(row.node.path)}
            onStage={() => onStage(targets)}
            onUnstage={() => onUnstage(targets)}
            onDiscard={() => onDiscard(targets)}
          />
        )
      })}

      {hiddenFileCount > 0 ? (
        <ShowMoreButton
          count={hiddenFileCount}
          onClick={() => setPageLimit((n) => n + SCM_LIST_PAGE_SIZE)}
        />
      ) : null}
    </div>
  )
}

function ShowMoreButton({ count, onClick }: { count: number; onClick: () => void }) {
  const t = useGitT()
  return (
    <div className="mt-1 flex justify-center px-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-6 text-[10px] text-muted-foreground"
        onClick={onClick}
      >
        {t('ui.showMoreFiles', { count: String(count) })}
      </Button>
    </div>
  )
}

/** Whether this change list currently collapses any untracked folder (list mode). */
export function scmListHasCollapsedFolders(
  changes: readonly GitChange[],
  expandAllUntracked: boolean
): boolean {
  if (expandAllUntracked) return false
  return buildScmListItems(changes, {
    collapseMin: SCM_FOLDER_COLLAPSE_MIN,
    expandAll: false,
  }).some((item) => item.kind === 'folder')
}

function gitPathsForItem(item: ScmListItem): string[] {
  if (item.kind === 'file') return scmItemActionPaths(item)
  return [item.path]
}

function gitPathsForTreeRow(row: ScmTreeFlatRow): string[] {
  if (row.kind === 'file') return scmTreeRowPaths(row)
  // Prefer directory path so git add / clean -fd apply to the whole tree.
  return row.node.path ? [row.node.path] : row.node.filePaths
}
