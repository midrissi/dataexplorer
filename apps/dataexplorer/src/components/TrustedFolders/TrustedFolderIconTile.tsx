import { cn } from '@4d/ui'
import { File, Folder } from 'lucide-react'
import { TrustedFolderIconName } from '~/components/TrustedFolders/TrustedFolderIconName'
import { TrustedFolderImagePreview } from '~/components/TrustedFolders/TrustedFolderImagePreview'
import { useTranslation } from '~/i18n'
import {
  extensionLabel,
  fileExtensionTone,
  formatEntryMeta,
  isImageFileName,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'
import { formatBytes } from '~/lib/utils'

export function TrustedFolderIconTile({
  entry,
  selected,
  isTabStop,
  onSelect,
  onOpenDirectory,
  onPickFile,
}: {
  entry: TrustedFolderDirEntry
  selected: boolean
  isTabStop: boolean
  onSelect: (entry: TrustedFolderDirEntry) => void
  onOpenDirectory: (entry: TrustedFolderDirEntry) => void
  onPickFile?: (entry: TrustedFolderDirEntry) => void
}) {
  const { t } = useTranslation()
  const isDir = entry.kind === 'directory'
  const meta = formatEntryMeta(entry, t, formatBytes)
  const label = meta ? `${entry.name}, ${meta}` : entry.name

  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      aria-label={label}
      tabIndex={isTabStop ? 0 : -1}
      title={entry.name}
      data-tf-path={entry.path}
      className={cn(
        'flex w-full min-w-0 flex-col items-center gap-1 rounded-lg border border-transparent p-2 text-center transition-colors duration-fast',
        'hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected && 'border-primary/30 bg-primary/10 ring-1 ring-primary/25'
      )}
      onClick={() => onSelect(entry)}
      onDoubleClick={() => {
        if (isDir) onOpenDirectory(entry)
        else if (onPickFile) onPickFile(entry)
        else onSelect(entry)
      }}
    >
      <div className="w-full overflow-hidden rounded-md">
        {isDir ? (
          <div className="flex aspect-square items-center justify-center rounded-md border border-primary/20 bg-primary/10">
            <Folder className="h-8 w-8 text-primary" aria-hidden />
          </div>
        ) : isImageFileName(entry.name) ? (
          <div className="aspect-square overflow-hidden rounded-md border bg-muted/30">
            <TrustedFolderImagePreview path={entry.path} compact />
          </div>
        ) : (
          <div className="flex aspect-square items-center justify-center rounded-md border bg-muted/40">
            <File className="h-7 w-7 text-muted-foreground" aria-hidden />
          </div>
        )}
      </div>
      <div className="flex w-full min-w-0 flex-col items-center gap-0.5">
        <TrustedFolderIconName name={entry.name} />
        {meta ? (
          <span className="w-full truncate text-center text-[10px] text-muted-foreground">
            {meta}
          </span>
        ) : null}
        {!isDir ? (
          <span
            className={cn(
              'w-fit rounded px-1 py-px font-mono text-[9px]',
              fileExtensionTone(entry.name)
            )}
          >
            {extensionLabel(entry.name)}
          </span>
        ) : null}
      </div>
    </button>
  )
}
