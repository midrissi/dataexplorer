import type { ViewPaneProps } from '@4d/ide-extension-api'
import { Button, ScrollArea, Skeleton } from '@4d/ui'
import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { reportGitError, tryGetGitService } from './git-runtime'
import type { GitCommitEntry, GitCommitFile, GitCommitStats } from './git-types'
import { HistoryCommitRow } from './history-commit-row'
import { HistoryDetailPane } from './history-detail-pane'
import { layoutCommitGraph } from './history-graph'
import type { ScmCommitLink } from './scm-remote-url'
import { useGitT } from './use-git-t'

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

function GitHistoryPanelBody({
  service,
}: {
  service: NonNullable<ReturnType<typeof tryGetGitService>>
}) {
  const t = useGitT()
  const [commits, setCommits] = useState<GitCommitEntry[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [files, setFiles] = useState<GitCommitFile[]>([])
  const [stats, setStats] = useState<GitCommitStats | null>(null)
  const [scmLinks, setScmLinks] = useState<ScmCommitLink[]>([])
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const layout = useMemo(() => layoutCommitGraph(commits), [commits])

  const load = useCallback(async () => {
    setBusy(true)
    try {
      const list = await service.listCommits(150)
      setCommits(list)
      setSelected((current) => {
        if (current && list.some((commit) => commit.hash === current)) return current
        return list[0]?.hash ?? null
      })
    } catch (error) {
      reportGitError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
      setLoaded(true)
    }
  }, [service])

  useEffect(() => {
    void load()
    return service.subscribe(() => {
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

  return (
    <div className="flex h-full min-h-0 overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col border-border border-r">
        <div className="flex shrink-0 items-center justify-between gap-2 border-border border-b bg-muted/10 px-2.5 py-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="font-semibold text-[10px] text-muted-foreground uppercase tracking-wider">
              {t('ui.commits')}
            </span>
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

        <ScrollArea className="min-h-0 flex-1">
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
            <p className="p-6 text-center text-[11px] text-muted-foreground">{t('ui.noCommits')}</p>
          ) : (
            <div role="listbox" aria-label={t('ui.commitHistory')}>
              {commits.map((commit) => (
                <HistoryCommitRow
                  key={commit.hash}
                  commit={commit}
                  selected={selected === commit.hash}
                  layout={layout}
                  onSelect={() => setSelected(commit.hash)}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      <div className="flex h-full min-h-0 w-[min(24rem,42%)] shrink-0 flex-col overflow-hidden bg-background">
        <HistoryDetailPane
          commit={selectedCommit}
          files={files}
          stats={stats}
          scmLinks={scmLinks}
          busy={busy}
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
          onOpenFile={(path) => {
            if (!selectedCommit) return
            void window.dispatchEvent(
              new CustomEvent('ide-git-open-diff', {
                detail: { path, kind: 'commit', commitHash: selectedCommit.hash },
              })
            )
          }}
        />
      </div>
    </div>
  )
}
