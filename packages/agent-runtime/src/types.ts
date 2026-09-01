/** Model role for cost-aware routing. */
export type ModelRole = 'fast' | 'strong'

/** User override for automatic routing. */
export type RoutingMode = 'auto' | 'alwaysStrong' | 'alwaysFast' | 'fixed'

/** Agent mode (mirrors Cline modes used by the sidecar). */
export type AgentMode = 'act' | 'plan' | 'yolo' | 'zen'

/** Classification of a user turn. */
export type TaskClass =
  | 'utility'
  | 'explore'
  | 'summarize'
  | 'simple_edit'
  | 'complex_edit'
  | 'debug'
  | 'architecture'

export type HistoryTurnRole = 'user' | 'assistant' | 'tool' | 'system'

export type HistoryTurn = {
  role: HistoryTurnRole
  text: string
}

export type FileAttachment = {
  path: string
  content?: string
  mimeType?: string
  /** Content fingerprint (hash or mtime+size) for dedupe. */
  fingerprint?: string
}

export type RouteInput = {
  prompt: string
  mode: AgentMode
  /** Silent utility turns (title, commit message). */
  silent?: boolean
  attachments?: FileAttachment[]
  /** Paths mentioned via @tokens. */
  mentionedPaths?: string[]
  /** Previous turn finished with an error / mistake limit. */
  previousFailed?: boolean
  routing?: RoutingMode
}

export type RouteDecision = {
  role: ModelRole
  taskClass: TaskClass
  reason: string
  /** Whether a strong-model escalation is allowed after this run. */
  allowEscalate: boolean
}

export type ModelCatalogEntry = {
  providerId: string
  fast: string
  strong: string
}

export type SafetyLimits = {
  maxIterations: number
  maxTokensPerTurn: number
  maxConsecutiveMistakes: number
  maxHistoryTokens: number
  maxAttachmentInlineChars: number
  maxAttachmentOutlineChars: number
  maxToolOutputChars: number
  loopDetection: boolean
}

export type CompactionOptions = {
  /** Keep this many recent user turns verbatim. */
  keepRecentUserTurns: number
  /** Approximate token budget for compacted older history. */
  summaryBudgetTokens: number
}

export type PromptParts = {
  /** Byte-stable system instructions (cache-friendly). */
  stablePrefix: string
  /** Per-turn dynamic context (history brief, attachments, latest message). */
  dynamicSuffix: string
}

export type UsageRecord = {
  inputTokens: number
  outputTokens: number
  cachedInputTokens?: number
  cacheWriteTokens?: number
  modelCalls: number
  toolCalls: number
  contextSizeTokens?: number
  estimatedCostUsd?: number
  modelId?: string
  providerId?: string
}

export type SessionUsage = UsageRecord & {
  sessionId: string
  /** Cost attributed to this chat task so far. */
  costPerTaskUsd: number
}

export type PriceEntry = {
  /** Substring or RegExp matched against modelId (case-insensitive for strings). */
  match: string | RegExp
  /** USD per 1M input tokens. */
  inputPerMTok: number
  /** USD per 1M output tokens. */
  outputPerMTok: number
  /** USD per 1M cached input tokens (when provider reports them). */
  cachedReadPerMTok?: number
  /** USD per 1M cache-write tokens. */
  cacheWritePerMTok?: number
}

export type PriceTable = readonly PriceEntry[]

export type AgentRuntimeSettings = {
  providerId: string
  /** User-selected primary (strong) model. */
  modelId: string
  /** Optional override for the fast role; empty → catalog default. */
  fastModel?: string
  routing?: RoutingMode
  compaction?: boolean
  showCost?: boolean
  limits?: Partial<SafetyLimits>
}

export type TruncateOptions = {
  maxChars: number
  /** Prefer keeping error-looking lines when truncating. */
  preserveErrors?: boolean
}
