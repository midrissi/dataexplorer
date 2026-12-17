import {
  dispatchEditorReveal,
  setPendingEditorReveal,
  useExtensionTranslation,
  useWorkbenchStore,
} from '@4d/ide-host'
import { LspSymbolKind, type OutlineSymbol } from '@4d/ide-protocol'
import { Button, cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@4d/ui'
import {
  Box,
  Braces,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  CircleDot,
  FileCode,
  FunctionSquare,
  Hash,
  Variable,
  Wrench,
} from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { tryGetExplorerContext } from './explorer-runtime'
import { outlineSymbolCount, resolveOutlineSymbols } from './outline-symbols'

function outlineNodeKey(depth: number, symbol: OutlineSymbol): string {
  return `${depth}:${symbol.line}:${symbol.column}:${symbol.name}`
}

/** Keys for every node that has children (all depths). */
export function collectExpandableOutlineKeys(
  symbols: OutlineSymbol[],
  depth = 0,
  into: string[] = []
): string[] {
  for (const symbol of symbols) {
    if (symbol.children.length > 0) {
      into.push(outlineNodeKey(depth, symbol))
      collectExpandableOutlineKeys(symbol.children, depth + 1, into)
    }
  }
  return into
}

/** Top-level expandable keys only (default expand on load). */
export function collectTopLevelExpandableOutlineKeys(symbols: OutlineSymbol[]): string[] {
  return symbols
    .filter((symbol) => symbol.children.length > 0)
    .map((symbol) => outlineNodeKey(0, symbol))
}

function symbolIcon(kind: number): ReactNode {
  const className = 'size-3 shrink-0 opacity-80'
  switch (kind) {
    case LspSymbolKind.Class:
    case LspSymbolKind.Struct:
    case LspSymbolKind.Interface:
      return <Box className={cn(className, 'text-warning')} aria-hidden />
    case LspSymbolKind.Method:
    case LspSymbolKind.Function:
    case LspSymbolKind.Constructor:
      return <FunctionSquare className={cn(className, 'text-primary')} aria-hidden />
    case LspSymbolKind.Property:
    case LspSymbolKind.Field:
      return <Wrench className={cn(className, 'text-muted-foreground')} aria-hidden />
    case LspSymbolKind.Variable:
    case LspSymbolKind.Constant:
      return <Variable className={cn(className, 'text-success')} aria-hidden />
    case LspSymbolKind.String:
      return <Hash className={cn(className, 'text-warning')} aria-hidden />
    case LspSymbolKind.Enum:
    case LspSymbolKind.EnumMember:
      return <Hash className={cn(className, 'text-primary')} aria-hidden />
    case LspSymbolKind.Key:
      return <Wrench className={cn(className, 'text-muted-foreground')} aria-hidden />
    case LspSymbolKind.Object:
    case LspSymbolKind.Module:
    case LspSymbolKind.Namespace:
    case LspSymbolKind.Package:
      return <Braces className={cn(className, 'text-muted-foreground')} aria-hidden />
    case LspSymbolKind.Array:
      return <Braces className={cn(className, 'text-primary')} aria-hidden />
    case LspSymbolKind.File:
      return <FileCode className={cn(className, 'text-muted-foreground')} aria-hidden />
    default:
      return <CircleDot className={cn(className, 'text-muted-foreground')} aria-hidden />
  }
}

function OutlineRow({
  symbol,
  depth,
  expanded,
  onToggle,
  onReveal,
  expandLabel,
  collapseLabel,
}: {
  symbol: OutlineSymbol
  depth: number
  expanded: boolean
  onToggle: () => void
  onReveal: (symbol: OutlineSymbol) => void
  expandLabel: string
  collapseLabel: string
}) {
  const hasChildren = symbol.children.length > 0
  return (
    <div
      role="treeitem"
      tabIndex={-1}
      aria-expanded={hasChildren ? expanded : undefined}
      className={cn(
        'group flex h-6 w-full min-w-0 items-center gap-1 rounded-sm pr-1 text-[11px]',
        'hover:bg-muted/70 focus-visible:ring-ring outline-none focus-visible:ring-1'
      )}
      style={{ paddingLeft: 6 + depth * 12 }}
    >
      {hasChildren ? (
        <button
          type="button"
          className="text-muted-foreground inline-flex size-3.5 shrink-0 items-center justify-center"
          aria-label={expanded ? collapseLabel : expandLabel}
          onClick={(event) => {
            event.stopPropagation()
            onToggle()
          }}
        >
          {expanded ? (
            <ChevronDown className="size-3" aria-hidden />
          ) : (
            <ChevronRight className="size-3" aria-hidden />
          )}
        </button>
      ) : (
        <span className="inline-block size-3.5 shrink-0" />
      )}
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        onClick={() => onReveal(symbol)}
      >
        {symbolIcon(symbol.kind)}
        <span className="text-foreground/90 min-w-0 flex-1 truncate">{symbol.name}</span>
        {symbol.detail ? (
          <span className="text-muted-foreground max-w-[40%] shrink-0 truncate text-[10px]">
            {symbol.detail}
          </span>
        ) : null}
      </button>
    </div>
  )
}

function OutlineTree({
  symbols,
  depth,
  expanded,
  toggle,
  onReveal,
  expandLabel,
  collapseLabel,
}: {
  symbols: OutlineSymbol[]
  depth: number
  expanded: Set<string>
  toggle: (key: string) => void
  onReveal: (symbol: OutlineSymbol) => void
  expandLabel: string
  collapseLabel: string
}) {
  return (
    <>
      {symbols.map((symbol) => {
        const key = outlineNodeKey(depth, symbol)
        const isOpen = expanded.has(key)
        return (
          // biome-ignore lint/a11y/useSemanticElements: ARIA tree uses role=group for nested items; <fieldset> is incorrect here
          <div key={key} role="group">
            <OutlineRow
              symbol={symbol}
              depth={depth}
              expanded={isOpen}
              onToggle={() => toggle(key)}
              onReveal={onReveal}
              expandLabel={expandLabel}
              collapseLabel={collapseLabel}
            />
            {isOpen && symbol.children.length > 0 ? (
              <OutlineTree
                symbols={symbol.children}
                depth={depth + 1}
                expanded={expanded}
                toggle={toggle}
                onReveal={onReveal}
                expandLabel={expandLabel}
                collapseLabel={collapseLabel}
              />
            ) : null}
          </div>
        )
      })}
    </>
  )
}

export function DocumentOutline({
  height,
  open,
  onOpenChange,
}: {
  height?: number
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const t = useExtensionTranslation('4d.explorer')
  const activeTabUri = useWorkbenchStore((s) => s.activeTabUri)
  const tabs = useWorkbenchStore((s) => s.tabs)
  const [uncontrolledOpen, setUncontrolledOpen] = useState(true)
  const sectionOpen = open ?? uncontrolledOpen
  const setSectionOpen = onOpenChange ?? setUncontrolledOpen
  const [symbols, setSymbols] = useState<OutlineSymbol[]>([])
  const [source, setSource] = useState<'lsp' | 'heuristic' | 'local' | 'empty'>('empty')
  const [busy, setBusy] = useState(false)
  const [expanded, setExpanded] = useState(() => new Set<string>())
  const [_contentEpoch, setContentEpoch] = useState(0)

  const activeTab = useMemo(
    () => tabs.find((tab) => tab.uri.path === activeTabUri) ?? null,
    [tabs, activeTabUri]
  )

  useEffect(() => {
    const ctx = tryGetExplorerContext()
    if (!ctx) return
    const sub = ctx.documents.onDidChange((event) => {
      if (event.uri.path !== activeTabUri) return
      setContentEpoch((n) => n + 1)
    })
    return () => sub.dispose()
  }, [activeTabUri])

  useEffect(() => {
    let cancelled = false
    const path = activeTabUri
    if (!path || !activeTab) {
      setSymbols([])
      setSource('empty')
      setBusy(false)
      return
    }

    const timer = window.setTimeout(() => {
      void (async () => {
        setBusy(true)
        const ctx = tryGetExplorerContext()
        const doc = ctx?.documents.get({ scheme: 'file', path })
        const result = await resolveOutlineSymbols(doc)
        if (cancelled) return
        setSymbols(result.symbols)
        setSource(result.source)
        setBusy(false)
        setExpanded(new Set(collectTopLevelExpandableOutlineKeys(result.symbols)))
      })()
    }, 120)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [activeTabUri, activeTab, activeTab?.isDirty])

  const onReveal = useCallback(
    (symbol: OutlineSymbol) => {
      if (!activeTabUri) return
      setPendingEditorReveal(activeTabUri, symbol.line, symbol.column)
      useWorkbenchStore.getState().setActiveTab({ scheme: 'file', path: activeTabUri })
      requestAnimationFrame(() => {
        dispatchEditorReveal(activeTabUri, symbol.line, symbol.column)
      })
    },
    [activeTabUri]
  )

  const toggle = useCallback((key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const expandAll = useCallback(() => {
    setExpanded(new Set(collectExpandableOutlineKeys(symbols)))
  }, [symbols])

  const collapseAll = useCallback(() => {
    setExpanded(new Set())
  }, [])

  const expandableCount = useMemo(() => collectExpandableOutlineKeys(symbols).length, [symbols])
  const allExpanded = expandableCount > 0 && expanded.size >= expandableCount
  const toggleExpandAll = useCallback(() => {
    if (allExpanded) collapseAll()
    else expandAll()
  }, [allExpanded, collapseAll, expandAll])

  const count = outlineSymbolCount(symbols)
  const fileLabel = activeTabUri?.split('/').pop() ?? ''

  return (
    <section
      className="flex min-h-0 shrink-0 flex-col overflow-hidden"
      style={height != null ? { height } : undefined}
    >
      <div className="border-border flex h-7 shrink-0 items-center gap-0.5 border-b px-1">
        <button
          type="button"
          className={cn(
            'flex min-w-0 flex-1 items-center gap-1 rounded-sm px-1 py-0.5 text-left',
            'hover:bg-muted/50 focus-visible:ring-ring outline-none focus-visible:ring-1 focus-visible:ring-inset'
          )}
          aria-expanded={sectionOpen}
          onClick={() => setSectionOpen(!sectionOpen)}
        >
          <ChevronDown
            className={cn(
              'text-muted-foreground size-3 shrink-0 transition-transform',
              !sectionOpen && '-rotate-90'
            )}
            aria-hidden
          />
          <span className="text-muted-foreground text-[10px] font-semibold tracking-wider uppercase">
            {t('outline.title')}
          </span>
          {count > 0 ? (
            <span className="bg-muted text-muted-foreground ml-1 rounded-full px-1.5 py-px font-mono text-[10px] tabular-nums">
              {count}
            </span>
          ) : null}
        </button>
        {sectionOpen && expandableCount > 0 ? (
          <TooltipProvider delayDuration={400}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6 shrink-0"
                  aria-label={allExpanded ? t('outline.collapseAll') : t('outline.expandAll')}
                  onClick={toggleExpandAll}
                >
                  {allExpanded ? (
                    <ChevronsDownUp className="size-3.5" aria-hidden />
                  ) : (
                    <ChevronsUpDown className="size-3.5" aria-hidden />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {allExpanded ? t('outline.collapseAll') : t('outline.expandAll')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : null}
      </div>

      {sectionOpen ? (
        <div
          role="tree"
          aria-label={t('outline.title')}
          className="min-h-0 flex-1 overflow-auto px-1 pb-1"
        >
          {!activeTabUri ? (
            <p className="text-muted-foreground px-2 py-3 text-[11px]">{t('outline.noEditor')}</p>
          ) : busy && symbols.length === 0 ? (
            <p className="text-muted-foreground px-2 py-3 text-[11px]">{t('outline.loading')}</p>
          ) : symbols.length === 0 ? (
            <p className="text-muted-foreground px-2 py-3 text-[11px]">
              {t('outline.empty', { file: fileLabel })}
            </p>
          ) : (
            <>
              {source === 'heuristic' ? (
                <p className="text-muted-foreground/80 px-2 pb-1 text-[10px]">
                  {t('outline.heuristic')}
                </p>
              ) : null}
              <OutlineTree
                symbols={symbols}
                depth={0}
                expanded={expanded}
                toggle={toggle}
                onReveal={onReveal}
                expandLabel={t('outline.expand')}
                collapseLabel={t('outline.collapse')}
              />
            </>
          )}
        </div>
      ) : null}
    </section>
  )
}
