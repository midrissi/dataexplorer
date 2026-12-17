import { cn, Input } from '@4d/ui'
import { useTranslation } from '~/i18n'
import type { FlowBlockEditorProps } from '~/lib/flows/blocks/types'
import { FlowInspectorField, inspectorControlClass } from '../FlowInspectorSection'

/** Shared config editor for RxJS operator blocks. */
export function OperatorBlockEditor({ config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()
  const hasExpression = 'expression' in config
  const hasCount = 'count' in config
  const hasMs = 'ms' in config
  const hasMessage = 'message' in config
  const hasSeed = 'seed' in config
  const hasStartEvery = 'startEvery' in config

  if (!hasExpression && !hasCount && !hasMs && !hasMessage && !hasSeed && !hasStartEvery) {
    return <p className="text-muted-foreground text-[10px] leading-snug">{t('flows.opNoConfig')}</p>
  }

  return (
    <div className="space-y-2">
      {hasExpression ? (
        <FlowInspectorField label={t('flows.opExpression')}>
          <Input
            className={cn('font-mono', inspectorControlClass())}
            value={String(config.expression ?? '')}
            onChange={(e) => onChange({ ...config, expression: e.target.value })}
            placeholder="item"
          />
        </FlowInspectorField>
      ) : null}
      {hasSeed ? (
        <FlowInspectorField label={t('flows.opSeed')}>
          <Input
            className={cn('font-mono', inspectorControlClass())}
            value={String(config.seed ?? '')}
            onChange={(e) => onChange({ ...config, seed: e.target.value })}
            placeholder="0"
          />
        </FlowInspectorField>
      ) : null}
      {hasCount ? (
        <FlowInspectorField label={t('flows.opCount')}>
          <Input
            className={inspectorControlClass()}
            type="number"
            min={0}
            value={String(config.count ?? 1)}
            onChange={(e) => onChange({ ...config, count: e.target.value })}
          />
        </FlowInspectorField>
      ) : null}
      {hasStartEvery ? (
        <FlowInspectorField label={t('flows.opStartEvery')}>
          <Input
            className={inspectorControlClass()}
            type="number"
            min={0}
            value={String(config.startEvery ?? 0)}
            onChange={(e) => onChange({ ...config, startEvery: e.target.value })}
          />
        </FlowInspectorField>
      ) : null}
      {hasMs ? (
        <FlowInspectorField label={t('flows.opMs')}>
          <Input
            className={inspectorControlClass()}
            type="number"
            min={0}
            value={String(config.ms ?? 300)}
            onChange={(e) => onChange({ ...config, ms: e.target.value })}
          />
        </FlowInspectorField>
      ) : null}
      {hasMessage ? (
        <FlowInspectorField label={t('flows.opMessage')}>
          <Input
            className={cn('font-mono', inspectorControlClass())}
            value={String(config.message ?? '')}
            onChange={(e) => onChange({ ...config, message: e.target.value })}
            placeholder="{{item}}"
          />
        </FlowInspectorField>
      ) : null}
    </div>
  )
}
