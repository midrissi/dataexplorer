import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@4d/ui'
import { HardDrive } from 'lucide-react'
import { useMemo, useState } from 'react'
import { TrustedFolderFilePickerDialog } from '~/components/TrustedFolders/TrustedFolderFilePickerDialog'
import { useTranslation } from '~/i18n'
import { useFlowsStore } from '~/store/flows'
import { flowTrustedFilePickerFilters } from './flow-file-picker-filters'

function safeJsonName(name: string): string {
  const base = (name || 'flow').replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '')
  const withExt = base.toLowerCase().endsWith('.json') ? base : `${base || 'flow'}.json`
  return withExt
}

export function FlowTrustedFileSaveDialog({
  open,
  flowId,
  onOpenChange,
}: {
  open: boolean
  flowId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const saveFlowToTrustedFile = useFlowsStore((s) => s.saveFlowToTrustedFile)
  const flow = useFlowsStore((s) => s.flows.find((item) => item.id === flowId) ?? null)
  const [overwriteOpen, setOverwriteOpen] = useState(false)
  const [pendingSource, setPendingSource] = useState<{
    alias: string
    relativePath: string
  } | null>(null)

  const filters = useMemo(() => flowTrustedFilePickerFilters(t), [t])
  const defaultFilename = safeJsonName(flow?.name ?? 'flow')

  const runSave = async (source: { alias: string; relativePath: string }, overwrite: boolean) => {
    if (!flowId) return
    const result = await saveFlowToTrustedFile(flowId, source, { overwrite })
    if (!result.ok && result.reason === 'exists') {
      setPendingSource(source)
      setOverwriteOpen(true)
      return
    }
    if (!result.ok) {
      return { ok: false as const, error: t('flows.fileSaveFailed', { error: result.error }) }
    }
    onOpenChange(false)
  }

  return (
    <>
      <TrustedFolderFilePickerDialog
        open={open}
        onOpenChange={onOpenChange}
        title={t('flows.saveToTrustedFolder')}
        description={t('flows.saveToTrustedFolderHint')}
        icon={<HardDrive className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />}
        mode="save"
        showPreview={false}
        filters={filters}
        defaultFilterId="json"
        defaultFilename={defaultFilename}
        confirmLabel={t('common.save')}
        onConfirm={(dest) => runSave({ alias: dest.alias, relativePath: dest.relativePath }, false)}
      />
      <Dialog open={overwriteOpen} onOpenChange={setOverwriteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('flows.fileOverwriteTitle')}</DialogTitle>
            <DialogDescription>{t('flows.fileOverwriteDescription')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOverwriteOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!pendingSource) return
                setOverwriteOpen(false)
                void runSave(pendingSource, true)
              }}
            >
              {t('flows.fileOverwrite')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
