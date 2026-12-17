import { Markdown } from '@4d/ui'
import { shouldOfferCompactSummaryExpand } from '@4djs/assistant/core'
import { useState } from 'react'
import { useTranslation } from '~/i18n'

export function CompactedContextBanner({
  summary,
  timestamp,
}: {
  summary: string
  timestamp: number
}) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const canExpand = shouldOfferCompactSummaryExpand(summary)
  const preview = summary.length > 280 ? `${summary.slice(0, 280)}…` : summary

  return (
    <div className="border-border bg-muted/30 rounded-md border px-2.5 py-2">
      <p className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">
        {t('assistant.chat.compactedContext')} · {new Date(timestamp).toLocaleString()}
      </p>
      <div className="text-sm">
        <Markdown density="chat">{expanded || !canExpand ? summary : preview}</Markdown>
      </div>
      {canExpand ? (
        <button
          type="button"
          className="text-primary mt-1 text-xs hover:underline"
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? t('assistant.chat.showLess') : t('assistant.chat.showMore')}
        </button>
      ) : null}
    </div>
  )
}
