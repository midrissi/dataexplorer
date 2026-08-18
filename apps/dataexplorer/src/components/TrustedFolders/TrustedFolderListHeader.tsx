import { useTranslation } from '~/i18n'
import {
  listColumnLabelKey,
  type TrustedFolderListColumn,
} from '~/lib/trusted-folders/list-columns'

export function TrustedFolderListHeader({
  columns,
  gridTemplate,
  summary,
}: {
  columns: readonly TrustedFolderListColumn[]
  gridTemplate: string
  summary?: string
}) {
  const { t } = useTranslation()
  return (
    <div className="flex shrink-0 items-center gap-2 border-border/60 border-b px-2 py-1">
      <div
        className="grid min-w-0 flex-1 items-center gap-2"
        style={{ gridTemplateColumns: gridTemplate }}
      >
        <span className="truncate px-1 text-[10px] text-muted-foreground uppercase tracking-wide">
          {t('trustedFolders.columnName')}
        </span>
        {columns.map((id) => (
          <span
            key={id}
            className="truncate text-right text-[10px] text-muted-foreground uppercase tracking-wide"
          >
            {t(listColumnLabelKey(id, 'header'))}
          </span>
        ))}
      </div>
      {summary ? (
        <span className="shrink-0 text-[11px] text-muted-foreground">{summary}</span>
      ) : null}
    </div>
  )
}
