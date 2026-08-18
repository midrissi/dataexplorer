import {
  Button,
  Input,
  ScrollArea,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { ChevronRight, Folder, LayoutGrid, List, RefreshCw, Search } from 'lucide-react'
import type { KeyboardEvent, ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { ResizableHandle } from '~/components/ResizablePanel'
import {
  handleTrustedTreeKeyDown,
  tfItems,
} from '~/components/TrustedFolders/file-manager-keyboard'
import { TrustedFolderIconGrid } from '~/components/TrustedFolders/TrustedFolderIconGrid'
import { TrustedFolderPreviewPane } from '~/components/TrustedFolders/TrustedFolderPreviewPane'
import { TrustedFolderTreeNode } from '~/components/TrustedFolders/TrustedFolderTreeNode'
import { useTranslation } from '~/i18n'
import {
  joinTrustedPath,
  listTrustedDir,
  posixDirname,
  relativePathFromRoot,
  sortTrustedDirEntries,
  type TrustedFolder,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'
import { clampPreviewWidth } from '~/lib/trusted-folders/ui-state'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

export function TrustedFolderExplorer({
  folder,
  onPickFile,
  pickLabel,
}: {
  folder: TrustedFolder
  onPickFile?: (entry: TrustedFolderDirEntry) => void
  pickLabel?: string
}) {
  const { t } = useTranslation()
  const revision = useTrustedFoldersStore((s) => s.revision)
  const fileManagerRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const getUi = useTrustedFoldersStore((s) => s.getUi)
  const setViewMode = useTrustedFoldersStore((s) => s.setViewMode)
  const persistPreviewWidth = useTrustedFoldersStore((s) => s.setPreviewWidth)
  const getExplorer = useTrustedFoldersStore((s) => s.getExplorer)
  const patchExplorer = useTrustedFoldersStore((s) => s.patchExplorer)
  void revision

  const ui = getUi()
  const [previewWidth, setPreviewWidth] = useState(ui.previewWidth)
  const explorer = getExplorer(folder.id)
  const viewMode = ui.viewMode
  const expandedPaths = useMemo(() => new Set(explorer.expandedPaths), [explorer.expandedPaths])

  const [query, setQuery] = useState('')
  const [rootEntries, setRootEntries] = useState<TrustedFolderDirEntry[]>([])
  const [dirEntries, setDirEntries] = useState<TrustedFolderDirEntry[]>([])
  const [loading, setLoading] = useState(false)
  const focusAfterDirLoad = useRef(false)
  const selectedPathRef = useRef(explorer.selectedPath)
  selectedPathRef.current = explorer.selectedPath

  const currentDirRel = explorer.currentDir
  const currentAbs = (() => {
    if (!currentDirRel) return folder.path
    try {
      return joinTrustedPath(folder.path, currentDirRel)
    } catch {
      return folder.path
    }
  })()

  const selected: TrustedFolderDirEntry | null = explorer.selectedPath
    ? {
        path: explorer.selectedPath,
        name: explorer.selectedPath.split(/[\\/]/).filter(Boolean).pop() ?? explorer.selectedPath,
        kind: explorer.selectedKind ?? 'file',
      }
    : null

  const reloadRoot = useCallback(async () => {
    setLoading(true)
    try {
      const listed = await listTrustedDir(folder.path)
      setRootEntries(sortTrustedDirEntries(listed))
    } catch {
      setRootEntries([])
    } finally {
      setLoading(false)
    }
  }, [folder.path])

  const reloadDir = useCallback(async () => {
    try {
      const listed = await listTrustedDir(currentAbs)
      setDirEntries(sortTrustedDirEntries(listed))
      if (focusAfterDirLoad.current) {
        focusAfterDirLoad.current = false
        requestAnimationFrame(() => {
          const items = tfItems(fileManagerRef.current)
          const path = selectedPathRef.current
          const active = items.find((el) => el.dataset.tfPath === path) ?? items[0]
          active?.focus()
        })
      }
    } catch {
      focusAfterDirLoad.current = false
      setDirEntries([])
    }
  }, [currentAbs])

  useEffect(() => {
    void reloadRoot()
  }, [reloadRoot])

  useEffect(() => {
    if (viewMode !== 'icons') return
    if (explorer.currentDir) return
    if (explorer.selectedKind !== 'file' || !explorer.selectedPath) return
    try {
      const relative = relativePathFromRoot(folder.path, explorer.selectedPath)
      const parent = posixDirname(relative)
      if (parent) patchExplorer(folder.id, { currentDir: parent })
    } catch {
      // keep root
    }
  }, [
    explorer.currentDir,
    explorer.selectedKind,
    explorer.selectedPath,
    folder.id,
    folder.path,
    patchExplorer,
    viewMode,
  ])

  useEffect(() => {
    if (viewMode === 'icons') void reloadDir()
  }, [reloadDir, viewMode])

  const filteredRoot = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rootEntries
    return rootEntries.filter((entry) => entry.name.toLowerCase().includes(q))
  }, [query, rootEntries])

  const filteredDir = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return dirEntries
    return dirEntries.filter((entry) => entry.name.toLowerCase().includes(q))
  }, [dirEntries, query])

  const crumbs = useMemo(() => {
    if (!currentDirRel) return []
    const parts = currentDirRel.split('/').filter(Boolean)
    return parts.map((name, index) => ({
      name,
      relative: parts.slice(0, index + 1).join('/'),
    }))
  }, [currentDirRel])

  const selectEntry = (entry: TrustedFolderDirEntry) => {
    patchExplorer(folder.id, {
      selectedPath: entry.path,
      selectedKind: entry.kind,
    })
  }

  const toggleExpand = (path: string) => {
    const next = new Set(explorer.expandedPaths)
    if (next.has(path)) next.delete(path)
    else next.add(path)
    patchExplorer(folder.id, { expandedPaths: [...next] })
  }

  const openDirectory = (entry: TrustedFolderDirEntry) => {
    if (entry.kind !== 'directory') return
    focusAfterDirLoad.current = true
    try {
      const relative = relativePathFromRoot(folder.path, entry.path)
      patchExplorer(folder.id, {
        currentDir: relative || null,
        selectedPath: entry.path,
        selectedKind: 'directory',
      })
    } catch {
      patchExplorer(folder.id, { currentDir: null })
    }
  }

  const goUp = () => {
    if (!currentDirRel) return
    focusAfterDirLoad.current = true
    const parent = posixDirname(currentDirRel)
    patchExplorer(folder.id, {
      currentDir: parent || null,
      selectedPath: currentAbs,
      selectedKind: 'directory',
    })
  }

  const focusFileManager = () => {
    const items = tfItems(fileManagerRef.current)
    const active = items.find((el) => el.dataset.tfPath === selected?.path) ?? items[0]
    active?.focus()
  }

  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      focusFileManager()
    }
  }

  const onTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      searchRef.current?.focus()
      return
    }
    handleTrustedTreeKeyDown(event, {
      root: fileManagerRef.current,
      selectedPath: selected?.path ?? null,
      expandedPaths,
      onSelect: selectEntry,
      onToggleExpand: toggleExpand,
      onActivateFile: onPickFile,
    })
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex shrink-0 items-center gap-1.5 border-border/60 border-b px-2 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <Input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder={t('trustedFolders.searchFiles')}
            className="h-7 min-w-0 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
          />
          <div className="flex h-6 shrink-0 items-center rounded-sm border bg-muted/40 p-px">
            <ViewModeButton
              active={viewMode === 'tree'}
              label={t('trustedFolders.viewTree')}
              onClick={() => setViewMode('tree')}
            >
              <List className="h-3.5 w-3.5" />
            </ViewModeButton>
            <ViewModeButton
              active={viewMode === 'icons'}
              label={t('trustedFolders.viewIcons')}
              onClick={() => setViewMode('icons')}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </ViewModeButton>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            onClick={() => {
              void reloadRoot()
              if (viewMode === 'icons') void reloadDir()
            }}
            aria-label={t('trustedFolders.refresh')}
          >
            <RefreshCw className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
          </Button>
        </div>
        {viewMode === 'icons' ? (
          <nav
            className="flex min-w-0 shrink-0 items-center gap-0.5 overflow-hidden border-border/60 border-b px-2 py-1 font-mono text-[11px]"
            aria-label={t('trustedFolders.breadcrumb')}
          >
            <button
              type="button"
              className="truncate rounded-sm px-1 py-0.5 hover:bg-muted"
              onClick={() =>
                patchExplorer(folder.id, {
                  currentDir: null,
                  selectedPath: null,
                  selectedKind: null,
                })
              }
            >
              {folder.alias}
            </button>
            {crumbs.map((crumb) => (
              <span key={crumb.relative} className="flex min-w-0 items-center">
                <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
                <button
                  type="button"
                  className="truncate rounded-sm px-1 py-0.5 hover:bg-muted"
                  onClick={() =>
                    patchExplorer(folder.id, {
                      currentDir: crumb.relative,
                      selectedPath: null,
                      selectedKind: 'directory',
                    })
                  }
                >
                  {crumb.name}
                </button>
              </span>
            ))}
          </nav>
        ) : null}
        <ScrollArea className="min-h-0 flex-1">
          {viewMode === 'icons' ? (
            filteredDir.length === 0 ? (
              <EmptyPanel
                icon={Folder}
                title={t('trustedFolders.emptyFolderTitle')}
                description={t('trustedFolders.emptyFolderDescription')}
                size="sm"
                className="min-h-40"
              />
            ) : (
              <div ref={fileManagerRef}>
                <TrustedFolderIconGrid
                  entries={filteredDir}
                  selectedPath={selected?.path ?? null}
                  onSelect={selectEntry}
                  onOpenDirectory={openDirectory}
                  onGoUp={goUp}
                  onPickFile={onPickFile}
                  onEscape={() => searchRef.current?.focus()}
                />
              </div>
            )
          ) : filteredRoot.length === 0 ? (
            <EmptyPanel
              icon={Folder}
              title={t('trustedFolders.emptyFolderTitle')}
              description={t('trustedFolders.emptyFolderDescription')}
              size="sm"
              className="min-h-40"
            />
          ) : (
            <div
              ref={fileManagerRef}
              role="tree"
              aria-label={folder.alias}
              className="p-1"
              onKeyDown={onTreeKeyDown}
            >
              {filteredRoot.map((entry, index) => (
                <TrustedFolderTreeNode
                  key={entry.path}
                  entry={entry}
                  depth={0}
                  parentPath={folder.path}
                  isFirst={index === 0}
                  selectedPath={selected?.path ?? null}
                  expandedPaths={expandedPaths}
                  onSelect={selectEntry}
                  onToggleExpand={toggleExpand}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </div>
      <ResizableHandle
        className="hidden md:flex"
        onResize={(delta) => {
          const next = clampPreviewWidth(previewWidth - delta)
          setPreviewWidth(next)
          persistPreviewWidth(next)
        }}
        onDoubleClick={() => {
          setPreviewWidth(224)
          persistPreviewWidth(224)
        }}
      />
      <div
        className="hidden min-h-0 shrink-0 flex-col overflow-hidden md:flex"
        style={{ width: previewWidth }}
      >
        <TrustedFolderPreviewPane
          folder={folder}
          selected={selected}
          onPickFile={onPickFile}
          pickLabel={pickLabel}
        />
      </div>
    </div>
  )
}

function ViewModeButton({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="iconXs"
            onClick={onClick}
            aria-label={label}
            aria-pressed={active}
            className={
              active
                ? 'h-5! w-5! rounded-sm bg-background p-0 text-foreground shadow-xs'
                : 'h-5! w-5! rounded-sm p-0 text-muted-foreground'
            }
          >
            {children}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
