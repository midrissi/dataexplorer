import { AssistantRoot } from '@4djs/assistant'
import { useMemo } from 'react'
import { createFlowsAssistantConfig } from '~/assistant/flow-tools'
import { useCloudLlmOffline } from '~/hooks/useCloudLlmOffline'
import { useTranslation } from '~/i18n'
import { getCurrentBaseId } from '~/lib/storage'

export function FlowsAiChat() {
  const { t, language } = useTranslation()
  const baseId = getCurrentBaseId() ?? 'default'
  const cloudOffline = useCloudLlmOffline()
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
      <div className="min-h-0 flex-1 overflow-hidden [&_.dataexplorer-assistant]:h-full">
        <AssistantRoot key={baseId} config={config} />
      </div>
    </div>
  )
}
