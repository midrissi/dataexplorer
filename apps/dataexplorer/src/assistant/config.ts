import type { AssistantConfig, AssistantMessage } from '@4djs/assistant'
import { getAssistantLabelOverrides } from '~/i18n/assistant-ui'
import type { Locale } from '~/i18n/labels'
import { createDataExplorerLlmSettingsWithMetadata } from '~/lib/assistant-llm-metadata'
import { createDataExplorerMentionsConfig } from './mentions'
import { fetchDataExplorerSuggestedPrompts } from './suggested-prompts'
import { dataExplorerToolRegistry } from './tool-registry'

type TFunction = (key: string, params?: Record<string, string | number>) => string

const CHAT_HISTORY_STORAGE_KEY = 'dataexplorer-chat-history'

function createWelcomeMessage(
  t: TFunction,
  llmEnabled: boolean,
  model: string | null
): AssistantMessage {
  const content = llmEnabled
    ? t('assistant.welcomeConnected', { model: model ?? 'LLM' })
    : t('assistant.welcomeDisconnected')

  return {
    id: 'welcome',
    role: 'assistant',
    content,
    timestamp: Date.now(),
  }
}

export function createDataExplorerAssistantConfig(locale: Locale, t: TFunction): AssistantConfig {
  const labelOverrides = getAssistantLabelOverrides(locale)

  return {
    llm: createDataExplorerLlmSettingsWithMetadata,
    storageKeys: {
      history: CHAT_HISTORY_STORAGE_KEY,
      llmSettings: 'dataexplorer-llm-settings',
    },
    welcomeMessage: ({ llmEnabled, model }) => createWelcomeMessage(t, llmEnabled, model),
    toolRegistry: dataExplorerToolRegistry,
    mentions: createDataExplorerMentionsConfig(),
    fetchSuggestedPrompts: async ({ model, tools }) =>
      fetchDataExplorerSuggestedPrompts({ model, tools }),
    labels: {
      ...labelOverrides,
      'header.title': t('assistant.headerTitle'),
    },
  }
}
