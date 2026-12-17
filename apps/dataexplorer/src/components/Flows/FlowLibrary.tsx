import { Button, Input, ScrollArea, useConfirm } from '@4d/ui'
import {
  ChevronDown,
  FileInput,
  FolderOpen,
  GitBranch,
  HardDrive,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EmptyPanel, EmptyPanelAction } from '~/components/EmptyPanel'
import { TrustedFolderFilePickerDialog } from '~/components/TrustedFolders/TrustedFolderFilePickerDialog'
import { useTranslation } from '~/i18n'
import { downloadBytes } from '~/lib/download-bytes'
import { serializeFlowDocument } from '~/lib/flows'
import type { FlowDocument } from '~/lib/flows/types'
import { hasTrustedFolderFs } from '~/lib/trusted-folders'
import { useFlowsStore } from '~/store/flows'
import { FlowFileRemoveDialog } from './FlowFileRemoveDialog'
import { FlowLibraryNewMenu } from './FlowLibraryNewMenu'
import { FlowLibraryRow } from './FlowLibraryRow'
import { FlowTrustedFileSaveDialog } from './FlowTrustedFileSaveDialog'
import { flowTrustedFilePickerFilters } from './flow-file-picker-filters'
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
  const fileSources = useFlowsStore((s) => s.fileSources)
  const selectedFlowId = useFlowsStore((s) => s.selectedFlowId)
  const selectFlow = useFlowsStore((s) => s.selectFlow)
  const createFlow = useFlowsStore((s) => s.createFlow)
  const duplicateFlow = useFlowsStore((s) => s.duplicateFlow)
  const deleteFlow = useFlowsStore((s) => s.deleteFlow)
  const clearFlows = useFlowsStore((s) => s.clearFlows)
  const updateFlowMeta = useFlowsStore((s) => s.updateFlowMeta)
  const addTemplate = useFlowsStore((s) => s.addTemplate)
  const openFlowFromTrustedFile = useFlowsStore((s) => s.openFlowFromTrustedFile)
  const importFlowJson = useImportFlowJson()
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [openTrusted, setOpenTrusted] = useState(false)
  const [saveFlowId, setSaveFlowId] = useState<string | null>(null)
  const [removeFlowId, setRemoveFlowId] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const native = hasTrustedFolderFs()
  const filePickerFilters = useMemo(() => flowTrustedFilePickerFilters(t), [t])

  useEffect(() => {
    void useFlowsStore.getState().refreshFileStatuses()
    const timer = window.setInterval(() => {
      void useFlowsStore.getState().refreshFileStatuses()
    }, 4000)
    return () => window.clearInterval(timer)
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return flows
    return flows.filter(
      (f) => f.name.toLowerCase().includes(q) || f.description?.toLowerCase().includes(q)
    )
  }, [flows, query])

  const onImportFile = async (file: File) => {
    const text = await file.text()
    const result = importFlowJson(text)
    setImportError(result.ok ? null : t('flows.importFailed', { error: result.error }))
  }

  const confirmRemove = async (flow: FlowDocument) => {
    if (fileSources[flow.id]) {
      setRemoveFlowId(flow.id)
      return
    }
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
      <FlowFileRemoveDialog
        open={removeFlowId != null}
        flowId={removeFlowId}
        onOpenChange={(open) => {
          if (!open) setRemoveFlowId(null)
        }}
      />
      <FlowTrustedFileSaveDialog
        open={saveFlowId != null}
        flowId={saveFlowId}
        onOpenChange={(open) => {
          if (!open) setSaveFlowId(null)
        }}
      />
      {native ? (
        <TrustedFolderFilePickerDialog
          open={openTrusted}
          onOpenChange={setOpenTrusted}
          title={t('flows.openFromTrustedFolder')}
          mode="open"
          showPreview={false}
          filters={filePickerFilters}
          defaultFilterId="json"
          confirmLabel={t('trustedFolders.pickerOpen')}
          onConfirm={async (dest) => {
            const result = await openFlowFromTrustedFile({
              alias: dest.alias,
              relativePath: dest.relativePath,
            })
            if (!result.ok) {
              return {
                ok: false as const,
                error: t('flows.fileOpenFailed', { error: result.error }),
              }
            }
          }}
        />
      ) : null}
      <div className="border-border/60 bg-muted/25 flex items-center gap-2 border-b px-2 py-1.5">
        <div className="relative max-w-56 min-w-0 flex-1">
          <Search
            className="text-muted-foreground/70 pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2"
            aria-hidden
          />
          <Input
            className="border-border/60 bg-background/80 h-7 pl-8 text-xs shadow-none"
            placeholder={t('flows.searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('flows.searchPlaceholder')}
          />
        </div>
        {flows.length > 0 ? (
          <span className="bg-background/80 text-muted-foreground rounded-full border px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
            {flows.length}
          </span>
        ) : null}
        <div className="flex shrink-0 items-center gap-0.5">
          {native ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-muted-foreground h-7 w-7 px-0"
                onClick={() => setOpenTrusted(true)}
                aria-label={t('flows.openFromTrustedFolder')}
                title={t('flows.openFromTrustedFolder')}
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-muted-foreground h-7 w-7 px-0"
                disabled={!selectedFlowId}
                onClick={() => setSaveFlowId(selectedFlowId)}
                aria-label={t('flows.saveToTrustedFolder')}
                title={t('flows.saveToTrustedFolder')}
              >
                <HardDrive className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-muted-foreground h-7 w-7 px-0"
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
            className="text-muted-foreground h-7 px-2 text-[11px]"
            disabled={flows.length === 0}
            onClick={() => void confirmClear()}
          >
            {t('flows.clearAll')}
          </Button>
        </div>
      </div>
      {importError ? (
        <p
          className="border-border/60 text-destructive border-b px-2 py-1 text-[11px]"
          role="alert"
        >
          {importError}
        </p>
      ) : null}

      <ScrollArea className="bg-background/40 min-h-0 flex-1">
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
          <p className="text-muted-foreground px-3 py-4 text-center text-xs">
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
              onSaveToFolder={() => setSaveFlowId(flow.id)}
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
