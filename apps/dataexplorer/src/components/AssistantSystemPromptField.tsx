import { Badge, Button, Label } from '@4d/ui'
import { RotateCcw } from 'lucide-react'
import { TextPreviewPanel } from '~/components/HttpClient/TextPreviewPanel'
import { useTranslation } from '~/i18n'

export function AssistantSystemPromptField({
  value,
  defaultPrompt,
  onChange,
  disabled,
}: {
  value: string
  defaultPrompt: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const { t } = useTranslation()
  const usingDefault = !value.trim() || value.trim() === defaultPrompt.trim()
  const editorValue = usingDefault ? defaultPrompt : value

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Label htmlFor="ai-system-prompt">{t('settings.aiSystemPrompt')}</Label>
          {usingDefault ? (
            <Badge variant="muted" className="h-4 px-1 text-[10px] font-normal">
              {t('settings.aiSystemPromptDefault')}
            </Badge>
          ) : null}
        </div>
        {!usingDefault ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="h-7 text-xs"
            disabled={disabled}
            onClick={() => onChange('')}
          >
            <RotateCcw className="h-3 w-3" aria-hidden />
            {t('settings.aiSystemPromptReset')}
          </Button>
        ) : null}
      </div>
      <p className="text-muted-foreground text-xs leading-snug">
        {t('settings.aiSystemPromptHelp')}
      </p>
      <div id="ai-system-prompt" className="h-[min(32rem,70vh)] min-h-64">
        <TextPreviewPanel
          text={editorValue}
          initialMode="markdown"
          language="markdown"
          path="inmemory://assistant/system-prompt.md"
          modes={['code', 'markdown']}
          className="h-full"
          onChange={
            disabled
              ? undefined
              : (next) => onChange(next.trim() === defaultPrompt.trim() ? '' : next)
          }
        />
      </div>
    </div>
  )
}
