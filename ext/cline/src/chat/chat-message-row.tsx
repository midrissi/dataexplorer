import { Button, ClickToCopy, cn, Markdown } from '@4d/ui'
import { Copy, Pencil } from 'lucide-react'
import { isLocalSlashCommand } from './chat-composer-commands'
import { ChatMessageAttachments } from './chat-message-attachments'
import {
  type ComposerAttachment,
  MENTION_TOKEN_RE,
  resolveMentionToken,
  SLASH_TOKEN_RE,
} from './chat-types'
import { ModelStepBadge } from './model-step-badge'
import { StepDuration } from './step-duration'

function renderUserText(text: string) {
  const parts: Array<{
    type: 'text' | 'mention' | 'slash'
    value: string
    name?: string
    offset: number
  }> = []
  const combined = new RegExp(`${MENTION_TOKEN_RE.source}|${SLASH_TOKEN_RE.source}`, 'gm')
  let lastIndex = 0
  for (const match of text.matchAll(combined)) {
    const index = match.index ?? 0
    if (index > lastIndex) {
      parts.push({ type: 'text', value: text.slice(lastIndex, index), offset: lastIndex })
    }
    const value = match[0] ?? ''
    if (value.startsWith('@')) {
      parts.push({ type: 'mention', value, offset: index })
    } else {
      const token = value.startsWith('\n') ? value.slice(1) : value
      parts.push({ type: 'slash', value: token, name: token.slice(1), offset: index })
    }
    lastIndex = index + value.length
  }
  if (lastIndex < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIndex), offset: lastIndex })
  }
  if (parts.length === 0) {
    parts.push({ type: 'text', value: text, offset: 0 })
  }
  return parts
}

function slashMarkClass(name: string, skillNames: ReadonlySet<string>): string {
  if (skillNames.has(name)) {
    return cn(
      'cursor-pointer rounded-[3px] bg-violet-500/25 px-0.5 font-medium text-violet-950',
      'underline decoration-violet-600/40 decoration-dotted underline-offset-2 ring-1 ring-violet-500/50',
      'dark:text-violet-100'
    )
  }
  if (isLocalSlashCommand(name)) {
    return cn(
      'rounded-[3px] bg-amber-500/25 px-0.5 font-medium text-amber-950 ring-1 ring-amber-500/50',
      'dark:text-amber-100'
    )
  }
  return 'rounded-[3px] bg-muted/80 px-0.5 text-foreground ring-1 ring-border/70'
}

export function ChatMessageRow({
  role,
  text,
  attachments,
  editLabel,
  copyLabel,
  copiedLabel,
  skillNames,
  files,
  openFileHint,
  previewHint,
  modelId,
  durationMs,
  onEdit,
  onOpenSkill,
  onOpenFile,
  onOpenAttachment,
}: {
  role: 'user' | 'assistant' | 'system'
  text: string
  attachments?: ComposerAttachment[]
  editLabel?: string
  copyLabel: string
  copiedLabel: string
  skillNames?: ReadonlySet<string>
  files?: Array<{ path: string; name: string }>
  openFileHint?: string
  previewHint?: string
  modelId?: string
  durationMs?: number
  onEdit?: () => void
  onOpenSkill?: (skillName: string) => void
  onOpenFile?: (path: string) => void
  onOpenAttachment?: (attachment: ComposerAttachment) => void
}) {
  const skills = skillNames ?? new Set<string>()
  const projectFiles = files ?? []
  const canCopy = text.trim().length > 0

  const handleMentionOpen = (mentionValue: string) => {
    if (!onOpenFile) return
    onOpenFile(resolveMentionToken(mentionValue.slice(1), projectFiles))
  }

  const handleSkillOpen = (skillName: string) => {
    onOpenSkill?.(skillName)
  }

  const mentionMarkClass = cn(
    'bg-primary/25 text-foreground shadow-primary/30 cursor-pointer rounded-[3px] px-0.5 shadow-[0_0_0_0.5px]',
    'hover:underline'
  )

  if (role === 'user') {
    return (
      <div className="group border-primary/25 bg-primary/10 text-foreground relative rounded border px-2 py-1.5 text-[11px] leading-relaxed">
        {canCopy || onEdit ? (
          <div className="bg-primary/10 absolute top-1 right-1 flex items-center gap-0.5 rounded-md opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
            {canCopy ? (
              <ClickToCopy
                value={text}
                className="text-muted-foreground hover:bg-muted/80 hover:text-foreground inline-flex size-6 items-center justify-center rounded-sm"
                tooltipLabel={copyLabel}
                tooltipCopiedLabel={copiedLabel}
                aria-label={copyLabel}
              >
                <Copy className="size-3" aria-hidden />
              </ClickToCopy>
            ) : null}
            {onEdit ? (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="text-muted-foreground hover:text-foreground size-6"
                aria-label={editLabel}
                onClick={onEdit}
              >
                <Pencil className="size-3" aria-hidden />
              </Button>
            ) : null}
          </div>
        ) : null}
        <p className={cn('font-sans whitespace-pre-wrap', (canCopy || onEdit) && 'pr-12')}>
          {renderUserText(text).map((part) =>
            part.type === 'mention' ? (
              onOpenFile ? (
                <button
                  key={`mention-${part.offset}`}
                  type="button"
                  className={cn(
                    mentionMarkClass,
                    'font-inherit inline border-0 bg-transparent p-0'
                  )}
                  title={openFileHint}
                  onClick={() => handleMentionOpen(part.value)}
                >
                  {part.value}
                </button>
              ) : (
                <mark key={`mention-${part.offset}`} className={mentionMarkClass}>
                  {part.value}
                </mark>
              )
            ) : part.type === 'slash' ? (
              part.name && skills.has(part.name) && onOpenSkill ? (
                <button
                  key={`slash-${part.offset}`}
                  type="button"
                  className={cn(
                    slashMarkClass(part.name, skills),
                    'font-inherit inline border-0 bg-transparent p-0'
                  )}
                  onClick={() => handleSkillOpen(part.name ?? '')}
                >
                  {part.value}
                </button>
              ) : (
                <mark
                  key={`slash-${part.offset}`}
                  className={slashMarkClass(part.name ?? '', skills)}
                >
                  {part.value}
                </mark>
              )
            ) : (
              <span key={`text-${part.offset}`}>{part.value}</span>
            )
          )}
        </p>
        {attachments && attachments.length > 0 ? (
          <ChatMessageAttachments
            attachments={attachments}
            openFileHint={openFileHint}
            previewHint={previewHint}
            onOpenAttachment={onOpenAttachment ?? ((item) => onOpenFile?.(item.path))}
          />
        ) : null}
      </div>
    )
  }

  if (role === 'system') {
    return (
      <div className="group border-border/70 bg-muted/15 text-muted-foreground relative rounded border border-dashed px-2 py-1.5 text-[11px] leading-relaxed">
        {canCopy ? (
          <div className="absolute top-1 right-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
            <ClickToCopy
              value={text}
              className="bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground inline-flex size-6 items-center justify-center rounded-sm"
              tooltipLabel={copyLabel}
              tooltipCopiedLabel={copiedLabel}
              aria-label={copyLabel}
            >
              <Copy className="size-3" aria-hidden />
            </ClickToCopy>
          </div>
        ) : null}
        <Markdown
          density="compact"
          className={cn(
            'text-muted-foreground [&_a]:text-primary max-w-none text-[11px] [&_code]:text-[10px] [&_pre]:text-[10px]',
            canCopy && 'pr-7'
          )}
        >
          {text}
        </Markdown>
      </div>
    )
  }

  return (
    <div className="group relative space-y-1 px-2 py-0.5">
      <div className="flex items-center gap-1.5">
        <ModelStepBadge modelId={modelId} />
        <StepDuration durationMs={durationMs} />
        {canCopy ? (
          <ClickToCopy
            value={text}
            className="text-muted-foreground hover:bg-muted hover:text-foreground ml-auto inline-flex size-6 items-center justify-center rounded-sm opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
            tooltipLabel={copyLabel}
            tooltipCopiedLabel={copiedLabel}
            aria-label={copyLabel}
          >
            <Copy className="size-3" aria-hidden />
          </ClickToCopy>
        ) : null}
      </div>
      <Markdown
        density="compact"
        className={cn(
          'text-foreground max-w-none text-[11px] leading-relaxed',
          '[&_a]:text-primary [&_code]:bg-muted/40 [&_code]:rounded-sm [&_code]:px-1 [&_code]:py-px [&_code]:text-[10px]',
          '[&_pre]:border-border/50 [&_pre]:bg-muted/20 [&_pre]:rounded-md [&_pre]:border [&_pre]:text-[10px]',
          '[&_p]:my-1.5 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0',
          '[&_li]:my-0.5 [&_ol]:my-1.5 [&_ul]:my-1.5',
          '[&_blockquote]:border-border/50 [&_blockquote]:bg-transparent [&_dd]:border-transparent [&_dd]:bg-transparent [&_dd]:px-0'
        )}
      >
        {text}
      </Markdown>
    </div>
  )
}
