/**
 * Reuses a single ClineCore instance and maps UI chat session ids to SDK session ids.
 * Recreates the SDK session when provider/model/workspace identity changes.
 */

export type ClineSdkHandle = {
  start: (input: unknown) => Promise<{
    result?: {
      text?: string
      finishReason?: string
      usage?: unknown
      iterations?: number
    }
    sessionId?: string
  }>
  send?: (input: {
    sessionId: string
    prompt: string
    userImages?: string[]
  }) => Promise<{ text?: string; finishReason?: string; usage?: unknown } | undefined>
  dispose: () => Promise<void>
  subscribe?: (listener: (event: unknown) => void) => () => void
  abort?: (sessionId: string, reason?: string) => Promise<void>
  stop?: (sessionId: string) => Promise<void>
  delete?: (sessionId: string) => Promise<void>
  getAccumulatedUsage?: (sessionId: string) => Promise<unknown>
}

export type SessionIdentity = {
  providerId: string
  modelId: string
  apiKey: string
  workspaceRoot: string
  systemPrompt: string
  /** Bump when extra tools/hooks change so pooled sessions restart. */
  features?: string
}

export type PooledSession = {
  chatSessionId: string
  sdkSessionId: string
  identity: SessionIdentity
  seenFingerprints: Set<string>
}

function identityKey(identity: SessionIdentity): string {
  return [
    identity.providerId,
    identity.modelId,
    identity.apiKey.slice(0, 8),
    identity.workspaceRoot,
    // Hash-ish of system prompt length + prefix to detect pack changes without storing full key.
    String(identity.systemPrompt.length),
    identity.systemPrompt.slice(0, 64),
    identity.features ?? '',
  ].join('|')
}

export class ClineSessionPool {
  private core: ClineSdkHandle | null = null
  private unsubscribe: (() => void) | null = null
  private readonly byChatId = new Map<string, PooledSession>()

  constructor(
    private readonly createCore: () => Promise<ClineSdkHandle | null>,
    private readonly onEvent: (event: unknown) => void
  ) {}

  async ensureCore(): Promise<ClineSdkHandle | null> {
    if (this.core) return this.core
    const core = await this.createCore()
    if (!core) return null
    this.core = core
    if (typeof core.subscribe === 'function') {
      this.unsubscribe = core.subscribe((event) => this.onEvent(event))
    }
    return core
  }

  get(chatSessionId: string): PooledSession | undefined {
    return this.byChatId.get(chatSessionId)
  }

  /**
   * Returns an existing SDK session when identity matches; otherwise clears it
   * so the caller can start fresh.
   */
  async matchOrClear(
    chatSessionId: string,
    identity: SessionIdentity
  ): Promise<PooledSession | null> {
    const existing = this.byChatId.get(chatSessionId)
    if (!existing) return null
    if (identityKey(existing.identity) === identityKey(identity)) {
      return existing
    }
    await this.release(chatSessionId)
    return null
  }

  remember(session: PooledSession): void {
    this.byChatId.set(session.chatSessionId, session)
  }

  async release(chatSessionId: string): Promise<void> {
    const existing = this.byChatId.get(chatSessionId)
    if (!existing) return
    this.byChatId.delete(chatSessionId)
    const core = this.core
    if (!core) return
    try {
      await core.abort?.(existing.sdkSessionId, 'session replaced')
    } catch {
      /* ignore */
    }
    try {
      await core.stop?.(existing.sdkSessionId)
    } catch {
      /* ignore */
    }
    try {
      await core.delete?.(existing.sdkSessionId)
    } catch {
      /* ignore */
    }
  }

  async abort(chatSessionId: string): Promise<void> {
    const existing = this.byChatId.get(chatSessionId)
    if (!existing || !this.core?.abort) return
    try {
      await this.core.abort(existing.sdkSessionId, 'user abort')
    } catch {
      /* ignore */
    }
  }

  async disposeAll(): Promise<void> {
    const ids = [...this.byChatId.keys()]
    for (const id of ids) {
      await this.release(id)
    }
    this.unsubscribe?.()
    this.unsubscribe = null
    if (this.core) {
      try {
        await this.core.dispose()
      } catch {
        /* ignore */
      }
      this.core = null
    }
  }
}
