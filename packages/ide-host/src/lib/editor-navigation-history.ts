/** 1-based editor location, matching Monaco / VS Code. */
export type EditorNavigationEntry = {
  path: string
  line: number
  column: number
}

export const EDITOR_NAVIGATION_MAX_STACK = 50

/** Same-file moves within this many lines update the current entry instead of pushing. */
export const EDITOR_NAVIGATION_LINE_THRESHOLD = 10

function sameLocation(a: EditorNavigationEntry, b: EditorNavigationEntry): boolean {
  return a.path === b.path && a.line === b.line && a.column === b.column
}

function shouldReplace(
  current: EditorNavigationEntry,
  next: EditorNavigationEntry,
  lineThreshold: number
): boolean {
  if (current.path !== next.path) return false
  return Math.abs(current.line - next.line) < lineThreshold
}

/**
 * VS Code-style navigate back/forward stack (file + cursor).
 * @see https://learn.microsoft.com/en-us/visualstudio/ide/navigating-code#navigate-backward-and-navigate-forward-commands
 */
export class EditorNavigationHistory {
  private stack: EditorNavigationEntry[] = []
  private index = -1
  private navigating = false
  private readonly listeners = new Set<() => void>()

  constructor(
    private readonly maxSize = EDITOR_NAVIGATION_MAX_STACK,
    private readonly lineThreshold = EDITOR_NAVIGATION_LINE_THRESHOLD
  ) {}

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(): void {
    for (const listener of this.listeners) listener()
  }

  get current(): EditorNavigationEntry | undefined {
    return this.index >= 0 ? this.stack[this.index] : undefined
  }

  canGoBack(): boolean {
    return this.index > 0
  }

  canGoForward(): boolean {
    return this.index >= 0 && this.index < this.stack.length - 1
  }

  isNavigating(): boolean {
    return this.navigating
  }

  clear(): void {
    this.stack = []
    this.index = -1
    this.navigating = false
    this.emit()
  }

  /**
   * Record a location from user activity (tab switch, cursor jump, go-to-line).
   * Ignored while restoring via goBack/goForward (except updating the current slot).
   */
  notify(entry: EditorNavigationEntry): void {
    const normalized: EditorNavigationEntry = {
      path: entry.path,
      line: Math.max(1, Math.floor(entry.line)),
      column: Math.max(1, Math.floor(entry.column)),
    }

    if (this.navigating) {
      if (this.index >= 0) {
        this.stack[this.index] = normalized
        this.emit()
      }
      return
    }

    const current = this.current
    if (!current) {
      this.stack = [normalized]
      this.index = 0
      this.emit()
      return
    }

    if (sameLocation(current, normalized)) return

    if (shouldReplace(current, normalized, this.lineThreshold)) {
      this.stack[this.index] = normalized
      this.emit()
      return
    }

    // Drop forward history when branching.
    this.stack = this.stack.slice(0, this.index + 1)
    this.stack.push(normalized)
    if (this.stack.length > this.maxSize) {
      this.stack.shift()
    } else {
      this.index += 1
    }
    this.index = this.stack.length - 1
    this.emit()
  }

  goBack(): EditorNavigationEntry | null {
    if (!this.canGoBack()) return null
    this.index -= 1
    this.emit()
    return this.current ?? null
  }

  goForward(): EditorNavigationEntry | null {
    if (!this.canGoForward()) return null
    this.index += 1
    this.emit()
    return this.current ?? null
  }

  /** Call around restore so notify() does not push while jumping. */
  beginNavigating(): void {
    this.navigating = true
  }

  endNavigating(): void {
    this.navigating = false
  }

  /** Test helper */
  snapshot(): { stack: EditorNavigationEntry[]; index: number } {
    return { stack: this.stack.map((e) => ({ ...e })), index: this.index }
  }
}
