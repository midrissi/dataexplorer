import { Input, Label, Textarea } from '@4d/ui'
import { useAssistantLlmConfigured } from '~/hooks/useAssistantLlmConfigured'
import { useTranslation } from '~/i18n'
import type { FlowBlockEditorProps } from '~/lib/flows/blocks/types'
import { FlowInspectorField } from '../FlowInspectorSection'

export function AiBlockEditor({ config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()
  const llmConfigured = useAssistantLlmConfigured()

  return (
    <div className="space-y-2">
      {!llmConfigured ? (
        <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
          {t('flows.aiRequiresLlm')}
        </p>
      ) : null}
      <FlowInspectorField label={t('flows.aiSystemPrompt')}>
        <Textarea
          className="min-h-16 text-[11px] leading-snug"
          value={String(config.systemPrompt ?? '')}
          onChange={(e) => onChange({ ...config, systemPrompt: e.target.value })}
          placeholder={t('flows.aiSystemPromptPlaceholder')}
          disabled={!llmConfigured}
        />
      </FlowInspectorField>
      <FlowInspectorField label={t('flows.aiPrompt')}>
        <Textarea
          className="min-h-24 font-mono text-[11px] leading-snug"
          value={String(config.prompt ?? '')}
          onChange={(e) => onChange({ ...config, prompt: e.target.value })}
          placeholder={t('flows.aiPromptPlaceholder')}
          disabled={!llmConfigured}
        />
      </FlowInspectorField>
      <FlowInspectorField label={t('flows.aiModel')}>
        <div className="space-y-1">
          <Input
            className="h-7 text-[11px]"
            value={String(config.model ?? '')}
            onChange={(e) => onChange({ ...config, model: e.target.value })}
            placeholder={t('flows.aiModelPlaceholder')}
            disabled={!llmConfigured}
          />
          <p className="text-[10px] text-muted-foreground leading-snug">{t('flows.aiHint')}</p>
        </div>
      </FlowInspectorField>
      <Label className="sr-only">{t('flows.nodes.ai.label')}</Label>
    </div>
  )
}
