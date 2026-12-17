import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@4d/ui'
import { useEffect, useId, useState } from 'react'
import { useTranslation } from '~/i18n'
import { fileRefDisplayPath } from '~/lib/trusted-folders'
import { useFlowsStore } from '~/store/flows'

export function FlowFileRemoveDialog({
  open,
  flowId,
  onOpenChange,
}: {
  open: boolean
  flowId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const checkboxId = useId()
  const flow = useFlowsStore((s) => s.flows.find((item) => item.id === flowId) ?? null)
  const source = useFlowsStore((s) => (flowId ? s.fileSources[flowId] : undefined))
  const deleteFlow = useFlowsStore((s) => s.deleteFlow)
  const deleteFlowFile = useFlowsStore((s) => s.deleteFlowFile)
  const [alsoDeleteFile, setAlsoDeleteFile] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setAlsoDeleteFile(false)
    setDeleting(false)
    setDeleteError(null)
  }, [open])

  if (!flow || !source) return null

  const path = fileRefDisplayPath(source.alias, source.relativePath)

  const close = () => {
    if (deleting) return
    onOpenChange(false)
  }

  const confirmDelete = () => {
    if (!alsoDeleteFile) {
      deleteFlow(flow.id)
      onOpenChange(false)
      return
    }
    setDeleting(true)
    setDeleteError(null)
    void deleteFlowFile(flow.id).then((result) => {
      setDeleting(false)
      if (!result.ok) {
        setDeleteError(result.error)
        return
      }
      onOpenChange(false)
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close()
      }}
    >
      <DialogContent className="sm:max-w-lg" hideCloseButton={deleting}>
        <DialogHeader>
          <DialogTitle>{t('flows.deleteConfirmTitle')}</DialogTitle>
          <DialogDescription>
            {t('flows.deleteConfirmDescription', { name: flow.name })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-2">
          <Checkbox
            id={checkboxId}
            checked={alsoDeleteFile}
            disabled={deleting}
            onCheckedChange={(checked) => setAlsoDeleteFile(checked === true)}
          />
          <label htmlFor={checkboxId} className="min-w-0 cursor-pointer text-sm leading-snug">
            <span className="block">{t('flows.deleteTrustedFileToo')}</span>
            <span className="text-muted-foreground mt-0.5 block font-mono text-[11px] break-all">
              {path}
            </span>
          </label>
        </div>
        {deleteError ? (
          <p className="text-destructive text-sm" role="alert">
            {t('flows.fileDeleteFailed', { error: deleteError })}
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="ghost" onClick={close} disabled={deleting}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
            {deleting ? t('common.loading') : t('flows.delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
