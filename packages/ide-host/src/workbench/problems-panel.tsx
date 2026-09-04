import type { DiagnosticEntry, DiagnosticSeverity, ViewPaneProps } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  Info,
  Lightbulb,
} from 'lucide-react'
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { dispatchEditorReveal, setPendingEditorReveal } from '../lib/pending-editor-reveal'
import { diagnosticRegistry } from '../services/diagnostic-registry'
import {
  countProblemSeverities,
  groupProblemsByFile,
  problemLocationLabel,
  problemRowKey,
} from './problems-panel-helpers'
import { useWorkbenchStore } from './workbench-store'

export const PROBLEMS_PANEL_ID = 'workbench.problems'

let diagnosticsGeneration = 0
const diagnosticsCache: { generation: number; entries: DiagnosticEntry[] } = {
  generation: -1,
  entries: [],
}

function subscribeDiagnostics(onStoreChange: () => void): () => void {
  const disposable = diagnosticRegistry.onDidChangeDiagnostics(() => {
    diagnosticsGeneration += 1
    onStoreChange()
  })
  return () => disposable.dispose()
}

function getDiagnosticsSnapshot(): DiagnosticEntry[] {
  if (diagnosticsCache.generation !== diagnosticsGeneration) {
    diagnosticsCache.generation = diagnosticsGeneration
    diagnosticsCache.entries = diagnosticRegistry.getAll()
  }
  return diagnosticsCache.entries
}

function SeverityIcon({ severity }: { severity: DiagnosticSeverity }) {
  const className = 'size-3.5 shrink-0'
  switch (severity) {
    case 'error':
      return <AlertCircle className={cn(className, 'text-destructive')} aria-hidden />
    case 'warning':
      return (
        <AlertTriangle
          className={cn(className, 'text-amber-600 dark:text-amber-400')}
          aria-hidden
        />
      )
    case 'info':
      return <Info className={cn(className, 'text-sky-600 dark:text-sky-400')} aria-hidden />
    case 'hint':
      return <Lightbulb className={cn(className, 'text-muted-foreground')} aria-hidden />
    default:
      return <AlertCircle className={cn(className, 'text-destructive')} aria-hidden />
  }
}

export function ProblemsPanelView(_props: ViewPaneProps) {
  const { t } = useIdeTranslation()
  const project = useWorkbenchStore((s) => s.project)
  const entries = useSyncExternalStore(subscribeDiagnostics, getDiagnosticsSnapshot, () => [])
  const groups = groupProblemsByFile(entries, project?.projectDir)
  const counts = countProblemSeverities(entries)
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())

  const allCollapsed = useMemo(
    () => groups.length > 0 && groups.every((group) => collapsed.has(group.uri)),
    [collapsed, groups]
  )

  const toggleGroup = useCallback((uri: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(uri)) next.delete(uri)
      else next.add(uri)
      return next
    })
  }, [])

  const collapseAll = useCallback(() => {
    setCollapsed(new Set(groups.map((group) => group.uri)))
  }, [groups])

  const openProblem = useCallback(async (entry: DiagnosticEntry) => {
    const line = entry.diagnostic.range.start.line + 1
    const column = entry.diagnostic.range.start.character + 1
    const store = useWorkbenchStore.getState()
    const openInGroup = store.editorGroups.some((group) =>
      group.tabs.some((tab) => tab.uri.path === entry.uri)
    )

    setPendingEditorReveal(entry.uri, line, column)

    if (openInGroup) {
      store.setActiveTab(createUri(entry.uri))
    } else {
      try {
        await store.executeCommand('4d.explorer.openFile', entry.uri, { preview: false })
      } catch {
        return
      }
    }

    requestAnimationFrame(() => {
      dispatchEditorReveal(entry.uri, line, column)
    })
  }, [])

  if (groups.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-4 text-muted-foreground text-xs">
        {t('problems.empty')}
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center gap-2 border-border border-b px-2 py-0.5">
        <div className="min-w-0 flex-1 truncate px-1 text-muted-foreground text-xs">
          {t('problems.summary', {
            errors: String(counts.errors),
            warnings: String(counts.warnings),
            total: String(counts.total),
          })}
        </div>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-6 shrink-0"
                disabled={allCollapsed}
                onClick={collapseAll}
                aria-label={t('problems.collapseAll')}
              >
                <ChevronsDownUp className="size-3.5" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">{t('problems.collapseAll')}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <div className="min-h-0 flex-1 overflow-auto py-1" role="tree">
        {groups.map((group) => {
          const isCollapsed = collapsed.has(group.uri)
          return (
            <div key={group.uri} role="treeitem" tabIndex={-1} aria-expanded={!isCollapsed}>
              <button
                type="button"
                className="flex w-full items-center gap-1 px-2 py-0.5 text-left text-xs hover:bg-muted/60"
                onClick={() => toggleGroup(group.uri)}
              >
                {isCollapsed ? (
                  <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                ) : (
                  <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className="min-w-0 truncate font-medium text-foreground">{group.label}</span>
                <span className="shrink-0 text-muted-foreground">{group.problems.length}</span>
              </button>
              {!isCollapsed
                ? group.problems.map((entry) => (
                    <button
                      key={problemRowKey(entry)}
                      type="button"
                      className="flex w-full items-start gap-2 py-0.5 pr-2 pl-7 text-left text-xs hover:bg-muted/60"
                      onClick={() => void openProblem(entry)}
                    >
                      <SeverityIcon severity={entry.diagnostic.severity} />
                      <span className="min-w-0 flex-1 break-words text-foreground">
                        {entry.diagnostic.message}
                      </span>
                      <span className="shrink-0 text-muted-foreground tabular-nums">
                        {problemLocationLabel(entry)}
                      </span>
                      {entry.diagnostic.source || entry.owner ? (
                        <span className="max-w-[8rem] shrink-0 truncate text-muted-foreground">
                          {entry.diagnostic.source ?? entry.owner}
                        </span>
                      ) : null}
                    </button>
                  ))
                : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Hook for tab badge counts. */
export function useProblemsBadge(): { errors: number; warnings: number; total: number } {
  const entries = useSyncExternalStore(subscribeDiagnostics, getDiagnosticsSnapshot, () => [])
  const counts = countProblemSeverities(entries)
  return { errors: counts.errors, warnings: counts.warnings, total: counts.total }
}
