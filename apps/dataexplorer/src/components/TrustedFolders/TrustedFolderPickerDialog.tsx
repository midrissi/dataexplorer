import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ScrollArea,
} from '@4d/ui'
import { FolderTree } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { TrustedFolderExplorer } from '~/components/TrustedFolders/TrustedFolderExplorer'
import { useTranslation } from '~/i18n'
import {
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
  const revision = useTrustedFoldersStore((s) => s.revision)
  const getFolders = useTrustedFoldersStore((s) => s.getFolders)
  void revision
  const folders = getFolders()
  const [selectedId, setSelectedId] = useState<string | null>(folders[0]?.id ?? null)
  const selected = folders.find((folder) => folder.id === selectedId) ?? folders[0] ?? null

  const acceptExts = useMemo(() => parseAccept(accept), [accept])

  const handleFile = (entry: TrustedFolderDirEntry) => {
    if (!selected || entry.kind !== 'file') return
    if (acceptExts.length > 0) {
      const ext = entry.name.split('.').pop()?.toLowerCase() ?? ''
      if (
        !acceptExts.includes(ext) &&
        !acceptExts.some((item) => item === entry.name.toLowerCase())
      ) {
        return
      }
    }
    const relative = relativePathFromRoot(selected.path, entry.path)
    if (onPickFile) {
      onPickFile({ folder: selected, entry })
    } else {
      onPickTemplate?.(filesTemplateToken(selected.alias, relative))
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[80vh] max-w-3xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>{t('trustedFolders.pickerTitle')}</DialogTitle>
          <DialogDescription>{t('trustedFolders.pickerDescription')}</DialogDescription>
        </DialogHeader>
        {folders.length === 0 ? (
          <EmptyPanel
            icon={FolderTree}
            title={t('trustedFolders.emptyTitle')}
            description={t('trustedFolders.emptyDescription')}
            size="sm"
            className="min-h-48"
          />
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-[12rem_minmax(0,1fr)] overflow-hidden rounded-md border">
            <ScrollArea className="min-h-0 border-r">
              <ul className="p-1">
                {folders.map((folder) => (
                  <li key={folder.id}>
                    <button
                      type="button"
                      className={`w-full truncate rounded-sm px-2 py-1 text-left font-mono text-xs ${
                        folder.id === selected?.id ? 'bg-muted' : 'hover:bg-muted/60'
                      }`}
                      onClick={() => setSelectedId(folder.id)}
                    >
                      {folder.alias}
                    </button>
                  </li>
                ))}
              </ul>
            </ScrollArea>
            {selected ? (
              <TrustedFolderExplorer
                folder={selected}
                onPickFile={handleFile}
                pickLabel={t('trustedFolders.useFile')}
              />
            ) : null}
          </div>
        )}
        <DialogFooter>
          {selected && onPickTemplate ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onPickTemplate(filesTemplateToken(selected.alias))
                onOpenChange(false)
              }}
            >
              {t('trustedFolders.useRandom')}
            </Button>
          ) : null}
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function parseAccept(accept: string | undefined): string[] {
  if (!accept) return []
  const out: string[] = []
  for (const part of accept.split(',')) {
    const trimmed = part.trim().toLowerCase()
    if (trimmed.startsWith('.')) out.push(trimmed.slice(1))
    else if (trimmed.includes('/')) {
      const sub = trimmed.split('/')[1]
      if (sub && sub !== '*') out.push(sub)
    }
  }
  return out
}
