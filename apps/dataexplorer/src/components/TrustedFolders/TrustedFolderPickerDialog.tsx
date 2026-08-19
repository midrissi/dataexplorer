import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  useToast,
} from '@4d/ui'
import { FolderPlus, FolderTree, Shuffle } from 'lucide-react'
import { useState } from 'react'
import { TrustedFolderAddDialog } from '~/components/TrustedFolders/TrustedFolderAddDialog'
import { TrustedFolderEmptyPick } from '~/components/TrustedFolders/TrustedFolderEmptyPick'
import { TrustedFolderExplorer } from '~/components/TrustedFolders/TrustedFolderExplorer'
import { TrustedFolderPickerSidebar } from '~/components/TrustedFolders/TrustedFolderPickerSidebar'
import { usePickTrustedFolder } from '~/components/TrustedFolders/usePickTrustedFolder'
import { useTranslation } from '~/i18n'
import {
  fileMatchesAccept,
  filesTemplateToken,
  relativePathFromRoot,
  type TrustedFolder,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

export function TrustedFolderPickerDialog({
  open,
  onOpenChange,
  onPickTemplate,
  onPickFile,
  accept,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Insert `{{$files.alias}}` or `{{$files.alias/path}}`. */
  onPickTemplate?: (template: string) => void
  /** Load the selected file bytes (entity upload). */
  onPickFile?: (filePath: { folder: TrustedFolder; entry: TrustedFolderDirEntry }) => void
  accept?: string
}) {
  const { t } = useTranslation()
  const toast = useToast()
  const revision = useTrustedFoldersStore((s) => s.revision)
  const getFolders = useTrustedFoldersStore((s) => s.getFolders)
  const getExplorer = useTrustedFoldersStore((s) => s.getExplorer)
  const { pickFolder, pendingPath, setPendingPath, confirmPending } = usePickTrustedFolder()
  void revision
  const folders = getFolders()
  const [selectedId, setSelectedId] = useState<string | null>(folders[0]?.id ?? null)
  const selected = folders.find((folder) => folder.id === selectedId) ?? folders[0] ?? null
  const explorer = selected ? getExplorer(selected.id) : null
  const selectedFile = fileEntryFromExplorer(explorer)

  const handleFile = (entry: TrustedFolderDirEntry) => {
    if (!selected || entry.kind !== 'file') return
    if (!fileMatchesAccept(entry.name, accept)) {
      toast({ title: t('trustedFolders.errorFileType'), variant: 'destructive' })
      return
    }
    const relative = relativePathFromRoot(selected.path, entry.path)
    if (onPickFile) {
      onPickFile({ folder: selected, entry })
    } else {
      onPickTemplate?.(filesTemplateToken(selected.alias, relative))
    }
    onOpenChange(false)
  }

  const handleRandom = () => {
    if (!selected || !onPickTemplate) return
    onPickTemplate(filesTemplateToken(selected.alias))
    onOpenChange(false)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            'flex w-[min(96vw,72rem)] max-w-5xl flex-col gap-0 overflow-hidden border-border/70 bg-background p-0 shadow-md',
            'h-[min(80vh,42rem)] max-h-[85vh]'
          )}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <DialogHeader className="shrink-0 space-y-0 border-border/60 border-b bg-muted/25 px-2 py-1 pr-10 text-left">
            <div className="flex min-w-0 items-center gap-2">
              <FolderTree className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <DialogTitle className="font-medium text-xs leading-none">
                {t('trustedFolders.pickerTitle')}
              </DialogTitle>
              {folders.length > 0 ? (
                <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                  {folders.length}
                </span>
              ) : null}
              <DialogDescription className="sr-only">
                {t('trustedFolders.pickerDescription')}
              </DialogDescription>
              <span className="min-w-0 flex-1" />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[11px] text-muted-foreground"
                onClick={() => void pickFolder()}
              >
                <FolderPlus className="mr-1 h-3.5 w-3.5" aria-hidden />
                {t('trustedFolders.add')}
              </Button>
            </div>
          </DialogHeader>

          {folders.length === 0 ? (
            <TrustedFolderEmptyPick onPick={() => void pickFolder()} />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
              <TrustedFolderPickerSidebar
                folders={folders}
                selectedId={selected?.id ?? null}
                onSelect={setSelectedId}
                onAdd={() => void pickFolder()}
              />
              {selected ? (
                <TrustedFolderExplorer
                  folder={selected}
                  onPickFile={handleFile}
                  pickLabel={t('trustedFolders.useFile')}
                  showPickAction={false}
                />
              ) : null}
            </div>
          )}

          <DialogFooter className="shrink-0 gap-1 border-border/50 border-t bg-muted/15 px-2 py-1 sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-[11px] text-muted-foreground"
              onClick={() => onOpenChange(false)}
            >
              {t('common.cancel')}
            </Button>
            {folders.length > 0 ? (
              <div className="flex flex-col-reverse gap-1 sm:flex-row">
                {selected && onPickTemplate ? (
                  <Button
                    type="button"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    variant={selectedFile ? 'outline' : 'default'}
                    onClick={handleRandom}
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    {t('trustedFolders.useRandom')}
                  </Button>
                ) : null}
                {selectedFile ? (
                  <Button
                    type="button"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => handleFile(selectedFile)}
                  >
                    {t('trustedFolders.useFile')}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TrustedFolderAddDialog
        open={pendingPath != null}
        path={pendingPath ?? ''}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingPath(null)
        }}
        onConfirm={(alias) => {
          const folder = confirmPending(alias)
          if (folder) setSelectedId(folder.id)
        }}
      />
    </>
  )
}

function fileEntryFromExplorer(
  explorer: { selectedPath: string | null; selectedKind: 'file' | 'directory' | null } | null
): TrustedFolderDirEntry | null {
  if (explorer?.selectedKind !== 'file' || !explorer.selectedPath) return null
  const name = explorer.selectedPath.split(/[\\/]/).filter(Boolean).pop() ?? explorer.selectedPath
  return { path: explorer.selectedPath, name, kind: 'file' }
}
