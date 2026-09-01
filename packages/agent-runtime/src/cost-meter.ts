import type { PriceEntry, PriceTable, SessionUsage, UsageRecord } from './types'

/**
 * Default multi-provider price table (USD per 1M tokens).
 * Approximate list prices — override via PriceTable for accuracy.
 */
export const DEFAULT_PRICE_TABLE: PriceTable = [
  {
    match: /claude-opus/i,
    inputPerMTok: 15,
    outputPerMTok: 75,
    cachedReadPerMTok: 1.5,
    cacheWritePerMTok: 18.75,
  },
  {
    match: /claude-sonnet/i,
    inputPerMTok: 3,
    outputPerMTok: 15,
    cachedReadPerMTok: 0.3,
    cacheWritePerMTok: 3.75,
  },
  {
    match: /claude-haiku/i,
    inputPerMTok: 0.8,
    outputPerMTok: 4,
    cachedReadPerMTok: 0.08,
    cacheWritePerMTok: 1,
  },
  {
    match: /gpt-4o-mini|gpt-4\.1-mini|gpt-4\.1-nano/i,
    inputPerMTok: 0.15,
    outputPerMTok: 0.6,
    cachedReadPerMTok: 0.075,
  },
  {
    match: /gpt-4o|gpt-4\.1(?!-)/i,
    inputPerMTok: 2.5,
    outputPerMTok: 10,
    cachedReadPerMTok: 1.25,
  },
  {
    match: /o3-mini|o4-mini/i,
    inputPerMTok: 1.1,
    outputPerMTok: 4.4,
    cachedReadPerMTok: 0.55,
  },
  {
    match: /gemini.*flash/i,
    inputPerMTok: 0.15,
    outputPerMTok: 0.6,
    cachedReadPerMTok: 0.0375,
  },
  {
    match: /gemini.*pro/i,
    inputPerMTok: 1.25,
    outputPerMTok: 10,
    cachedReadPerMTok: 0.315,
  },
]

function entryMatches(entry: PriceEntry, modelId: string): boolean {
  if (typeof entry.match === 'string') {
    return modelId.toLowerCase().includes(entry.match.toLowerCase())
  }
  return entry.match.test(modelId)
}

export function findPriceEntry(
  modelId: string,
  table: PriceTable = DEFAULT_PRICE_TABLE
): PriceEntry | undefined {
  return table.find((entry) => entryMatches(entry, modelId))
}

export function estimateCostUsd(
  usage: Pick<
    UsageRecord,
    'inputTokens' | 'outputTokens' | 'cachedInputTokens' | 'cacheWriteTokens'
  >,
  modelId: string,
  table: PriceTable = DEFAULT_PRICE_TABLE
): number | undefined {
  const entry = findPriceEntry(modelId, table)
  if (!entry) return undefined

  const cached = usage.cachedInputTokens ?? 0
  const uncachedInput = Math.max(0, usage.inputTokens - cached)
  const cacheWrite = usage.cacheWriteTokens ?? 0

  const inputCost = (uncachedInput / 1_000_000) * entry.inputPerMTok
  const cachedCost =
    cached > 0 ? (cached / 1_000_000) * (entry.cachedReadPerMTok ?? entry.inputPerMTok) : 0
  const writeCost =
    cacheWrite > 0 ? (cacheWrite / 1_000_000) * (entry.cacheWritePerMTok ?? entry.inputPerMTok) : 0
  const outputCost = (usage.outputTokens / 1_000_000) * entry.outputPerMTok
  return inputCost + cachedCost + writeCost + outputCost
}

function emptyUsage(sessionId: string): SessionUsage {
  return {
    sessionId,
    inputTokens: 0,
    outputTokens: 0,
    cachedInputTokens: 0,
    cacheWriteTokens: 0,
    modelCalls: 0,
    toolCalls: 0,
    contextSizeTokens: 0,
    estimatedCostUsd: 0,
    costPerTaskUsd: 0,
  }
}

function readNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

/**
 * Normalize heterogeneous provider usage payloads into a UsageRecord.
 */
export function parseProviderUsage(
  raw: unknown,
  meta?: { modelId?: string; providerId?: string }
): UsageRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>

  const inputTokens =
    readNumber(record.inputTokens) ||
    readNumber(record.input_tokens) ||
    readNumber(record.prompt_tokens) ||
    readNumber(record.promptTokens) ||
    0
  const outputTokens =
    readNumber(record.outputTokens) ||
    readNumber(record.output_tokens) ||
    readNumber(record.completion_tokens) ||
    readNumber(record.completionTokens) ||
    0

  const details =
    (record.prompt_tokens_details as Record<string, unknown> | undefined) ??
    (record.promptTokensDetails as Record<string, unknown> | undefined) ??
    (record.cache as Record<string, unknown> | undefined)

  const cachedInputTokens =
    readNumber(record.cachedInputTokens) ||
    readNumber(record.cacheReadTokens) ||
    readNumber(record.cache_read_input_tokens) ||
    readNumber(record.cached_tokens) ||
    (details ? readNumber(details.cached_tokens) || readNumber(details.cache_read) : 0) ||
    0

  const cacheWriteTokens =
    readNumber(record.cacheWriteTokens) ||
    readNumber(record.cache_creation_input_tokens) ||
    readNumber(record.cacheWrite) ||
    (details ? readNumber(details.cache_write) : 0) ||
    0

  if (inputTokens === 0 && outputTokens === 0 && cachedInputTokens === 0) {
    // Still count as a model call if the payload explicitly says so.
    if (!('modelCalls' in record) && !('iterations' in record)) return null
  }

  return {
    inputTokens,
    outputTokens,
    cachedInputTokens,
    cacheWriteTokens,
    modelCalls: readNumber(record.modelCalls) || 1,
    toolCalls: readNumber(record.toolCalls) || 0,
    contextSizeTokens: readNumber(record.contextSizeTokens) || inputTokens,
    modelId: meta?.modelId ?? (typeof record.modelId === 'string' ? record.modelId : undefined),
    providerId:
      meta?.providerId ?? (typeof record.providerId === 'string' ? record.providerId : undefined),
  }
}

/**
 * Provider-agnostic usage aggregator with pluggable pricing.
 */
export class CostMeter {
  private readonly sessions = new Map<string, SessionUsage>()
  private readonly table: PriceTable

  constructor(table: PriceTable = DEFAULT_PRICE_TABLE) {
    this.table = table
  }

  getSession(sessionId: string): SessionUsage {
    return this.sessions.get(sessionId) ?? emptyUsage(sessionId)
  }

  resetSession(sessionId: string): void {
    this.sessions.delete(sessionId)
  }

  recordToolCall(sessionId: string, count = 1): SessionUsage {
    const current = { ...this.getSession(sessionId) }
    current.toolCalls += count
    this.sessions.set(sessionId, current)
    return current
  }

  ingest(sessionId: string, usage: UsageRecord): SessionUsage {
    const current = { ...this.getSession(sessionId) }
    current.inputTokens += usage.inputTokens
    current.outputTokens += usage.outputTokens
    current.cachedInputTokens = (current.cachedInputTokens ?? 0) + (usage.cachedInputTokens ?? 0)
    current.cacheWriteTokens = (current.cacheWriteTokens ?? 0) + (usage.cacheWriteTokens ?? 0)
    current.modelCalls += usage.modelCalls
    current.toolCalls += usage.toolCalls
    if (usage.contextSizeTokens != null) {
      current.contextSizeTokens = Math.max(current.contextSizeTokens ?? 0, usage.contextSizeTokens)
    }
    if (usage.modelId) current.modelId = usage.modelId
    if (usage.providerId) current.providerId = usage.providerId

    const modelId = usage.modelId ?? current.modelId ?? ''
    const deltaCost = modelId ? estimateCostUsd(usage, modelId, this.table) : undefined
    if (deltaCost != null) {
      current.estimatedCostUsd = (current.estimatedCostUsd ?? 0) + deltaCost
      current.costPerTaskUsd = current.estimatedCostUsd
    }
    this.sessions.set(sessionId, current)
    return current
  }

  ingestRaw(
    sessionId: string,
    raw: unknown,
    meta?: { modelId?: string; providerId?: string }
  ): SessionUsage | null {
    const parsed = parseProviderUsage(raw, meta)
    if (!parsed) return null
    return this.ingest(sessionId, parsed)
  }
}

export function formatCostUsd(cost: number | undefined): string {
  if (cost == null || !Number.isFinite(cost)) return '—'
  if (cost < 0.01) return `$${cost.toFixed(4)}`
  return `$${cost.toFixed(2)}`
}

export function formatTokenCount(n: number): string {
  if (n < 1_000) return String(n)
  if (n < 10_000) return `${(n / 1_000).toFixed(1)}k`
  if (n < 1_000_000) return `${Math.round(n / 1_000)}k`
  return `${(n / 1_000_000).toFixed(1)}M`
}
