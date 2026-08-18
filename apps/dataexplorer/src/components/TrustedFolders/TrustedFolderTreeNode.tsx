import { cn } from '@4d/ui'
import { ChevronRight, File, Folder } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { TrustedFolderListCells } from '~/components/TrustedFolders/TrustedFolderListCells'
import { useTranslation } from '~/i18n'
import { getIntlLocale } from '~/i18n/labels'
import {
  attachFileStats,
  getTrustedFolderFsAPI,
  listTrustedDir,
  sortTrustedDirEntries,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'
import type { TrustedFolderListColumn } from '~/lib/trusted-folders/list-columns'

export function TrustedFolderTreeNode({
  entry,
  depth,
  parentPath,
  isFirst = false,
  selectedPath,
  expandedPaths,
  columns,
  gridTemplate,
  onSelect,
  onToggleExpand,
  onOpenDirectory,
  onPickFile,
}: {
  entry: TrustedFolderDirEntry
  depth: number
  parentPath: string
  isFirst?: boolean
  selectedPath: string | null
  expandedPaths: ReadonlySet<string>
  columns: readonly TrustedFolderListColumn[]
  gridTemplate: string
  onSelect: (entry: TrustedFolderDirEntry) => void
  onToggleExpand: (path: string) => void
  onOpenDirectory: (entry: TrustedFolderDirEntry) => void
  onPickFile?: (entry: TrustedFolderDirEntry) => void
}) {
  const { language } = useTranslation()
  const locale = getIntlLocale(language)
  const [children, setChildren] = useState<TrustedFolderDirEntry[] | null>(null)
  const [loading, setLoading] = useState(false)
  const isDir = entry.kind === 'directory'
  const selected = selectedPath === entry.path
  const isTabStop = selected || (selectedPath == null && isFirst)
  const expanded = isDir && expandedPaths.has(entry.path)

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

  const open = () => {
    onSelect(entry)
    if (isDir) onOpenDirectory(entry)
    else onPickFile?.(entry)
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
          'grid w-full items-center gap-2 rounded-sm py-0.5 text-left text-xs hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          selected && 'bg-muted text-foreground'
        )}
        style={{ gridTemplateColumns: gridTemplate }}
        onClick={() => onSelect(entry)}
        onDoubleClick={open}
      >
        <span className="flex min-w-0 items-center gap-1" style={{ paddingLeft: 4 + depth * 12 }}>
          {isDir ? (
            <ChevronRight
              className={cn(
                'h-3 w-3 shrink-0 cursor-pointer text-muted-foreground transition-transform',
                expanded && 'rotate-90'
              )}
              aria-hidden
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                toggle()
              }}
              onDoubleClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
              }}
            />
          ) : (
            <span className="inline-block w-3 shrink-0" />
          )}
          {isDir ? (
            <Folder className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
          ) : (
            <File className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          )}
          <span className="min-w-0 truncate">{entry.name}</span>
        </span>
        <TrustedFolderListCells entry={entry} columns={columns} locale={locale} />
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
                columns={columns}
                gridTemplate={gridTemplate}
                onSelect={onSelect}
                onToggleExpand={onToggleExpand}
                onOpenDirectory={onOpenDirectory}
                onPickFile={onPickFile}
              />
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
