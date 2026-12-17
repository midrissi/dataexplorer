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

/** Config for the timing / timeline log block. */
export function TimingBlockEditor({ config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()

  return (
    <div className="space-y-2">
      <FlowInspectorField label={t('flows.timingTitle')} hint={t('flows.timingTitleHint')}>
        <Input
          className="h-7 text-[11px]"
          value={String(config.title ?? '')}
          onChange={(e) => onChange({ ...config, title: e.target.value })}
          placeholder={t('flows.timingTitlePlaceholder')}
        />
      </FlowInspectorField>
      <FlowInspectorField label={t('flows.logLevel')}>
        <Select
          value={String(config.level ?? 'info')}
          onValueChange={(v) => onChange({ ...config, level: v })}
        >
          <SelectTrigger className="h-7 w-full text-[11px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="debug">{t('flows.logLevelDebug')}</SelectItem>
            <SelectItem value="info">{t('flows.logLevelInfo')}</SelectItem>
            <SelectItem value="warn">{t('flows.logLevelWarn')}</SelectItem>
            <SelectItem value="error">{t('flows.logLevelError')}</SelectItem>
          </SelectContent>
        </Select>
      </FlowInspectorField>
      <FlowInspectorField label={t('flows.timingSort')}>
        <Select
          value={String(config.sort ?? 'order')}
          onValueChange={(v) => onChange({ ...config, sort: v })}
        >
          <SelectTrigger className="h-7 w-full text-[11px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="order">{t('flows.timingSortOrder')}</SelectItem>
            <SelectItem value="duration">{t('flows.timingSortDuration')}</SelectItem>
            <SelectItem value="name">{t('flows.timingSortName')}</SelectItem>
          </SelectContent>
        </Select>
      </FlowInspectorField>
      <FlowInspectorField label={t('flows.timingIncludePending')}>
        <div className="flex h-7 items-center gap-2">
          <Switch
            checked={config.includePending === true}
            onCheckedChange={(checked) => onChange({ ...config, includePending: checked })}
            aria-label={t('flows.timingIncludePending')}
          />
          <span className="text-muted-foreground text-[11px] leading-snug">
            {t('flows.timingIncludePendingHint')}
          </span>
        </div>
      </FlowInspectorField>
    </div>
  )
}
