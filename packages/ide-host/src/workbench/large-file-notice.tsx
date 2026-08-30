import { Button } from '@4d/ui'
import { Binary, FileWarning } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'

export function LargeFileNotice({
  sizeLabel,
  limitLabel,
  onOpenAsBinary,
}: {
  sizeLabel: string
  limitLabel: string
  onOpenAsBinary?: () => void
}) {
  const { t } = useIdeTranslation()

  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <FileWarning className="size-8 text-muted-foreground" aria-hidden />
      <div className="max-w-md space-y-1.5">
        <p className="font-medium text-foreground text-sm">{t('editor.largeTitle')}</p>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {t('editor.largeBody', { size: sizeLabel, limit: limitLabel })}
        </p>
      </div>
      {onOpenAsBinary ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="default"
            size="sm"
            className="gap-1.5"
            onClick={onOpenAsBinary}
          >
            <Binary className="size-3.5" aria-hidden />
            {t('editor.binaryOpenHex')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
