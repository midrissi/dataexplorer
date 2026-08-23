import { Button } from '@4d/ui'
import {
  useAssistant,
  useAssistantActions,
  useAssistantContext,
  useComposerCommands,
  useComposerMentions,
  useMentionItems,
  useSuggestedPrompts,
} from '@4djs/assistant'
import {
  type AssistantToolDefinition,
  clearProviderModelCache,
  hasCompactableContent,
  isLlmUnavailableMessage,
  runAssistantChatCommand,
  splitMessagesForCompaction,
} from '@4djs/assistant/core'
import { Eraser, Loader2, Settings2, Sparkles } from 'lucide-react'
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { subscribeAssistantLlmSettingsSaved } from '~/hooks/useAssistantLlmConfigured'
import { useTranslation } from '~/i18n'
import { ChatAssistantMessage } from './ChatAssistantMessage'
import { ChatComposer } from './ChatComposer'
import { ChatEmptyState } from './ChatEmptyState'
import { ChatHeaderIconButton } from './ChatHeaderIconButton'
import { ChatLlmSetupBanner } from './ChatLlmSetupBanner'
import { ChatMessageScroll } from './ChatMessageScroll'
import { ChatModelSelect } from './ChatModelSelect'
import { ChatPanelHeader } from './ChatPanelHeader'
import { ChatSuggestedPromptChips } from './ChatSuggestedPromptChips'
import { ChatUserMessage } from './ChatUserMessage'
import { CompactedContextBanner } from './CompactedContextBanner'
import { ContextUsageButton } from './ContextUsageButton'
import type { AssistantChatPanelProps } from './types'
import { latestCompactSummary, visibleChatMessages } from './visible-chat-messages'

export function AssistantChatPanel({
  title,
  subtitle,
  emptyTitle,
  emptyDescription,
  suggestedPrompts,
  dynamicSuggestedPrompts = true,
  showUsage = true,
  showHeader = true,
  headerClassName,
  headerActions,
  onOpenLlmSettings,
}: AssistantChatPanelProps) {
  const { t } = useTranslation()
  const { config, labels } = useAssistantContext()
  const messages = useAssistant((s) => s.messages)
  const chatLoading = useAssistant((s) => s.chatLoading)
  const contextCompacting = useAssistant((s) => s.contextCompacting)
  const llmEnabled = useAssistant((s) => s.llmEnabled)
  const selectedModel = useAssistant((s) => s.selectedModel)
  const llmUsage = useAssistant((s) => s.llmUsage)
  const { sendChat, stopChat, clearChatHistory, compactChatHistory, retryLastChat, loadLlmStatus } =
    useAssistantActions()

  const [input, setInput] = useState('')
  const [commandError, setCommandError] = useState<string | null>(null)
  const [usageOpen, setUsageOpen] = useState(false)
  const [scrollToBottomKey, setScrollToBottomKey] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const visible = useMemo(() => visibleChatMessages(messages), [messages])
  const compactSummary = useMemo(() => latestCompactSummary(messages), [messages])
  const isStreaming = messages.some((message) => message.streaming)
  const composerStreaming = chatLoading || isStreaming
  const streaming = composerStreaming || contextCompacting
  const lastErrorId = [...visible].reverse().find((message) => message.isError)?.id ?? null
  const showEmpty = visible.length === 0 && !chatLoading && !isStreaming
  const lastVisible = visible[visible.length - 1]
  const scrollDependencyKey = [
    visible.length,
    lastVisible?.id ?? '',
    lastVisible?.content.length ?? 0,
    lastVisible?.streaming ? '1' : '0',
    lastVisible?.activity?.map((step) => `${step.id}:${step.status}`).join(',') ?? '',
  ].join(':')

  const listTools = useMemo(() => {
    if (config.listTools) return config.listTools
    if (config.toolRegistry) {
      const registry = config.toolRegistry
      return () => registry.listTools()
    }
    return async () => [] as AssistantToolDefinition[]
  }, [config.listTools, config.toolRegistry])

  const staticPrompts = useMemo(
    () =>
      suggestedPrompts.map((prompt) => ({
        id: prompt.id,
        label: prompt.label,
        prompt: prompt.prompt,
        description: prompt.hint,
      })),
    [suggestedPrompts]
  )

  const suggestions = useSuggestedPrompts({
    staticPrompts,
    llmEnabled,
    model: selectedModel,
    enabled: true,
    dynamicSuggestedPrompts,
    listTools,
    fetchSuggestedPrompts: config.fetchSuggestedPrompts,
    failedToLoadLabel: t('assistant.chat.suggestionsFailed'),
  })

  const hostPrompts = useMemo(
    () =>
      suggestions.prompts.map((prompt) => ({
        id: prompt.id,
        label: prompt.label,
        hint: prompt.description,
        prompt: prompt.prompt,
      })),
    [suggestions.prompts]
  )

  async function handleSubmit(textOverride?: string) {
    const text = (textOverride ?? input).trim()
    if (!text) return

    const commandResult = await runAssistantChatCommand(text, {
      clearMessages: () => {
        clearChatHistory()
        textareaRef.current?.focus({ preventScroll: true })
      },
      compactMessages: async () => {
        if (!hasCompactableContent(messages)) {
          throw new Error(labels['commands.compact.nothingToCompact'])
        }
        const conversational = messages.filter((message) => message.id !== 'welcome')
        const { older } = splitMessagesForCompaction(conversational)
        if (older.length > 0 && !llmEnabled) {
          throw new Error(labels['commands.compact.llmRequired'])
        }
        await compactChatHistory()
      },
      setError: setCommandError,
      streaming,
      llmEnabled,
      labels,
    })

    if (commandResult.handled) {
      if (commandResult.clearInput) setInput('')
      if (commandResult.error) setCommandError(commandResult.error)
      return
    }

    setCommandError(null)
    setInput('')
    setScrollToBottomKey((key) => key + 1)
    await sendChat(text)
  }

  const commands = useComposerCommands({
    value: input,
    onChange: (value) => {
      setCommandError(null)
      setInput(value)
    },
    surface: 'assistant',
    disabled: streaming,
    labels,
    onExecute: async (commandText) => {
      await handleSubmit(commandText)
    },
  })

  const mentionItems = useMentionItems(config.mentions)
  const mentions = useComposerMentions({
    value: input,
    onChange: (value) => {
      setCommandError(null)
      setInput(value)
    },
    items: mentionItems,
    disabled: streaming,
    suppressed: commands.menuOpen,
    textareaRef,
  })

  const handleComposerInputChange = useCallback(
    (value: string, caret?: number) => {
      mentions.handleInputChange(value, caret)
      commands.handleInputChange(value)
    },
    [commands, mentions]
  )

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (mentions.handleKeyDown(event)) return
    if (commands.handleKeyDown(event)) return
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void handleSubmit()
    }
  }

  useEffect(() => {
    if (!llmEnabled || chatLoading || isStreaming) return
    textareaRef.current?.focus({ preventScroll: true })
  }, [chatLoading, isStreaming, llmEnabled])

  useEffect(() => {
    return subscribeAssistantLlmSettingsSaved(() => {
      clearProviderModelCache()
      void loadLlmStatus()
    })
  }, [loadLlmStatus])

  const hasLlmSetupInChat = visible.some((message) => isLlmUnavailableMessage(message))

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      {showHeader ? (
        <ChatPanelHeader
          title={title}
          subtitle={subtitle}
          compacting={contextCompacting}
          compactingLabel={t('assistant.chat.compacting')}
          className={headerClassName}
          actions={
            <>
              <ChatModelSelect />
              <ChatHeaderIconButton
                label={t('assistant.chat.openLlmSettings')}
                onClick={onOpenLlmSettings}
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden />
              </ChatHeaderIconButton>
              {showUsage ? (
                <ContextUsageButton usage={llmUsage} open={usageOpen} onOpenChange={setUsageOpen} />
              ) : null}
              <ChatHeaderIconButton
                label={t('assistant.chat.clear')}
                disabled={visible.length === 0}
                onClick={() => {
                  clearChatHistory()
                  textareaRef.current?.focus({ preventScroll: true })
                }}
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden />
              </ChatHeaderIconButton>
              {headerActions ? (
                <>
                  <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
                  {headerActions}
                </>
              ) : null}
            </>
          }
        />
      ) : null}

      <ChatMessageScroll dependencyKey={scrollDependencyKey} scrollToBottomKey={scrollToBottomKey}>
        <div className="space-y-3 px-3 py-3">
          {compactSummary ? (
            <CompactedContextBanner
              summary={compactSummary.content}
              timestamp={compactSummary.timestamp}
            />
          ) : null}
          {showEmpty ? (
            <ChatEmptyState
              title={emptyTitle}
              description={emptyDescription}
              prompts={hostPrompts.length > 0 ? hostPrompts : suggestedPrompts}
              loading={suggestions.loading}
              disabled={!llmEnabled}
              onSelect={(prompt) => void handleSubmit(prompt)}
            />
          ) : null}
          {visible.map((message) =>
            message.role === 'user' ? (
              <ChatUserMessage key={message.id} message={message} />
            ) : (
              <ChatAssistantMessage
                key={message.id}
                message={message}
                onSuggestionSelect={(prompt) => void handleSubmit(prompt)}
                onRetry={
                  message.isError && message.id === lastErrorId && llmEnabled
                    ? () => void retryLastChat()
                    : undefined
                }
                retryLoading={chatLoading && message.id === lastErrorId}
              />
            )
          )}
          {contextCompacting ? (
            <p className="flex items-center gap-1.5 text-muted-foreground text-xs">
              <Loader2 className="h-3 w-3 animate-spin" />
              {t('assistant.chat.compacting')}
            </p>
          ) : null}
        </div>
      </ChatMessageScroll>

      <footer className="shrink-0 space-y-2 border-border border-t bg-muted/10 px-3 py-2">
        {!llmEnabled && !hasLlmSetupInChat ? (
          <ChatLlmSetupBanner onOpenSettings={onOpenLlmSettings} />
        ) : null}
        {commandError ? (
          <p className="text-destructive text-xs" role="alert">
            {commandError}
          </p>
        ) : null}
        {dynamicSuggestedPrompts && llmEnabled && !showEmpty ? (
          <div className="space-y-1.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-1 text-xs"
              onClick={() => void suggestions.refresh()}
              disabled={suggestions.loading}
            >
              {suggestions.loading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              {t('assistant.chat.generateSuggestions')}
            </Button>
            {suggestions.error ? (
              <p className="text-destructive text-xs" role="alert">
                {suggestions.error}
              </p>
            ) : null}
            <ChatSuggestedPromptChips
              prompts={hostPrompts}
              disabled={composerStreaming}
              onSelect={(prompt) => void handleSubmit(prompt)}
            />
          </div>
        ) : null}
        <ChatComposer
          input={input}
          onInputChange={handleComposerInputChange}
          onCaretChange={mentions.syncCaret}
          onKeyDown={handleKeyDown}
          onSubmit={() => void handleSubmit()}
          onStop={stopChat}
          streaming={composerStreaming}
          disabled={!llmEnabled || contextCompacting}
          placeholder={
            llmEnabled ? t('assistant.chat.placeholder') : t('assistant.chat.placeholderDisabled')
          }
          textareaRef={textareaRef}
          commandMenuOpen={commands.menuOpen}
          commands={commands.suggestions}
          selectedCommandIndex={commands.selectedIndex}
          onSelectCommand={commands.completeCommand}
          mentionMenuOpen={mentions.menuOpen}
          mentions={mentions.suggestions}
          selectedMentionIndex={mentions.selectedIndex}
          onSelectMention={mentions.completeItem}
        />
      </footer>
    </div>
  )
}
