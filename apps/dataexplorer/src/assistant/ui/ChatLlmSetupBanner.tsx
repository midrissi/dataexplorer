import { Button } from '@4d/ui'
import { Settings2 } from 'lucide-react'
import { useTranslation } from '~/i18n'

export function ChatLlmSetupBanner({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-warning/40 bg-warning/10 px-2.5 py-1.5">
      <p className="min-w-0 text-warning text-xs leading-snug">{t('assistant.chat.llmRequired')}</p>
      <Button
        type="button"
        size="xs"
        variant="outline"
        className="h-7 shrink-0 gap-1"
        onClick={onOpenSettings}
      >
        <Settings2 className="h-3 w-3" aria-hidden />
        {t('assistant.chat.openLlmSettings')}
      </Button>
    </div>
  )
}
