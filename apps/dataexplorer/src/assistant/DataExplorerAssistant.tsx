import { AssistantBootstrap, type AssistantConfig, AssistantProvider } from '@4djs/assistant'
import { type ReactNode, useEffect, useMemo } from 'react'
import { useTranslation } from '~/i18n'
import { useDataExplorerStore } from '~/store'
import { useTabsStore } from '~/store/tabs'
import { createDataExplorerAssistantConfig } from './config'
import { AssistantChatPanel } from './ui/AssistantChatPanel'

export function DataExplorerAssistant({
  headerActions,
  headerClassName,
}: {
  headerActions?: ReactNode
  headerClassName?: string
}) {
  const { t, language } = useTranslation()
  const dataclassRevision = useDataExplorerStore((state) =>
    state.dataclasses.map((dc) => dc.name).join('\0')
  )
  const fetchDataclasses = useDataExplorerStore((state) => state.fetchDataclasses)
  const openSettingsTab = useTabsStore((state) => state.openSettingsTab)

  useEffect(() => {
    if (dataclassRevision.length > 0) return
    void fetchDataclasses()
  }, [dataclassRevision, fetchDataclasses])

  const config = useMemo((): AssistantConfig => {
    void dataclassRevision
    return createDataExplorerAssistantConfig(language, t)
  }, [language, t, dataclassRevision])

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <AssistantProvider config={config}>
        <AssistantBootstrap>
          <AssistantChatPanel
            title={t('assistant.headerTitle')}
            subtitle={t('assistant.headerSubtitle')}
            emptyTitle={t('assistant.emptyStateTitle')}
            emptyDescription={t('assistant.emptyStateDescription')}
            headerActions={headerActions}
            headerClassName={headerClassName}
            suggestedPrompts={[
              {
                id: 'catalog',
                label: t('assistant.promptCatalogLabel'),
                hint: t('assistant.promptCatalogHint'),
                prompt: t('assistant.promptCatalogPrompt'),
              },
              {
                id: 'query',
                label: t('assistant.promptQueryLabel'),
                hint: t('assistant.promptQueryHint'),
                prompt: t('assistant.promptQueryPrompt'),
              },
              {
                id: 'explore',
                label: t('assistant.promptExploreLabel'),
                hint: t('assistant.promptExploreHint'),
                prompt: t('assistant.promptExplorePrompt'),
              },
            ]}
            onOpenLlmSettings={() => openSettingsTab({ section: 'ai' })}
          />
        </AssistantBootstrap>
      </AssistantProvider>
    </div>
  )
}
