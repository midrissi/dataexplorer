import { Button, cn } from '@4d/ui'
import { FileX2 } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'

/** Banner shown when the active buffer’s file is missing on disk. */
export function EditorDeletedBanner({
  onSave,
  className,
}: {
  onSave: () => void | Promise<void>
  className?: string
}) {
  const { t } = useIdeTranslation()

  return (
    <div
      className={cn(
        'flex shrink-0 flex-wrap items-center gap-3 border-destructive/30 border-b bg-destructive/5 px-4 py-2 text-sm',
        className
      )}
      role="status"
    >
      <FileX2 className="size-4 shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-destructive text-sm">{t('editor.deletedTitle')}</p>
        <p className="text-muted-foreground text-xs leading-relaxed">{t('editor.deletedBody')}</p>
      </div>
      <Button type="button" size="sm" className="h-7 shrink-0" onClick={() => void onSave()}>
        {t('editor.deletedSave')}
      </Button>
    </div>
  )
}
