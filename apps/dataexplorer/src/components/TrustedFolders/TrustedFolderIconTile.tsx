import { Badge, cn } from '@4d/ui'
import { File, Folder } from 'lucide-react'
import { TrustedFolderIconName } from '~/components/TrustedFolders/TrustedFolderIconName'
import { TrustedFolderImagePreview } from '~/components/TrustedFolders/TrustedFolderImagePreview'
import { useTranslation } from '~/i18n'
import {
  extensionLabel,
  formatEntryMeta,
  isImageFileName,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'
import { TRUSTED_FOLDER_ICON_THUMB_PX } from '~/lib/trusted-folders/icon-grid-layout'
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
        'flex h-full w-full min-w-0 flex-col items-center gap-1 rounded-lg border border-transparent p-1.5 text-center transition-colors duration-fast',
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
      <div
        className="w-full shrink-0 overflow-hidden rounded-md"
        style={{ height: TRUSTED_FOLDER_ICON_THUMB_PX }}
      >
        {isDir ? (
          <div className="flex h-full items-center justify-center rounded-md border border-primary/20 bg-primary/10">
            <Folder className="h-8 w-8 text-primary" aria-hidden />
          </div>
        ) : isImageFileName(entry.name) ? (
          <div className="h-full overflow-hidden rounded-md border bg-muted/30">
            <TrustedFolderImagePreview path={entry.path} compact />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center rounded-md border bg-muted/40">
            <File className="h-7 w-7 text-muted-foreground" aria-hidden />
          </div>
        )}
      </div>
      <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col items-center justify-start gap-0.5 overflow-hidden">
        <TrustedFolderIconName name={entry.name} />
        <div className="flex max-w-full items-center justify-center gap-1">
          {meta ? (
            <span className="min-w-0 truncate text-[10px] text-muted-foreground leading-tight">
              {meta}
            </span>
          ) : null}
          {!isDir ? (
            <Badge variant="muted" className="h-4 shrink-0 px-1 font-mono font-normal text-[9px]">
              {extensionLabel(entry.name)}
            </Badge>
          ) : null}
        </div>
      </div>
    </button>
  )
}
