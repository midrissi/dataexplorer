import { Button, cn } from '@4d/ui'
import { ExternalLink, TableProperties } from 'lucide-react'
import { EntitySetActionsMenu } from '~/components/EntityIo/EntitySetActionsMenu'
import { useTranslation } from '~/i18n'
import { isMobileShell } from '~/lib/platform'
import { useTabsStore } from '~/store/tabs'
import type { DetectedMethodResult } from './detect-method-result'
import { EmptyEntitySelection } from './EmptyEntitySelection'
import { EntitySelectionKeyBar } from './EntitySelectionKeyBar'
import { PreviewCell } from './PreviewCell'
import { previewSelectionColumns } from './preview-selection-columns'

const PREVIEW_LIMIT = 100

export function EntitySelectionResult({
  result,
  selectionTabTitle,
}: {
  result: Extract<DetectedMethodResult, { kind: 'entitysel' }>
  selectionTabTitle?: string
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const openEntitySetTab = useTabsStore((state) => state.openEntitySetTab)
  const openTab = useTabsStore((state) => state.openTab)
  const preview = result.entities.slice(0, PREVIEW_LIMIT)
  const isEmpty = result.count === 0 || preview.length === 0
  const entitySetId = result.entitySetId?.trim() || undefined

  const openAll = () => {
    if (!result.dataClass) return
    if (entitySetId) {
      openEntitySetTab({
        dataclassName: result.dataClass,
        entitySetId,
        customTitle: selectionTabTitle ?? `${result.dataClass} method result`,
        forceNew: true,
      })
      return
    }
    openTab(result.dataClass)
  }

  if (isEmpty) {
    return (
      <EmptyEntitySelection
        dataClass={result.dataClass ?? null}
        entitySetId={entitySetId}
        count={result.count}
        onOpenSelection={result.dataClass ? openAll : undefined}
      />
    )
  }

  const columns = previewSelectionColumns(preview)

  const summary = t('methodExecutor.showingFirst', {
    name: result.dataClass ?? t('methodExecutor.entitySelection'),
    count: result.count,
    shown: preview.length,
  })

  return (
    <div
      className={cn(
        'flex h-full min-h-0 flex-1 flex-col overflow-hidden',
        mobile ? 'gap-2' : 'gap-3'
      )}
    >
      {entitySetId ? <EntitySelectionKeyBar entitySetId={entitySetId} /> : null}

      <div
        className={cn(
          'flex shrink-0 gap-2',
          mobile ? 'items-center' : 'items-center justify-between'
        )}
      >
        <p
          className={cn(
            'text-muted-foreground min-w-0 flex-1 truncate',
            mobile ? 'text-xs leading-snug' : 'text-sm'
          )}
          title={summary}
        >
          {summary}
        </p>
        <Button
          size={mobile ? 'sm' : 'xs'}
          variant={mobile ? 'outline' : 'default'}
          className={cn(mobile && 'h-9 shrink-0 gap-1.5 px-2.5')}
          onClick={openAll}
          disabled={!result.dataClass}
        >
          <ExternalLink className={mobile ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden />
          {mobile ? t('methodExecutor.openAllShort') : t('methodExecutor.openAll')}
        </Button>
        {result.dataClass && entitySetId ? (
          <EntitySetActionsMenu
            target={{
              dataclassName: result.dataClass,
              entitySetId,
              selectionCount: result.count,
            }}
          />
        ) : null}
      </div>

      <div className="border-border/70 bg-muted/10 flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border">
        <div
          className={cn(
            'border-border/50 text-muted-foreground flex shrink-0 items-center gap-2 border-b',
            mobile ? 'px-2.5 py-1.5 text-[11px]' : 'px-2.5 py-1 text-[10px]'
          )}
        >
          <TableProperties className="h-3 w-3" aria-hidden />
          <span>
            {t('httpClient.textPreviewCsvMeta', {
              rows: preview.length,
              cols: columns.length + 1,
            })}
          </span>
        </div>

        {mobile ? (
          <ul className="min-h-0 flex-1 space-y-1.5 overflow-auto overscroll-contain p-1.5">
            {preview.map((entity, index) => {
              const key = String(entity.__KEY ?? index)
              return (
                <li
                  key={key}
                  className="border-border/60 bg-background/80 rounded-lg border px-3 py-2.5"
                >
                  <div className="mb-2 flex items-baseline justify-between gap-2">
                    <span className="text-muted-foreground text-xs font-medium tabular-nums">
                      #{index + 1}
                    </span>
                    <span
                      className="text-foreground min-w-0 truncate font-mono text-xs"
                      title={key}
                    >
                      {t('methodExecutor.entityKey')}: {key}
                    </span>
                  </div>
                  <dl className="space-y-1.5">
                    {columns.map((column) => (
                      <div key={column} className="grid grid-cols-[minmax(0,6.5rem)_1fr] gap-2">
                        <dt
                          className="text-muted-foreground truncate text-xs font-medium"
                          title={column}
                        >
                          {column}
                        </dt>
                        <dd className="min-w-0">
                          <PreviewCell value={entity[column]} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-max min-w-full border-collapse text-left text-xs">
              <thead className="bg-muted/95 sticky top-0 z-10 backdrop-blur">
                <tr>
                  <th className="border-border/60 text-muted-foreground w-10 border-r border-b px-2 py-1.5 text-center font-medium tabular-nums">
                    #
                  </th>
                  <th className="border-border/60 text-foreground max-w-72 truncate border-b px-2.5 py-1.5 font-semibold">
                    {t('methodExecutor.entityKey')}
                  </th>
                  {columns.map((column) => (
                    <th
                      key={column}
                      className="border-border/60 text-foreground max-w-72 truncate border-b px-2.5 py-1.5 font-semibold"
                      title={column}
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((entity, index) => (
                  <tr
                    key={String(entity.__KEY ?? index)}
                    className="odd:bg-background/40 even:bg-muted/20 hover:bg-muted/40"
                  >
                    <td className="border-border/40 text-muted-foreground border-r px-2 py-1 text-center text-[10px] tabular-nums">
                      {index + 1}
                    </td>
                    <td className="border-border/30 text-foreground/90 max-w-72 truncate border-b px-2.5 py-1 font-mono text-[11px]">
                      {String(entity.__KEY ?? '—')}
                    </td>
                    {columns.map((column) => (
                      <td
                        key={column}
                        className="border-border/30 max-w-72 truncate border-b px-2.5 py-1"
                      >
                        <PreviewCell value={entity[column]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
