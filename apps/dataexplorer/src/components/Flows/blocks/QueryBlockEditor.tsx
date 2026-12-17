import { Button, cn, Input } from '@4d/ui'
import { Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SearchableDataclassSelect } from '~/components/MethodExecutor/SearchableDataclassSelect'
import { useMethodCatalog } from '~/components/MethodExecutor/useMethodCatalog'
import { useTranslation } from '~/i18n'
import type { FlowBlockEditorProps } from '~/lib/flows/blocks/types'
import { resolveQueryItems } from '~/lib/flows/query-config'
import type { QueryConfig, QueryItem } from '~/lib/flows/types'
import { FlowInspectorField } from '../FlowInspectorSection'

function toEditableQueries(cfg: QueryConfig): QueryItem[] {
  const resolved = resolveQueryItems(cfg)
  return resolved.length > 0 ? resolved : [{ port: '', dataClass: '', filter: '', top: 100 }]
}

function createRowIds(count: number): string[] {
  return Array.from({ length: count }, () => crypto.randomUUID())
}

/** Inspector editor for multi List/query (one port per dataclass). */
export function QueryBlockEditor({ config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()
  const catalog = useMethodCatalog()
  const cfg = config as QueryConfig
  const queries = toEditableQueries(cfg)
  const [rowIds, setRowIds] = useState(() => createRowIds(queries.length))

  useEffect(() => {
    setRowIds((prev) => {
      if (prev.length === queries.length) return prev
      if (prev.length < queries.length) {
        return [...prev, ...createRowIds(queries.length - prev.length)]
      }
      return prev.slice(0, queries.length)
    })
  }, [queries.length])

  const setQueries = (next: QueryItem[]) => {
    onChange({
      ...config,
      queries: next,
      dataClass: undefined,
      filter: undefined,
    })
  }

  const patchAt = (index: number, partial: Partial<QueryItem>) => {
    setQueries(queries.map((item, i) => (i === index ? { ...item, ...partial } : item)))
  }

  const removeAt = (index: number) => {
    if (queries.length <= 1) {
      setQueries([{ port: '', dataClass: '', filter: '', top: 100 }])
      setRowIds(createRowIds(1))
      return
    }
    setQueries(queries.filter((_, i) => i !== index))
    setRowIds((prev) => prev.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-[10px] leading-snug">{t('flows.queryMultiHint')}</p>

      {queries.map((item, index) => (
        <div
          key={rowIds[index] ?? item.port ?? item.dataClass}
          className={cn('border-border/70 bg-muted/20 relative space-y-1.5 rounded-md border p-2')}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
              {t('flows.queryItem', { n: index + 1 })}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground h-5 w-5 shrink-0"
              aria-label={t('flows.queryRemoveItem')}
              onClick={() => removeAt(index)}
            >
              <X className="h-3 w-3" aria-hidden />
            </Button>
          </div>

          <FlowInspectorField label={t('flows.dataClass')}>
            <SearchableDataclassSelect
              value={item.dataClass}
              dataClasses={catalog.dataClasses}
              argumentName={t('flows.dataClass')}
              onChange={(v) =>
                patchAt(index, {
                  dataClass: v,
                  port: item.port?.trim() ? item.port : v,
                })
              }
            />
          </FlowInspectorField>

          <FlowInspectorField label={t('flows.csvPort')}>
            <Input
              className="h-7 font-mono text-[11px]"
              placeholder={item.dataClass || 'CarModel'}
              value={item.port ?? ''}
              onChange={(e) => patchAt(index, { port: e.target.value })}
            />
          </FlowInspectorField>

          <FlowInspectorField label={t('flows.queryFilter')}>
            <Input
              className="h-7 font-mono text-[11px]"
              placeholder={t('flows.queryFilter')}
              value={String(item.filter ?? '')}
              onChange={(e) => patchAt(index, { filter: e.target.value })}
            />
          </FlowInspectorField>

          <FlowInspectorField label={t('flows.queryTop')}>
            <Input
              className="h-7 text-[11px]"
              placeholder={t('flows.queryTop')}
              value={String(item.top ?? 100)}
              onChange={(e) => patchAt(index, { top: e.target.value })}
            />
          </FlowInspectorField>
        </div>
      ))}

      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="h-7 w-full text-xs"
        onClick={() => setQueries([...queries, { port: '', dataClass: '', filter: '', top: 100 }])}
      >
        <Plus className="mr-1 h-3 w-3" aria-hidden />
        {t('flows.queryAddItem')}
      </Button>
    </div>
  )
}
