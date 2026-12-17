import { Badge } from '@4d/ui'
import { useTranslation } from '~/i18n'
import { extensionLabel, type TrustedFolderDirEntry } from '~/lib/trusted-folders'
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
          className="text-muted-foreground min-w-0 truncate text-right text-[11px] tabular-nums"
        >
          {formatModifiedAt(ms, locale) ?? EMPTY}
        </span>
      )
    }
    if (id === 'size') {
      return (
        <span
          key={id}
          className="text-muted-foreground min-w-0 truncate text-right text-[11px] tabular-nums"
        >
          {!isDir && typeof entry.size === 'number' ? formatBytes(entry.size) : EMPTY}
        </span>
      )
    }
    return (
      <span key={id} className="flex min-w-0 justify-end">
        {isDir ? (
          <span className="text-muted-foreground truncate text-[11px]">
            {t('trustedFolders.kindFolder')}
          </span>
        ) : (
          <Badge variant="muted" className="h-4 px-1 font-mono text-[9px] font-normal">
            {extensionLabel(entry.name)}
          </Badge>
        )}
      </span>
    )
  })
}
