import { Button, cn, Textarea } from '@4d/ui'
import type { AssistantMentionItem, ChatCommandSuggestion } from '@4djs/assistant/core'
import { Send, Square } from 'lucide-react'
import type { KeyboardEvent, RefObject } from 'react'
import { useTranslation } from '~/i18n'
import { ComposerCommandMenu } from './ComposerCommandMenu'
import { ComposerMentionMenu } from './ComposerMentionMenu'

export function ChatComposer({
  input,
  onInputChange,
  onCaretChange,
  onKeyDown,
  onSubmit,
  onStop,
  streaming,
  disabled,
  placeholder,
  textareaRef,
  commandMenuOpen,
  commands,
  selectedCommandIndex,
  onSelectCommand,
  mentionMenuOpen,
  mentions,
  selectedMentionIndex,
  onSelectMention,
}: {
  input: string
  onInputChange: (value: string, caret?: number) => void
  onCaretChange: (caret: number) => void
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void
  onSubmit: () => void
  onStop: () => void
  streaming: boolean
  disabled: boolean
  placeholder: string
  textareaRef: RefObject<HTMLTextAreaElement | null>
  commandMenuOpen: boolean
  commands: ChatCommandSuggestion[]
  selectedCommandIndex: number
  onSelectCommand: (command: ChatCommandSuggestion) => void
  mentionMenuOpen: boolean
  mentions: AssistantMentionItem[]
  selectedMentionIndex: number
  onSelectMention: (item: AssistantMentionItem) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="relative">
      {commandMenuOpen ? (
        <ComposerCommandMenu
          commands={commands}
          selectedIndex={selectedCommandIndex}
          onSelect={onSelectCommand}
        />
      ) : null}
      {mentionMenuOpen ? (
        <ComposerMentionMenu
          items={mentions}
          selectedIndex={selectedMentionIndex}
          onSelect={onSelectMention}
        />
      ) : null}
      <div
        className={cn(
          'border-border bg-muted/30 rounded-md border transition-colors',
          'focus-within:border-ring/50 focus-within:bg-background',
          disabled && !streaming && 'opacity-70'
        )}
      >
        <Textarea
          ref={textareaRef}
          className="assistant-composer__textarea min-h-18 resize-none border-0 bg-transparent pr-10 text-sm leading-relaxed shadow-none focus-visible:ring-0"
          value={input}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={t('assistant.chat.messageAria')}
          onChange={(event) =>
            onInputChange(
              event.target.value,
              event.target.selectionStart ?? event.target.value.length
            )
          }
          onSelect={(event) => onCaretChange(event.currentTarget.selectionStart)}
          onKeyDown={onKeyDown}
        />
        <div className="absolute right-1.5 bottom-1.5">
          {streaming ? (
            <Button
              type="button"
              size="iconXs"
              variant="ghost"
              onClick={onStop}
              aria-label={t('assistant.chat.stop')}
            >
              <Square className="h-3 w-3 fill-current" aria-hidden />
            </Button>
          ) : (
            <Button
              type="button"
              size="iconXs"
              variant="ghost"
              disabled={disabled || !input.trim()}
              onClick={onSubmit}
              aria-label={t('assistant.chat.send')}
            >
              <Send className="h-3 w-3" aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
