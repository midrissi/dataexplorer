/**
 * Cline sidecar for 4D Code.
 * WebSocket JSON protocol (see src/protocol.ts). Prefer @cline/sdk when installed.
 */
import { createServer } from 'node:http'
import type { Server as HttpServer } from 'node:http'
import { WebSocketServer, type WebSocket } from 'ws'

type AgentMode = 'act' | 'plan' | 'yolo' | 'zen'

type ClientMessage =
  | {
      type: 'hello'
      workspaceRoot: string
      provider: string
      model: string
      apiKey: string
      mode: AgentMode
    }
  | { type: 'chat'; prompt: string; mode: AgentMode }
  | { type: 'abort' }
  | { type: 'approval'; requestId: string; approved: boolean; acceptedPaths?: string[] }
  | {
      type: 'commitMessage'
      requestId: string
      stagedDiff: string
      staged: Array<{ path: string; status: string }>
      currentMessage: string
    }
  | { type: 'toolResult'; requestId: string; ok: boolean; result?: unknown; error?: string }

type ServerMessage = Record<string, unknown>

const port = Number(process.env.CLINE_4D_PORT ?? parseArg('--port') ?? 17432)
let session: {
  workspaceRoot: string
  provider: string
  model: string
  apiKey: string
  mode: AgentMode
} | null = null
let abortChat = false
const pendingApprovals = new Map<
  string,
  { resolve: (value: { approved: boolean; acceptedPaths?: string[] }) => void }
>()
const pendingTools = new Map<
  string,
  { resolve: (value: unknown) => void; reject: (error: Error) => void }
>()

function parseArg(name: string): string | undefined {
  const index = process.argv.indexOf(name)
  if (index >= 0 && process.argv[index + 1]) return process.argv[index + 1]
  return undefined
}

/** Map UI / legacy ids to Cline SDK runtime provider ids. */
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

function conventionalCommitFromDiff(
  staged: Array<{ path: string; status: string }>,
  diff: string,
  current: string
): string {
  if (current.trim()) return current.trim()
  const paths = staged.map((item) => item.path)
  const scope =
    paths.length === 1
      ? paths[0]!.split('/').slice(-2, -1)[0] ?? 'project'
      : paths.some((path) => path.includes('ext/'))
        ? 'ext'
        : 'project'
  const type = /fix|bug/i.test(diff) ? 'fix' : /test/i.test(diff) ? 'test' : 'feat'
  const summary =
    paths.length === 0
      ? 'update project'
      : paths.length === 1
        ? `update ${paths[0]}`
        : `update ${paths.length} files`
  return `${type}(${scope}): ${summary}`
}

async function runWithClineSdk(
  socket: WebSocket,
  prompt: string,
  mode: AgentMode
): Promise<string | null> {
  if (!session?.apiKey) return null
  try {
    const mod = await import('@cline/sdk')
    const ClineCore = (mod as { ClineCore?: { create: (opts: unknown) => Promise<unknown> } })
      .ClineCore
    if (!ClineCore?.create) return null

    const cline = (await ClineCore.create({
      clientName: '4d-code',
      backendMode: 'local',
    })) as {
      start: (input: unknown) => Promise<{ result?: { text?: string } }>
      dispose: () => Promise<void>
      // optional hooks differ by version — best-effort
    }

    send(socket, { type: 'status', text: `Cline ${mode}` })
    const providerId = resolveProviderId(session.provider)
    const modelId = defaultModelForProvider(providerId, session.model)
    const result = await cline.start({
      config: {
        providerId,
        modelId,
        apiKey: session.apiKey,
        cwd: session.workspaceRoot,
        mode,
        enableTools: mode !== 'plan',
        enableSpawnAgent: false,
        enableAgentTeams: false,
        systemPrompt:
          'You are Cline inside 4D Code. Prefer project-aware edits. Use Conventional Commits when asked for commit messages.',
      },
      prompt,
      interactive: false,
      requestToolApproval: async (tool: { name?: string; input?: unknown }) => {
        if (mode === 'yolo') return { approved: true }
        const requestId = `ap-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        const summary = `Approve tool “${tool.name ?? 'tool'}”?`
        const files: Array<{ path: string; proposed: string }> = []
        const input = tool.input as Record<string, unknown> | undefined
        if (input && typeof input.path === 'string' && typeof input.content === 'string') {
          files.push({ path: input.path, proposed: input.content })
        }
        send(socket, { type: 'approvalNeeded', requestId, toolName: tool.name, summary, files })
        const decision = await new Promise<{ approved: boolean; acceptedPaths?: string[] }>(
          (resolve) => {
            pendingApprovals.set(requestId, { resolve })
          }
        )
        return decision
      },
    })

    const text = result.result?.text ?? ''
    await cline.dispose()
    return text
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    send(socket, { type: 'error', message })
    send(socket, {
      type: 'status',
      text: `SDK error; using fallback`,
    })
    return null
  }
}

async function handleChat(socket: WebSocket, prompt: string, mode: AgentMode) {
  abortChat = false
  send(socket, { type: 'status', text: 'Thinking…' })

  if (mode !== 'plan' && /run\s|npm |bun |git /.test(prompt)) {
    const command = prompt.replace(/^.*?(npm |bun |git |[a-z]+\s)/i, '$1').trim()
    if (command) send(socket, { type: 'runCommandMirror', command })
  }

  const sdkText = await runWithClineSdk(socket, prompt, mode)
  if (abortChat) {
    send(socket, { type: 'assistantDone', text: '(aborted)' })
    return
  }
  if (sdkText != null) {
    for (const chunk of sdkText.match(/.{1,40}/gs) ?? [sdkText]) {
      if (abortChat) break
      send(socket, { type: 'assistantDelta', text: chunk })
    }
    send(socket, { type: 'assistantDone', text: sdkText })
    return
  }

  // Fallback without SDK: host-aware stub + optional structure tool.
  const requestId = `tool-${Date.now()}`
  send(socket, {
    type: 'hostTool',
    requestId,
    name: 'structureSummary',
    args: {},
  })
  const summary = await new Promise<unknown>((resolve, reject) => {
    pendingTools.set(requestId, { resolve, reject })
    setTimeout(() => {
      if (pendingTools.delete(requestId)) resolve(null)
    }, 3000)
  })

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
    send(socket, { type: 'assistantDelta', text: chunk })
  }
  send(socket, { type: 'assistantDone', text: reply })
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
      void handleChat(socket, message.prompt, message.mode)
      return
    }
    if (message.type === 'abort') {
      abortChat = true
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
    if (message.type === 'toolResult') {
      const pending = pendingTools.get(message.requestId)
      if (!pending) return
      pendingTools.delete(message.requestId)
      if (message.ok) pending.resolve(message.result)
      else pending.reject(new Error(message.error ?? 'tool failed'))
      return
    }
    if (message.type === 'commitMessage') {
      try {
        const generated = conventionalCommitFromDiff(
          message.staged,
          message.stagedDiff,
          message.currentMessage
        )
        // Prefer SDK when available for richer messages.
        void (async () => {
          if (session?.apiKey) {
            const text = await runWithClineSdk(
              socket,
              `Write a Conventional Commits message for this staged diff. Reply with only the commit message.\n\n${message.stagedDiff.slice(0, 12000)}`,
              'zen'
            )
            if (text?.trim()) {
              send(socket, {
                type: 'commitMessageResult',
                requestId: message.requestId,
                message: text.trim().split('\n')[0],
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
