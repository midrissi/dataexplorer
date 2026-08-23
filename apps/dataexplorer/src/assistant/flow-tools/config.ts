import type { AssistantConfig, AssistantMessage } from '@4djs/assistant'
import { getAssistantLabelOverrides } from '~/i18n/assistant-ui'
import type { Locale } from '~/i18n/labels'
import { getMergedAssistantLlmSettings } from '~/lib/assistant-llm-configured'
import { flowsAssistantToolRegistry } from './registry'
import flowsSystemPrompt from './system-prompt.md?raw'

type TFunction = (key: string, params?: Record<string, string | number>) => string

function createWelcomeMessage(
  t: TFunction,
  llmEnabled: boolean,
  model: string | null
): AssistantMessage {
  const content = llmEnabled
    ? t('flows.aiWelcomeConnected', { model: model ?? 'LLM' })
    : t('flows.aiWelcomeDisconnected')

  return {
    id: 'welcome',
    role: 'assistant',
    content,
    timestamp: Date.now(),
  }
}

export function createFlowsAssistantConfig(
  locale: Locale,
  t: TFunction,
  baseId: string
): AssistantConfig {
  const labelOverrides = getAssistantLabelOverrides(locale)

  return {
    llm: () => {
      const merged = getMergedAssistantLlmSettings()
      return { ...merged, systemPrompt: flowsSystemPrompt.trim() }
    },
    storageKeys: {
      history: `dataexplorer-flows-ai-history:${baseId}`,
      llmSettings: 'dataexplorer-llm-settings',
    },
    welcomeMessage: ({ llmEnabled, model }) => createWelcomeMessage(t, llmEnabled, model),
    toolRegistry: flowsAssistantToolRegistry,
    labels: {
      ...labelOverrides,
      'header.title': t('flows.aiTitle'),
    },
  }
}
