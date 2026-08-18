import { cn } from '@4d/ui'
import { ChevronRight, File, Folder } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from '~/i18n'
import {
  attachFileStats,
  extensionLabel,
  fileExtensionTone,
  formatEntryMeta,
  getTrustedFolderFsAPI,
  listTrustedDir,
  sortTrustedDirEntries,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'
import { formatBytes } from '~/lib/utils'

export function TrustedFolderTreeNode({
  entry,
  depth,
  parentPath,
  isFirst = false,
  selectedPath,
  expandedPaths,
  onSelect,
  onToggleExpand,
}: {
  entry: TrustedFolderDirEntry
  depth: number
  parentPath: string
  isFirst?: boolean
  selectedPath: string | null
  expandedPaths: ReadonlySet<string>
  onSelect: (entry: TrustedFolderDirEntry) => void
  onToggleExpand: (path: string) => void
}) {
  const { t } = useTranslation()
  const [children, setChildren] = useState<TrustedFolderDirEntry[] | null>(null)
  const [loading, setLoading] = useState(false)
  const isDir = entry.kind === 'directory'
  const selected = selectedPath === entry.path
  const isTabStop = selected || (selectedPath == null && isFirst)
  const expanded = isDir && expandedPaths.has(entry.path)
  const meta = formatEntryMeta(entry, t, formatBytes)

  const loadChildren = useCallback(async () => {
    if (!isDir) return
    setLoading(true)
    try {
      const listed = await listTrustedDir(entry.path)
      const sorted = sortTrustedDirEntries(listed)
      setChildren(sorted)
      const statPath = getTrustedFolderFsAPI()?.statPath
      if (statPath) {
        const enriched = await attachFileStats(sorted, statPath)
        setChildren(sortTrustedDirEntries(enriched))
      }
    } catch {
      setChildren([])
    } finally {
      setLoading(false)
    }
  }, [entry.path, isDir])

  useEffect(() => {
    if (expanded && children === null && !loading) void loadChildren()
  }, [children, expanded, loadChildren, loading])

  const toggle = () => {
    onSelect(entry)
    if (isDir) onToggleExpand(entry.path)
  }

  return (
    <div>
      <button
        type="button"
        role="treeitem"
        aria-selected={selected}
        aria-expanded={isDir ? expanded : undefined}
        tabIndex={isTabStop ? 0 : -1}
        data-tf-path={entry.path}
        data-tf-kind={entry.kind}
        data-tf-name={entry.name}
        data-tf-parent={parentPath}
        className={cn(
          'flex w-full items-center gap-1 rounded-sm px-1 py-0.5 text-left text-xs hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          selected && 'bg-muted text-foreground'
        )}
        style={{ paddingLeft: 4 + depth * 12 }}
        onClick={toggle}
      >
        {isDir ? (
          <ChevronRight
            className={cn(
              'h-3 w-3 shrink-0 text-muted-foreground transition-transform',
              expanded && 'rotate-90'
            )}
            aria-hidden
          />
        ) : (
          <span className="inline-block w-3 shrink-0" />
        )}
        {isDir ? (
          <Folder className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
        ) : (
          <File className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        )}
        <span className="min-w-0 truncate">{entry.name}</span>
        {meta ? (
          <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">{meta}</span>
        ) : null}
        {!isDir ? (
          <span
            className={cn(
              'shrink-0 rounded px-1 py-px font-mono text-[9px]',
              !meta && 'ml-auto',
              fileExtensionTone(entry.name)
            )}
          >
            {extensionLabel(entry.name)}
          </span>
        ) : null}
      </button>
      {isDir && expanded ? (
        <div>
          {loading && !children ? (
            <p
              className="px-2 py-1 text-[11px] text-muted-foreground"
              style={{ paddingLeft: 20 + depth * 12 }}
            >
              …
            </p>
          ) : (
            (children ?? []).map((child) => (
              <TrustedFolderTreeNode
                key={child.path}
                entry={child}
                depth={depth + 1}
                parentPath={entry.path}
                selectedPath={selectedPath}
                expandedPaths={expandedPaths}
                onSelect={onSelect}
                onToggleExpand={onToggleExpand}
              />
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
