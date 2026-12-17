import { scmCommitMessageRegistry } from '@4d/ide-host'
import {
  Button,
  cn,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@4d/ui'
import { GitCommitHorizontal, History, Loader2, Sparkles } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useGitT } from './use-git-t'

/** One text line + padding; keep tight so the placeholder sits in a single-line field. */
const TEXTAREA_MIN_PX = 28
const TEXTAREA_MAX_PX = 140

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
  const textareaRef = useRef<HTMLTextAreaElement>(null)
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

  useLayoutEffect(() => {
    const el = textareaRef.current
    if (!el) return
    // Kit Textarea defaults to min-h-[72px]; clear it before measuring or scrollHeight stays tall.
    el.style.minHeight = '0'
    el.style.height = 'auto'
    const next = Math.min(Math.max(el.scrollHeight, TEXTAREA_MIN_PX), TEXTAREA_MAX_PX)
    el.style.height = `${next}px`
    el.style.minHeight = `${TEXTAREA_MIN_PX}px`
  }, [])

  const canCommit = !busy && message.trim().length > 0 && stagedCount > 0
  const canAmend = !busy && message.trim().length > 0
  const canGenerate =
    Boolean(onGenerate) && Boolean(providerId) && !busy && !generating && stagedCount > 0
  const showGenerate = providers.length > 0 && Boolean(onGenerate)

  return (
    <div
      className={cn(
        'border-border bg-muted/20 shrink-0 border-b px-2 py-1.5',
        'duration-fast transition-[box-shadow]',
        canCommit && 'shadow-primary shadow-[inset_2px_0_0_0]'
      )}
    >
      <div className="text-muted-foreground mb-1 flex items-center gap-1.5">
        <GitCommitHorizontal className="size-3 opacity-80" aria-hidden />
        <span className="text-[10px] font-medium tracking-wider uppercase">{t('ui.commit')}</span>
        <span
          className={cn(
            'ml-auto truncate text-[10px]',
            stagedCount > 0 ? 'text-foreground/70 font-mono tabular-nums' : 'opacity-70'
          )}
        >
          {stagedCount > 0
            ? t('ui.stagedCount', { count: String(stagedCount) })
            : t('ui.stageToCommit')}
        </span>
      </div>

      <Textarea
        ref={textareaRef}
        value={message}
        onChange={(event) => onMessageChange(event.target.value)}
        placeholder={t('ui.messagePlaceholder')}
        aria-label={t('ui.messageAria')}
        rows={1}
        className={cn(
          // Override kit Textarea min-h-[72px] so empty state is one line (placeholder looks centered).
          'bg-background/80 min-h-[28px] resize-none overflow-y-auto px-2 py-1 text-xs leading-5 shadow-none',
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
        <p className="text-destructive mt-1 text-[10px]" role="alert">
          {generateError}
        </p>
      ) : null}

      <div className="mt-1.5 flex items-center gap-1">
        {showGenerate ? (
          <>
            {providers.length > 1 ? (
              <Select value={providerId ?? undefined} onValueChange={setProviderId}>
                <SelectTrigger
                  className="h-7 max-w-[7.5rem] min-w-0 flex-1 px-2 text-[10px]"
                  aria-label={t('ui.generate')}
                >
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
              size="icon"
              variant="ghost"
              className="size-7 shrink-0"
              disabled={!canGenerate}
              title={generating ? t('ui.generating') : t('ui.generateTitle')}
              aria-label={generating ? t('ui.generating') : t('ui.generateTitle')}
              aria-busy={generating || undefined}
              onClick={() => {
                if (providerId) onGenerate?.(providerId)
              }}
            >
              {generating ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="size-3.5" aria-hidden />
              )}
            </Button>
          </>
        ) : null}

        <div className="ml-auto flex items-center gap-1">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-7 shrink-0"
            disabled={!canAmend}
            title={t('ui.amendTitle')}
            aria-label={t('ui.amendTitle')}
            onClick={onAmend}
          >
            <History className="size-3.5" aria-hidden />
          </Button>
          <Button
            type="button"
            size="xs"
            className="h-7 gap-1 px-2.5"
            disabled={!canCommit}
            aria-label={t('ui.commit')}
            onClick={onCommit}
          >
            <GitCommitHorizontal className="size-3.5" aria-hidden />
            {t('ui.commit')}
          </Button>
        </div>
      </div>
    </div>
  )
}
