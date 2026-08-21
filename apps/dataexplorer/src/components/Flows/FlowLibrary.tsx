import { Button, cn, Input, ScrollArea, useConfirm } from '@4d/ui'
import {
  Check,
  Database,
  FileInput,
  FolderOpen,
  GitBranch,
  Globe,
  LayoutTemplate,
  Plus,
  Search,
  Sparkles,
  Variable,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { formatRelativeTime, SavedListBadge, SavedListRow } from '~/components/SavedListPanel'
import { useTranslation } from '~/i18n'
import { downloadBytes } from '~/lib/download-bytes'
import type { FlowDocument } from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'
import { useFlowsStore } from '~/store/flows'

function exportFlowJson(flow: FlowDocument) {
  const json = `${JSON.stringify(flow, null, 2)}\n`
  const safeName = (flow.name || flow.id).replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '')
  void downloadBytes({
    filename: `${safeName || flow.id}.json`,
    bytes: new TextEncoder().encode(json),
    mime: 'application/json',
  })
}

function FlowLibraryRow({
  flow,
  selected,
  editing,
  onOpen,
  onEdit,
  onDuplicate,
  onExport,
  onRemove,
  onSaveName,
  onCancelEdit,
}: {
  flow: FlowDocument
  selected: boolean
  editing: boolean
  onOpen: () => void
  onEdit: () => void
  onDuplicate: () => void
  onExport: () => void
  onRemove: () => void
  onSaveName: (name: string) => void
  onCancelEdit: () => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(flow.name)
  const absoluteTime = new Date(flow.updatedAt).toLocaleString()

  useEffect(() => {
    if (!editing) return
    setName(flow.name)
    nameRef.current?.focus()
    nameRef.current?.select()
  }, [editing, flow.name])

  if (editing) {
    return (
      <div className="flex items-center gap-1.5 border-border/50 border-b bg-muted/25 px-2 py-1.5">
        <Input
          ref={nameRef}
          className="h-7 border-border/60 bg-background/80 text-xs shadow-none"
          value={name}
          aria-label={t('flows.rename')}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onSaveName(name)
            }
            if (e.key === 'Escape') {
              e.preventDefault()
              onCancelEdit()
            }
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0 text-muted-foreground"
          onClick={onCancelEdit}
          aria-label={t('common.cancel')}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={() => onSaveName(name)}
          aria-label={t('common.save')}
        >
          <Check className="h-3.5 w-3.5" />
        </Button>
      </div>
    )
  }

  return (
    <div className={cn(selected && 'bg-sidebar-accent/45')}>
      <SavedListRow
        accentClassName={selected ? 'bg-primary' : undefined}
        badge={
          <SavedListBadge className="text-muted-foreground normal-case">
            {flow.nodes.length}
          </SavedListBadge>
        }
        primary={
          <span className="truncate font-medium font-sans text-[11px] text-foreground leading-4">
            {flow.name}
          </span>
        }
        primaryClassName="min-w-0"
        primaryTitle={flow.name}
        meta={
          !mobile ? (
            <span
              className="w-12 shrink-0 truncate text-right text-[10px] text-muted-foreground/80 tabular-nums"
              title={absoluteTime}
            >
              {formatRelativeTime(new Date(flow.updatedAt).getTime())}
            </span>
          ) : null
        }
        onEdit={onEdit}
        editLabel={t('flows.rename')}
        onDuplicate={onDuplicate}
        duplicateLabel={t('flows.duplicate')}
        onExport={onExport}
        exportLabel={t('flows.export')}
        onRemove={onRemove}
        removeLabel={t('flows.delete')}
        removeMode="trash"
        onOpen={() => onOpen()}
      />
    </div>
  )
}

export function FlowLibrary({ width }: { width: number }) {
  const { t } = useTranslation()
  const { confirm, ConfirmDialog } = useConfirm()
  const flows = useFlowsStore((s) => s.flows)
  const selectedFlowId = useFlowsStore((s) => s.selectedFlowId)
  const selectFlow = useFlowsStore((s) => s.selectFlow)
  const createFlow = useFlowsStore((s) => s.createFlow)
  const duplicateFlow = useFlowsStore((s) => s.duplicateFlow)
  const deleteFlow = useFlowsStore((s) => s.deleteFlow)
  const clearFlows = useFlowsStore((s) => s.clearFlows)
  const updateFlowMeta = useFlowsStore((s) => s.updateFlowMeta)
  const addTemplate = useFlowsStore((s) => s.addTemplate)
  const importFlowJson = useFlowsStore((s) => s.importFlowJson)
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return flows
    return flows.filter(
      (f) => f.name.toLowerCase().includes(q) || f.description?.toLowerCase().includes(q)
    )
  }, [flows, query])

  const onImportFile = async (file: File) => {
    const text = await file.text()
    importFlowJson(text)
  }

  const confirmRemove = async (flow: FlowDocument) => {
    const ok = await confirm({
      title: t('flows.deleteConfirmTitle'),
      description: t('flows.deleteConfirmDescription', { name: flow.name }),
      confirmText: t('flows.delete'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
    if (editingId === flow.id) setEditingId(null)
    deleteFlow(flow.id)
  }

  const confirmClear = async () => {
    const ok = await confirm({
      title: t('flows.clearAllTitle'),
      description: t('flows.clearAllDescription'),
      confirmText: t('flows.clearAll'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
    setEditingId(null)
    clearFlows()
  }

  return (
    <div
      className="flex h-full min-h-0 shrink-0 flex-col overflow-hidden bg-muted/10"
      style={{ width }}
    >
      <ConfirmDialog />
      <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <GitBranch className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="font-medium text-xs">{t('flows.library')}</p>
          {flows.length > 0 ? (
            <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
              {flows.length}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 px-1.5 text-[11px] text-muted-foreground"
            onClick={() => fileRef.current?.click()}
            aria-label={t('flows.import')}
            title={t('flows.import')}
          >
            <FileInput className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 px-1.5 text-[11px] text-muted-foreground"
            onClick={() => createFlow()}
            aria-label={t('flows.newFlow')}
            title={t('flows.newFlow')}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-[11px] text-muted-foreground"
            disabled={flows.length === 0}
            onClick={() => void confirmClear()}
          >
            {t('flows.clearAll')}
          </Button>
        </div>
      </div>

      <div className="relative border-border/50 border-b px-2 py-1.5">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/70"
          aria-hidden
        />
        <Input
          className="h-7 border-border/60 bg-background/80 pl-8 text-xs shadow-none"
          placeholder={t('flows.searchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={t('flows.searchPlaceholder')}
        />
      </div>

      <ScrollArea className="min-h-0 flex-1 bg-background/40">
        {flows.length === 0 ? (
          <div className="flex flex-col gap-2 p-2">
            <EmptyPanel
              icon={GitBranch}
              badgeIcon={Sparkles}
              badgeTone="primary"
              title={t('flows.emptyLibraryTitle')}
              description={t('flows.emptyLibraryDescription')}
              ghost="none"
              bordered
              size="sm"
              align="start"
              className="bg-muted/20"
              action={
                <EmptyPanelAction
                  variant="default"
                  icon={Plus}
                  onClick={() => createFlow()}
                  className="h-7 gap-1 px-2.5"
                >
                  {t('flows.newFlow')}
                </EmptyPanelAction>
              }
            />
          </div>
        ) : filtered.length === 0 ? (
          <p className="px-3 py-4 text-center text-muted-foreground text-xs">
            {t('flows.noSearchMatches')}
          </p>
        ) : (
          filtered.map((flow) => (
            <FlowLibraryRow
              key={flow.id}
              flow={flow}
              selected={flow.id === selectedFlowId}
              editing={editingId === flow.id}
              onOpen={() => selectFlow(flow.id)}
              onEdit={() => setEditingId(flow.id)}
              onDuplicate={() => {
                const id = duplicateFlow(flow.id)
                if (id) setEditingId(id)
              }}
              onExport={() => exportFlowJson(flow)}
              onRemove={() => {
                void confirmRemove(flow)
              }}
              onSaveName={(name) => {
                updateFlowMeta(flow.id, { name })
                setEditingId(null)
              }}
              onCancelEdit={() => setEditingId(null)}
            />
          ))
        )}
      </ScrollArea>

      <div className="shrink-0 border-border/60 border-t bg-muted/15">
        <div className="flex items-center gap-1.5 px-2 py-1.5">
          <LayoutTemplate className="h-3 w-3 text-muted-foreground" aria-hidden />
          <span className="font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
            {t('flows.templates')}
          </span>
        </div>
        <div className="space-y-1 px-1.5 pb-2">
          {(
            [
              {
                kind: 'operators' as const,
                label: t('flows.templateOperators'),
                hint: t('flows.templateOperatorsHint'),
                icon: Sparkles,
              },
              {
                kind: 'evaluate-logic' as const,
                label: t('flows.templateEvaluateLogic'),
                hint: t('flows.templateEvaluateLogicHint'),
                icon: Variable,
              },
              {
                kind: 'query-data' as const,
                label: t('flows.templateQueryData'),
                hint: t('flows.templateQueryDataHint'),
                icon: Database,
              },
              {
                kind: 'http-info' as const,
                label: t('flows.templateHttpInfo'),
                hint: t('flows.templateHttpInfoHint'),
                icon: Globe,
              },
              {
                kind: 'files' as const,
                label: t('flows.templateFiles'),
                hint: t('flows.templateFilesHint'),
                icon: FolderOpen,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.kind}
                type="button"
                className="group flex w-full items-start gap-2 rounded-md border border-border/50 bg-background/60 px-2 py-1.5 text-left transition-colors hover:border-border hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => void addTemplate(item.kind)}
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border/60 bg-muted/40 text-muted-foreground transition-colors group-hover:text-foreground">
                  <Icon className="h-3 w-3" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-[11px] text-foreground leading-4">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block truncate text-[10px] text-muted-foreground leading-snug">
                    {item.hint}
                  </span>
                </span>
                <Plus
                  className="mt-1 h-3 w-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden
                />
              </button>
            )
          })}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void onImportFile(file)
            e.target.value = ''
          }}
        />
      </div>
    </div>
  )
}
