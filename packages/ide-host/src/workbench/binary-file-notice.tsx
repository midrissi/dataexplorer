import { Button } from '@4d/ui'
import { Binary, FileCode2, FileWarning } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'

export function BinaryFileNotice({
  message,
  onOpenAnyway,
  onOpenAsText,
  onOpenAsBinary,
}: {
  message?: string
  /** @deprecated Prefer `onOpenAsText`. */
  onOpenAnyway?: () => void
  onOpenAsText?: () => void
  onOpenAsBinary?: () => void
}) {
  const { t } = useIdeTranslation()
  const openText = onOpenAsText ?? onOpenAnyway
  const body = message ?? t('editor.binaryBody')

  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <FileWarning className="size-8 text-muted-foreground" aria-hidden />
      <div className="max-w-md space-y-1.5">
        <p className="font-medium text-foreground text-sm">{t('editor.binaryTitle')}</p>
        <p className="text-muted-foreground text-sm leading-relaxed">{body}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {onOpenAsBinary ? (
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
        ) : null}
        {openText ? (
          <Button
            type="button"
            variant={onOpenAsBinary ? 'outline' : 'default'}
            size="sm"
            className="gap-1.5"
            onClick={openText}
          >
            <FileCode2 className="size-3.5" aria-hidden />
            {t('editor.binaryOpenText')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
