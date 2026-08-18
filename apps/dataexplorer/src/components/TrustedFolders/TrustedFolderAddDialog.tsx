import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@4d/ui'
import { useEffect, useState } from 'react'
import { useTranslation } from '~/i18n'
import { isValidTrustedFolderAlias, nextUniqueAlias } from '~/lib/trusted-folders'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

export function TrustedFolderAddDialog({
  open,
  path,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  path: string
  onOpenChange: (open: boolean) => void
  onConfirm: (alias: string) => void
}) {
  const { t } = useTranslation()
  const revision = useTrustedFoldersStore((s) => s.revision)
  const getFolders = useTrustedFoldersStore((s) => s.getFolders)
  const folders = getFolders()
  void revision

  const [alias, setAlias] = useState('')
  useEffect(() => {
    if (!open) return
    setAlias(nextUniqueAlias(path, folders))
  }, [open, path, folders])

  const trimmed = alias.trim()
  const invalid = trimmed.length > 0 && !isValidTrustedFolderAlias(trimmed)
  const duplicate = trimmed.length > 0 && folders.some((folder) => folder.alias.trim() === trimmed)
  const canSubmit = trimmed.length > 0 && !invalid && !duplicate

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md overflow-hidden">
        <DialogHeader className="min-w-0 pr-6">
          <DialogTitle>{t('trustedFolders.addTitle')}</DialogTitle>
          <DialogDescription className="wrap-break-word">
            {t('trustedFolders.addDescription')}
          </DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="trusted-folder-path">{t('trustedFolders.path')}</Label>
            <p
              id="trusted-folder-path"
              className="min-w-0 truncate rounded-md border border-border/70 bg-muted/30 px-2 py-1.5 font-mono text-muted-foreground text-xs"
              title={path}
            >
              {path}
            </p>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="trusted-folder-alias">{t('trustedFolders.alias')}</Label>
            <Input
              id="trusted-folder-alias"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              autoFocus
              className="min-w-0 font-mono"
            />
            {invalid ? (
              <p className="text-destructive text-xs">{t('trustedFolders.aliasInvalid')}</p>
            ) : null}
            {duplicate ? (
              <p className="text-destructive text-xs">{t('trustedFolders.aliasDuplicate')}</p>
            ) : null}
            <p className="wrap-break-word text-muted-foreground text-xs">
              {t('trustedFolders.aliasHint')}
            </p>
          </div>
        </div>
        <DialogFooter className="min-w-0">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="button" disabled={!canSubmit} onClick={() => onConfirm(trimmed)}>
            {t('trustedFolders.add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
