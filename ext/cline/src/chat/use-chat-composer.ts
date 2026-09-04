import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  type ContributedSkill,
  isLocalSlashCommand,
  type LocalSlashCommand,
  listSlashCommandSuggestions,
  parseModeFromSlashArgs,
  parseSlashInvocation,
  removeSlashToken,
  type SlashCommandSuggestion,
} from './chat-composer-commands'
import { chatSessionStore } from './chat-session-store'
import {
  type ComposerAttachment,
  extractMentionPaths,
  filterFileSuggestions,
  shortMentionLabel,
} from './chat-types'

export function useChatComposer({
  files,
  focusNonce,
  skills,
  onSend,
  onLocalCommand,
}: {
  files: Array<{ path: string; name: string }>
  focusNonce?: number
  skills: ContributedSkill[]
  onSend: (prompt: string, attachments: ComposerAttachment[]) => void
  onLocalCommand: (command: LocalSlashCommand, args?: string) => void
}) {
  const [input, setInputState] = useState(() => chatSessionStore.getComposerInput())
  const [attachments, setAttachmentsState] = useState<ComposerAttachment[]>(() =>
    chatSessionStore.getComposerAttachments()
  )
  const [mentionOpen, setMentionOpen] = useState(false)
  const [mentionQuery, setMentionQuery] = useState('')
  const [mentionIndex, setMentionIndex] = useState(0)
  const [slashOpen, setSlashOpen] = useState(false)
  const [slashQuery, setSlashQuery] = useState('')
  const [slashIndex, setSlashIndex] = useState(0)
  const [caret, setCaret] = useState(0)

  useEffect(() => {
    if (!focusNonce) return
    setInputState(chatSessionStore.getComposerInput())
    setAttachmentsState(chatSessionStore.getComposerAttachments())
    setMentionOpen(false)
    setMentionQuery('')
    setMentionIndex(0)
    setSlashOpen(false)
    setSlashQuery('')
    setSlashIndex(0)
    setCaret(chatSessionStore.getComposerInput().length)
  }, [focusNonce])

  const setInput = useCallback((value: string | ((prev: string) => string)) => {
    setInputState((prev) => {
      const next = typeof value === 'function' ? value(prev) : value
      chatSessionStore.setComposerInput(next)
      return next
    })
  }, [])

  const setAttachments = useCallback(
    (value: ComposerAttachment[] | ((prev: ComposerAttachment[]) => ComposerAttachment[])) => {
      setAttachmentsState((prev) => {
        const next = typeof value === 'function' ? value(prev) : value
        chatSessionStore.setComposerAttachments(next)
        return next
      })
    },
    []
  )

  const mentionSuggestions = useMemo(
    () => filterFileSuggestions(files, mentionQuery),
    [files, mentionQuery]
  )

  const slashSuggestions = useMemo(
    () => listSlashCommandSuggestions(skills, slashQuery),
    [skills, slashQuery]
  )

  const syncMentionFromValue = useCallback((value: string, nextCaret: number) => {
    const before = value.slice(0, nextCaret)
    const at = before.lastIndexOf('@')
    if (at < 0 || (at > 0 && !/\s/.test(before[at - 1] ?? ' '))) {
      setMentionOpen(false)
      setMentionQuery('')
      return
    }
    const query = before.slice(at + 1)
    if (/\s/.test(query)) {
      setMentionOpen(false)
      setMentionQuery('')
      return
    }
    setMentionOpen(true)
    setMentionQuery(query)
    setMentionIndex(0)
  }, [])

  const syncSlashFromValue = useCallback((value: string, nextCaret: number) => {
    const before = value.slice(0, nextCaret)
    const lineStart = before.lastIndexOf('\n') + 1
    const line = before.slice(lineStart)
    const match = line.match(/^\/([\w-]*)$/)
    if (!match) {
      setSlashOpen(false)
      setSlashQuery('')
      return
    }
    setSlashOpen(true)
    setSlashQuery(match[1] ?? '')
    setSlashIndex(0)
  }, [])

  const handleInputChange = useCallback(
    (value: string, nextCaret: number) => {
      setInput(value)
      setCaret(nextCaret)
      syncSlashFromValue(value, nextCaret)
      const before = value.slice(0, nextCaret)
      const lineStart = before.lastIndexOf('\n') + 1
      const line = before.slice(lineStart)
      if (!/^\/[\w-]*$/.test(line)) {
        syncMentionFromValue(value, nextCaret)
      } else {
        setMentionOpen(false)
        setMentionQuery('')
      }
    },
    [setInput, syncMentionFromValue, syncSlashFromValue]
  )

  const addAttachment = useCallback(
    (item: ComposerAttachment) => {
      setAttachments((prev) =>
        prev.some((entry) => entry.path === item.path) ? prev : [...prev, item]
      )
    },
    [setAttachments]
  )

  const removeAttachment = useCallback(
    (path: string) => {
      setAttachments((prev) => prev.filter((item) => item.path !== path))
    },
    [setAttachments]
  )

  const insertMention = useCallback(
    (item: { path: string; name: string }) => {
      const before = input.slice(0, caret)
      const after = input.slice(caret)
      const at = before.lastIndexOf('@')
      const label = shortMentionLabel(item.path, files)
      const next = `${before.slice(0, Math.max(at, 0))}@${label} ${after}`
      setInput(next)
      setCaret(Math.max(at, 0) + label.length + 2)
      setMentionOpen(false)
      setMentionQuery('')
      addAttachment({ path: item.path })
    },
    [addAttachment, caret, files, input, setInput]
  )

  const clearComposerDraft = useCallback(() => {
    setInput('')
    setAttachments([])
    setCaret(0)
    setMentionOpen(false)
    setSlashOpen(false)
    setMentionQuery('')
    setSlashQuery('')
    chatSessionStore.clearComposer()
  }, [setAttachments, setInput])

  const insertSlashCommand = useCallback(
    (command: SlashCommandSuggestion) => {
      if (command.kind === 'local' && command.name === 'clear') {
        clearComposerDraft()
        onLocalCommand('clear')
        return
      }
      if (command.kind === 'local' && command.name !== 'mode') {
        const cleared = removeSlashToken(input, caret)
        setInput(cleared.value)
        setCaret(cleared.caret)
        setSlashOpen(false)
        setSlashQuery('')
        if (isLocalSlashCommand(command.name)) onLocalCommand(command.name)
        return
      }
      const before = input.slice(0, caret)
      const after = input.slice(caret)
      const lineStart = before.lastIndexOf('\n') + 1
      const suffix =
        command.kind === 'local' && command.name === 'mode' ? '/mode ' : `/${command.name} `
      const next = `${before.slice(0, lineStart)}${suffix}${after}`
      const nextCaret = lineStart + suffix.length
      setInput(next)
      setCaret(nextCaret)
      setSlashOpen(false)
      setSlashQuery('')
    },
    [caret, clearComposerDraft, input, onLocalCommand, setInput]
  )

  const tryExecuteLocalSlash = useCallback(
    (prompt: string): boolean => {
      const invocation = parseSlashInvocation(prompt)
      if (!invocation || !isLocalSlashCommand(invocation.name)) return false
      if (invocation.name === 'clear') {
        clearComposerDraft()
        onLocalCommand('clear')
        return true
      }
      if (invocation.name === 'mode') {
        const mode = parseModeFromSlashArgs(invocation.args)
        if (!mode) return false
        onLocalCommand('mode', mode)
        return true
      }
      onLocalCommand(invocation.name)
      return true
    },
    [clearComposerDraft, onLocalCommand]
  )

  const submit = useCallback(() => {
    const prompt = input.trim()
    if (!prompt && attachments.length === 0) return
    if (tryExecuteLocalSlash(prompt)) {
      if (parseSlashInvocation(prompt)?.name !== 'clear') {
        setInput('')
        setAttachments([])
        chatSessionStore.clearComposer()
      }
      setMentionOpen(false)
      setSlashOpen(false)
      return
    }
    onSend(prompt || 'Please review the attached files.', attachments)
    setInput('')
    setAttachments([])
    chatSessionStore.clearComposer()
    setMentionOpen(false)
    setSlashOpen(false)
  }, [attachments, input, onSend, setAttachments, setInput, tryExecuteLocalSlash])

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (slashOpen && slashSuggestions.length > 0) {
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          setSlashIndex((index) => (index + 1) % slashSuggestions.length)
          return true
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault()
          setSlashIndex((index) => (index - 1 + slashSuggestions.length) % slashSuggestions.length)
          return true
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          event.preventDefault()
          const item = slashSuggestions[slashIndex]
          if (item) insertSlashCommand(item)
          return true
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          setSlashOpen(false)
          return true
        }
      }

      if (mentionOpen && mentionSuggestions.length > 0) {
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          setMentionIndex((index) => (index + 1) % mentionSuggestions.length)
          return true
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault()
          setMentionIndex(
            (index) => (index - 1 + mentionSuggestions.length) % mentionSuggestions.length
          )
          return true
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          event.preventDefault()
          const item = mentionSuggestions[mentionIndex]
          if (item) insertMention(item)
          return true
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          setMentionOpen(false)
          return true
        }
      }

      if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault()
        submit()
        return true
      }
      return false
    },
    [
      insertMention,
      insertSlashCommand,
      mentionIndex,
      mentionOpen,
      mentionSuggestions,
      slashIndex,
      slashOpen,
      slashSuggestions,
      submit,
    ]
  )

  return {
    input,
    attachments,
    mentionOpen,
    mentionSuggestions,
    mentionIndex,
    slashOpen,
    slashSuggestions,
    slashIndex,
    mentionPaths: extractMentionPaths(input, files),
    setCaret,
    handleInputChange,
    handleKeyDown,
    insertMention,
    insertSlashCommand,
    addAttachment,
    removeAttachment,
    submit,
  }
}
