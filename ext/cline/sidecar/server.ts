/**
 * Cline sidecar for 4D Code.
 * WebSocket JSON protocol (see src/protocol.ts). Prefer @cline/sdk when installed.
 */

import type { Server as HttpServer } from 'node:http'
import { createServer } from 'node:http'
import { type WebSocket, WebSocketServer } from 'ws'
import { loadSystemPromptFromPack, startAiUserInstructionService } from './ai-pack'
import {
  buildCommitMessagePrompt,
  COMMIT_MESSAGE_SYSTEM_PROMPT,
  conventionalCommitFromDiff,
  looksLikeApiErrorText,
  sanitizeCommitMessage,
} from './commit-message'

type AgentMode = 'act' | 'plan' | 'yolo' | 'zen'

type ChatAttachment = { path: string; content?: string; mimeType?: string }

type ChatHistoryTurn = { role: 'user' | 'assistant' | 'tool'; text: string }

type ClientMessage =
  | {
      type: 'hello'
      workspaceRoot: string
      provider: string
      model: string
      apiKey: string
      mode: AgentMode
    }
  | {
      type: 'chat'
      sessionId: string
      prompt: string
      mode: AgentMode
      attachments?: ChatAttachment[]
      history?: ChatHistoryTurn[]
    }
  | { type: 'abort'; sessionId?: string }
  | { type: 'approval'; requestId: string; approved: boolean; acceptedPaths?: string[] }
  | { type: 'choice'; requestId: string; selected: string[] }
  | {
      type: 'commitMessage'
      requestId: string
      stagedDiff: string
      staged: Array<{ path: string; status: string }>
      currentMessage: string
    }
  | {
      type: 'generateTitle'
      requestId: string
      prompt: string
    }
  | { type: 'toolResult'; requestId: string; ok: boolean; result?: unknown; error?: string }

type ServerMessage = Record<string, unknown>

type SdkEvent = {
  type?: string
  payload?: Record<string, unknown>
}

const MAX_ATTACHMENT_CHARS = 24_000
const MAX_HISTORY_CHARS = 48_000

const port = Number(process.env.CLINE_4D_PORT ?? parseArg('--port') ?? 17432)
let session: {
  workspaceRoot: string
  provider: string
  model: string
  apiKey: string
  mode: AgentMode
} | null = null
const chatAbortBySession = new Map<string, boolean>()
const pendingApprovals = new Map<
  string,
  { resolve: (value: { approved: boolean; acceptedPaths?: string[] }) => void }
>()
const pendingChoices = new Map<string, { resolve: (value: string) => void }>()
const pendingTools = new Map<
  string,
  { resolve: (value: unknown) => void; reject: (error: Error) => void }
>()

type FileValidationIssue = {
  message: string
  severity?: 'error' | 'warning' | 'info'
  line?: number
  column?: number
}

type FileValidationResult = {
  path: string
  ok: boolean
  issues: FileValidationIssue[]
}

function extractApprovalFiles(
  input: Record<string, unknown> | undefined
): Array<{ path: string; proposed: string }> {
  if (!input) return []
  const path =
    (typeof input.path === 'string' && input.path) ||
    (typeof input.file_path === 'string' && input.file_path) ||
    (typeof input.filePath === 'string' && input.filePath) ||
    ''
  if (!path) return []
  const proposed =
    (typeof input.content === 'string' && input.content) ||
    (typeof input.new_text === 'string' && input.new_text) ||
    (typeof input.new_string === 'string' && input.new_string) ||
    ''
  if (!proposed) return []
  return [{ path, proposed }]
}

async function callHostTool(
  socket: WebSocket,
  name: string,
  args: Record<string, unknown>,
  timeoutMs = 10_000
): Promise<unknown> {
  const requestId = `tool-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  send(socket, { type: 'hostTool', requestId, name, args })
  return new Promise((resolve, reject) => {
    pendingTools.set(requestId, { resolve, reject })
    setTimeout(() => {
      if (pendingTools.delete(requestId)) resolve(null)
    }, timeoutMs)
  })
}

async function validateWriteFiles(
  socket: WebSocket,
  files: Array<{ path: string; proposed: string }>
): Promise<FileValidationResult[]> {
  if (files.length === 0) return []
  const result = await callHostTool(socket, 'validateFiles', {
    files: files.map((file) => ({ path: file.path, content: file.proposed })),
  })
  return Array.isArray(result) ? (result as FileValidationResult[]) : []
}

function firstValidationError(validation: FileValidationResult[]): string | null {
  for (const entry of validation) {
    if (entry.ok) continue
    const issue = entry.issues.find(
      (item) => item.severity !== 'warning' && item.severity !== 'info'
    )
    if (issue) return `${entry.path}: ${issue.message}`
  }
  return null
}

function parseArg(name: string): string | undefined {
  const index = process.argv.indexOf(name)
  if (index >= 0 && process.argv[index + 1]) return process.argv[index + 1]
  return undefined
}

function resolveProviderId(provider: string): string {
  const normalized = provider.trim().toLowerCase()
  if (normalized === 'openai' || normalized === 'openai-native') return 'openai-native'
  if (normalized === 'openrouter') return 'openrouter'
  if (normalized === 'anthropic') return 'anthropic'
  return provider
}

function defaultModelForProvider(providerId: string, model: string): string {
  const trimmed = model.trim()
  if (trimmed) return trimmed
  if (providerId === 'openai-native') return 'gpt-4o'
  if (providerId === 'openrouter') return 'anthropic/claude-sonnet-4'
  return 'claude-sonnet-4-6'
}

function send(socket: WebSocket, message: ServerMessage) {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message))
}

type ChatEmitter = (message: ServerMessage) => void

function createChatEmitter(socket: WebSocket, chatSessionId: string): ChatEmitter {
  return (message) => send(socket, { ...message, sessionId: chatSessionId })
}

function beginChatSession(chatSessionId: string): void {
  chatAbortBySession.set(chatSessionId, false)
}

function shouldAbortChat(chatSessionId: string): boolean {
  return chatAbortBySession.get(chatSessionId) === true
}

function abortChatSession(chatSessionId: string): void {
  chatAbortBySession.set(chatSessionId, true)
}

const IMAGE_DATA_URL_RE = /^data:image\/[\w+.-]+;base64,[A-Za-z0-9+/=\s]+$/

function isImageDataUrl(content: string | undefined): content is string {
  return typeof content === 'string' && IMAGE_DATA_URL_RE.test(content.trim())
}

function splitChatAttachments(attachments: ChatAttachment[] | undefined): {
  userImages: string[]
  textAttachments: ChatAttachment[]
} {
  const userImages: string[] = []
  const textAttachments: ChatAttachment[] = []
  for (const item of attachments ?? []) {
    const content = item.content?.trim()
    if (isImageDataUrl(content)) {
      userImages.push(content)
      continue
    }
    if (content?.startsWith('data:image/')) {
      textAttachments.push({
        path: item.path,
        content: '(image attachment was truncated or invalid — ask the user to re-attach it)',
      })
      continue
    }
    textAttachments.push(item)
  }
  return { userImages, textAttachments }
}

function enrichPrompt(prompt: string, attachments: ChatAttachment[] | undefined): string {
  if (!attachments?.length) return prompt
  const blocks = attachments.map((item) => {
    const body = (item.content ?? '').slice(0, MAX_ATTACHMENT_CHARS)
    return body
      ? `### Attachment: ${item.path}\n\`\`\`\n${body}\n\`\`\``
      : `### Attachment: ${item.path}\n(empty or unread)`
  })
  return `${prompt}\n\n---\n${blocks.join('\n\n')}`
}

function composePromptWithHistory(prompt: string, history: ChatHistoryTurn[] | undefined): string {
  if (!history?.length) return prompt

  const lines: string[] = []
  let used = 0
  for (let index = history.length - 1; index >= 0; index--) {
    const turn = history[index]
    if (!turn) continue
    const label = turn.role === 'user' ? 'User' : turn.role === 'assistant' ? 'Assistant' : 'Tool'
    const line = `${label}: ${turn.text.trim()}`
    if (turn.text.trim().length === 0) continue
    if (used + line.length > MAX_HISTORY_CHARS && lines.length > 0) break
    lines.unshift(line)
    used += line.length + 2
  }
  if (lines.length === 0) return prompt

  return [
    'You are continuing an existing chat in 4D Code.',
    'The prior turns below are this conversation’s context — use them.',
    'Do not say you are missing prior context when prior turns are present.',
    'Only ask for clarification if the latest message is still ambiguous after reading that history.',
    '',
    '### Prior turns',
    lines.join('\n\n'),
    '',
    '### Latest user message',
    prompt,
  ].join('\n')
}

function formatToolPayload(value: unknown, max = 6_000): string {
  if (value == null) return ''
  if (typeof value === 'string') return value.slice(0, max)

  // Multi-command shell results: keep structured JSON so the UI can render
  // per-command terminal blocks (query + result with real newlines).
  if (Array.isArray(value)) {
    const looksLikeShell = value.every((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return false
      const record = item as Record<string, unknown>
      return (
        typeof record.query === 'string' ||
        typeof record.result === 'string' ||
        typeof record.command === 'string'
      )
    })
    if (looksLikeShell) {
      try {
        return JSON.stringify(value).slice(0, max)
      } catch {
        /* fall through */
      }
    }
  }

  if (typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>
    // Editor / write tools: keep path fields intact even when truncating large bodies.
    const path =
      (typeof record.path === 'string' && record.path) ||
      (typeof record.file_path === 'string' && record.file_path) ||
      (typeof record.filePath === 'string' && record.filePath) ||
      ''
    const hasEditBody =
      typeof record.new_text === 'string' ||
      typeof record.old_text === 'string' ||
      typeof record.content === 'string' ||
      typeof record.new_string === 'string' ||
      typeof record.old_string === 'string'
    if (path && hasEditBody) {
      const slim: Record<string, unknown> = { path }
      for (const key of [
        'old_text',
        'new_text',
        'old_string',
        'new_string',
        'content',
        'insert_line',
      ] as const) {
        const part = record[key]
        if (typeof part === 'string') slim[key] = part.slice(0, Math.max(400, max - 200))
        else if (part != null) slim[key] = part
      }
      try {
        return JSON.stringify(slim).slice(0, max)
      } catch {
        return JSON.stringify({ path }).slice(0, max)
      }
    }
    // apply_patch: path lives inside the patch text — keep a prefix that includes *** File headers.
    if (
      typeof record.input === 'string' &&
      /\*\*\*\s*(?:Begin Patch|Update File|Add File)/i.test(record.input)
    ) {
      try {
        return JSON.stringify({ input: record.input.slice(0, max - 20) }).slice(0, max)
      } catch {
        return record.input.slice(0, max)
      }
    }
    // Shell / execute tools often return `{ query, result }` — keep JSON for UI blocks.
    if (typeof record.query === 'string' || typeof record.result === 'string') {
      try {
        return JSON.stringify(record).slice(0, max)
      } catch {
        if (typeof record.result === 'string') return record.result.slice(0, max)
      }
    }
    if (typeof record.stdout === 'string') {
      const stderr = typeof record.stderr === 'string' ? record.stderr : ''
      return `${record.stdout}${stderr ? `\n${stderr}` : ''}`.slice(0, max)
    }
    if (typeof record.output === 'string') return record.output.slice(0, max)
  }
  try {
    return JSON.stringify(value, null, 2).slice(0, max)
  } catch {
    return String(value).slice(0, max)
  }
}

function summarizeToolInput(input: unknown, fallback: string): string {
  if (input == null) return fallback
  if (typeof input === 'string') {
    const fromPatch = input.match(/\*\*\*\s*(?:Update|Add|Delete)\s+File:\s*([^\n*]+)/i)
    if (fromPatch?.[1]?.trim()) return fromPatch[1].trim().slice(0, 160)
    const pathBeforeDiff = input.trim().match(/^(\S+(?:\/\S+)*)\s+(?=[+-])/)
    if (pathBeforeDiff?.[1]) return pathBeforeDiff[1].slice(0, 160)
    return input.slice(0, 160) || fallback
  }
  if (typeof input === 'object') {
    const obj = input as Record<string, unknown>
    if (typeof obj.command === 'string') return obj.command.slice(0, 160)
    if (typeof obj.cmd === 'string') return obj.cmd.slice(0, 160)
    if (Array.isArray(obj.commands)) {
      return obj.commands.map(String).join('; ').slice(0, 160) || fallback
    }
    if (typeof obj.path === 'string' && obj.path.trim()) return obj.path.slice(0, 160)
    if (typeof obj.file_path === 'string' && obj.file_path.trim())
      return obj.file_path.slice(0, 160)
    if (typeof obj.filePath === 'string' && obj.filePath.trim()) return obj.filePath.slice(0, 160)
    if (typeof obj.input === 'string') {
      const fromPatch = obj.input.match(/\*\*\*\s*(?:Update|Add|Delete)\s+File:\s*([^\n*]+)/i)
      if (fromPatch?.[1]?.trim()) return fromPatch[1].trim().slice(0, 160)
    }
    if (typeof obj.query === 'string') return obj.query.slice(0, 160)
    if (typeof obj.skill === 'string' && obj.skill.trim()) {
      const args = typeof obj.args === 'string' ? obj.args.trim() : ''
      return (args ? `${obj.skill}: ${args}` : obj.skill).slice(0, 160)
    }
  }
  const raw = formatToolPayload(input, 160)
  const pathBeforeDiff = raw.trim().match(/^(\S+(?:\/\S+)*)\s+(?=[+-])/)
  if (pathBeforeDiff?.[1]) return pathBeforeDiff[1].slice(0, 160)
  return raw || fallback
}

type StreamForwardState = {
  streamedAssistant: boolean
  thinkingOpen: boolean
  assistantText: string
}

/**
 * SDK `chunk` events with stream "agent" are JSON.stringify(AgentEvent) for
 * telemetry/persistence — never user-facing text. Real content arrives on
 * `agent_event` as content_start/content_delta/content_end.
 * When `silent`, only accumulate assistant text (no chat/status events).
 */
function forwardSdkEvent(
  emit: ChatEmitter,
  chatSessionId: string,
  event: SdkEvent,
  state: StreamForwardState,
  options?: { silent?: boolean }
) {
  if (shouldAbortChat(chatSessionId) && !options?.silent) return
  const silent = options?.silent === true

  if (event.type === 'chunk') {
    // Ignore agent JSON dumps. stdout/stderr are not chat prose either.
    return
  }

  // Tool lifecycle is covered by agent_event content_start/end (with call ids).
  if (event.type === 'hook') return

  if (event.type !== 'agent_event') return

  const payload = event.payload ?? {}
  const ae = (payload.event ?? payload) as Record<string, unknown>
  const kind = String(ae.type ?? '')
  const contentType = String(ae.contentType ?? '')

  if (kind === 'iteration_start' || kind === 'iteration_end' || kind === 'usage') {
    return
  }

  if (kind === 'notice' && typeof ae.message === 'string' && ae.message) {
    if (!silent) emit({ type: 'status', text: ae.message })
    return
  }

  if (kind === 'error') {
    if (silent) return
    const message =
      ae.error instanceof Error
        ? ae.error.message
        : typeof ae.error === 'string'
          ? ae.error
          : 'Agent error'
    emit({ type: 'error', message })
    return
  }

  // Reasoning / thinking deltas (content_start per token, or content_delta)
  if (
    contentType === 'reasoning' ||
    kind === 'assistant-reasoning-delta' ||
    kind === 'reasoning.delta'
  ) {
    if (silent) return
    const delta =
      (typeof ae.delta === 'string' && ae.delta) ||
      (typeof ae.reasoning === 'string' && ae.reasoning) ||
      (typeof ae.text === 'string' && ae.text) ||
      ''
    if (kind === 'content_end') {
      if (state.thinkingOpen) emit({ type: 'thinkingDone' })
      state.thinkingOpen = false
      return
    }
    if (delta) {
      state.thinkingOpen = true
      emit({ type: 'thinkingDelta', text: delta })
    }
    return
  }

  // Assistant text deltas
  if (contentType === 'text' || kind === 'assistant-text-delta' || kind === 'text.delta') {
    if (kind === 'content_end') {
      const finalText = typeof ae.text === 'string' ? ae.text : ''
      if (finalText && !state.streamedAssistant) {
        state.streamedAssistant = true
        state.assistantText = finalText
        if (!silent) emit({ type: 'assistantDelta', text: finalText })
      } else if (finalText && !state.assistantText) {
        state.assistantText = finalText
      }
      return
    }
    const delta =
      (typeof ae.delta === 'string' && ae.delta) || (typeof ae.text === 'string' && ae.text) || ''
    if (delta) {
      state.streamedAssistant = true
      state.assistantText += delta
      if (!silent) emit({ type: 'assistantDelta', text: delta })
    }
    return
  }

  if (silent) return

  // Tools — one row per content_start; content_update is progress only (ignored).
  if (contentType === 'tool') {
    const toolName = String(ae.toolName ?? 'tool')
    const callId =
      (typeof ae.toolCallId === 'string' && ae.toolCallId) ||
      (typeof ae.id === 'string' && ae.id) ||
      `tool-${toolName}-${Date.now()}`

    if (kind === 'content_start') {
      const inputText = formatToolPayload(ae.input)
      emit({
        type: 'toolCall',
        callId,
        name: toolName,
        summary: summarizeToolInput(ae.input, toolName),
        input: inputText || undefined,
      })
      return
    }

    if (kind === 'content_end') {
      const errorText =
        typeof ae.error === 'string' && ae.error.trim() ? ae.error.trim() : undefined
      const outputText = formatToolPayload(ae.output)
      emit({
        type: 'toolResult',
        callId,
        name: toolName,
        summary: errorText ? 'failed' : 'done',
        output: outputText || undefined,
        error: errorText,
      })
    }
  }
}

async function runWithClineSdk(
  socket: WebSocket,
  prompt: string,
  mode: AgentMode,
  options?: {
    silent?: boolean
    chatSessionId?: string
    systemPrompt?: string
    enableTools?: boolean
    thinking?: boolean
    userImages?: string[]
  }
): Promise<{ text: string; streamed: boolean } | null> {
  if (!session?.apiKey) return null
  const silent = options?.silent === true
  const chatSessionId = options?.chatSessionId ?? ''
  const emit = chatSessionId ? createChatEmitter(socket, chatSessionId) : () => {}
  const thinking = options?.thinking ?? !silent
  let instructionHandle: Awaited<ReturnType<typeof startAiUserInstructionService>> = null
  try {
    const mod = (await import('@cline/sdk')) as Record<string, unknown>
    const ClineCore = (mod as { ClineCore?: { create: (opts: unknown) => Promise<unknown> } })
      .ClineCore
    if (!ClineCore?.create) return null

    const cline = (await ClineCore.create({
      clientName: '4d-code',
      backendMode: 'local',
    })) as {
      start: (input: unknown) => Promise<{ result?: { text?: string }; sessionId?: string }>
      dispose: () => Promise<void>
      subscribe?: (listener: (event: SdkEvent) => void) => () => void
    }

    if (!silent && chatSessionId) emit({ type: 'status', text: `Cline ${mode}` })
    const providerId = resolveProviderId(session.provider)
    const modelId = defaultModelForProvider(providerId, session.model)
    const streamState: StreamForwardState = {
      streamedAssistant: false,
      thinkingOpen: false,
      assistantText: '',
    }

    // Chat turns load the bundled 4D AI pack; silent utility turns stay lean.
    const systemPrompt =
      options?.systemPrompt ?? (silent ? undefined : await loadSystemPromptFromPack())
    if (!silent && !options?.systemPrompt) {
      instructionHandle = await startAiUserInstructionService(mod)
    }

    const createDefaultTools = (
      mod as {
        createDefaultTools?: (options: {
          enableAskQuestion?: boolean
          enableReadFiles?: boolean
          enableSearch?: boolean
          enableBash?: boolean
          enableWebFetch?: boolean
          enableApplyPatch?: boolean
          enableEditor?: boolean
          enableSkills?: boolean
          enableSubmitAndExit?: boolean
          executors?: {
            askQuestion?: (question: string, options: string[]) => Promise<string>
          }
        }) => unknown[]
      }
    ).createDefaultTools

    const askQuestionTools =
      !silent && chatSessionId && typeof createDefaultTools === 'function'
        ? createDefaultTools({
            enableAskQuestion: true,
            enableReadFiles: false,
            enableSearch: false,
            enableBash: false,
            enableWebFetch: false,
            enableApplyPatch: false,
            enableEditor: false,
            enableSkills: false,
            enableSubmitAndExit: false,
            executors: {
              askQuestion: async (question, choiceOptions) => {
                const requestId = `ch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
                const optionsList = Array.isArray(choiceOptions)
                  ? choiceOptions
                      .map(String)
                      .filter((entry) => entry.trim().length > 0)
                      .slice(0, 8)
                  : []
                if (optionsList.length < 2) {
                  return question
                }
                emit({
                  type: 'choiceNeeded',
                  requestId,
                  question,
                  options: optionsList,
                  allowMultiple: false,
                })
                return await new Promise<string>((resolve) => {
                  pendingChoices.set(requestId, { resolve })
                })
              },
            },
          })
        : []

    const unsubscribe =
      typeof cline.subscribe === 'function'
        ? cline.subscribe((event) =>
            forwardSdkEvent(emit, chatSessionId, event, streamState, { silent })
          )
        : () => {}

    try {
      // gpt-5 rejects reasoning effort "none". For quiet utility turns, keep
      // thinking on with the lowest allowed effort so the API never sees "none".
      const localRuntime = {
        ...(instructionHandle ? { userInstructionService: instructionHandle.service } : {}),
        ...(askQuestionTools.length > 0 ? { extraTools: askQuestionTools } : {}),
      }
      const result = await cline.start({
        config: {
          providerId,
          modelId,
          apiKey: session.apiKey,
          cwd: session.workspaceRoot,
          mode,
          thinking: silent ? true : thinking,
          reasoningEffort: silent || !thinking ? ('minimal' as const) : undefined,
          enableTools: options?.enableTools ?? mode !== 'plan',
          enableSpawnAgent: false,
          enableAgentTeams: false,
          ...(systemPrompt ? { systemPrompt } : {}),
        },
        ...(Object.keys(localRuntime).length > 0 ? { localRuntime } : {}),
        prompt,
        ...(options?.userImages?.length ? { userImages: options.userImages } : {}),
        interactive: false,
        requestToolApproval: async (tool: { name?: string; input?: unknown }) => {
          const input = tool.input as Record<string, unknown> | undefined
          const files: Array<{ path: string; proposed: string }> = extractApprovalFiles(input)
          const validation = files.length > 0 ? await validateWriteFiles(socket, files) : []
          const validationError = firstValidationError(validation)

          if (silent || mode === 'yolo') {
            if (validationError) {
              if (chatSessionId) {
                emit({ type: 'status', text: `Rejected invalid write: ${validationError}` })
              }
              return { approved: false }
            }
            return { approved: true }
          }

          const requestId = `ap-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
          const summary = validationError
            ? `Approve tool “${tool.name ?? 'tool'}”? (validation failed)`
            : `Approve tool “${tool.name ?? 'tool'}”?`
          emit({
            type: 'approvalNeeded',
            requestId,
            toolName: tool.name,
            summary,
            files,
            validation: validation.length > 0 ? validation : undefined,
          })
          const decision = await new Promise<{ approved: boolean; acceptedPaths?: string[] }>(
            (resolve) => {
              pendingApprovals.set(requestId, { resolve })
            }
          )
          return decision
        },
      })

      if (!silent && streamState.thinkingOpen && chatSessionId) {
        emit({ type: 'thinkingDone' })
        streamState.thinkingOpen = false
      }
      const text = result.result?.text || streamState.assistantText || ''
      return { text, streamed: streamState.streamedAssistant }
    } finally {
      unsubscribe()
      await cline.dispose()
    }
  } catch (error) {
    console.error('[cline-sidecar] sdk failed:', error)
    return null
  } finally {
    instructionHandle?.stop()
  }
}

function titleFromPromptFallback(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim()
  if (!cleaned) return 'New chat'
  return cleaned.length > 48 ? `${cleaned.slice(0, 45)}…` : cleaned
}

function sanitizeGeneratedTitle(raw: string): string {
  const cleaned = raw
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/^Title:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  const firstLine = cleaned.split(/\n/)[0]?.trim() ?? ''
  if (!firstLine || looksLikeApiErrorText(firstLine)) return ''
  return firstLine.length > 60 ? `${firstLine.slice(0, 57)}…` : firstLine
}

async function generateChatTitle(socket: WebSocket, prompt: string): Promise<string> {
  const fallback = titleFromPromptFallback(prompt)
  if (!session?.apiKey) return fallback
  const result = await runWithClineSdk(
    socket,
    `Write a short chat title (max 8 words) for this user message. Reply with ONLY the title — no quotes, no labels, no explanation.\n\nUser message:\n${prompt.slice(0, 2000)}`,
    'zen',
    {
      silent: true,
      enableTools: false,
      thinking: false,
      systemPrompt: 'You name chat sessions. Output a concise, descriptive title only.',
    }
  )
  const title = result?.text ? sanitizeGeneratedTitle(result.text) : ''
  return title || fallback
}

async function handleChat(
  socket: WebSocket,
  chatSessionId: string,
  prompt: string,
  mode: AgentMode,
  attachments?: ChatAttachment[],
  history?: ChatHistoryTurn[]
) {
  beginChatSession(chatSessionId)
  const emit = createChatEmitter(socket, chatSessionId)
  emit({ type: 'status', text: 'Thinking…' })

  const { userImages, textAttachments } = splitChatAttachments(attachments)
  let enriched = enrichPrompt(prompt, textAttachments)
  if (userImages.length > 0) {
    enriched = `${enriched}\n\n(${userImages.length} image attachment${userImages.length === 1 ? '' : 's'} included as vision input — describe/analyze them when relevant.)`
  }
  const fullPrompt = composePromptWithHistory(enriched, history)

  if (mode !== 'plan' && /run\s|npm |bun |git /.test(prompt)) {
    const command = prompt.replace(/^.*?(npm |bun |git |[a-z]+\s)/i, '$1').trim()
    if (command) send(socket, { type: 'runCommandMirror', command })
  }

  const sdk = await runWithClineSdk(socket, fullPrompt, mode, {
    chatSessionId,
    ...(userImages.length > 0 ? { userImages } : {}),
  })
  if (shouldAbortChat(chatSessionId)) {
    emit({ type: 'thinkingDone' })
    emit({ type: 'assistantDone', text: '(aborted)' })
    return
  }
  if (sdk != null) {
    emit({ type: 'thinkingDone' })
    if (!sdk.streamed && sdk.text) {
      for (const chunk of sdk.text.match(/.{1,40}/gs) ?? [sdk.text]) {
        if (shouldAbortChat(chatSessionId)) break
        emit({ type: 'assistantDelta', text: chunk })
      }
    }
    emit({ type: 'assistantDone', text: sdk.text })
    return
  }

  emit({
    type: 'thinkingDelta',
    text: 'Using host fallback (SDK unavailable).',
  })

  const requestId = `tool-${Date.now()}`
  emit({
    type: 'toolCall',
    callId: requestId,
    name: 'structureSummary',
    summary: 'structureSummary',
  })
  send(socket, {
    type: 'hostTool',
    requestId,
    name: 'structureSummary',
    args: {},
  })
  const summary = await new Promise<unknown>((resolve) => {
    pendingTools.set(requestId, {
      resolve,
      reject: () => resolve(null),
    })
    setTimeout(() => {
      if (pendingTools.delete(requestId)) resolve(null)
    }, 3000)
  })
  emit({
    type: 'toolResult',
    callId: requestId,
    name: 'structureSummary',
    summary: summary ? 'ok' : 'empty',
    output: summary ? formatToolPayload(summary) : undefined,
  })
  emit({ type: 'thinkingDone' })

  const reply = [
    `**(fallback)** Mode: ${mode}.`,
    session?.apiKey
      ? 'Could not load `@cline/sdk` in the sidecar — install it next to the binary or rebuild with the SDK.'
      : 'Set an API key in Cline settings (or the install dialog) to enable the full agent.',
    summary ? `Project: ${JSON.stringify(summary)}` : '',
    '',
    `You said: ${prompt}`,
  ]
    .filter(Boolean)
    .join('\n')

  for (const chunk of reply.match(/.{1,48}/gs) ?? [reply]) {
    if (shouldAbortChat(chatSessionId)) break
    emit({ type: 'assistantDelta', text: chunk })
  }
  emit({ type: 'assistantDone', text: reply })
}

function attachSocket(socket: WebSocket) {
  socket.on('message', (data) => {
    let message: ClientMessage
    try {
      message = JSON.parse(String(data)) as ClientMessage
    } catch {
      return
    }
    if (message.type === 'hello') {
      session = {
        workspaceRoot: message.workspaceRoot,
        provider: message.provider,
        model: message.model,
        apiKey: message.apiKey,
        mode: message.mode,
      }
      send(socket, { type: 'ready', port })
      send(socket, { type: 'status', text: 'Ready' })
      return
    }
    if (message.type === 'chat') {
      void handleChat(
        socket,
        message.sessionId,
        message.prompt,
        message.mode,
        message.attachments,
        message.history
      )
      return
    }
    if (message.type === 'abort') {
      if (message.sessionId) abortChatSession(message.sessionId)
      else {
        for (const sessionId of chatAbortBySession.keys()) {
          abortChatSession(sessionId)
        }
      }
      return
    }
    if (message.type === 'approval') {
      pendingApprovals.get(message.requestId)?.resolve({
        approved: message.approved,
        acceptedPaths: message.acceptedPaths,
      })
      pendingApprovals.delete(message.requestId)
      return
    }
    if (message.type === 'choice') {
      const answer =
        message.selected.length === 1
          ? (message.selected[0] ?? '')
          : message.selected.map((entry) => `- ${entry}`).join('\n')
      pendingChoices.get(message.requestId)?.resolve(answer)
      pendingChoices.delete(message.requestId)
      return
    }
    if (message.type === 'toolResult') {
      const pending = pendingTools.get(message.requestId)
      if (!pending) return
      pendingTools.delete(message.requestId)
      if (message.ok) pending.resolve(message.result)
      else pending.reject(new Error(message.error ?? 'tool failed'))
      return
    }
    if (message.type === 'generateTitle') {
      void (async () => {
        try {
          const title = await generateChatTitle(socket, message.prompt)
          send(socket, { type: 'titleResult', requestId: message.requestId, title })
        } catch (error) {
          send(socket, {
            type: 'titleResult',
            requestId: message.requestId,
            title: titleFromPromptFallback(message.prompt),
            error: error instanceof Error ? error.message : String(error),
          })
        }
      })()
      return
    }
    if (message.type === 'commitMessage') {
      try {
        const generated = conventionalCommitFromDiff(
          message.staged,
          message.stagedDiff,
          message.currentMessage
        )
        void (async () => {
          if (session?.apiKey) {
            const result = await runWithClineSdk(
              socket,
              buildCommitMessagePrompt(message.staged, message.stagedDiff),
              'zen',
              {
                silent: true,
                enableTools: false,
                thinking: false,
                systemPrompt: COMMIT_MESSAGE_SYSTEM_PROMPT,
              }
            )
            const llmMessage = result?.text ? sanitizeCommitMessage(result.text) : ''
            if (llmMessage) {
              send(socket, {
                type: 'commitMessageResult',
                requestId: message.requestId,
                message: llmMessage,
              })
              return
            }
          }
          send(socket, {
            type: 'commitMessageResult',
            requestId: message.requestId,
            message: generated,
          })
        })()
      } catch (error) {
        send(socket, {
          type: 'commitMessageResult',
          requestId: message.requestId,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }
  })
}

const httpServer: HttpServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'text/plain' })
    res.end('ok')
    return
  }
  res.writeHead(404)
  res.end()
})

const wss = new WebSocketServer({ server: httpServer })
wss.on('connection', attachSocket)

httpServer.listen(port, '127.0.0.1', () => {
  console.error(`[cline-sidecar] listening on ${port}`)
})
