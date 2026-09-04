/**
 * Cost-aware agent turn runner: routes models, builds cache-stable prompts,
 * reuses Cline sessions, and records usage.
 */
import {
  buildPromptParts,
  CostMeter,
  formatCostUsd,
  formatTokenCount,
  type HistoryTurn,
  isModelAccessError,
  type ModelRole,
  mergeSafetyLimits,
  normalizeProviderId,
  type RoutingMode,
  resolveModelForRole,
  routeModel,
  type SafetyLimits,
  type SessionUsage,
  shouldEscalate,
  TurnGuard,
  toolArgsKey,
  truncateText,
} from '@4d/agent-runtime'
import type { WebSocket } from 'ws'
import { loadSystemPromptFromPack, startAiUserInstructionService } from './ai-pack'
import {
  getClineCore,
  getCreateDefaultTools,
  getCreateUserInstructionConfigService,
} from './cline-sdk'
import type { AgentRuntimeClientSettings } from './runtime-settings'
import { type ClineSdkHandle, ClineSessionPool, type SessionIdentity } from './session-pool'
import { createAfter4dmWriteHook, createValidate4dmTool } from './validate-4dm-tool'

export type AgentMode = 'act' | 'plan' | 'yolo' | 'zen'

export type ChatAttachment = { path: string; content?: string; mimeType?: string }

export type ChatHistoryTurn = { role: 'user' | 'assistant' | 'tool'; text: string }

type ChatEmitter = (message: Record<string, unknown>) => void

type StreamForwardState = {
  streamedAssistant: boolean
  thinkingOpen: boolean
  assistantText: string
  toolCalls: number
  modelId?: string
  /** When true, model-access errors are held for strong-model retry. */
  deferAccessErrors?: boolean
  accessError?: string
}

type SessionConfig = {
  workspaceRoot: string
  provider: string
  model: string
  apiKey: string
  mode: AgentMode
} & AgentRuntimeClientSettings

type RunTurnOptions = {
  silent?: boolean
  chatSessionId?: string
  systemPrompt?: string
  enableTools?: boolean
  thinking?: boolean
  userImages?: string[]
  history?: ChatHistoryTurn[]
  attachments?: ChatAttachment[]
  mentionedPaths?: string[]
  /** Force a specific role (e.g. escalation). */
  forceRole?: ModelRole
  previousFailed?: boolean
}

type RunTurnResult = {
  text: string
  streamed: boolean
  finishReason?: string
  role: ModelRole
  modelId: string
  usage: SessionUsage | null
}

const costMeter = new CostMeter()

let activeSession: SessionConfig | null = null
let shouldAbort: (id: string) => boolean = () => false

type ActiveTurnContext = {
  emit: ChatEmitter
  chatSessionId: string
  streamState: StreamForwardState
  turnGuard: TurnGuard
  silent: boolean
}

/** Stack so nested escalation / concurrent utility turns do not clobber each other. */
const turnStack: ActiveTurnContext[] = []

function currentTurn(): ActiveTurnContext | null {
  return turnStack[turnStack.length - 1] ?? null
}

const pool = new ClineSessionPool(createSdkCore, (event) => {
  const turn = currentTurn()
  if (!turn) return
  forwardSdkEvent(
    turn.emit,
    turn.chatSessionId,
    event as Record<string, unknown>,
    turn.streamState,
    { silent: turn.silent, turnGuard: turn.turnGuard }
  )
})

export function setActiveSession(session: SessionConfig | null) {
  activeSession = session
}

export function getActiveSession(): SessionConfig | null {
  return activeSession
}

export function getCostMeter(): CostMeter {
  return costMeter
}

export function setAbortChecker(fn: (chatSessionId: string) => boolean) {
  shouldAbort = fn
}

export async function releaseChatSession(chatSessionId: string) {
  costMeter.resetSession(chatSessionId)
  await pool.release(chatSessionId)
}

export async function abortChatSession(chatSessionId: string) {
  await pool.abort(chatSessionId)
}

export async function disposeAgentRuntime() {
  await pool.disposeAll()
}

async function createSdkCore(): Promise<ClineSdkHandle | null> {
  try {
    const ClineCore = getClineCore()
    if (!ClineCore) return null
    const cline = (await ClineCore.create({
      clientName: '4d-code',
      backendMode: 'local',
    })) as ClineSdkHandle
    return cline
  } catch (error) {
    console.error('[cline-sidecar] sdk create failed:', error)
    return null
  }
}

function resolveLimits(_session: SessionConfig): SafetyLimits {
  return mergeSafetyLimits()
}

function resolveRouting(session: SessionConfig): RoutingMode {
  return session.routing ?? 'auto'
}

function resolveRoleModel(session: SessionConfig, role: ModelRole): string {
  const providerId = normalizeProviderId(session.provider)
  return resolveModelForRole({
    providerId,
    role,
    modelId: session.model,
    fastModel: session.fastModel,
    routing: resolveRouting(session),
  })
}

function toHistoryTurns(history: ChatHistoryTurn[] | undefined): HistoryTurn[] {
  if (!history?.length) return []
  return history.map((turn) => ({ role: turn.role, text: turn.text }))
}

function emitUsage(emit: ChatEmitter, chatSessionId: string, usage: SessionUsage, role: ModelRole) {
  emit({
    type: 'usage',
    sessionId: chatSessionId,
    usage: {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cachedInputTokens: usage.cachedInputTokens,
      cacheWriteTokens: usage.cacheWriteTokens,
      modelCalls: usage.modelCalls,
      toolCalls: usage.toolCalls,
      contextSizeTokens: usage.contextSizeTokens,
      estimatedCostUsd: usage.estimatedCostUsd,
      costPerTaskUsd: usage.costPerTaskUsd,
      modelId: usage.modelId,
      role,
    },
  })
}

function formatToolPayload(value: unknown, max = 6_000): string {
  if (value == null) return ''
  if (typeof value === 'string') {
    return truncateText(value, { maxChars: max, preserveErrors: true })
  }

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
        return truncateText(JSON.stringify(value), { maxChars: max, preserveErrors: true })
      } catch {
        /* fall through */
      }
    }
  }

  if (typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>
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
        return truncateText(JSON.stringify(slim), { maxChars: max })
      } catch {
        return JSON.stringify({ path }).slice(0, max)
      }
    }
    if (
      typeof record.input === 'string' &&
      /\*\*\*\s*(?:Begin Patch|Update File|Add File)/i.test(record.input)
    ) {
      try {
        return truncateText(JSON.stringify({ input: record.input }), {
          maxChars: max,
          preserveErrors: true,
        })
      } catch {
        return truncateText(record.input, { maxChars: max })
      }
    }
    if (typeof record.query === 'string' || typeof record.result === 'string') {
      try {
        return truncateText(JSON.stringify(record), { maxChars: max, preserveErrors: true })
      } catch {
        if (typeof record.result === 'string') {
          return truncateText(record.result, { maxChars: max, preserveErrors: true })
        }
      }
    }
    if (typeof record.stdout === 'string') {
      const stderr = typeof record.stderr === 'string' ? record.stderr : ''
      return truncateText(`${record.stdout}${stderr ? `\n${stderr}` : ''}`, {
        maxChars: max,
        preserveErrors: true,
      })
    }
    if (typeof record.output === 'string') {
      return truncateText(record.output, { maxChars: max, preserveErrors: true })
    }
  }
  try {
    return truncateText(JSON.stringify(value, null, 2), { maxChars: max, preserveErrors: true })
  } catch {
    return truncateText(String(value), { maxChars: max })
  }
}

function summarizeToolInput(input: unknown, fallback: string): string {
  if (input == null) return fallback
  if (typeof input === 'string') {
    const fromPatch = input.match(/\*\*\*\s*(?:Update|Add|Delete)\s+File:\s*([^\n*]+)/i)
    if (fromPatch?.[1]?.trim()) return fromPatch[1].trim().slice(0, 160)
    return input.slice(0, 160) || fallback
  }
  if (typeof input === 'object') {
    const obj = input as Record<string, unknown>
    if (typeof obj.command === 'string') return obj.command.slice(0, 160)
    if (typeof obj.path === 'string' && obj.path.trim()) return obj.path.slice(0, 160)
    if (typeof obj.file_path === 'string' && obj.file_path.trim())
      return obj.file_path.slice(0, 160)
    if (typeof obj.query === 'string') return obj.query.slice(0, 160)
    if (Array.isArray(obj.paths)) {
      const paths = obj.paths
        .filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
        .join(', ')
      if (paths) return paths.slice(0, 160)
    }
    if (typeof obj.skill === 'string' && obj.skill.trim()) {
      const args = typeof obj.args === 'string' ? obj.args.trim() : ''
      return (args ? `${obj.skill}: ${args}` : obj.skill).slice(0, 160)
    }
  }
  return formatToolPayload(input, 160) || fallback
}

function forwardSdkEvent(
  emit: ChatEmitter,
  chatSessionId: string,
  event: Record<string, unknown>,
  state: StreamForwardState,
  options?: { silent?: boolean; turnGuard?: TurnGuard | null }
) {
  if (shouldAbort(chatSessionId) && !options?.silent) return
  const silent = options?.silent === true
  const guard = options?.turnGuard

  if (event.type === 'chunk' || event.type === 'hook') return
  if (event.type !== 'agent_event') return

  const payload = (event.payload ?? {}) as Record<string, unknown>
  const ae = (payload.event ?? payload) as Record<string, unknown>
  const kind = String(ae.type ?? '')
  const contentType = String(ae.contentType ?? '')

  if (kind === 'iteration_start') {
    guard?.beginIteration()
    if (!silent) {
      const iteration = typeof ae.iteration === 'number' ? ae.iteration : undefined
      emit({
        type: 'status',
        text:
          iteration != null && iteration > 1
            ? `Calling model (step ${iteration})…`
            : 'Calling model…',
      })
    }
    return
  }
  if (kind === 'iteration_end') return

  if (kind === 'usage') {
    const usagePayload = (ae.usage ?? ae) as Record<string, unknown>
    const session = activeSession
    const modelId =
      (typeof ae.modelId === 'string' && ae.modelId) ||
      (typeof usagePayload.modelId === 'string' && usagePayload.modelId) ||
      session?.model ||
      ''
    const providerId = session ? normalizeProviderId(session.provider) : undefined
    const updated = costMeter.ingestRaw(chatSessionId, usagePayload, {
      modelId,
      providerId,
    })
    if (updated && !silent) {
      emitUsage(emit, chatSessionId, updated, 'strong')
    }
    return
  }

  if (kind === 'notice' && typeof ae.message === 'string' && ae.message) {
    if (!silent) emit({ type: 'status', text: ae.message })
    return
  }

  if (kind === 'error') {
    if (silent) return
    guard?.recordMistake()
    const message =
      ae.error instanceof Error
        ? ae.error.message
        : typeof ae.error === 'string'
          ? ae.error
          : 'Agent error'
    if (state.deferAccessErrors && isModelAccessError(message)) {
      state.accessError = message
      return
    }
    emit({ type: 'error', message })
    return
  }

  if (
    contentType === 'reasoning' ||
    kind === 'assistant-reasoning-delta' ||
    kind === 'reasoning.delta'
  ) {
    if (silent) return
    const redacted = ae.redacted === true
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
    if (redacted && !delta.trim()) {
      state.thinkingOpen = true
      emit({ type: 'status', text: 'Reasoning…' })
      emit({
        type: 'thinkingDelta',
        text: 'Model is reasoning (content hidden by provider).',
        modelId: state.modelId,
      })
      return
    }
    if (delta) {
      state.thinkingOpen = true
      emit({ type: 'status', text: 'Reasoning…' })
      emit({ type: 'thinkingDelta', text: delta, modelId: state.modelId })
    } else if (kind === 'content_start' && contentType === 'reasoning') {
      state.thinkingOpen = true
      emit({ type: 'status', text: 'Reasoning…' })
    }
    return
  }

  if (contentType === 'text' || kind === 'assistant-text-delta' || kind === 'text.delta') {
    if (kind === 'content_end') {
      const finalText = typeof ae.text === 'string' ? ae.text : ''
      if (finalText && !state.streamedAssistant) {
        state.streamedAssistant = true
        state.assistantText = finalText
        if (!silent) emit({ type: 'assistantDelta', text: finalText, modelId: state.modelId })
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
      if (!silent) emit({ type: 'assistantDelta', text: delta, modelId: state.modelId })
    }
    return
  }

  if (silent) return

  if (contentType === 'tool') {
    const toolName = String(ae.toolName ?? 'tool')
    const callId =
      (typeof ae.toolCallId === 'string' && ae.toolCallId) ||
      (typeof ae.id === 'string' && ae.id) ||
      `tool-${toolName}-${Date.now()}`

    if (kind === 'content_start') {
      const loop = guard?.recordToolCall(toolName, toolArgsKey(ae.input))
      if (loop && !loop.ok) {
        emit({ type: 'status', text: `Blocked repeated tool: ${toolName}` })
      }
      state.toolCalls += 1
      costMeter.recordToolCall(chatSessionId, 1)
      const limits = activeSession ? resolveLimits(activeSession) : mergeSafetyLimits()
      const inputText = formatToolPayload(ae.input, limits.maxToolOutputChars)
      emit({
        type: 'toolCall',
        callId,
        name: toolName,
        summary: summarizeToolInput(ae.input, toolName),
        input: inputText || undefined,
        modelId: state.modelId,
      })
      return
    }

    if (kind === 'content_end') {
      const errorText =
        typeof ae.error === 'string' && ae.error.trim() ? ae.error.trim() : undefined
      if (errorText) guard?.recordMistake()
      else guard?.recordSuccess()
      const limits = activeSession ? resolveLimits(activeSession) : mergeSafetyLimits()
      const outputText = formatToolPayload(ae.output, limits.maxToolOutputChars)
      emit({
        type: 'toolResult',
        callId,
        name: toolName,
        summary: errorText ? 'failed' : 'done',
        output: outputText || undefined,
        error: errorText,
        modelId: state.modelId,
      })
      const usage = costMeter.getSession(chatSessionId)
      emitUsage(emit, chatSessionId, usage, 'strong')
    }
  }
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

type ValidateFn = (files: Array<{ path: string; proposed: string }>) => Promise<
  Array<{
    path: string
    ok: boolean
    issues: Array<{ message: string; severity?: string }>
  }>
>

function firstValidationError(
  validation: Array<{
    path: string
    ok: boolean
    issues: Array<{ message: string; severity?: string }>
  }>
): string | null {
  for (const entry of validation) {
    if (entry.ok) continue
    const issue = entry.issues.find(
      (item) => item.severity !== 'warning' && item.severity !== 'info'
    )
    if (issue) return `${entry.path}: ${issue.message}`
  }
  return null
}

export function formatUsageStatus(usage: SessionUsage, showCost: boolean): string {
  const tokens = formatTokenCount(usage.inputTokens + usage.outputTokens)
  const cached =
    usage.cachedInputTokens && usage.cachedInputTokens > 0
      ? ` · cache ${formatTokenCount(usage.cachedInputTokens)}`
      : ''
  const cost =
    showCost && usage.estimatedCostUsd != null ? ` · ${formatCostUsd(usage.estimatedCostUsd)}` : ''
  return `${tokens}${cached}${cost}`
}

/**
 * Run one agent turn with routing, session reuse, limits, and compaction.
 */
export async function runAgentTurn(
  _socket: WebSocket,
  prompt: string,
  mode: AgentMode,
  options: RunTurnOptions & {
    emit: ChatEmitter
    validateWriteFiles: ValidateFn
    pendingApprovals: Map<
      string,
      { resolve: (value: { approved: boolean; acceptedPaths?: string[] }) => void }
    >
    pendingChoices: Map<string, { resolve: (value: string) => void }>
    callHostTool?: (
      name: string,
      args: Record<string, unknown>,
      timeoutMs?: number
    ) => Promise<unknown>
  }
): Promise<RunTurnResult | null> {
  if (!activeSession?.apiKey) return null

  const silent = options.silent === true
  const chatSessionId = options.chatSessionId ?? ''
  const emit = options.emit
  const thinking = options.thinking ?? !silent
  const limits = resolveLimits(activeSession)
  const turnGuard = new TurnGuard(limits)

  const decision = routeModel({
    prompt,
    mode,
    silent,
    attachments: options.attachments,
    mentionedPaths: options.mentionedPaths,
    previousFailed: options.previousFailed,
    routing: resolveRouting(activeSession),
  })
  const role: ModelRole = options.forceRole ?? decision.role
  const providerId = normalizeProviderId(activeSession.provider)
  const modelId = resolveRoleModel(activeSession, role)

  const streamState: StreamForwardState = {
    streamedAssistant: false,
    thinkingOpen: false,
    assistantText: '',
    toolCalls: 0,
    modelId,
    deferAccessErrors: !silent && role === 'fast' && !options.forceRole && decision.allowEscalate,
  }
  turnStack.push({
    emit,
    chatSessionId,
    streamState,
    turnGuard,
    silent,
  })

  let instructionHandle: Awaited<ReturnType<typeof startAiUserInstructionService>> = null

  try {
    const core = await pool.ensureCore()
    if (!core) return null

    const systemPrompt =
      options.systemPrompt ?? (silent ? undefined : await loadSystemPromptFromPack())
    const stableSystem = systemPrompt ?? ''

    if (!silent && !options.systemPrompt) {
      instructionHandle = await startAiUserInstructionService({
        createUserInstructionConfigService: getCreateUserInstructionConfigService(),
      })
    }

    if (!silent && chatSessionId) {
      const routing = resolveRouting(activeSession)
      emit({
        type: 'modelUsed',
        sessionId: chatSessionId,
        modelId,
        role,
        routing,
      })
      emit({
        type: 'status',
        text:
          routing === 'auto'
            ? `Auto · ${role} · ${modelId}`
            : routing === 'fixed'
              ? `Fixed · ${modelId}`
              : `${role} · ${modelId}`,
      })
    }

    const pooled = chatSessionId
      ? await pool.matchOrClear(chatSessionId, {
          providerId,
          modelId,
          apiKey: activeSession.apiKey,
          workspaceRoot: activeSession.workspaceRoot,
          systemPrompt: stableSystem,
          features: '4dm-lsp-v1',
        })
      : null

    const sessionReuse = Boolean(pooled)
    const seenFingerprints = pooled?.seenFingerprints ?? new Set<string>()

    const built = buildPromptParts({
      systemPrompt: stableSystem || 'You are Cline inside 4D Code.',
      projectBrief: `workspaceRoot=${activeSession.workspaceRoot}`,
      prompt,
      history: toHistoryTurns(options.history),
      attachments: options.attachments,
      sessionReuse,
      limits,
      seenFingerprints,
    })

    const createDefaultTools = getCreateDefaultTools()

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
              askQuestion: async (question: string, choiceOptions: string[]) => {
                const requestId = `ch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
                const optionsList = Array.isArray(choiceOptions)
                  ? choiceOptions
                      .map(String)
                      .filter((entry) => entry.trim().length > 0)
                      .slice(0, 8)
                  : []
                if (optionsList.length < 2) return question
                emit({
                  type: 'choiceNeeded',
                  requestId,
                  question,
                  options: optionsList,
                  allowMultiple: false,
                })
                return await new Promise<string>((resolve) => {
                  options.pendingChoices.set(requestId, { resolve })
                })
              },
            },
          })
        : []

    const extraTools = [
      ...askQuestionTools,
      ...(!silent && options.callHostTool ? [createValidate4dmTool(options.callHostTool)] : []),
    ]

    const fourDmHooks =
      !silent && options.callHostTool
        ? createAfter4dmWriteHook(options.callHostTool, ({ paths, output, ok }) => {
            const callId = `validate-4dm-${Date.now()}`
            emit({
              type: 'toolCall',
              callId,
              name: 'validate_4dm',
              summary: paths.join(', '),
              modelId,
            })
            emit({
              type: 'toolResult',
              callId,
              name: 'validate_4dm',
              summary: ok ? 'ok' : 'errors',
              output,
              error: ok ? undefined : '4D LSP reported errors',
              modelId,
            })
          })
        : null

    const localRuntime = {
      ...(instructionHandle ? { userInstructionService: instructionHandle.service } : {}),
      ...(extraTools.length > 0 ? { extraTools } : {}),
      ...(fourDmHooks ? { hooks: fourDmHooks } : {}),
    }

    const compactionEnabled = activeSession.compaction !== false
    const fastModelId = resolveRoleModel(activeSession, 'fast')

    const startConfig = {
      providerId,
      modelId,
      apiKey: activeSession.apiKey,
      cwd: activeSession.workspaceRoot,
      workspaceRoot: activeSession.workspaceRoot,
      mode,
      thinking: silent ? true : thinking,
      reasoningEffort: silent || !thinking ? ('minimal' as const) : undefined,
      enableTools: options.enableTools ?? mode !== 'plan',
      enableSpawnAgent: false,
      enableAgentTeams: false,
      maxTokensPerTurn: limits.maxTokensPerTurn,
      systemPrompt: built.stablePrefix,
      execution: {
        maxIterations: limits.maxIterations,
        maxConsecutiveMistakes: limits.maxConsecutiveMistakes,
        loopDetection: limits.loopDetection ? {} : false,
      },
      ...(compactionEnabled
        ? {
            compaction: {
              enabled: true,
              strategy: 'basic' as const,
              summarizer: {
                providerId,
                modelId: fastModelId,
                apiKey: activeSession.apiKey,
              },
            },
          }
        : { compaction: { enabled: false } }),
    }

    const requestToolApproval = async (tool: { name?: string; input?: unknown }) => {
      const input = tool.input as Record<string, unknown> | undefined
      const files = extractApprovalFiles(input)
      const validation = files.length > 0 ? await options.validateWriteFiles(files) : []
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
      const decisionApproval = await new Promise<{
        approved: boolean
        acceptedPaths?: string[]
      }>((resolve) => {
        options.pendingApprovals.set(requestId, { resolve })
      })
      return decisionApproval
    }

    let finishReason: string | undefined
    let resultText = ''

    if (pooled && typeof core.send === 'function') {
      const sendResult = await core.send({
        sessionId: pooled.sdkSessionId,
        prompt: built.userPrompt,
        ...(options.userImages?.length ? { userImages: options.userImages } : {}),
      })
      resultText = sendResult?.text || streamState.assistantText || ''
      finishReason = sendResult?.finishReason
      if (sendResult?.usage) {
        costMeter.ingestRaw(chatSessionId, sendResult.usage, { modelId, providerId })
      }
    } else {
      const result = await core.start({
        config: startConfig,
        ...(Object.keys(localRuntime).length > 0 ? { localRuntime } : {}),
        prompt: built.userPrompt,
        ...(options.userImages?.length ? { userImages: options.userImages } : {}),
        interactive: false,
        requestToolApproval,
        ...(chatSessionId ? { sessionMetadata: { chatSessionId } } : {}),
      })

      const sdkSessionId = result.sessionId
      if (sdkSessionId && chatSessionId && !silent) {
        const identity: SessionIdentity = {
          providerId,
          modelId,
          apiKey: activeSession.apiKey,
          workspaceRoot: activeSession.workspaceRoot,
          systemPrompt: built.stablePrefix,
          features: '4dm-lsp-v1',
        }
        pool.remember({
          chatSessionId,
          sdkSessionId,
          identity,
          seenFingerprints,
        })
      }

      resultText = result.result?.text || streamState.assistantText || ''
      finishReason = result.result?.finishReason
      if (result.result?.usage) {
        costMeter.ingestRaw(chatSessionId, result.result.usage, { modelId, providerId })
      }
    }

    if (!silent && streamState.thinkingOpen && chatSessionId) {
      emit({ type: 'thinkingDone' })
      streamState.thinkingOpen = false
    }

    const usage = chatSessionId ? costMeter.getSession(chatSessionId) : null
    if (usage && chatSessionId && !silent) {
      usage.modelId = modelId
      emitUsage(emit, chatSessionId, usage, role)
      if (activeSession.showCost !== false) {
        emit({
          type: 'status',
          text: formatUsageStatus(usage, activeSession.showCost !== false),
        })
      }
    }

    // One-shot escalation from fast → strong when the run hit a limit or
    // the routed model was unavailable (e.g. OpenAI org verification).
    const accessError = streamState.accessError
    const strongModelId = resolveRoleModel(activeSession, 'strong')
    const canEscalateRole =
      !silent &&
      chatSessionId &&
      role === 'fast' &&
      !options.forceRole &&
      decision.allowEscalate &&
      strongModelId !== modelId

    if (canEscalateRole && (shouldEscalate(finishReason, decision) || Boolean(accessError))) {
      emit({
        type: 'status',
        text: accessError
          ? 'Model unavailable — retrying with strong model…'
          : 'Escalating to strong model…',
      })
      await pool.release(chatSessionId)
      return runAgentTurn(_socket, prompt, mode, {
        ...options,
        forceRole: 'strong',
        previousFailed: true,
        history: options.history,
      })
    }

    if (accessError) {
      emit({ type: 'error', message: accessError })
    }

    return {
      text: resultText,
      streamed: streamState.streamedAssistant,
      finishReason,
      role,
      modelId,
      usage,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const accessError = streamState?.accessError || (isModelAccessError(message) ? message : null)
    const strongModelId = activeSession ? resolveRoleModel(activeSession, 'strong') : ''
    const canEscalateRole =
      !silent &&
      chatSessionId &&
      role === 'fast' &&
      !options.forceRole &&
      decision.allowEscalate &&
      Boolean(strongModelId) &&
      strongModelId !== modelId

    if (canEscalateRole && (accessError || isModelAccessError(message))) {
      emit({
        type: 'status',
        text: 'Model unavailable — retrying with strong model…',
      })
      try {
        await pool.release(chatSessionId)
      } catch {
        /* ignore */
      }
      return runAgentTurn(_socket, prompt, mode, {
        ...options,
        forceRole: 'strong',
        previousFailed: true,
        history: options.history,
      })
    }

    console.error('[cline-sidecar] agent turn failed:', error)
    return null
  } finally {
    instructionHandle?.stop()
    if (turnStack.at(-1)?.streamState === streamState) {
      turnStack.pop()
    }
  }
}

/** Convenience for silent utility turns (title / commit) — always fast, no session reuse. */
export async function runUtilityTurn(
  socket: WebSocket,
  prompt: string,
  systemPrompt: string,
  options: {
    emit: ChatEmitter
    validateWriteFiles: ValidateFn
    pendingApprovals: Map<
      string,
      { resolve: (value: { approved: boolean; acceptedPaths?: string[] }) => void }
    >
    pendingChoices: Map<string, { resolve: (value: string) => void }>
  }
): Promise<{ text: string } | null> {
  const result = await runAgentTurn(socket, prompt, 'zen', {
    ...options,
    silent: true,
    enableTools: false,
    thinking: false,
    systemPrompt,
    forceRole: 'fast',
  })
  return result ? { text: result.text } : null
}
