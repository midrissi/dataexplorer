import { AssistantBootstrap, AssistantProvider, useAssistant } from '@4djs/assistant'
import { useEffect, useMemo, useRef } from 'react'
import { createFlowsAssistantConfig } from '~/assistant/flow-tools'
import { AssistantChatPanel } from '~/assistant/ui/AssistantChatPanel'
import { useCloudLlmOffline } from '~/hooks/useCloudLlmOffline'
import { useTranslation } from '~/i18n'
import { getCurrentBaseId } from '~/lib/storage'
import { useFlowsStore } from '~/store/flows'
import { useTabsStore } from '~/store/tabs'

function FlowsAiChatClearBridge() {
  const clearSeq = useFlowsStore((s) => s.aiChatClearSeq)
  const clearChatHistory = useAssistant((s) => s.clearChatHistory)
  const seenSeqRef = useRef(clearSeq)

  useEffect(() => {
    if (clearSeq === seenSeqRef.current) return
    seenSeqRef.current = clearSeq
    if (clearSeq > 0) clearChatHistory()
  }, [clearSeq, clearChatHistory])

  return null
}

export function FlowsAiChat() {
  const { t, language } = useTranslation()
  const baseId = getCurrentBaseId() ?? 'default'
  const cloudOffline = useCloudLlmOffline()
  const openSettingsTab = useTabsStore((state) => state.openSettingsTab)
  const config = useMemo(
    () => createFlowsAssistantConfig(language, t, baseId),
    [language, t, baseId]
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {cloudOffline ? (
        <p className="shrink-0 border-amber-500/30 border-b bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
          {t('flows.aiOffline')}
        </p>
      ) : null}
      <div className="min-h-0 flex-1 overflow-hidden">
        <AssistantProvider key={baseId} config={config}>
          <AssistantBootstrap>
            <FlowsAiChatClearBridge />
            <AssistantChatPanel
              title={t('flows.aiTitle')}
              subtitle={t('flows.aiSubtitle')}
              emptyTitle={t('flows.aiEmptyTitle')}
              emptyDescription={t('flows.aiEmptyDescription')}
              dynamicSuggestedPrompts={false}
              showUsage={false}
              suggestedPrompts={[
                {
                  id: 'timing',
                  label: t('flows.aiPromptTimingLabel'),
                  hint: t('flows.aiPromptTimingHint'),
                  prompt: t('flows.aiPromptTimingPrompt'),
                },
                {
                  id: 'csv',
                  label: t('flows.aiPromptCsvLabel'),
                  hint: t('flows.aiPromptCsvHint'),
                  prompt: t('flows.aiPromptCsvPrompt'),
                },
                {
                  id: 'optimize',
                  label: t('flows.aiPromptOptimizeLabel'),
                  hint: t('flows.aiPromptOptimizeHint'),
                  prompt: t('flows.aiPromptOptimizePrompt'),
                },
                {
                  id: 'refactor',
                  label: t('flows.aiPromptRefactorLabel'),
                  hint: t('flows.aiPromptRefactorHint'),
                  prompt: t('flows.aiPromptRefactorPrompt'),
                },
              ]}
              onOpenLlmSettings={() => openSettingsTab({ section: 'ai' })}
            />
          </AssistantBootstrap>
        </AssistantProvider>
      </div>
    </div>
  )
}
