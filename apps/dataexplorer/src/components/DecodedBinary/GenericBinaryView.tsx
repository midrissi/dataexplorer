import type { JsonObject } from '@4d/base64-decoder'
import { ClickToCopy, cn } from '@4d/ui'
import { Braces } from 'lucide-react'
import { useTranslation } from '~/i18n'

export function GenericBinaryView({
  signature,
  data,
  className,
}: {
  signature: string
  data: JsonObject
  className?: string
}) {
  const { t } = useTranslation()
  const json = JSON.stringify(data, null, 2)

  return (
    <div className={cn('bg-muted/20 overflow-hidden rounded-md border', className)}>
      <div className="bg-muted/30 flex items-center gap-2 border-b px-3 py-2">
        <Braces className="text-muted-foreground h-3.5 w-3.5" />
        <span className="text-xs font-medium">{signature}</span>
        <span className="bg-background text-muted-foreground rounded-full border px-2 py-0.5 font-mono text-[10px]">
          {t('entity.binaryDecodedGeneric')}
        </span>
        <div className="flex-1" />
        <ClickToCopy
          value={json}
          tooltipLabel={t('entity.binaryDecodedCopy')}
          tooltipCopiedLabel={t('common.copied')}
          className="bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs"
        >
          JSON
        </ClickToCopy>
      </div>
      <pre className="text-foreground/90 max-h-72 overflow-auto p-3 font-mono text-[11px] leading-relaxed">
        {json}
      </pre>
    </div>
  )
}
