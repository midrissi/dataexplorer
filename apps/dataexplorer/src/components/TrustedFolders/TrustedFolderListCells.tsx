import { cn } from '@4d/ui'
import { useTranslation } from '~/i18n'
import {
  extensionLabel,
  fileExtensionTone,
  type TrustedFolderDirEntry,
} from '~/lib/trusted-folders'
import type { TrustedFolderListColumn } from '~/lib/trusted-folders/list-columns'
import { formatModifiedAt } from '~/lib/trusted-folders/preview-facts'
import { formatBytes } from '~/lib/utils'

const EMPTY = '—'

export function TrustedFolderListCells({
  entry,
  columns,
  locale,
}: {
  entry: TrustedFolderDirEntry
  columns: readonly TrustedFolderListColumn[]
  locale: string
}) {
  const { t } = useTranslation()
  const isDir = entry.kind === 'directory'

  return columns.map((id) => {
    if (id === 'modified' || id === 'created' || id === 'opened') {
      const ms =
        id === 'modified' ? entry.modifiedMs : id === 'created' ? entry.createdMs : entry.accessedMs
      return (
        <span
          key={id}
          className="min-w-0 truncate text-right text-[11px] text-muted-foreground tabular-nums"
        >
          {formatModifiedAt(ms, locale) ?? EMPTY}
        </span>
      )
    }
    if (id === 'size') {
      return (
        <span
          key={id}
          className="min-w-0 truncate text-right text-[11px] text-muted-foreground tabular-nums"
        >
          {!isDir && typeof entry.size === 'number' ? formatBytes(entry.size) : EMPTY}
        </span>
      )
    }
    return (
      <span key={id} className="flex min-w-0 justify-end">
        {isDir ? (
          <span className="truncate text-[11px] text-muted-foreground">
            {t('trustedFolders.kindFolder')}
          </span>
        ) : (
          <span
            className={cn('rounded px-1 py-px font-mono text-[9px]', fileExtensionTone(entry.name))}
          >
            {extensionLabel(entry.name)}
          </span>
        )}
      </span>
    )
  })
}
