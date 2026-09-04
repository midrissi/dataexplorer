/**
 * Cline sidecar for 4D Code.
 * WebSocket JSON protocol (see src/protocol.ts). Prefer @cline/sdk when installed.
 * Cost-aware routing, session reuse, and usage metering live in agent-run.ts.
 */

import type { Server as HttpServer } from 'node:http'
import { createServer } from 'node:http'
import { type WebSocket, WebSocketServer } from 'ws'
import {
  abortChatSession as abortPooledSession,
  disposeAgentRuntime,
  getActiveSession,
  releaseChatSession,
  runAgentTurn,
  runUtilityTurn,
  setAbortChecker,
  setActiveSession,
} from './agent-run'
import {
  buildCommitMessagePrompt,
  COMMIT_MESSAGE_SYSTEM_PROMPT,
  conventionalCommitFromDiff,
  looksLikeApiErrorText,
  sanitizeCommitMessage,
} from './commit-message'
import type { RoutingMode } from './runtime-settings'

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
      fastModel?: string
      routing?: RoutingMode
      compaction?: boolean
      showCost?: boolean
    }
  | {
      type: 'chat'
      sessionId: string
      prompt: string
      mode: AgentMode
      attachments?: ChatAttachment[]
      history?: ChatHistoryTurn[]
      mentionedPaths?: string[]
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
  | { type: 'disposeSession'; sessionId: string }

type ServerMessage = Record<string, unknown>

const port = Number(process.env.CLINE_4D_PORT ?? parseArg('--port') ?? 17432)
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

function parseArg(name: string): string | undefined {
  const index = process.argv.indexOf(name)
  if (index >= 0 && process.argv[index + 1]) return process.argv[index + 1]
  return undefined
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
  void abortPooledSession(chatSessionId)
}

setAbortChecker(shouldAbortChat)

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

function formatToolPayload(value: unknown, max = 6_000): string {
  if (value == null) return ''
  if (typeof value === 'string') return value.slice(0, max)
  try {
    return JSON.stringify(value, null, 2).slice(0, max)
  } catch {
    return String(value).slice(0, max)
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
  if (!getActiveSession()?.apiKey) return fallback
  const emit: ChatEmitter = () => {}
  const result = await runUtilityTurn(
    socket,
    `Write a short chat title (max 8 words) for this user message. Reply with ONLY the title — no quotes, no labels, no explanation.\n\nUser message:\n${prompt.slice(0, 2000)}`,
    'You name chat sessions. Output a concise, descriptive title only.',
    {
      emit,
      validateWriteFiles: (files) => validateWriteFiles(socket, files),
      pendingApprovals,
      pendingChoices,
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
  history?: ChatHistoryTurn[],
  mentionedPaths?: string[]
) {
  beginChatSession(chatSessionId)
  const emit = createChatEmitter(socket, chatSessionId)
  emit({ type: 'status', text: 'Thinking…' })

  const { userImages, textAttachments } = splitChatAttachments(attachments)
  let latestPrompt = prompt
  if (userImages.length > 0) {
    latestPrompt = `${prompt}\n\n(${userImages.length} image attachment${userImages.length === 1 ? '' : 's'} included as vision input — describe/analyze them when relevant.)`
  }

  if (mode !== 'plan' && /run\s|npm |bun |git /.test(prompt)) {
    const command = prompt.replace(/^.*?(npm |bun |git |[a-z]+\s)/i, '$1').trim()
    if (command) send(socket, { type: 'runCommandMirror', command })
  }

  // Cheap project brief for the first turn of a session (optional host tool).
  const projectBriefPaths = mentionedPaths
  if (!history?.length) {
    try {
      const summary = await callHostTool(socket, 'structureSummary', {}, 2_000)
      if (summary && typeof summary === 'object') {
        const info = summary as { name?: string; sourcesPath?: string }
        if (info.name || info.sourcesPath) {
          latestPrompt = [
            latestPrompt,
            '',
            '### Project brief',
            info.name ? `name=${info.name}` : '',
            info.sourcesPath ? `sourcesPath=${info.sourcesPath}` : '',
          ]
            .filter(Boolean)
            .join('\n')
        }
      }
    } catch {
      /* ignore */
    }
  }

  const sdk = await runAgentTurn(socket, latestPrompt, mode, {
    chatSessionId,
    emit,
    validateWriteFiles: (files) => validateWriteFiles(socket, files),
    pendingApprovals,
    pendingChoices,
    callHostTool: (name, args, timeoutMs) => callHostTool(socket, name, args, timeoutMs),
    history,
    attachments: textAttachments,
    mentionedPaths: projectBriefPaths,
    ...(userImages.length > 0 ? { userImages } : {}),
  })

  if (shouldAbortChat(chatSessionId)) {
    emit({ type: 'thinkingDone' })
    emit({ type: 'assistantDone', text: '(aborted)', finishReason: 'aborted' })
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
    const finishNote =
      sdk.finishReason === 'max_iterations' || sdk.finishReason === 'mistake_limit'
        ? sdk.finishReason
        : undefined
    if (finishNote) {
      emit({ type: 'status', text: `Stopped: ${finishNote}` })
    }
    emit({
      type: 'assistantDone',
      text: sdk.text,
      finishReason: sdk.finishReason,
      modelId: sdk.modelId,
    })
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
    getActiveSession()?.apiKey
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
      setActiveSession({
        workspaceRoot: message.workspaceRoot,
        provider: message.provider,
        model: message.model,
        apiKey: message.apiKey,
        mode: message.mode,
        fastModel: message.fastModel,
        routing: message.routing,
        compaction: message.compaction,
        showCost: message.showCost,
      })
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
        message.history,
        message.mentionedPaths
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
    if (message.type === 'disposeSession') {
      void releaseChatSession(message.sessionId)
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
          if (getActiveSession()?.apiKey) {
            const emit: ChatEmitter = () => {}
            const result = await runUtilityTurn(
              socket,
              buildCommitMessagePrompt(message.staged, message.stagedDiff),
              COMMIT_MESSAGE_SYSTEM_PROMPT,
              {
                emit,
                validateWriteFiles: (files) => validateWriteFiles(socket, files),
                pendingApprovals,
                pendingChoices,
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

  socket.on('close', () => {
    void disposeAgentRuntime()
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
