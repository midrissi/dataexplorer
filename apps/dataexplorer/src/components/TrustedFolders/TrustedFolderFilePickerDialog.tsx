import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@4d/ui'
import { FolderPlus, FolderTree, Shuffle } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { DialogResizeHandles } from '~/components/TrustedFolders/DialogResizeHandles'
import {
  defaultFilePickerSize,
  resolveFilePickerSize,
} from '~/components/TrustedFolders/dialog-resize'
import { TrustedFolderAddDialog } from '~/components/TrustedFolders/TrustedFolderAddDialog'
import { TrustedFolderEmptyPick } from '~/components/TrustedFolders/TrustedFolderEmptyPick'
import { TrustedFolderExplorer } from '~/components/TrustedFolders/TrustedFolderExplorer'
import { TrustedFolderPickerSidebar } from '~/components/TrustedFolders/TrustedFolderPickerSidebar'
import { useDialogPointerResize } from '~/components/TrustedFolders/use-dialog-pointer-resize'
import { usePickTrustedFolder } from '~/components/TrustedFolders/usePickTrustedFolder'
import { useTranslation } from '~/i18n'
import {
  fileMatchesAccept,
  filenameStemSelectionEnd,
  filesTemplateToken,
  relativePathFromRoot,
  resolveFilePickerDestination,
  type TrustedFilePickerDestination,
  type TrustedFilePickerFilter,
  type TrustedFolder,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

export function TrustedFolderFilePickerDialog({
  open,
  onOpenChange,
  title,
  description,
  icon,
  mode = 'open',
  showPreview = false,
  filters = [],
  defaultFilterId,
  defaultFilename = '',
  confirmLabel,
  onConfirm,
  onPickTemplate,
  onPickFile,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  description?: string
  icon?: ReactNode
  mode?: 'open' | 'save'
  showPreview?: boolean
  filters?: readonly TrustedFilePickerFilter[]
  defaultFilterId?: string
  defaultFilename?: string
  confirmLabel?: string
  onConfirm?: (
    dest: TrustedFilePickerDestination,
    folder: TrustedFolder
  ) =>
    | undefined
    | boolean
    | { ok: false; error: string }
    | Promise<undefined | boolean | { ok: false; error: string }>
  onPickTemplate?: (template: string) => void
  onPickFile?: (filePath: { folder: TrustedFolder; entry: TrustedFolderDirEntry }) => void
}) {
  const { t } = useTranslation()
  const revision = useTrustedFoldersStore((s) => s.revision)
  const getFolders = useTrustedFoldersStore((s) => s.getFolders)
  const getExplorer = useTrustedFoldersStore((s) => s.getExplorer)
  const getUi = useTrustedFoldersStore((s) => s.getUi)
  const setFilePickerSize = useTrustedFoldersStore((s) => s.setFilePickerSize)
  const { pickFolder, pendingPath, setPendingPath, confirmPending } = usePickTrustedFolder()
  void revision
  const folders = getFolders()
  const [selectedId, setSelectedId] = useState<string | null>(folders[0]?.id ?? null)
  const initialFilterId = defaultFilterId ?? filters[0]?.id ?? ''
  const [filterId, setFilterId] = useState(initialFilterId)
  const [filename, setFilename] = useState(defaultFilename)
  const [actionError, setActionError] = useState<string | null>(null)
  const filenameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setActionError(null)
    setFilterId(initialFilterId)
    if (mode !== 'save') return
    setFilename(defaultFilename)
    let cancelled = false
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (cancelled) return
        const input = filenameRef.current
        if (!input) return
        input.focus()
        input.setSelectionRange(0, filenameStemSelectionEnd(input.value))
      })
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(id)
    }
  }, [defaultFilename, initialFilterId, mode, open])

  const selected = folders.find((folder) => folder.id === selectedId) ?? folders[0] ?? null
  const explorer = selected ? getExplorer(selected.id) : null
  const activeFilter = filters.find((filter) => filter.id === filterId) ?? filters[0]
  const accept = activeFilter?.accept
  const dest = useMemo(
    () =>
      selected
        ? resolveFilePickerDestination({
            folder: selected,
            explorer,
            mode,
            filename,
            accept,
          })
        : null,
    [accept, explorer, filename, mode, selected]
  )
  const ui = getUi()
  const { size, axis, beginResize, apply } = useDialogPointerResize(
    resolveFilePickerSize(showPreview, showPreview ? ui.filePickerSizePreview : ui.filePickerSize),
    (next) => setFilePickerSize(showPreview, next)
  )

  useEffect(() => {
    const saved = getUi()
    apply(
      resolveFilePickerSize(
        showPreview,
        showPreview ? saved.filePickerSizePreview : saved.filePickerSize
      )
    )
  }, [apply, getUi, showPreview])

  const close = () => onOpenChange(false)

  const confirmDest = async (
    next: TrustedFilePickerDestination,
    folder: TrustedFolder,
    entry?: TrustedFolderDirEntry
  ) => {
    if (!fileMatchesAccept(next.filename, accept)) {
      setActionError(t('trustedFolders.errorFileType'))
      return
    }
    setActionError(null)
    if (onPickFile && entry) {
      onPickFile({ folder, entry })
      close()
      return
    }
    if (onConfirm) {
      const result = await onConfirm(next, folder)
      if (result === false) return
      if (result && typeof result === 'object' && result.ok === false) {
        setActionError(result.error)
        return
      }
      if (mode === 'open') close()
      return
    }
    if (onPickTemplate) {
      onPickTemplate(filesTemplateToken(folder.alias, next.relativePath))
      close()
    }
  }

  const handleFile = (entry: TrustedFolderDirEntry) => {
    if (!selected || entry.kind !== 'file') return
    const relative = relativePathFromRoot(selected.path, entry.path)
    confirmDest(
      { alias: selected.alias, relativePath: relative, filename: entry.name },
      selected,
      entry
    )
  }

  const handleRandom = () => {
    if (!selected || !onPickTemplate) return
    onPickTemplate(filesTemplateToken(selected.alias))
    close()
  }

  const confirmEnabled = dest != null && (onConfirm || onPickFile || onPickTemplate)

  const submitPicked = () => {
    if (!selected || !dest || !confirmEnabled) return
    const entry =
      explorer?.selectedKind === 'file' && explorer.selectedPath
        ? {
            path: explorer.selectedPath,
            name: dest.filename,
            kind: 'file' as const,
          }
        : undefined
    confirmDest(dest, selected, entry)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            'flex max-h-[calc(100vh-1.5rem)] flex-col gap-0 overflow-hidden border-border/70 bg-background p-0 shadow-md',
            'max-w-none',
            axis ? 'select-none duration-0' : null
          )}
          style={{ width: size.width, height: size.height }}
          onOpenAutoFocus={(event) => {
            if (mode !== 'save') return
            event.preventDefault()
          }}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <DialogHeader className="shrink-0 space-y-0 border-border/60 border-b bg-muted/25 px-2 py-1 pr-10 text-left">
            <div className="flex min-w-0 items-center gap-2">
              {icon ?? (
                <FolderTree className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <DialogTitle className="font-medium text-xs leading-none">
                {title ?? t('trustedFolders.pickerTitle')}
              </DialogTitle>
              {folders.length > 0 ? (
                <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                  {folders.length}
                </span>
              ) : null}
              <DialogDescription className="sr-only">
                {description ?? t('trustedFolders.pickerDescription')}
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
                  pickLabel={confirmLabel}
                  showPickAction={false}
                  showPreview={showPreview}
                  accept={accept}
                />
              ) : null}
            </div>
          )}

          {actionError ? (
            <p
              className="shrink-0 border-border/50 border-t bg-muted/15 px-2 pt-1.5 text-[11px] text-destructive leading-snug"
              role="alert"
            >
              {actionError}
            </p>
          ) : null}
          <DialogFooter className="shrink-0 gap-2 border-border/50 border-t bg-muted/15 px-2 py-1.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              {mode === 'save' ? (
                <Input
                  ref={filenameRef}
                  className="h-7 max-w-xs text-xs"
                  value={filename}
                  onChange={(event) => {
                    setActionError(null)
                    setFilename(event.target.value)
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    submitPicked()
                  }}
                  aria-label={t('trustedFolders.fileName')}
                />
              ) : null}
              {filters.length > 1 ? (
                <Select value={filterId} onValueChange={setFilterId}>
                  <SelectTrigger
                    className="h-7 w-44 text-[11px]"
                    aria-label={t('trustedFolders.fileType')}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {filters.map((filter) => (
                      <SelectItem key={filter.id} value={filter.id}>
                        {filter.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
            </div>
            <div className="flex flex-col-reverse gap-1 sm:flex-row">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[11px] text-muted-foreground"
                onClick={close}
              >
                {t('common.cancel')}
              </Button>
              {mode === 'open' && selected && onPickTemplate ? (
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2 text-[11px]"
                  variant={dest ? 'outline' : 'default'}
                  onClick={handleRandom}
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  {t('trustedFolders.useRandom')}
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                className="h-7 px-2 text-[11px]"
                disabled={!confirmEnabled || !selected || !dest}
                onClick={submitPicked}
              >
                {confirmLabel ??
                  (mode === 'save' ? t('common.save') : t('trustedFolders.pickerOpen'))}
              </Button>
            </div>
          </DialogFooter>
          <DialogResizeHandles
            onBegin={beginResize}
            onReset={() => {
              apply(defaultFilePickerSize(showPreview))
              setFilePickerSize(showPreview, null)
            }}
            activeAxis={axis}
            resizeAria={t('trustedFolders.pickerResize')}
            resizeWidthAria={t('trustedFolders.pickerResizeWidth')}
            resizeHeightAria={t('trustedFolders.pickerResizeHeight')}
            resizeHint={t('trustedFolders.pickerResizeHint')}
          />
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
