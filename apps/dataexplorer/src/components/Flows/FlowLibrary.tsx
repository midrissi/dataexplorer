import { Button, Input, ScrollArea, useConfirm } from '@4d/ui'
import { ChevronDown, FileInput, GitBranch, Plus, Search, Sparkles } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { EmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { useTranslation } from '~/i18n'
import { downloadBytes } from '~/lib/download-bytes'
import { serializeFlowDocument } from '~/lib/flows'
import type { FlowDocument } from '~/lib/flows/types'
import { useFlowsStore } from '~/store/flows'
import { FlowLibraryNewMenu } from './FlowLibraryNewMenu'
import { FlowLibraryRow } from './FlowLibraryRow'
import { useImportFlowJson } from './use-import-flow-json'

function exportFlowJson(flow: FlowDocument) {
  const json = serializeFlowDocument(flow)
  const safeName = (flow.name || flow.id).replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '')
  void downloadBytes({
    filename: `${safeName || flow.id}.json`,
    bytes: new TextEncoder().encode(json),
    mime: 'application/json',
  })
}

export function FlowLibrary() {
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
  const importFlowJson = useImportFlowJson()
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
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <ConfirmDialog />
      <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
        <div className="relative min-w-0 max-w-56 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/70"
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
        {flows.length > 0 ? (
          <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
            {flows.length}
          </span>
        ) : null}
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 w-7 px-0 text-muted-foreground"
            onClick={() => fileRef.current?.click()}
            aria-label={t('flows.import')}
            title={t('flows.import')}
          >
            <FileInput className="h-3.5 w-3.5" aria-hidden />
          </Button>
          <FlowLibraryNewMenu
            onBlank={() => createFlow()}
            onTemplate={(kind) => void addTemplate(kind)}
          />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-[11px] text-muted-foreground"
            disabled={flows.length === 0}
            onClick={() => void confirmClear()}
          >
            {t('flows.clearAll')}
          </Button>
        </div>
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
                <FlowLibraryNewMenu
                  onBlank={() => createFlow()}
                  onTemplate={(kind) => void addTemplate(kind)}
                  trigger={
                    <EmptyPanelAction variant="default" icon={Plus} className="h-7 gap-1 px-2.5">
                      {t('flows.newFlow')}
                      <ChevronDown className="h-3 w-3 opacity-70" aria-hidden />
                    </EmptyPanelAction>
                  }
                />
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
  )
}
