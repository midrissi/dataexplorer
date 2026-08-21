import {
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@4d/ui'
import { useTranslation } from '~/i18n'
import type { FlowBlockEditorProps } from '~/lib/flows/blocks/types'
import { FlowInspectorField } from '../FlowInspectorSection'
import { InjectPayloadField } from './InjectPayloadField'

const TIMESTAMP_FORMATS = ['epoch', 'unix', 'iso'] as const

/** Inject — typed payload (same row as Method Executor arguments) and optional delay. */
export function InjectBlockEditor({ nodeId, config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()

  return (
    <div className="space-y-2">
      <FlowInspectorField label={t('flows.injectPayload')} hint={t('flows.injectPayloadHint')}>
        <InjectPayloadField nodeId={nodeId} config={config} onChange={onChange} />
      </FlowInspectorField>
      <FlowInspectorField label={t('flows.injectDelayMs')} hint={t('flows.injectDelayMsHint')}>
        <Input
          className="h-7 text-[11px]"
          value={String(config.delayMs ?? 0)}
          onChange={(e) => onChange({ ...config, delayMs: e.target.value })}
        />
      </FlowInspectorField>
    </div>
  )
}

/** Interval — period, count (0 = until stop), optional immediate first tick. */
export function IntervalBlockEditor({ config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()

  return (
    <div className="space-y-2">
      <FlowInspectorField label={t('flows.intervalMs')}>
        <Input
          className="h-7 text-[11px]"
          value={String(config.ms ?? 1000)}
          onChange={(e) => onChange({ ...config, ms: e.target.value })}
        />
      </FlowInspectorField>
      <FlowInspectorField label={t('flows.intervalCount')} hint={t('flows.intervalCountHint')}>
        <Input
          className="h-7 text-[11px]"
          value={String(config.count ?? 0)}
          onChange={(e) => onChange({ ...config, count: e.target.value })}
        />
      </FlowInspectorField>
      <FlowInspectorField label={t('flows.intervalImmediate')}>
        <div className="flex h-7 items-center gap-2">
          <Switch
            checked={config.immediate === true}
            onCheckedChange={(checked) => onChange({ ...config, immediate: checked })}
            aria-label={t('flows.intervalImmediate')}
          />
          <span className="text-[11px] text-muted-foreground leading-snug">
            {t('flows.intervalImmediateHint')}
          </span>
        </div>
      </FlowInspectorField>
    </div>
  )
}

/** Timestamp — epoch ms, unix seconds, or ISO-8601. */
export function TimestampBlockEditor({ config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()
  const format = String(config.format ?? 'epoch')

  return (
    <FlowInspectorField label={t('flows.timestampFormat')}>
      <Select value={format} onValueChange={(v) => onChange({ ...config, format: v })}>
        <SelectTrigger className="h-7 w-full text-[11px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TIMESTAMP_FORMATS.map((fmt) => (
            <SelectItem key={fmt} value={fmt}>
              {t(`flows.timestampFormats.${fmt}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FlowInspectorField>
  )
}
