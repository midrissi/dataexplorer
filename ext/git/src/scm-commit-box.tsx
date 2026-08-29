import { Button, cn, Textarea } from '@4d/ui'
import { GitCommitHorizontal } from 'lucide-react'
import { useGitT } from './use-git-t'

export function ScmCommitBox({
  message,
  onMessageChange,
  stagedCount,
  busy,
  onCommit,
  onAmend,
}: {
  message: string
  onMessageChange: (value: string) => void
  stagedCount: number
  busy: boolean
  onCommit: () => void
  onAmend: () => void
}) {
  const t = useGitT()
  const canCommit = !busy && message.trim().length > 0 && stagedCount > 0
  const canAmend = !busy && message.trim().length > 0

  return (
    <div className="shrink-0 space-y-2 border-border border-b bg-muted/15 p-2.5">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <GitCommitHorizontal className="size-3.5" aria-hidden />
        <span className="font-medium text-[10px] uppercase tracking-wider">{t('ui.commit')}</span>
        {stagedCount > 0 ? (
          <span className="ml-auto font-mono text-[10px] tabular-nums">
            {t('ui.stagedCount', { count: String(stagedCount) })}
          </span>
        ) : (
          <span className="ml-auto text-[10px]">{t('ui.stageToCommit')}</span>
        )}
      </div>
      <Textarea
        value={message}
        onChange={(event) => onMessageChange(event.target.value)}
        placeholder={t('ui.messagePlaceholder')}
        aria-label={t('ui.messageAria')}
        className={cn(
          'min-h-[4.25rem] resize-none bg-background text-xs shadow-none',
          'focus-visible:ring-1'
        )}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && canCommit) {
            event.preventDefault()
            onCommit()
          }
        }}
      />
      <div className="flex gap-1.5">
        <Button
          type="button"
          size="sm"
          className="h-8 flex-1"
          disabled={!canCommit}
          onClick={onCommit}
        >
          {t('ui.commit')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8"
          disabled={!canAmend}
          title={t('ui.amendTitle')}
          onClick={onAmend}
        >
          {t('ui.amend')}
        </Button>
      </div>
    </div>
  )
}
