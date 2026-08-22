import {
  Button,
  Input,
  ScrollArea,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import {
  ChevronRight,
  ChevronsDownUp,
  Folder,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
} from 'lucide-react'
import type { KeyboardEvent, ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { ResizableHandle } from '~/components/ResizablePanel'
import {
  handleTrustedTreeKeyDown,
  tfItems,
} from '~/components/TrustedFolders/file-manager-keyboard'
import { TrustedFolderColumnsMenu } from '~/components/TrustedFolders/TrustedFolderColumnsMenu'
import { TrustedFolderIconGrid } from '~/components/TrustedFolders/TrustedFolderIconGrid'
import { TrustedFolderListHeader } from '~/components/TrustedFolders/TrustedFolderListHeader'
import { TrustedFolderPreviewPane } from '~/components/TrustedFolders/TrustedFolderPreviewPane'
import { TrustedFolderTreeNode } from '~/components/TrustedFolders/TrustedFolderTreeNode'
import { useTranslation } from '~/i18n'
import {
  attachFileStats,
  countDirKinds,
  filterDirEntriesByAccept,
  formatDirListingSummary,
  getTrustedFolderFsAPI,
  joinTrustedPath,
  listTrustedDir,
  posixDirname,
  relativePathFromRoot,
  sortTrustedDirEntries,
  sumKnownFileSizes,
  type TrustedFolder,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'
import { listGridTemplate } from '~/lib/trusted-folders/list-columns'
import { clampPreviewWidth } from '~/lib/trusted-folders/ui-state'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

export function TrustedFolderExplorer({
  folder,
  onPickFile,
  pickLabel,
  showPickAction = true,
  showPreview = true,
  accept,
}: {
  folder: TrustedFolder
  onPickFile?: (entry: TrustedFolderDirEntry) => void
  pickLabel?: string
  showPickAction?: boolean
  showPreview?: boolean
  accept?: string
}) {
  const { t } = useTranslation()
  const revision = useTrustedFoldersStore((s) => s.revision)
  const fileManagerRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const getUi = useTrustedFoldersStore((s) => s.getUi)
  const setViewMode = useTrustedFoldersStore((s) => s.setViewMode)
  const setListColumns = useTrustedFoldersStore((s) => s.setListColumns)
  const persistPreviewWidth = useTrustedFoldersStore((s) => s.setPreviewWidth)
  const getExplorer = useTrustedFoldersStore((s) => s.getExplorer)
  const patchExplorer = useTrustedFoldersStore((s) => s.patchExplorer)
  void revision

  const ui = getUi()
  const [previewWidth, setPreviewWidth] = useState(ui.previewWidth)
  const explorer = getExplorer(folder.id)
  const viewMode = ui.viewMode
  const listColumns = ui.listColumns
  const gridTemplate = useMemo(() => listGridTemplate(listColumns), [listColumns])
  const expandedPaths = useMemo(() => new Set(explorer.expandedPaths), [explorer.expandedPaths])

  const [query, setQuery] = useState('')
  const [rootEntries, setRootEntries] = useState<TrustedFolderDirEntry[]>([])
  const [dirEntries, setDirEntries] = useState<TrustedFolderDirEntry[]>([])
  const [selectedEntry, setSelectedEntry] = useState<TrustedFolderDirEntry | null>(null)
  const [loading, setLoading] = useState(false)
  const focusAfterDirLoad = useRef(false)
  const rootListingGen = useRef(0)
  const dirListingGen = useRef(0)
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

  const selected = useMemo((): TrustedFolderDirEntry | null => {
    if (!explorer.selectedPath) return null
    const fromLists =
      dirEntries.find((entry) => entry.path === explorer.selectedPath) ??
      rootEntries.find((entry) => entry.path === explorer.selectedPath)
    if (fromLists) return fromLists
    if (selectedEntry?.path === explorer.selectedPath) return selectedEntry
    return {
      path: explorer.selectedPath,
      name: explorer.selectedPath.split(/[\\/]/).filter(Boolean).pop() ?? explorer.selectedPath,
      kind: explorer.selectedKind ?? 'file',
    }
  }, [dirEntries, explorer.selectedKind, explorer.selectedPath, rootEntries, selectedEntry])

  const applyListing = useCallback(
    (
      listed: TrustedFolderDirEntry[],
      setEntries: (entries: TrustedFolderDirEntry[]) => void,
      genRef: { current: number }
    ) => {
      const gen = ++genRef.current
      const sorted = sortTrustedDirEntries(listed)
      setEntries(sorted)
      const statPath = getTrustedFolderFsAPI()?.statPath
      if (!statPath) return
      void attachFileStats(sorted, statPath).then((enriched) => {
        if (gen !== genRef.current) return
        setEntries(sortTrustedDirEntries(enriched))
      })
    },
    []
  )

  const reloadRoot = useCallback(async () => {
    setLoading(true)
    try {
      const listed = await listTrustedDir(folder.path)
      applyListing(listed, setRootEntries, rootListingGen)
    } catch {
      setRootEntries([])
    } finally {
      setLoading(false)
    }
  }, [applyListing, folder.path])

  const reloadDir = useCallback(async () => {
    try {
      const listed = await listTrustedDir(currentAbs)
      applyListing(listed, setDirEntries, dirListingGen)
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
  }, [applyListing, currentAbs])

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
    void reloadDir()
  }, [reloadDir])

  const filteredRoot = useMemo(() => {
    const q = query.trim().toLowerCase()
    const listed = q
      ? rootEntries.filter((entry) => entry.name.toLowerCase().includes(q))
      : rootEntries
    return filterDirEntriesByAccept(listed, accept)
  }, [accept, query, rootEntries])

  const filteredDir = useMemo(() => {
    const q = query.trim().toLowerCase()
    const listed = q
      ? dirEntries.filter((entry) => entry.name.toLowerCase().includes(q))
      : dirEntries
    return filterDirEntriesByAccept(listed, accept)
  }, [accept, dirEntries, query])

  const crumbs = useMemo(() => {
    if (!currentDirRel) return []
    const parts = currentDirRel.split('/').filter(Boolean)
    return parts.map((name, index) => ({
      name,
      relative: parts.slice(0, index + 1).join('/'),
    }))
  }, [currentDirRel])

  const listingEntries = viewMode === 'icons' || currentDirRel ? filteredDir : filteredRoot
  const listingSummary = formatDirListingSummary(
    countDirKinds(listingEntries),
    t,
    sumKnownFileSizes(listingEntries)
  )
  const treeEntries = currentDirRel ? filteredDir : filteredRoot
  const treeParentPath = currentDirRel ? currentAbs : folder.path

  const selectEntry = (entry: TrustedFolderDirEntry) => {
    setSelectedEntry(entry)
    patchExplorer(folder.id, {
      selectedPath: entry.path,
      selectedKind: entry.kind,
    })
  }

  const clearSelection = () => {
    setSelectedEntry(null)
    patchExplorer(folder.id, { selectedPath: null, selectedKind: null })
  }

  const toggleExpand = (path: string) => {
    const next = new Set(explorer.expandedPaths)
    if (next.has(path)) next.delete(path)
    else next.add(path)
    patchExplorer(folder.id, { expandedPaths: [...next] })
  }

  const canCollapseAll = viewMode === 'tree' && explorer.expandedPaths.length > 0
  const collapseAll = () => {
    if (!canCollapseAll) return
    patchExplorer(folder.id, { expandedPaths: [] })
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
      setSelectedEntry(entry)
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
      onOpenDirectory: openDirectory,
      onGoUp: goUp,
      onActivateFile: onPickFile,
    })
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex shrink-0 items-center gap-1.5 border-border/60 border-b px-2 py-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md bg-muted/40 px-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <Input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onSearchKeyDown}
              placeholder={t('trustedFolders.searchFiles')}
              aria-label={t('trustedFolders.searchFiles')}
              className="h-7 min-w-0 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
            />
          </div>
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
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={collapseAll}
                  disabled={!canCollapseAll}
                  aria-label={t('trustedFolders.collapseAll')}
                >
                  <ChevronsDownUp className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t('trustedFolders.collapseAll')}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          {viewMode === 'tree' ? (
            <TrustedFolderColumnsMenu columns={listColumns} onChange={setListColumns} />
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            onClick={() => {
              void reloadRoot()
              void reloadDir()
            }}
            aria-label={t('trustedFolders.refresh')}
          >
            <RefreshCw className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
          </Button>
        </div>
        {viewMode === 'icons' || currentDirRel ? (
          <nav
            className="flex min-w-0 shrink-0 items-center gap-2 overflow-hidden border-border/60 border-b px-2 py-1"
            aria-label={t('trustedFolders.breadcrumb')}
          >
            <div className="flex min-w-0 flex-1 items-center gap-0.5 font-mono text-[11px]">
              <button
                type="button"
                className="truncate rounded-sm px-1 py-0.5 hover:bg-muted"
                onClick={() => {
                  setSelectedEntry(null)
                  patchExplorer(folder.id, {
                    currentDir: null,
                    selectedPath: null,
                    selectedKind: null,
                  })
                }}
              >
                {folder.alias}
              </button>
              {crumbs.map((crumb) => (
                <span key={crumb.relative} className="flex min-w-0 items-center">
                  <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
                  <button
                    type="button"
                    className="truncate rounded-sm px-1 py-0.5 hover:bg-muted"
                    onClick={() => {
                      setSelectedEntry(null)
                      patchExplorer(folder.id, {
                        currentDir: crumb.relative,
                        selectedPath: null,
                        selectedKind: 'directory',
                      })
                    }}
                  >
                    {crumb.name}
                  </button>
                </span>
              ))}
            </div>
            {viewMode === 'icons' && listingSummary ? (
              <span className="min-w-0 truncate text-right text-[11px] text-muted-foreground">
                {listingSummary}
              </span>
            ) : null}
          </nav>
        ) : null}
        {viewMode === 'tree' ? (
          <TrustedFolderListHeader
            columns={listColumns}
            gridTemplate={gridTemplate}
            summary={listingSummary}
          />
        ) : null}
        <ScrollArea
          className="min-h-0 flex-1"
          onClick={(event) => {
            if (viewMode !== 'icons') return
            if (event.target instanceof Element && event.target.closest('[data-tf-path]')) return
            clearSelection()
          }}
        >
          {viewMode === 'icons' ? (
            filteredDir.length === 0 ? (
              <EmptyPanel
                icon={Folder}
                title={t('trustedFolders.emptyFolderTitle')}
                description={t('trustedFolders.emptyFolderDescription')}
                size="sm"
                className="min-h-52"
              />
            ) : (
              <div ref={fileManagerRef} className="min-h-full">
                <TrustedFolderIconGrid
                  entries={filteredDir}
                  selectedPath={selected?.path ?? null}
                  onSelect={selectEntry}
                  onOpenDirectory={openDirectory}
                  onGoUp={goUp}
                  onPickFile={onPickFile}
                  onEscape={() => searchRef.current?.focus()}
                  onClearSelection={clearSelection}
                />
              </div>
            )
          ) : treeEntries.length === 0 ? (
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
              className="px-2"
              onKeyDown={onTreeKeyDown}
            >
              {treeEntries.map((entry, index) => (
                <TrustedFolderTreeNode
                  key={entry.path}
                  entry={entry}
                  depth={0}
                  parentPath={treeParentPath}
                  isFirst={index === 0}
                  selectedPath={selected?.path ?? null}
                  expandedPaths={expandedPaths}
                  columns={listColumns}
                  gridTemplate={gridTemplate}
                  onSelect={selectEntry}
                  onToggleExpand={toggleExpand}
                  onOpenDirectory={openDirectory}
                  onPickFile={onPickFile}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </div>
      {showPreview ? (
        <>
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
          <aside
            className="hidden min-h-0 shrink-0 flex-col overflow-hidden md:flex"
            style={{ width: previewWidth }}
          >
            <TrustedFolderPreviewPane
              folder={folder}
              selected={selected}
              onPickFile={onPickFile}
              pickLabel={pickLabel}
              showPickAction={showPickAction}
            />
          </aside>
        </>
      ) : null}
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
