import { EXT_ID } from '../manifest'
import type { AgentMode, SidecarUsagePayload } from '../protocol'
import { truncateItemsFromMessage } from './chat-revert-edits'
import {
  type ChatSessionPhase,
  createSessionTurnState,
  deriveSessionPhase,
  type PendingApproval,
  type PendingChoice,
  type SessionTurnState,
  type SoftChoicePrompt,
} from './chat-session-turn'
import type { ChatTranscriptItem, ComposerAttachment } from './chat-types'

const STORAGE_PREFIX = `${EXT_ID}:chatSessions:v1:`
const MAX_SESSIONS = 40
const MAX_ITEMS_PER_SESSION = 200
const PERSIST_DEBOUNCE_MS = 250

export type ChatSession = {
  id: string
  title: string
  mode: AgentMode
  favorite: boolean
  createdAt: number
  updatedAt: number
  items: ChatTranscriptItem[]
}

export type {
  ChatSessionPhase,
  PendingApproval,
  PendingChoice,
  SoftChoicePrompt,
} from './chat-session-turn'

type ChatSessionStoreSnapshot = {
  projectKey: string
  sessions: ChatSession[]
  activeId: string
  status: string
  busy: boolean
  error: string | null
  pendingApproval: PendingApproval | null
  pendingChoice: PendingChoice | null
  softChoice: SoftChoicePrompt | null
  sessionPhases: Record<string, ChatSessionPhase>
  editingMessageId: string | null
  /** Bumps when a new session is created so the composer can autofocus. */
  composerFocusNonce: number
  /** Latest usage meter for the active session (ephemeral). */
  usage: SidecarUsagePayload | null
}

type PersistedBlob = {
  activeId: string
  sessions: ChatSession[]
}

function nowId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function defaultTitle(): string {
  return 'New chat'
}

function titleFromPrompt(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim()
  if (!cleaned) return defaultTitle()
  return cleaned.length > 48 ? `${cleaned.slice(0, 45)}…` : cleaned
}

export function sanitizeSessionTitle(raw: string): string {
  const cleaned = raw
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/^Title:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return ''
  const firstLine = cleaned.split(/\n/)[0]?.trim() ?? cleaned
  // Never persist provider/API errors as chat titles.
  if (/^Unsupported value:/i.test(firstLine)) return ''
  if (/^Error:/i.test(firstLine)) return ''
  if (/\bis not supported with the\b/i.test(firstLine)) return ''
  return firstLine.length > 60 ? `${firstLine.slice(0, 57)}…` : firstLine
}

function createEmptySession(mode: AgentMode = 'act'): ChatSession {
  const now = Date.now()
  return {
    id: nowId('session'),
    title: defaultTitle(),
    mode,
    favorite: false,
    createdAt: now,
    updatedAt: now,
    items: [],
  }
}

function sanitizeAttachments(
  attachments: ComposerAttachment[] | undefined
): ComposerAttachment[] | undefined {
  if (!attachments?.length) return undefined
  return attachments.map((item) => {
    const content = item.content
    if (!content) {
      return {
        path: item.path,
        mimeType: item.mimeType,
        virtual: item.virtual,
      }
    }
    // Keep text snippets; drop bulky image data URLs from localStorage.
    if (content.startsWith('data:')) {
      return {
        path: item.path,
        mimeType: item.mimeType ?? (content.startsWith('data:image/') ? 'image/' : undefined),
        virtual: item.virtual,
      }
    }
    return {
      path: item.path,
      mimeType: item.mimeType,
      virtual: item.virtual,
      content: content.length > 24_000 ? content.slice(0, 24_000) : content,
    }
  })
}

function sanitizeItems(items: ChatTranscriptItem[]): ChatTranscriptItem[] {
  const out: ChatTranscriptItem[] = []
  for (const item of items) {
    if (item.kind === 'thinking') {
      if (!item.text.trim()) continue
      out.push({
        id: item.id === 'thinking' ? nowId('th') : item.id,
        kind: 'thinking',
        text: item.text,
        streaming: false,
      })
      continue
    }
    if (item.kind === 'assistant') {
      if (!item.text.trim()) continue
      out.push({
        id: item.id === 'streaming' ? nowId('a') : item.id,
        kind: 'assistant',
        text: item.text,
      })
      continue
    }
    if (item.kind === 'tool') {
      out.push({
        ...item,
        done: true,
        summary: item.summary || 'done',
      })
      continue
    }
    if (item.kind === 'user') {
      out.push({
        ...item,
        attachments: sanitizeAttachments(item.attachments),
      })
      continue
    }
    out.push(item)
  }
  return out.slice(-MAX_ITEMS_PER_SESSION)
}

function isSession(value: unknown): value is ChatSession {
  if (!value || typeof value !== 'object') return false
  const session = value as ChatSession
  return (
    typeof session.id === 'string' &&
    typeof session.title === 'string' &&
    typeof session.mode === 'string' &&
    typeof session.createdAt === 'number' &&
    typeof session.updatedAt === 'number' &&
    Array.isArray(session.items)
  )
}

function readPersisted(projectKey: string): PersistedBlob | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${projectKey}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return null
    const blob = parsed as PersistedBlob
    if (!Array.isArray(blob.sessions) || typeof blob.activeId !== 'string') return null
    const sessions = blob.sessions.filter(isSession).map((session) => ({
      ...session,
      favorite: session.favorite === true,
      items: sanitizeItems(session.items),
    }))
    if (sessions.length === 0) return null
    const activeId = sessions.some((session) => session.id === blob.activeId)
      ? blob.activeId
      : sessions[0]?.id
    return { activeId, sessions }
  } catch {
    return null
  }
}

function writePersisted(projectKey: string, blob: PersistedBlob): void {
  try {
    const sessions = blob.sessions.slice(0, MAX_SESSIONS).map((session) => ({
      ...session,
      items: sanitizeItems(session.items),
    }))
    localStorage.setItem(
      `${STORAGE_PREFIX}${projectKey}`,
      JSON.stringify({ activeId: blob.activeId, sessions } satisfies PersistedBlob)
    )
  } catch {
    /* private browsing / quota */
  }
}

function projectKeyFromRoot(rootPath: string | null | undefined): string {
  const trimmed = rootPath?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : 'global'
}

type Listener = () => void

class ChatSessionStore {
  private projectKey = 'global'
  private sessions: ChatSession[] = [createEmptySession()]
  private activeId = this.sessions[0]?.id
  private turnBySessionId = new Map<string, SessionTurnState>()
  private usageBySessionId = new Map<string, SidecarUsagePayload>()
  private composerInput = ''
  private composerAttachments: ComposerAttachment[] = []
  private composerFocusNonce = 0
  private editingMessageId: string | null = null
  private listeners = new Set<Listener>()
  private persistTimer: ReturnType<typeof setTimeout> | null = null
  private hydrated = false
  private snapshot: ChatSessionStoreSnapshot = this.buildSnapshot()

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot(): ChatSessionStoreSnapshot {
    return this.snapshot
  }

  getActiveSession(): ChatSession {
    const active = this.sessions.find((session) => session.id === this.activeId)
    if (active) return active
    const fallback = this.sessions[0]
    if (!fallback) throw new Error('No chat sessions available')
    return fallback
  }

  getSessionPhase(sessionId: string): ChatSessionPhase {
    const session = this.sessions.find((entry) => entry.id === sessionId)
    if (!session) return 'idle'
    return deriveSessionPhase(this.getTurn(sessionId), session.items)
  }

  isSessionBusy(sessionId: string): boolean {
    const turn = this.getTurn(sessionId)
    return (
      turn.phase === 'running' ||
      turn.phase === 'approval' ||
      turn.pendingApproval != null ||
      turn.pendingChoice != null
    )
  }

  getDraftText(sessionId = this.activeId): string {
    return this.getTurn(sessionId).draftText
  }

  getThinkingText(sessionId = this.activeId): string {
    return this.getTurn(sessionId).thinkingText
  }

  getPendingApprovalForSession(sessionId: string): PendingApproval | null {
    return this.getTurn(sessionId).pendingApproval
  }

  getComposerInput(): string {
    return this.composerInput
  }

  getComposerAttachments(): ComposerAttachment[] {
    return this.composerAttachments
  }

  setDraftText(text: string, sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({ ...turn, draftText: text }))
  }

  setThinkingText(text: string, sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({ ...turn, thinkingText: text }))
  }

  setActiveModelId(modelId: string | null, sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({ ...turn, activeModelId: modelId }))
  }

  getActiveModelId(sessionId = this.activeId): string | null {
    return this.getTurn(sessionId).activeModelId
  }

  setComposerInput(text: string): void {
    this.composerInput = text
  }

  setComposerAttachments(attachments: ComposerAttachment[]): void {
    this.composerAttachments = attachments
  }

  clearComposer(): void {
    this.composerInput = ''
    this.composerAttachments = []
  }

  /**
   * Attach external context (e.g. terminal selection) and focus the composer.
   * Emits so the sidebar composer remounts draft state via focusNonce.
   */
  addComposerAttachment(attachment: ComposerAttachment): void {
    const next = this.composerAttachments.some((item) => item.path === attachment.path)
      ? this.composerAttachments.map((item) => (item.path === attachment.path ? attachment : item))
      : [...this.composerAttachments, attachment]
    this.composerAttachments = next
    this.composerFocusNonce += 1
    this.emit()
  }

  /** Append an @mention token and register the project file for send-time resolution. */
  addComposerMention(relativePath: string, label: string): void {
    const current = this.composerInput
    const needsSpace = current.length > 0 && !/\s$/.test(current)
    this.composerInput = `${needsSpace ? `${current} ` : current}@${label} `
    if (!this.composerAttachments.some((item) => item.path === relativePath)) {
      this.composerAttachments = [...this.composerAttachments, { path: relativePath }]
    }
    this.composerFocusNonce += 1
    this.emit()
  }

  getEditingMessageId(): string | null {
    return this.editingMessageId
  }

  beginEditUserMessage(messageId: string): boolean {
    const session = this.getActiveSession()
    const item = session.items.find((entry) => entry.id === messageId && entry.kind === 'user')
    if (item?.kind !== 'user') return false
    this.editingMessageId = messageId
    this.composerInput = item.text
    this.composerAttachments = item.attachments ? [...item.attachments] : []
    this.composerFocusNonce += 1
    this.emit()
    return true
  }

  cancelEditUserMessage(): void {
    if (!this.editingMessageId) return
    this.editingMessageId = null
    this.clearComposer()
    this.emit()
  }

  truncateFromMessage(messageId: string): ChatTranscriptItem[] {
    const session = this.getActiveSession()
    const { kept, removed } = truncateItemsFromMessage(session.items, messageId)
    if (removed.length === 0) return []
    this.patchActive((entry) => ({
      ...entry,
      items: kept,
      updatedAt: Date.now(),
    }))
    return removed
  }

  finishEditResend(): void {
    this.editingMessageId = null
    this.emit()
  }

  ensureProject(rootPath: string | null | undefined): void {
    const nextKey = projectKeyFromRoot(rootPath)
    if (this.hydrated && this.projectKey === nextKey) return
    this.flushPersist()
    this.projectKey = nextKey
    const persisted = readPersisted(nextKey)
    if (persisted) {
      this.sessions = persisted.sessions
      this.activeId = persisted.activeId
    } else {
      const session = createEmptySession()
      this.sessions = [session]
      this.activeId = session.id
    }
    this.turnBySessionId = new Map(
      this.sessions.map((entry) => [entry.id, createSessionTurnState()])
    )
    this.clearComposer()
    this.editingMessageId = null
    this.hydrated = true
    this.emit()
  }

  createSession(mode?: AgentMode): ChatSession {
    const session = createEmptySession(mode ?? this.getActiveSession().mode)
    this.turnBySessionId.set(session.id, createSessionTurnState())
    this.sessions = [session, ...this.sessions].slice(0, MAX_SESSIONS)
    this.activeId = session.id
    this.clearComposer()
    this.editingMessageId = null
    this.composerFocusNonce += 1
    this.schedulePersist()
    this.emit()
    return session
  }

  selectSession(id: string): void {
    if (id === this.activeId) return
    if (!this.sessions.some((session) => session.id === id)) return
    this.editingMessageId = null
    this.activeId = id
    this.schedulePersist()
    this.emit()
  }

  deleteSession(id: string): void {
    if (this.sessions.length <= 1) {
      const session = createEmptySession(this.getActiveSession().mode)
      this.sessions = [session]
      this.activeId = session.id
      this.turnBySessionId = new Map([[session.id, createSessionTurnState()]])
      this.usageBySessionId.delete(id)
      this.clearComposer()
      this.editingMessageId = null
      this.schedulePersist()
      this.emit()
      return
    }
    const next = this.sessions.filter((session) => session.id !== id)
    if (this.activeId === id) {
      this.activeId = next[0]?.id
      this.editingMessageId = null
    }
    this.turnBySessionId.delete(id)
    this.usageBySessionId.delete(id)
    this.sessions = next
    this.schedulePersist()
    this.emit()
  }

  setMode(mode: AgentMode): void {
    this.patchActive((session) => ({ ...session, mode, updatedAt: Date.now() }))
  }

  setStatus(status: string, sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({ ...turn, statusText: status }))
  }

  setBusy(busy: boolean, sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({
      ...turn,
      phase: busy ? 'running' : turn.phase === 'running' ? 'idle' : turn.phase,
      softChoice: busy ? null : turn.softChoice,
    }))
  }

  setSessionPhase(phase: ChatSessionPhase, sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({ ...turn, phase }))
  }

  setError(error: string | null, sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({
      ...turn,
      error,
      phase: error ? 'error' : turn.phase === 'error' ? 'idle' : turn.phase,
    }))
  }

  setUsage(usage: SidecarUsagePayload | null, sessionId = this.activeId): void {
    if (usage) this.usageBySessionId.set(sessionId, usage)
    else this.usageBySessionId.delete(sessionId)
    this.emit()
  }

  getUsage(sessionId = this.activeId): SidecarUsagePayload | null {
    return this.usageBySessionId.get(sessionId) ?? null
  }

  setPendingApproval(pending: PendingApproval | null, sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({
      ...turn,
      pendingApproval: pending,
      pendingChoice: pending ? null : turn.pendingChoice,
      softChoice: pending ? null : turn.softChoice,
      // After approve/reject the agent keeps working until assistantDone.
      phase: pending ? 'approval' : turn.phase === 'approval' ? 'running' : turn.phase,
    }))
  }

  setPendingChoice(pending: PendingChoice | null, sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({
      ...turn,
      pendingChoice: pending,
      softChoice: pending ? null : turn.softChoice,
      // After the user answers, the agent turn continues — keep Stop enabled.
      phase: pending ? 'choice' : turn.phase === 'choice' ? 'running' : turn.phase,
    }))
  }

  setSoftChoice(softChoice: SoftChoicePrompt | null, sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({
      ...turn,
      softChoice: turn.pendingChoice || turn.pendingApproval ? null : softChoice,
      phase:
        softChoice && !turn.pendingChoice && !turn.pendingApproval
          ? turn.phase === 'running'
            ? 'running'
            : 'choice'
          : turn.phase === 'choice' && !turn.pendingChoice
            ? 'answered'
            : turn.phase,
    }))
  }

  clearSoftChoice(sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({
      ...turn,
      softChoice: null,
      phase: turn.phase === 'choice' && !turn.pendingChoice ? 'answered' : turn.phase,
    }))
  }

  markSessionAnswered(sessionId = this.activeId): void {
    this.patchTurn(sessionId, (turn) => ({
      ...turn,
      phase: turn.softChoice || turn.pendingChoice ? 'choice' : 'answered',
      pendingApproval: null,
      error: null,
    }))
  }

  resetSessionTurn(sessionId: string): void {
    this.turnBySessionId.set(sessionId, createSessionTurnState())
    this.emit()
  }

  setSessionTitle(sessionId: string, title: string): void {
    const cleaned = sanitizeSessionTitle(title)
    if (!cleaned) return
    let changed = false
    this.sessions = this.sessions.map((session) => {
      if (session.id !== sessionId) return session
      changed = true
      return { ...session, title: cleaned, updatedAt: Date.now() }
    })
    if (!changed) return
    this.schedulePersist()
    this.emit()
  }

  toggleFavorite(sessionId: string): void {
    let changed = false
    this.sessions = this.sessions.map((session) => {
      if (session.id !== sessionId) return session
      changed = true
      return { ...session, favorite: !session.favorite, updatedAt: Date.now() }
    })
    if (!changed) return
    this.schedulePersist()
    this.emit()
  }

  setItems(
    updater: (prev: ChatTranscriptItem[]) => ChatTranscriptItem[],
    sessionId = this.activeId
  ): void {
    this.patchSession(sessionId, (session) => {
      const items = updater(session.items)
      const title =
        session.title === defaultTitle()
          ? (() => {
              const firstUser = items.find((item) => item.kind === 'user')
              return firstUser && firstUser.kind === 'user'
                ? titleFromPrompt(firstUser.text)
                : session.title
            })()
          : session.title
      return {
        ...session,
        title,
        items,
        updatedAt: Date.now(),
      }
    })
  }

  private buildSnapshot(): ChatSessionStoreSnapshot {
    const activeTurn = this.getTurn(this.activeId)
    const sessionPhases = Object.fromEntries(
      this.sessions.map((session) => [session.id, this.getSessionPhase(session.id)])
    ) as Record<string, ChatSessionPhase>
    return {
      projectKey: this.projectKey,
      sessions: this.sessions,
      activeId: this.activeId,
      status: activeTurn.statusText,
      busy: this.isSessionBusy(this.activeId),
      error: activeTurn.error,
      pendingApproval: activeTurn.pendingApproval,
      pendingChoice: activeTurn.pendingChoice,
      softChoice: activeTurn.softChoice,
      sessionPhases,
      editingMessageId: this.editingMessageId,
      composerFocusNonce: this.composerFocusNonce,
      usage: this.usageBySessionId.get(this.activeId) ?? null,
    }
  }

  private getTurn(sessionId: string): SessionTurnState {
    let turn = this.turnBySessionId.get(sessionId)
    if (!turn) {
      turn = createSessionTurnState()
      this.turnBySessionId.set(sessionId, turn)
    }
    return turn
  }

  private patchTurn(
    sessionId: string,
    updater: (turn: SessionTurnState) => SessionTurnState
  ): void {
    this.turnBySessionId.set(sessionId, updater(this.getTurn(sessionId)))
    this.emit()
  }

  private patchSession(sessionId: string, updater: (session: ChatSession) => ChatSession): void {
    this.sessions = this.sessions.map((session) =>
      session.id === sessionId ? updater(session) : session
    )
    this.schedulePersist()
    this.emit()
  }

  private patchActive(updater: (session: ChatSession) => ChatSession): void {
    this.patchSession(this.activeId, updater)
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot()
    for (const listener of this.listeners) listener()
  }

  private schedulePersist(): void {
    if (this.persistTimer) clearTimeout(this.persistTimer)
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null
      writePersisted(this.projectKey, {
        activeId: this.activeId,
        sessions: this.sessions,
      })
    }, PERSIST_DEBOUNCE_MS)
  }

  private flushPersist(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer)
      this.persistTimer = null
    }
    if (!this.hydrated) return
    writePersisted(this.projectKey, {
      activeId: this.activeId,
      sessions: this.sessions,
    })
  }
}

export const chatSessionStore = new ChatSessionStore()
