import { ClickToCopy, ScrollArea } from '@4d/ui'
import { Copy } from 'lucide-react'
import { ObjectTree } from '~/components/Console/ObjectTree'
import { useTranslation } from '~/i18n'

function tryParseJson(raw: string): unknown | undefined {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return undefined
  try {
    return JSON.parse(trimmed)
  } catch {
    return undefined
  }
}

export function ChatActivityJsonBlock({
  label,
  value,
  tone = 'default',
}: {
  label: string
  value: unknown
  tone?: 'default' | 'error'
}) {
  const { t } = useTranslation()
  const copyValue =
    typeof value === 'string'
      ? value
      : (() => {
          try {
            return JSON.stringify(value, null, 2)
          } catch {
            return String(value)
          }
        })()

  const parsedObject =
    value !== null && typeof value === 'object'
      ? value
      : typeof value === 'string'
        ? tryParseJson(value)
        : undefined

  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
          {label}
        </p>
        <ClickToCopy
          value={copyValue}
          className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-7 w-7 items-center justify-center rounded-sm"
          tooltipLabel={t('assistant.chat.copy')}
          tooltipCopiedLabel={t('assistant.chat.copied')}
        >
          <Copy className="h-3 w-3" aria-hidden />
        </ClickToCopy>
      </div>
      {tone === 'error' && typeof value === 'string' ? (
        <p className="text-destructive text-xs whitespace-pre-wrap" role="alert">
          {value}
        </p>
      ) : parsedObject !== undefined && typeof parsedObject === 'object' ? (
        <ScrollArea className="bg-muted/20 max-h-40 rounded-md border px-1.5 py-1">
          <div className="w-max min-w-full text-xs">
            <ObjectTree value={parsedObject} />
          </div>
        </ScrollArea>
      ) : (
        <pre className="bg-muted/20 text-foreground max-h-48 overflow-auto rounded-md border px-2 py-1.5 font-mono text-[11px] leading-snug whitespace-pre-wrap">
          {typeof value === 'string' ? value : copyValue}
        </pre>
      )}
    </div>
  )
}
