import { cn, Textarea } from '@4d/ui'
import {
  type ClipboardEvent as ReactClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type SyntheticEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  type ContributedSkill,
  findSlashTokenAtOffset,
  isLocalSlashCommand,
} from './chat-composer-commands'
import { findMentionTokenAtOffset, MENTION_TOKEN_RE, SLASH_TOKEN_RE } from './chat-types'
import { getTextareaCaretIndexFromPoint } from './textarea-caret-from-point'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Highlight marks must not change text metrics (no padding, ring, underline, font-weight). */
const MENTION_MARK_CLASS =
  'cursor-pointer rounded-[3px] bg-primary/30 text-foreground box-decoration-clone'
const SLASH_SKILL_MARK_CLASS =
  'cursor-pointer rounded-[3px] bg-violet-500/35 text-violet-950 box-decoration-clone dark:text-violet-100'
const SLASH_LOCAL_MARK_CLASS =
  'rounded-[3px] bg-amber-500/35 text-amber-950 box-decoration-clone dark:text-amber-100'
const SLASH_OTHER_MARK_CLASS = 'rounded-[3px] bg-muted text-foreground box-decoration-clone'

function slashMarkClass(name: string, skillNames: ReadonlySet<string>): string {
  if (skillNames.has(name)) return SLASH_SKILL_MARK_CLASS
  if (isLocalSlashCommand(name)) return SLASH_LOCAL_MARK_CLASS
  return SLASH_OTHER_MARK_CLASS
}

function buildHighlightHtml(value: string, skillNames: ReadonlySet<string>): string {
  const escaped = escapeHtml(value)
  return escaped
    .replace(MENTION_TOKEN_RE, (match) => {
      return `<mark class="${MENTION_MARK_CLASS}">${match}</mark>`
    })
    .replace(SLASH_TOKEN_RE, (match) => {
      const prefix = match.startsWith('\n') ? '\n' : ''
      const token = match.startsWith('\n') ? match.slice(1) : match
      const name = token.slice(1)
      return `${prefix}<mark class="${slashMarkClass(name, skillNames)}">${token}</mark>`
    })
    .replace(/\n$/g, '\n\n')
}

/** Shared chrome so the highlight backdrop stays pixel-aligned with the textarea. */
const FIELD_CHROME =
  'min-h-[3.5rem] rounded-sm border px-2.5 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words'

export function ChatComposerInput({
  value,
  placeholder,
  focusNonce,
  skills,
  files,
  openSkillHint,
  openFileHint,
  onChange,
  onSelect,
  onKeyDown,
  onPaste,
  onOpenSkill,
  onOpenFile,
}: {
  value: string
  placeholder: string
  skills: ContributedSkill[]
  files: Array<{ path: string; name: string }>
  openSkillHint?: string
  openFileHint?: string
  /** When this changes (and is > 0), focus the textarea. */
  focusNonce?: number
  onChange: (value: string, caret: number) => void
  onSelect: (caret: number) => void
  onKeyDown: (event: ReactKeyboardEvent<HTMLTextAreaElement>) => void
  onPaste?: (event: ReactClipboardEvent<HTMLTextAreaElement>) => void
  onOpenSkill?: (skillName: string) => void
  onOpenFile?: (path: string) => void
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const highlightRef = useRef<HTMLDivElement>(null)
  const [tokenHover, setTokenHover] = useState(false)
  const skillNames = useMemo(() => new Set(skills.map((skill) => skill.name)), [skills])

  useLayoutEffect(() => {
    const highlight = highlightRef.current
    const textarea = textareaRef.current
    if (!highlight || !textarea) return
    highlight.innerHTML = buildHighlightHtml(value, skillNames)
    highlight.scrollTop = textarea.scrollTop
    highlight.scrollLeft = textarea.scrollLeft
  }, [skillNames, value])

  useLayoutEffect(() => {
    if (!focusNonce) return
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.focus()
    const end = textarea.value.length
    textarea.setSelectionRange(end, end)
  }, [focusNonce])

  const syncScroll = () => {
    const highlight = highlightRef.current
    const textarea = textareaRef.current
    if (!highlight || !textarea) return
    highlight.scrollTop = textarea.scrollTop
    highlight.scrollLeft = textarea.scrollLeft
  }

  const readCaret = (event: SyntheticEvent<HTMLTextAreaElement>) =>
    event.currentTarget.selectionStart ?? event.currentTarget.value.length

  const tryOpenSkillAtClick = (event: ReactMouseEvent<HTMLTextAreaElement>) => {
    if (!onOpenSkill) return
    const index = getTextareaCaretIndexFromPoint(event.currentTarget, event.clientX, event.clientY)
    const offset = index >= 0 ? index : (event.currentTarget.selectionStart ?? 0)
    const token = findSlashTokenAtOffset(value, offset, skills)
    if (token?.kind !== 'skill') return
    onOpenSkill(token.name)
  }

  const tryOpenMentionAtClick = (event: ReactMouseEvent<HTMLTextAreaElement>) => {
    if (!onOpenFile) return
    const index = getTextareaCaretIndexFromPoint(event.currentTarget, event.clientX, event.clientY)
    const offset = index >= 0 ? index : (event.currentTarget.selectionStart ?? 0)
    const mention = findMentionTokenAtOffset(value, offset, files)
    if (!mention) return
    onOpenFile(mention.path)
  }

  const syncTokenHoverCursor = (event: ReactMouseEvent<HTMLTextAreaElement>) => {
    const index = getTextareaCaretIndexFromPoint(event.currentTarget, event.clientX, event.clientY)
    if (index < 0) {
      setTokenHover(false)
      return
    }
    const slash = findSlashTokenAtOffset(value, index, skills)
    const mention = findMentionTokenAtOffset(value, index, files)
    const next = Boolean(
      (onOpenSkill && slash?.kind === 'skill') || (onOpenFile && mention !== null)
    )
    setTokenHover((prev) => (prev === next ? prev : next))
  }

  return (
    <div className="relative">
      <div
        ref={highlightRef}
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-0 z-0 overflow-hidden font-normal',
          FIELD_CHROME,
          'text-foreground border-transparent'
        )}
      />
      <Textarea
        ref={textareaRef}
        value={value}
        placeholder={placeholder}
        title={openSkillHint ?? openFileHint}
        className={cn(
          'relative z-10 resize-none bg-transparent font-normal',
          tokenHover ? 'cursor-pointer' : 'cursor-text',
          FIELD_CHROME,
          // Invisible ink — backdrop paints glyphs; keep caret + selection visible.
          'caret-foreground selection:bg-primary/25 text-transparent',
          '[-webkit-text-fill-color:transparent] placeholder:[-webkit-text-fill-color:unset]'
        )}
        onChange={(event) => {
          const target = event.target
          onChange(target.value, target.selectionStart ?? target.value.length)
        }}
        onSelect={(event) => onSelect(readCaret(event))}
        onClick={(event) => {
          tryOpenSkillAtClick(event)
          tryOpenMentionAtClick(event)
          onSelect(readCaret(event))
        }}
        onMouseMove={syncTokenHoverCursor}
        onMouseLeave={() => setTokenHover(false)}
        onKeyUp={(event) => onSelect(readCaret(event))}
        onScroll={syncScroll}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
      />
    </div>
  )
}
