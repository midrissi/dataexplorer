import { Button, cn, Input, Switch } from '@4d/ui'
import { Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SearchableDataclassSelect } from '~/components/MethodExecutor/SearchableDataclassSelect'
import { useMethodCatalog } from '~/components/MethodExecutor/useMethodCatalog'
import { TrustedFileTemplateField } from '~/components/TrustedFolders/TrustedFileTemplateField'
import { useTranslation } from '~/i18n'
import type { FlowBlockEditorProps } from '~/lib/flows/blocks/types'
import { resolveCsvImports } from '~/lib/flows/csv-config'
import type { CsvImportConfig, CsvImportItem } from '~/lib/flows/types'
import { FlowInspectorField } from '../FlowInspectorSection'

function toEditableImports(cfg: CsvImportConfig): CsvImportItem[] {
  const resolved = resolveCsvImports(cfg)
  return resolved.length > 0
    ? resolved
    : [{ port: '', dataClass: '', template: '', skipIfNotEmpty: false }]
}

function createRowIds(count: number): string[] {
  return Array.from({ length: count }, () => crypto.randomUUID())
}

/** Inspector editor for multi CSV import (one port per file). */
export function CsvBlockEditor({ config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()
  const catalog = useMethodCatalog()
  const cfg = config as CsvImportConfig
  const imports = toEditableImports(cfg)
  const [rowIds, setRowIds] = useState(() => createRowIds(imports.length))

  useEffect(() => {
    setRowIds((prev) => {
      if (prev.length === imports.length) return prev
      if (prev.length < imports.length) {
        return [...prev, ...createRowIds(imports.length - prev.length)]
      }
      return prev.slice(0, imports.length)
    })
  }, [imports.length])

  const setImports = (next: CsvImportItem[]) => {
    onChange({
      ...config,
      imports: next,
      // Clear legacy single-file fields when editing the list.
      dataClass: undefined,
      template: undefined,
    })
  }

  const patchAt = (index: number, partial: Partial<CsvImportItem>) => {
    setImports(imports.map((item, i) => (i === index ? { ...item, ...partial } : item)))
  }

  const removeAt = (index: number) => {
    if (imports.length <= 1) {
      setImports([{ port: '', dataClass: '', template: '', skipIfNotEmpty: false }])
      setRowIds(createRowIds(1))
      return
    }
    setImports(imports.filter((_, i) => i !== index))
    setRowIds((prev) => prev.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-[10px] leading-snug">{t('flows.csvHint')}</p>

      {imports.map((item, index) => (
        <div
          key={rowIds[index] ?? item.port ?? item.dataClass}
          className={cn(
            'border-border/70 bg-muted/20 space-y-1.5 rounded-md border p-2',
            'relative'
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
              {t('flows.csvImportItem', { n: index + 1 })}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground h-5 w-5 shrink-0"
              aria-label={t('flows.csvRemoveImport')}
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
              placeholder={item.dataClass || 'Agency'}
              value={item.port ?? ''}
              onChange={(e) => patchAt(index, { port: e.target.value })}
            />
          </FlowInspectorField>

          <FlowInspectorField label={t('flows.fileTemplate')}>
            <TrustedFileTemplateField
              value={item.template}
              onChange={(v) => patchAt(index, { template: v })}
              placeholder="{{$files.dataInit/Agency.csv}}"
            />
          </FlowInspectorField>

          <FlowInspectorField label={t('flows.csvSkipIfNotEmpty')}>
            <div className="flex items-center gap-2">
              <Switch
                checked={Boolean(item.skipIfNotEmpty)}
                onCheckedChange={(checked) => patchAt(index, { skipIfNotEmpty: checked })}
              />
              <span className="text-muted-foreground text-[10px] leading-snug">
                {t('flows.csvSkipIfNotEmptyHint')}
              </span>
            </div>
          </FlowInspectorField>
        </div>
      ))}

      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="h-7 w-full text-xs"
        onClick={() =>
          setImports([...imports, { port: '', dataClass: '', template: '', skipIfNotEmpty: false }])
        }
      >
        <Plus className="mr-1 h-3 w-3" aria-hidden />
        {t('flows.csvAddImport')}
      </Button>
    </div>
  )
}
