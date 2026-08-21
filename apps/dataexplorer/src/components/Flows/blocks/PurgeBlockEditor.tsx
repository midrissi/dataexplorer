import {
  Button,
  cn,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@4d/ui'
import { X } from 'lucide-react'
import { SearchableDataclassSelect } from '~/components/MethodExecutor/SearchableDataclassSelect'
import { useMethodCatalog } from '~/components/MethodExecutor/useMethodCatalog'
import { FlowInspectorField } from '../FlowInspectorSection'
import { useTranslation } from '~/i18n'
import type { FlowBlockEditorProps } from '~/lib/flows/blocks/types'
import { resolvePurgeDataClasses, resolvePurgeMode } from '~/lib/flows/purge-config'
import type { PurgeConfig, PurgeMode } from '~/lib/flows/types'

function patchPurge(
  config: Record<string, unknown>,
  onChange: (next: Record<string, unknown>) => void,
  partial: Partial<PurgeConfig>
) {
  const next = { ...config, ...partial } as PurgeConfig & Record<string, unknown>
  const classes = resolvePurgeDataClasses(next)
  next.dataClasses = classes
  next.dataClass = classes[0] ?? ''
  onChange(next)
}

/** Inspector editor for Purge: query / entity set / full dataclass, multi-dataclass. */
export function PurgeBlockEditor({ config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()
  const catalog = useMethodCatalog()
  const cfg = config as PurgeConfig
  const mode = resolvePurgeMode(cfg)
  const selected = resolvePurgeDataClasses(cfg)
  const entitySetMode = mode === 'entitySet'

  const setMode = (nextMode: PurgeMode) => {
    const classes = resolvePurgeDataClasses(cfg)
    patchPurge(config, onChange, {
      mode: nextMode,
      dataClasses: nextMode === 'entitySet' ? classes.slice(0, 1) : classes,
    })
  }

  const addDataclass = (name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    if (entitySetMode) {
      patchPurge(config, onChange, { dataClasses: [trimmed], dataClass: trimmed })
      return
    }
    if (selected.includes(trimmed)) return
    patchPurge(config, onChange, { dataClasses: [...selected, trimmed] })
  }

  const removeDataclass = (name: string) => {
    patchPurge(config, onChange, {
      dataClasses: selected.filter((n) => n !== name),
    })
  }

  return (
    <div className="space-y-2">
      <p className="text-[10px] text-amber-700 leading-snug dark:text-amber-300">
        {t('flows.purgeWarning')}
      </p>

      <FlowInspectorField label={t('flows.purgeMode')}>
        <Select value={mode} onValueChange={(v) => setMode(v as PurgeMode)}>
          <SelectTrigger className="h-7 w-full text-[11px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="query">{t('flows.purgeModeQuery')}</SelectItem>
            <SelectItem value="entitySet">{t('flows.purgeModeEntitySet')}</SelectItem>
            <SelectItem value="all">{t('flows.purgeModeAll')}</SelectItem>
          </SelectContent>
        </Select>
      </FlowInspectorField>

      <FlowInspectorField
        label={entitySetMode ? t('flows.dataClass') : t('flows.purgeDataClasses')}
      >
        {selected.length > 0 ? (
          <div className="mb-1.5 flex flex-wrap gap-1">
            {selected.map((name) => (
              <span
                key={name}
                className={cn(
                  'inline-flex max-w-full items-center gap-1 rounded-md border border-border/70',
                  'bg-muted/30 py-0.5 pr-0.5 pl-1.5 font-mono text-[10px] text-foreground'
                )}
              >
                <span className="truncate">{name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground"
                  aria-label={t('flows.purgeRemoveDataClass', { name })}
                  onClick={() => removeDataclass(name)}
                >
                  <X className="h-3 w-3" aria-hidden />
                </Button>
              </span>
            ))}
          </div>
        ) : null}
        <SearchableDataclassSelect
          value=""
          dataClasses={
            entitySetMode
              ? catalog.dataClasses
              : catalog.dataClasses.filter((n) => !selected.includes(n))
          }
          argumentName={
            entitySetMode ? t('flows.dataClass') : t('flows.purgeAddDataClass')
          }
          onChange={addDataclass}
        />
      </FlowInspectorField>

      {mode === 'query' ? (
        <FlowInspectorField label={t('flows.queryFilter')}>
          <Input
            className="h-7 font-mono text-[11px]"
            placeholder={t('flows.purgeFilterPlaceholder')}
            value={String(cfg.filter ?? '')}
            onChange={(e) => patchPurge(config, onChange, { filter: e.target.value })}
          />
        </FlowInspectorField>
      ) : null}

      {mode === 'entitySet' ? (
        <FlowInspectorField label={t('flows.purgeEntitySetId')}>
          <Input
            className="h-7 font-mono text-[11px]"
            placeholder={t('flows.purgeEntitySetPlaceholder')}
            value={String(cfg.entitySetId ?? '')}
            onChange={(e) => patchPurge(config, onChange, { entitySetId: e.target.value })}
          />
        </FlowInspectorField>
      ) : null}

      {mode === 'all' ? (
        <p className="text-[10px] text-muted-foreground leading-snug">
          {t('flows.purgeAllHint')}
        </p>
      ) : null}
    </div>
  )
}
