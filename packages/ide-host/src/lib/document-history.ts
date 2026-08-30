/**
 * Per-document undo/redo for custom UI editors.
 *
 * Stores compact prefix/suffix patches (not full document snapshots) so memory
 * stays proportional to edit size. Adaptive caps + a global budget keep many
 * open tabs cheap.
 */

export type ContentPatch = {
  /** Common prefix length shared by before/after. */
  start: number
  /** Characters removed from `before` after `start`. */
  deleted: string
  /** Characters inserted into `after` after `start`. */
  inserted: string
}

export type DocumentHistoryEntry = {
  patch: ContentPatch
  /** View state captured when the edit was recorded (selection, tab, etc.). */
  viewState: unknown
  /** Estimated retained bytes (deleted + inserted). */
  bytes: number
}

export type DocumentHistorySnapshot = {
  canUndo: boolean
  canRedo: boolean
  generation: number
}

export const EMPTY_HISTORY_SNAPSHOT: DocumentHistorySnapshot = {
  canUndo: false,
  canRedo: false,
  generation: 0,
}

export type PushOptions = {
  /** Merge with the previous step when the key matches within the coalesce window. */
  coalesce?: string
  /** View state at the time of the edit. */
  viewState?: unknown
  /** Now in ms (tests). */
  now?: number
}

export type DocumentHistoryOptions = {
  /** Soft cap on retained patch payload across all documents. Default 12 MiB. */
  globalBudgetBytes?: number
  /** Coalesce window in ms. Default 400. */
  coalesceMs?: number
  /** When inactive and under pressure, keep at most this many steps. Default 5. */
  inactiveTail?: number
}

const DEFAULT_BUDGET = 12 * 1024 * 1024
const DEFAULT_COALESCE_MS = 400
const DEFAULT_INACTIVE_TAIL = 5
const SMALL_FILE = 64 * 1024
const MEDIUM_FILE = 512 * 1024
const LARGE_FILE = 2 * 1024 * 1024

type DocStack = {
  entries: DocumentHistoryEntry[]
  /** Index of the current state in `entries` space: -1 = baseline (no undo). */
  index: number
  generation: number
  lastEditedAt: number
  coalesceKey: string | null
  coalesceAt: number
  /** Content before the current coalesce burst (for recomputing one patch). */
  coalesceBefore: string | null
}

function patchBytes(patch: ContentPatch): number {
  return patch.deleted.length + patch.inserted.length
}

/**
 * Build a compact splice describing how to go from `before` → `after`.
 * Memory ≈ changed middle, not O(file).
 */
export function computeContentPatch(before: string, after: string): ContentPatch | null {
  if (before === after) return null

  let start = 0
  const minLen = Math.min(before.length, after.length)
  while (start < minLen && before.charCodeAt(start) === after.charCodeAt(start)) {
    start += 1
  }

  let endBefore = before.length
  let endAfter = after.length
  while (
    endBefore > start &&
    endAfter > start &&
    before.charCodeAt(endBefore - 1) === after.charCodeAt(endAfter - 1)
  ) {
    endBefore -= 1
    endAfter -= 1
  }

  return {
    start,
    deleted: before.slice(start, endBefore),
    inserted: after.slice(start, endAfter),
  }
}

/** Apply a forward patch (before → after). */
export function applyContentPatch(content: string, patch: ContentPatch): string {
  return (
    content.slice(0, patch.start) +
    patch.inserted +
    content.slice(patch.start + patch.deleted.length)
  )
}

/** Apply the inverse (after → before). */
export function applyInverseContentPatch(content: string, patch: ContentPatch): string {
  return (
    content.slice(0, patch.start) +
    patch.deleted +
    content.slice(patch.start + patch.inserted.length)
  )
}

/** Max undo steps for a document of the given size (after-edit length). */
export function adaptiveMaxSteps(contentLength: number): number {
  if (contentLength >= LARGE_FILE) return 8
  if (contentLength >= MEDIUM_FILE) return 20
  if (contentLength >= SMALL_FILE) return 35
  return 50
}

export class DocumentHistoryManager {
  private readonly stacks = new Map<string, DocStack>()
  private readonly listeners = new Map<string, Set<() => void>>()
  private readonly globalListeners = new Set<() => void>()
  private readonly budget: number
  private readonly coalesceMs: number
  private readonly inactiveTail: number
  private applying = false
  private activePath: string | null = null

  constructor(options?: DocumentHistoryOptions) {
    this.budget = options?.globalBudgetBytes ?? DEFAULT_BUDGET
    this.coalesceMs = options?.coalesceMs ?? DEFAULT_COALESCE_MS
    this.inactiveTail = options?.inactiveTail ?? DEFAULT_INACTIVE_TAIL
  }

  /** True while undo/redo is writing content (callers should not push). */
  isApplying(): boolean {
    return this.applying
  }

  setActivePath(path: string | null): void {
    const prev = this.activePath
    this.activePath = path
    if (prev && prev !== path) {
      this.trimInactive(prev)
    }
  }

  subscribe(path: string, listener: () => void): () => void {
    let set = this.listeners.get(path)
    if (!set) {
      set = new Set()
      this.listeners.set(path, set)
    }
    set.add(listener)
    return () => {
      set?.delete(listener)
      if (set && set.size === 0) this.listeners.delete(path)
    }
  }

  /** Subscribe to any stack change (for canUndo on the active tab). */
  subscribeGlobal(listener: () => void): () => void {
    this.globalListeners.add(listener)
    return () => this.globalListeners.delete(listener)
  }

  private emit(path: string): void {
    this.invalidateSnapshot(path)
    const set = this.listeners.get(path)
    if (set) for (const listener of set) listener()
    for (const listener of this.globalListeners) listener()
  }

  private readonly snapshotCache = new Map<string, DocumentHistorySnapshot>()

  private invalidateSnapshot(path: string): void {
    this.snapshotCache.delete(path)
  }

  /**
   * Cached so `useSyncExternalStore` getSnapshot returns a stable reference
   * until the stack actually changes.
   */
  snapshot(path: string): DocumentHistorySnapshot {
    const cached = this.snapshotCache.get(path)
    if (cached) return cached

    const stack = this.stacks.get(path)
    const next: DocumentHistorySnapshot = stack
      ? {
          canUndo: stack.index >= 0,
          canRedo: stack.index < stack.entries.length - 1,
          generation: stack.generation,
        }
      : EMPTY_HISTORY_SNAPSHOT
    this.snapshotCache.set(path, next)
    return next
  }

  clear(path: string): void {
    if (!this.stacks.has(path)) return
    this.stacks.delete(path)
    this.emit(path)
  }

  clearMatchingPath(absolutePath: string): void {
    const normalized = absolutePath.replace(/\\/g, '/').replace(/\/+$/, '')
    const prefix = `${normalized}/`
    const toClear: string[] = []
    for (const path of this.stacks.keys()) {
      if (path === normalized || path.startsWith(prefix)) toClear.push(path)
    }
    for (const path of toClear) this.clear(path)
  }

  clearAll(): void {
    if (this.stacks.size === 0) return
    const paths = [...this.stacks.keys()]
    this.stacks.clear()
    this.snapshotCache.clear()
    for (const path of paths) this.emit(path)
  }

  /**
   * Record an edit. Returns false if nothing was recorded (noop / applying).
   */
  push(path: string, before: string, after: string, options?: PushOptions): boolean {
    if (this.applying) return false
    if (before === after) return false

    const now = options?.now ?? Date.now()
    const coalesce = options?.coalesce
    let stack = this.stacks.get(path)

    // Coalesce: recompute one patch from the burst start → latest after.
    if (
      stack &&
      coalesce &&
      stack.coalesceKey === coalesce &&
      now - stack.coalesceAt <= this.coalesceMs &&
      stack.coalesceBefore !== null &&
      stack.index >= 0 &&
      stack.index === stack.entries.length - 1
    ) {
      const patch = computeContentPatch(stack.coalesceBefore, after)
      if (!patch) {
        // Reverted to coalesce start — drop the pending step.
        stack.entries.pop()
        stack.index = stack.entries.length - 1
        stack.coalesceKey = null
        stack.coalesceBefore = null
        stack.lastEditedAt = now
        this.emit(path)
        return true
      }
      const entry: DocumentHistoryEntry = {
        patch,
        viewState: options?.viewState,
        bytes: patchBytes(patch),
      }
      stack.entries[stack.index] = entry
      stack.coalesceAt = now
      stack.lastEditedAt = now
      this.trimToCap(path, stack, after.length)
      this.enforceBudget(path)
      this.emit(path)
      return true
    }

    const patch = computeContentPatch(before, after)
    if (!patch) return false

    if (!stack) {
      stack = {
        entries: [],
        index: -1,
        generation: 0,
        lastEditedAt: now,
        coalesceKey: null,
        coalesceAt: 0,
        coalesceBefore: null,
      }
      this.stacks.set(path, stack)
    }

    // Drop redo branch.
    if (stack.index < stack.entries.length - 1) {
      stack.entries = stack.entries.slice(0, stack.index + 1)
    }

    const entry: DocumentHistoryEntry = {
      patch,
      viewState: options?.viewState,
      bytes: patchBytes(patch),
    }
    stack.entries.push(entry)
    stack.index = stack.entries.length - 1
    stack.lastEditedAt = now
    stack.coalesceKey = coalesce ?? null
    stack.coalesceAt = now
    stack.coalesceBefore = coalesce ? before : null

    this.trimToCap(path, stack, after.length)
    this.enforceBudget(path)
    this.emit(path)
    return true
  }

  /**
   * Undo one step. Returns the restored content + viewState, or null if nothing to undo.
   */
  undo(path: string, currentContent: string): { content: string; viewState: unknown } | null {
    const stack = this.stacks.get(path)
    if (!stack || stack.index < 0) return null
    const entry = stack.entries[stack.index]
    if (!entry) return null

    this.applying = true
    try {
      const content = applyInverseContentPatch(currentContent, entry.patch)
      stack.index -= 1
      stack.generation += 1
      stack.coalesceKey = null
      stack.coalesceBefore = null
      this.emit(path)
      return { content, viewState: entry.viewState }
    } finally {
      this.applying = false
    }
  }

  /**
   * Redo one step. Returns the restored content + viewState, or null if nothing to redo.
   */
  redo(path: string, currentContent: string): { content: string; viewState: unknown } | null {
    const stack = this.stacks.get(path)
    if (!stack || stack.index >= stack.entries.length - 1) return null
    const next = stack.entries[stack.index + 1]
    if (!next) return null

    this.applying = true
    try {
      const content = applyContentPatch(currentContent, next.patch)
      stack.index += 1
      stack.generation += 1
      stack.coalesceKey = null
      stack.coalesceBefore = null
      this.emit(path)
      return { content, viewState: next.viewState }
    } finally {
      this.applying = false
    }
  }

  /** Total retained patch bytes (for tests). */
  totalBytes(): number {
    let sum = 0
    for (const stack of this.stacks.values()) {
      for (const entry of stack.entries) sum += entry.bytes
    }
    return sum
  }

  /** Number of documents with a stack (for tests). */
  stackCount(): number {
    return this.stacks.size
  }

  entryCount(path: string): number {
    return this.stacks.get(path)?.entries.length ?? 0
  }

  private trimToCap(path: string, stack: DocStack, contentLength: number): void {
    const max = adaptiveMaxSteps(contentLength)
    while (stack.entries.length > max) {
      stack.entries.shift()
      stack.index = Math.max(-1, stack.index - 1)
    }
    void path
  }

  private trimInactive(path: string): void {
    const stack = this.stacks.get(path)
    if (!stack || stack.entries.length <= this.inactiveTail) return
    if (this.totalBytes() < this.budget * 0.75) return

    const drop = stack.entries.length - this.inactiveTail
    if (drop <= 0) return
    stack.entries = stack.entries.slice(drop)
    stack.index = Math.max(-1, stack.index - drop)
    stack.coalesceKey = null
    stack.coalesceBefore = null
    this.emit(path)
  }

  private enforceBudget(preferKeepPath: string): void {
    while (this.totalBytes() > this.budget && this.stacks.size > 0) {
      // Evict oldest steps from least-recently-edited docs; keep preferKeepPath last.
      let victimPath: string | null = null
      let victimAt = Number.POSITIVE_INFINITY
      for (const [path, stack] of this.stacks) {
        if (path === preferKeepPath) continue
        if (stack.entries.length === 0) continue
        if (stack.lastEditedAt < victimAt) {
          victimAt = stack.lastEditedAt
          victimPath = path
        }
      }
      if (!victimPath) {
        // Only the preferred path left — drop its oldest entry.
        const stack = this.stacks.get(preferKeepPath)
        if (!stack || stack.entries.length === 0) return
        stack.entries.shift()
        stack.index = Math.max(-1, stack.index - 1)
        if (stack.entries.length === 0) this.stacks.delete(preferKeepPath)
        this.emit(preferKeepPath)
        continue
      }
      const stack = this.stacks.get(victimPath)
      if (!stack) continue
      stack.entries.shift()
      stack.index = Math.max(-1, stack.index - 1)
      if (stack.entries.length === 0) {
        this.stacks.delete(victimPath)
      }
      this.emit(victimPath)
    }
  }
}

/** Singleton used by the 4D Code host. */
export const documentHistoryManager = new DocumentHistoryManager()
