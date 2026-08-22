import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@4d/ui'
import { useAssistant, useAssistantActions } from '@4djs/assistant'
import { useTranslation } from '~/i18n'

export function ChatModelSelect() {
  const { t } = useTranslation()
  const models = useAssistant((s) => s.llmModels)
  const selectedModel = useAssistant((s) => s.selectedModel)
  const llmModel = useAssistant((s) => s.llmModel)
  const llmEnabled = useAssistant((s) => s.llmEnabled)
  const { setSelectedModel } = useAssistantActions()
  const value = selectedModel ?? llmModel ?? ''
  if (!llmEnabled || models.length === 0) return null

  return (
    <Select value={value} onValueChange={setSelectedModel}>
      <SelectTrigger
        className="h-7 w-auto min-w-0 max-w-44 gap-1 border-0 bg-transparent px-1.5 text-muted-foreground text-xs shadow-none hover:bg-accent hover:text-accent-foreground"
        aria-label={t('assistant.chat.model')}
      >
        <SelectValue placeholder={t('assistant.chat.model')} />
      </SelectTrigger>
      <SelectContent>
        {models.map((model) => (
          <SelectItem key={model} value={model} className="text-xs">
            {model}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
