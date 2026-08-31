import type { ViewPaneProps } from '@4d/ide-extension-api'
import { clampSize, ResizableHandle, useWorkbenchStore } from '@4d/ide-host'
import { Button, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@4d/ui'
import { useVirtualizer } from '@tanstack/react-virtual'
import { FileDiff, GitCommitHorizontal, RefreshCw } from 'lucide-react'
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { reportGitError, tryGetGitContext, tryGetGitService } from './git-runtime'
import type { GitService } from './git-service'
import type { GitCommitEntry, GitCommitFile, GitCommitStats } from './git-types'
import { basenamePath, resolveActiveGitFilePath } from './history-active-file'
import { HISTORY_COMMIT_ROW_HEIGHT_PX, HistoryCommitRow } from './history-commit-row'
import { HistoryDetailPane } from './history-detail-pane'
import { layoutCommitGraph } from './history-graph'
import {
  getLatestHistoryReveal,
  HISTORY_REVEAL_EVENT,
  type HistoryRevealRequest,
  type HistorySubTab,
  matchCommitHash,
  revealCommitInHistory,
} from './history-reveal'
import { historyTipKey, sameCommitHashes } from './history-tip-key'
import { HISTORY_PANEL_ID } from './manifest'
import type { ScmCommitLink } from './scm-remote-url'
import { useGitT } from './use-git-t'

const PAGE_SIZE = 10
const DEFAULT_DETAIL_WIDTH = 384
const MIN_DETAIL_WIDTH = 220
const MIN_LIST_WIDTH = 200
const DEFAULT_MESSAGE_HEIGHT = 220
const MIN_MESSAGE_HEIGHT = 120
const MIN_FILES_HEIGHT = 120

function readPanelSize(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback
}

export function GitHistoryPanel(_props: ViewPaneProps) {
  const t = useGitT()
  const service = tryGetGitService()
  if (!service) {
    return (
      <div className="flex h-full items-center justify-center p-4" role="status">
        <p className="text-[11px] text-muted-foreground">{t('ui.starting')}</p>
      </div>
    )
  }

  return <GitHistoryPanelBody service={service} />
}

function readHistorySubTab(state: unknown): HistorySubTab {
  return state === 'file' ? 'file' : 'commits'
}

function resolveRevealTab(
  request: HistoryRevealRequest,
  activeFilePath: string | null
): HistorySubTab {
  return request.tab === 'file' && !activeFilePath ? 'commits' : request.tab
}

function GitHistoryPanelBody({ service }: { service: GitService }) {
  const t = useGitT()
  const subTab = useWorkbenchStore((state) =>
    readHistorySubTab(state.panelViewState[HISTORY_PANEL_ID]?.subTab)
  )
  const setPanelViewState = useWorkbenchStore((state) => state.setPanelViewState)
  const setSubTab = useCallback(
    (tab: HistorySubTab) => {
      setPanelViewState(HISTORY_PANEL_ID, { subTab: tab })
    },
    [setPanelViewState]
  )
  const [reveal, setReveal] = useState<HistoryRevealRequest | null>(() => getLatestHistoryReveal())
  const [repoRoot, setRepoRoot] = useState(() => service.getStatus().repoRoot)
  const activeTabUri = useWorkbenchStore((state) => state.activeTabUri)
  const ctx = tryGetGitContext()

  useEffect(() => {
    return service.subscribe(() => setRepoRoot(service.getStatus().repoRoot))
  }, [service])

  const activeFilePath = useMemo(
    () => resolveActiveGitFilePath(activeTabUri, repoRoot, ctx),
    [activeTabUri, repoRoot, ctx]
  )
  const activeFilePathRef = useRef(activeFilePath)
  activeFilePathRef.current = activeFilePath

  useLayoutEffect(() => {
    const apply = (request: HistoryRevealRequest) => {
      const tab = resolveRevealTab(request, activeFilePathRef.current)
      setSubTab(tab)
      setReveal({ ...request, tab })
    }

    const onReveal = (event: Event) => {
      const detail = (event as CustomEvent<HistoryRevealRequest>).detail
      if (!detail?.hash) return
      apply(detail)
    }

    window.addEventListener(HISTORY_REVEAL_EVENT, onReveal)
    const pending = getLatestHistoryReveal()
    if (pending) apply(pending)
    return () => window.removeEventListener(HISTORY_REVEAL_EVENT, onReveal)
  }, [setSubTab])

  return (
    <Tabs
      value={subTab}
      onValueChange={(value) => setSubTab(value as HistorySubTab)}
      className="flex h-full min-h-0 flex-col overflow-hidden"
    >
      <div className="flex shrink-0 items-center gap-2 border-border border-b bg-muted/10 px-2.5 py-1.5">
        <TabsList className="h-7 bg-muted/50">
          <TabsTrigger value="commits" className="gap-1.5 px-2.5 text-[11px]">
            <GitCommitHorizontal className="size-3 opacity-70" aria-hidden />
            {t('ui.commits')}
          </TabsTrigger>
          <TabsTrigger value="file" className="gap-1.5 px-2.5 text-[11px]">
            <FileDiff className="size-3 opacity-70" aria-hidden />
            {t('ui.fileChanges')}
          </TabsTrigger>
        </TabsList>
        {subTab === 'file' && activeFilePath ? (
          <span
            className="min-w-0 truncate font-mono text-[10px] text-muted-foreground"
            title={activeFilePath}
          >
            {basenamePath(activeFilePath)}
          </span>
        ) : null}
      </div>

      <TabsContent value="commits" className="mt-0 min-h-0 flex-1 overflow-hidden">
        <HistoryBrowser
          service={service}
          mode="all"
          reveal={reveal?.tab === 'commits' ? reveal : null}
        />
      </TabsContent>

      <TabsContent value="file" className="mt-0 min-h-0 flex-1 overflow-hidden">
        {activeFilePath ? (
          <HistoryBrowser
            key={activeFilePath}
            service={service}
            mode="file"
            path={activeFilePath}
            reveal={reveal?.tab === 'file' ? reveal : null}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <FileDiff className="size-8 text-muted-foreground/50" aria-hidden />
            <p className="text-[12px] text-foreground">{t('ui.noActiveFile')}</p>
            <p className="max-w-xs text-[11px] text-muted-foreground">{t('ui.noActiveFileHint')}</p>
          </div>
        )}
      </TabsContent>
    </Tabs>
  )
}

function HistoryBrowser({
  service,
  mode,
  path,
  reveal,
}: {
  service: GitService
  mode: 'all' | 'file'
  path?: string
  reveal?: HistoryRevealRequest | null
}) {
  const t = useGitT()
  const [commits, setCommits] = useState<GitCommitEntry[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [files, setFiles] = useState<GitCommitFile[]>([])
  const [stats, setStats] = useState<GitCommitStats | null>(null)
  const [scmLinks, setScmLinks] = useState<ScmCommitLink[]>([])
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const splitRef = useRef<HTMLDivElement>(null)
  const commitsRef = useRef(commits)
  commitsRef.current = commits
  const appliedRevealIdRef = useRef(0)
  const scrolledRevealIdRef = useRef(0)
  const setPanelViewState = useWorkbenchStore((state) => state.setPanelViewState)
  const detailWidth = useWorkbenchStore((state) =>
    readPanelSize(state.panelViewState[HISTORY_PANEL_ID]?.detailWidth, DEFAULT_DETAIL_WIDTH)
  )
  const messageHeight = useWorkbenchStore((state) =>
    readPanelSize(state.panelViewState[HISTORY_PANEL_ID]?.messageHeight, DEFAULT_MESSAGE_HEIGHT)
  )

  const setDetailWidth = useCallback(
    (next: number | ((prev: number) => number)) => {
      const prev = readPanelSize(
        useWorkbenchStore.getState().panelViewState[HISTORY_PANEL_ID]?.detailWidth,
        DEFAULT_DETAIL_WIDTH
      )
      const value = typeof next === 'function' ? next(prev) : next
      setPanelViewState(HISTORY_PANEL_ID, { detailWidth: Math.round(value) })
    },
    [setPanelViewState]
  )

  const setMessageHeight = useCallback(
    (next: number | ((prev: number) => number)) => {
      const prev = readPanelSize(
        useWorkbenchStore.getState().panelViewState[HISTORY_PANEL_ID]?.messageHeight,
        DEFAULT_MESSAGE_HEIGHT
      )
      const value = typeof next === 'function' ? next(prev) : next
      setPanelViewState(HISTORY_PANEL_ID, { messageHeight: Math.round(value) })
    },
    [setPanelViewState]
  )

  const layout = useMemo(() => layoutCommitGraph(commits), [commits])
  const selectedIndex = useMemo(
    () => (selected ? commits.findIndex((commit) => commit.hash === selected) : -1),
    [commits, selected]
  )
  const revealRef = useRef(reveal)
  revealRef.current = reveal
  const expandRevealIdRef = useRef(0)
  const loadGenRef = useRef(0)

  const rowVirtualizer = useVirtualizer({
    count: commits.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => HISTORY_COMMIT_ROW_HEIGHT_PX,
    overscan: 16,
    getItemKey: (index) => commits[index]?.hash ?? index,
  })

  const selectCommit = useCallback((hash: string) => {
    // User navigation cancels pending reveal scroll.
    if (revealRef.current) scrolledRevealIdRef.current = revealRef.current.id
    setSelected(hash)
  }, [])

  const load = useCallback(async () => {
    const gen = ++loadGenRef.current
    setBusy(true)
    try {
      const pending = revealRef.current
      const needsRevealSelect = Boolean(pending && appliedRevealIdRef.current !== pending.id)
      let limit = 150
      // Only expand the window while we still need to land on a reveal target.
      if (needsRevealSelect && pending) {
        const after = await service.countCommitsAfter(pending.hash)
        if (after != null) limit = Math.min(Math.max(150, after + 1), 5000)
      }
      let list =
        mode === 'file' && path
          ? await service.listCommitsForPath(path, limit)
          : await service.listCommits(limit)
      if (needsRevealSelect && pending && !matchCommitHash(list, pending.hash)) {
        const entry = await service.getCommit(pending.hash)
        if (entry) list = [...list, entry]
      }
      if (gen !== loadGenRef.current) return
      const matchedPending =
        needsRevealSelect && pending ? matchCommitHash(list, pending.hash) : null
      const unchanged = sameCommitHashes(commitsRef.current, list)
      if (!unchanged) setCommits(list)
      if (matchedPending && pending) {
        appliedRevealIdRef.current = pending.id
        scrolledRevealIdRef.current = 0
        setSelected(matchedPending)
      } else if (!unchanged) {
        setSelected((current) => {
          if (current && list.some((commit) => commit.hash === current)) return current
          return list[0]?.hash ?? null
        })
      }
    } catch (error) {
      if (gen !== loadGenRef.current) return
      reportGitError(error instanceof Error ? error.message : String(error))
    } finally {
      if (gen === loadGenRef.current) {
        setBusy(false)
        setLoaded(true)
      }
    }
  }, [service, mode, path])

  useEffect(() => {
    void load()
    let tip = historyTipKey(service.getStatus())
    return service.subscribe(() => {
      const next = historyTipKey(service.getStatus())
      if (next === tip) return
      tip = next
      void load()
    })
  }, [service, load])

  useEffect(() => {
    if (!selected) {
      setFiles([])
      setStats(null)
      setScmLinks([])
      return
    }
    let cancelled = false
    void Promise.all([
      service.commitFiles(selected),
      service.commitStats(selected),
      service.resolveCommitWebLinks(selected),
    ])
      .then(([nextFiles, nextStats, nextLinks]) => {
        if (cancelled) return
        setFiles(nextFiles)
        setStats(nextStats)
        setScmLinks(nextLinks)
      })
      .catch(() => {
        if (cancelled) return
        setFiles([])
        setStats(null)
        setScmLinks([])
      })
    return () => {
      cancelled = true
    }
  }, [selected, service])

  useEffect(() => {
    if (!reveal || !loaded) return
    if (reveal.id === appliedRevealIdRef.current) return
    const matched = matchCommitHash(commits, reveal.hash)
    if (!matched) {
      if (expandRevealIdRef.current !== reveal.id) {
        expandRevealIdRef.current = reveal.id
        void load()
      }
      return
    }
    appliedRevealIdRef.current = reveal.id
    scrolledRevealIdRef.current = 0
    setSelected(matched)
  }, [reveal, loaded, commits, load])

  useEffect(() => {
    if (!selected || !loaded || !reveal) return
    const revealId = reveal.id
    const revealScroll =
      revealId > 0 &&
      appliedRevealIdRef.current === revealId &&
      scrolledRevealIdRef.current !== revealId
    if (!revealScroll) return
    // Wait until selection matches reveal; do not consume scroll on transient races.
    if (!matchCommitHash([{ hash: selected }], reveal.hash)) return

    const index = commits.findIndex((commit) => commit.hash === selected)
    if (index < 0) return

    const run = () => {
      rowVirtualizer.scrollToIndex(index, { align: 'center' })
      scrolledRevealIdRef.current = revealId
      return true
    }

    if (run()) return
    const outer = requestAnimationFrame(() => {
      if (run()) return
      requestAnimationFrame(() => {
        run()
      })
    })
    return () => cancelAnimationFrame(outer)
  }, [selected, loaded, reveal, commits, rowVirtualizer])

  const moveSelection = useCallback(
    (nextIndex: number) => {
      const commit = commits[nextIndex]
      if (!commit) return
      selectCommit(commit.hash)
      rowVirtualizer.scrollToIndex(nextIndex, { align: 'auto' })
    },
    [commits, selectCommit, rowVirtualizer]
  )

  const openCommitDiff = useCallback((commitHash: string, filePath: string) => {
    void window.dispatchEvent(
      new CustomEvent('ide-git-open-diff', {
        detail: { path: filePath, kind: 'commit', commitHash },
      })
    )
  }, [])

  const openFileAtCommit = useCallback((commitHash: string, filePath: string) => {
    void window.dispatchEvent(
      new CustomEvent('ide-git-open-file-at-commit', {
        detail: { path: filePath, commitHash },
      })
    )
  }, [])

  const resolveFocusPathInCommit = useCallback(
    (preferred: string): string => {
      const match = files.find((file) => file.path === preferred || file.origPath === preferred)
      if (match) return match.path
      const base = preferred.split('/').pop()
      if (base) {
        const byName = files.find((file) => file.path === base || file.path.endsWith(`/${base}`))
        if (byName) return byName.path
      }
      return preferred
    },
    [files]
  )

  const openSelectedFileDiff = useCallback(() => {
    if (!selected || !path) return
    openCommitDiff(selected, resolveFocusPathInCommit(path))
  }, [selected, path, openCommitDiff, resolveFocusPathInCommit])

  const openSelectedFileAtCommit = useCallback(() => {
    if (!selected || !path) return
    openFileAtCommit(selected, resolveFocusPathInCommit(path))
  }, [selected, path, openFileAtCommit, resolveFocusPathInCommit])

  const onListKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (commits.length === 0) return
      const current = selectedIndex < 0 ? 0 : selectedIndex
      let next = current

      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault()
          next = Math.min(commits.length - 1, current + 1)
          break
        case 'ArrowUp':
          event.preventDefault()
          next = Math.max(0, current - 1)
          break
        case 'Home':
          event.preventDefault()
          next = 0
          break
        case 'End':
          event.preventDefault()
          next = commits.length - 1
          break
        case 'PageDown':
          event.preventDefault()
          next = Math.min(commits.length - 1, current + PAGE_SIZE)
          break
        case 'PageUp':
          event.preventDefault()
          next = Math.max(0, current - PAGE_SIZE)
          break
        case 'Enter':
          event.preventDefault()
          if (mode === 'file' && path && selected) {
            openCommitDiff(selected, resolveFocusPathInCommit(path))
          }
          return
        default:
          return
      }

      if (next !== selectedIndex) moveSelection(next)
    },
    [
      commits.length,
      moveSelection,
      selectedIndex,
      mode,
      path,
      selected,
      openCommitDiff,
      resolveFocusPathInCommit,
    ]
  )

  const selectedCommit = commits.find((commit) => commit.hash === selected) ?? null

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
      await load()
    } catch (error) {
      reportGitError(error instanceof Error ? error.message : String(error))
      setBusy(false)
    }
  }

  const listAriaLabel =
    mode === 'file' && path ? t('ui.fileCommitHistory', { path }) : t('ui.commitHistory')
  const emptyMessage = mode === 'file' ? t('ui.noFileCommits') : t('ui.noCommits')
  const virtualRows = rowVirtualizer.getVirtualItems()

  return (
    <div ref={splitRef} className="flex h-full min-h-0 overflow-hidden">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex shrink-0 items-center justify-between gap-2 border-border border-b bg-muted/5 px-2.5 py-1">
          <div className="flex min-w-0 items-center gap-2">
            {loaded ? (
              <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                {commits.length}
              </span>
            ) : null}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 px-2 text-[11px]"
            disabled={busy}
            aria-label={t('ui.refreshHistory')}
            onClick={() => void load()}
          >
            <RefreshCw className={busy ? 'size-3.5 animate-spin' : 'size-3.5'} aria-hidden />
            {t('ui.refresh')}
          </Button>
        </div>

        <div
          ref={scrollRef}
          role="listbox"
          tabIndex={0}
          aria-label={listAriaLabel}
          aria-activedescendant={selected ? `git-commit-${selected}` : undefined}
          className="min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-1 focus-visible:ring-ring/40 focus-visible:ring-inset"
          onKeyDown={onListKeyDown}
        >
          {!loaded ? (
            <div className="space-y-2 p-3">
              {[
                'history-skel-a',
                'history-skel-b',
                'history-skel-c',
                'history-skel-d',
                'history-skel-e',
                'history-skel-f',
                'history-skel-g',
                'history-skel-h',
              ].map((id) => (
                <Skeleton key={id} className="h-8 w-full rounded-md" />
              ))}
            </div>
          ) : commits.length === 0 ? (
            <p className="p-6 text-center text-[11px] text-muted-foreground">{emptyMessage}</p>
          ) : (
            <div className="relative" style={{ height: rowVirtualizer.getTotalSize() }}>
              {virtualRows.map((virtualRow) => {
                const commit = commits[virtualRow.index]
                if (!commit) return null
                return (
                  <div
                    key={virtualRow.key}
                    className="absolute top-0 right-0 left-0"
                    style={{
                      height: HISTORY_COMMIT_ROW_HEIGHT_PX,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    <HistoryCommitRow
                      commit={commit}
                      selected={selected === commit.hash}
                      layout={layout}
                      onSelect={() => {
                        selectCommit(commit.hash)
                        scrollRef.current?.focus({ preventScroll: true })
                      }}
                      onOpen={
                        mode === 'file' && path
                          ? () => openCommitDiff(commit.hash, resolveFocusPathInCommit(path))
                          : undefined
                      }
                      onOpenFileAtCommit={
                        mode === 'file' && path
                          ? () => openFileAtCommit(commit.hash, resolveFocusPathInCommit(path))
                          : undefined
                      }
                      onViewInCommits={
                        mode === 'file'
                          ? () => {
                              revealCommitInHistory(commit.hash, 'commits')
                            }
                          : undefined
                      }
                    />
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <ResizableHandle
        axis="horizontal"
        ariaLabel={t('ui.resizeHistoryDetail')}
        onResize={(delta) => {
          const total = splitRef.current?.clientWidth ?? 0
          const max = Math.max(MIN_DETAIL_WIDTH, total - MIN_LIST_WIDTH)
          // Dragging right grows the commits list (shrinks detail).
          setDetailWidth((width) => clampSize(width - delta, MIN_DETAIL_WIDTH, max))
        }}
        onDoubleClick={() => setDetailWidth(DEFAULT_DETAIL_WIDTH)}
      />

      <div
        className="flex h-full min-h-0 shrink-0 flex-col overflow-hidden bg-background"
        style={{ width: detailWidth }}
      >
        <HistoryDetailPane
          commit={selectedCommit}
          files={files}
          stats={stats}
          scmLinks={scmLinks}
          busy={busy}
          messageHeight={messageHeight}
          onMessageHeightResize={(delta, containerHeight) => {
            const max = Math.max(MIN_MESSAGE_HEIGHT, containerHeight - MIN_FILES_HEIGHT)
            setMessageHeight((height) => clampSize(height + delta, MIN_MESSAGE_HEIGHT, max))
          }}
          onMessageHeightReset={() => setMessageHeight(DEFAULT_MESSAGE_HEIGHT)}
          focusPath={mode === 'file' ? path : undefined}
          onOpenChanges={mode === 'file' && path ? openSelectedFileDiff : undefined}
          onOpenFileAtCommit={mode === 'file' && path ? openSelectedFileAtCommit : undefined}
          onCheckout={() => {
            if (!selectedCommit) return
            void run(() => service.checkout(selectedCommit.hash))
          }}
          onCherryPick={() => {
            if (!selectedCommit) return
            void run(() => service.cherryPick(selectedCommit.hash))
          }}
          onRevert={() => {
            if (!selectedCommit) return
            void run(() => service.revert(selectedCommit.hash))
          }}
          onOpenFile={(filePath) => {
            if (!selectedCommit) return
            openCommitDiff(selectedCommit.hash, filePath)
          }}
        />
      </div>
    </div>
  )
}
