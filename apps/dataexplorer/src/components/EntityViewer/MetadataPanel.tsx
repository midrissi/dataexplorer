import { ClickToCopy } from '@4d/ui'
import { ChevronDown, ChevronRight, Copy, Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getIntlLocale, useTranslation } from '~/i18n'
import {
  formatMetadataValue,
  getMetadataIcon,
  prettyMetadataLabel,
} from '~/lib/entity-viewer/metadata'

export function MetadataPanel({
  entries,
  expandAll,
}: {
  entries: [string, unknown][]
  expandAll?: boolean
}) {
  const { t, language } = useTranslation()
  const locale = getIntlLocale(language)
  const [isExpanded, setIsExpanded] = useState(expandAll ?? false)

  useEffect(() => {
    if (expandAll !== undefined) {
      setIsExpanded(expandAll)
    }
  }, [expandAll])

  if (entries.length === 0) return null

  return (
    <div className="bg-muted/30 mb-3 overflow-hidden rounded-lg border border-dashed">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        className="hover:bg-muted/50 flex w-full items-center gap-2 px-3 py-2 text-left transition-colors"
        aria-expanded={isExpanded}
      >
        {isExpanded ? (
          <ChevronDown className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
        ) : (
          <ChevronRight className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
        )}
        <Lock className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
        <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          {t('entity.systemMetadata')}
        </span>
        <span className="bg-background text-muted-foreground rounded-full border px-1.5 py-0.5 font-mono text-[10px]">
          {entries.length}
        </span>
      </button>

      {isExpanded && (
        <div className="grid grid-cols-1 gap-1.5 px-3 pt-1 pb-3 sm:grid-cols-2">
          {entries.map(([key, value]) => {
            const Icon = getMetadataIcon(key)
            const display = formatMetadataValue(value, locale)
            return (
              <div
                key={key}
                className="group bg-background/60 flex items-center gap-2 rounded-md border px-2.5 py-1.5"
              >
                <Icon className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-muted-foreground truncate font-mono text-[10px] uppercase">
                    {prettyMetadataLabel(key)}
                  </span>
                  <span className="text-foreground truncate text-xs font-medium" title={display}>
                    {display}
                  </span>
                </div>
                <ClickToCopy
                  value={typeof value === 'string' ? value : JSON.stringify(value)}
                  tooltipLabel={t('common.clickToCopy')}
                  tooltipCopiedLabel={t('common.copied')}
                  className="hover:bg-muted shrink-0 rounded p-1 opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <Copy className="text-muted-foreground h-3 w-3" />
                </ClickToCopy>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
