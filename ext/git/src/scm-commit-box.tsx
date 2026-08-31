import { scmCommitMessageRegistry } from '@4d/ide-host'
import { Button, cn, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea } from '@4d/ui'
import { GitCommitHorizontal, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useGitT } from './use-git-t'

export function ScmCommitBox({
  message,
  onMessageChange,
  stagedCount,
  busy,
  onCommit,
  onAmend,
  onGenerate,
  generateError,
  generating,
}: {
  message: string
  onMessageChange: (value: string) => void
  stagedCount: number
  busy: boolean
  onCommit: () => void
  onAmend: () => void
  onGenerate?: (providerId: string) => void
  generateError?: string | null
  generating?: boolean
}) {
  const t = useGitT()
  const [providers, setProviders] = useState(() => scmCommitMessageRegistry.list())
  const [providerId, setProviderId] = useState<string | null>(null)

  useEffect(() => {
    return scmCommitMessageRegistry.subscribe(() => {
      const next = scmCommitMessageRegistry.list()
      setProviders(next)
      setProviderId((current) => {
        if (current && next.some((item) => item.id === current)) return current
        return next[0]?.id ?? null
      })
    }).dispose
  }, [])

  useEffect(() => {
    if (!providerId && providers[0]) setProviderId(providers[0].id)
  }, [providerId, providers])

  const canCommit = !busy && message.trim().length > 0 && stagedCount > 0
  const canAmend = !busy && message.trim().length > 0
  const canGenerate =
    Boolean(onGenerate) && Boolean(providerId) && !busy && !generating && stagedCount > 0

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
      {generateError ? (
        <p className="text-[10px] text-destructive" role="alert">
          {generateError}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {providers.length > 0 && onGenerate ? (
          <>
            {providers.length > 1 ? (
              <Select value={providerId ?? undefined} onValueChange={setProviderId}>
                <SelectTrigger className="h-8 min-w-[7rem] flex-1 text-[11px]">
                  <SelectValue placeholder={t('ui.generate')} />
                </SelectTrigger>
                <SelectContent>
                  {providers.map((provider) => (
                    <SelectItem key={`${provider.extensionId}:${provider.id}`} value={provider.id}>
                      {provider.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 gap-1"
              disabled={!canGenerate}
              title={t('ui.generateTitle')}
              onClick={() => {
                if (providerId) onGenerate(providerId)
              }}
            >
              <Sparkles className="size-3.5" aria-hidden />
              {generating ? t('ui.generating') : t('ui.generate')}
            </Button>
          </>
        ) : null}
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
