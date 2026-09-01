import type { FitAddon } from '@xterm/addon-fit'
import type { IDisposable, Terminal as XTerm } from '@xterm/xterm'
import { containerHasUsableSize, shouldNotifyPtyResize } from './terminal-xterm-size'

export interface TerminalXtermHost {
  term: XTerm
  fit: FitAddon
  mount: (
    el: HTMLElement,
    onResize: (cols: number, rows: number) => void,
    scrollback?: string
  ) => void
  unmount: () => void
  dispose: () => void
  focus: () => void
  clear: () => void
  selectAll: () => void
  getSelection: () => string
  hasSelection: () => boolean
}

type HostRecord = {
  sessionId: string
  host: TerminalXtermHost
  term: XTerm
  fit: FitAddon
  serialize: { serialize: () => string }
  resizeObserver: ResizeObserver | null
  lastCols: number
  lastRows: number
  /** Last size sent to the PTY (may lag `lastCols` while restore is protected). */
  ptyCols: number
  ptyRows: number
  theme: string
  opened: boolean
  scrollbackApplied: boolean
  /** After restore, drop clear sequences until the user types. */
  protectRestored: boolean
  /** Next size sync is a remount into a new cell (clear line before SIGWINCH). */
  pendingRemountFit: boolean
  /** Buffer PTY bytes until scrollback is painted (avoids shell clear wiping history). */
  gateOpen: boolean
  pendingPty: string[]
  unsubData: () => void
  dataDisposable: IDisposable
  onResize: ((cols: number, rows: number) => void) | null
  onGateOpened: ((flushed: string) => void) | null
}

const hosts = new Map<string, HostRecord>()
/** Restored scrollback frozen until the PTY gate opens (shell init must not append clears). */
const sealedScrollback = new Map<string, string>()
/** Holds xterm DOM while React tears down / rebuilds split layout cells. */
const parking = typeof document !== 'undefined' ? document.createDocumentFragment() : null

/** ESC / BEL — cannot use in `/…/` literals (`noControlCharactersInRegex`). */
const ESC = String.fromCharCode(0x1b)
const BEL = String.fromCharCode(0x07)

const CSI_STRIP_RE = new RegExp(`${ESC}\\[[0-9;?]*[ -/]*[@-~]`, 'g')
const OSC_STRIP_RE = new RegExp(`${ESC}\\][^${BEL}${ESC}]*(?:${BEL}|${ESC}\\\\)`, 'g')
const ESC_STRIP_RE = new RegExp(`${ESC}.`, 'g')

const LEADING_CLEAR_RES = [
  new RegExp(`^${ESC}c`),
  new RegExp(`^${ESC}\\[[?][\\d;]*[lh]`),
  new RegExp(`^${ESC}\\[[0-3]?J`),
  new RegExp(`^${ESC}\\[[0-9;]*H`),
  new RegExp(`^${ESC}\\[[0-9;]*K`),
  /^[\r\n]+/,
] as const

const TRAILING_CLEAR_RE = new RegExp(`${ESC}c|${ESC}\\[[0-3]?J`, 'g')
const ALL_CLEAR_RES = [
  new RegExp(`${ESC}c`, 'g'),
  new RegExp(`${ESC}\\[[0-3]?J`, 'g'),
  new RegExp(`${ESC}\\[[0-9;]*H`, 'g'),
] as const

/**
 * True when scrollback has enough printable content to prefer restore over
 * flushing live shell init (OSC titles / zsh `%` alone do not count).
 */
export function hasVisibleTerminalText(text: string): boolean {
  const visible = text
    .replace(CSI_STRIP_RE, '')
    .replace(OSC_STRIP_RE, '')
    .replace(ESC_STRIP_RE, '')
    .replace(/[\r\n\s%]/g, '')
  return visible.length >= 3
}

/** Strip leading clear/home/erase sequences that login shells emit after spawn/resize. */
export function stripLeadingScreenClears(text: string): string {
  let s = text
  for (let i = 0; i < 32; i++) {
    let next = s
    for (const re of LEADING_CLEAR_RES) {
      next = next.replace(re, '')
    }
    if (next === s) break
    s = next
  }
  return s
}

/**
 * If a prior restore polluted scrollback with a trailing shell clear, keep history
 * before that clear. Only truncates when the clear sits in the last 2KB and after
 * substantial content (avoids eating a user `clear` near the start of a short buffer).
 */
export function stripTrailingShellInitClears(text: string): string {
  if (text.length < 80) return text
  const windowStart = Math.max(0, text.length - 2048)
  const window = text.slice(windowStart)
  TRAILING_CLEAR_RE.lastIndex = 0
  let last = -1
  let match = TRAILING_CLEAR_RE.exec(window)
  while (match) {
    last = match.index
    match = TRAILING_CLEAR_RE.exec(window)
  }
  if (last < 0) return text
  const abs = windowStart + last
  if (abs < 80) return text
  return text.slice(0, abs)
}

/** Remove screen-clear / home sequences anywhere (used while protecting restored history). */
export function stripAllScreenClears(text: string): string {
  let s = text
  for (const re of ALL_CLEAR_RES) {
    s = s.replace(re, '')
  }
  return s
}

/** Freeze store scrollback and keep a clean copy for xterm replay. */
export function sealRestoredScrollback(sessionId: string, text: string): void {
  sealedScrollback.set(sessionId, text)
}

export function isScrollbackSealed(sessionId: string): boolean {
  return sealedScrollback.has(sessionId)
}

export function takeSealedScrollback(sessionId: string): string | undefined {
  return sealedScrollback.get(sessionId)
}

export function isPtyGateOpen(sessionId: string): boolean {
  return hosts.get(sessionId)?.gateOpen ?? false
}

/** ANSI snapshot of the visible + scrollback buffer (for durable persist). */
export function serializeTerminalSession(sessionId: string): string | null {
  const record = hosts.get(sessionId)
  if (!record?.opened) return null
  try {
    return record.serialize.serialize()
  } catch {
    return null
  }
}

function readCssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

function applyTheme(term: XTerm, theme: string): void {
  const isDark = theme === 'dark'
  // Prefer live CSS tokens (already synced on <html>), fall back by mode.
  term.options.theme = {
    background: readCssVar('--background', isDark ? '#0a0a0a' : '#ffffff'),
    foreground: readCssVar('--foreground', isDark ? '#fafafa' : '#0a0a0a'),
    cursor: readCssVar('--foreground', isDark ? '#fafafa' : '#0a0a0a'),
    cursorAccent: readCssVar('--background', isDark ? '#0a0a0a' : '#ffffff'),
    selectionBackground: isDark ? '#334155' : '#cbd5e1',
    selectionForeground: isDark ? '#f8fafc' : '#0f172a',
  }
}

/** Update xterm colors for a live session without remounting. */
export function setTerminalXtermTheme(sessionId: string, theme: string): void {
  const record = hosts.get(sessionId)
  if (!record) return
  if (record.theme === theme) {
    // Still refresh — CSS tokens may have changed with data-theme.
    applyTheme(record.term, theme)
    return
  }
  applyTheme(record.term, theme)
  record.theme = theme
}

/** Refresh every live host after a global theme change. */
export function setAllTerminalXtermThemes(theme: string): void {
  for (const sessionId of hosts.keys()) {
    setTerminalXtermTheme(sessionId, theme)
  }
}

function refreshTerminal(record: HostRecord): void {
  try {
    record.term.refresh(0, Math.max(0, record.term.rows - 1))
  } catch {
    /* older xterm builds */
  }
}

function syncSize(record: HostRecord): void {
  try {
    record.fit.fit()
  } catch {
    return
  }
  const cols = record.term.cols
  const rows = record.term.rows
  if (cols < 2 || rows < 1) return
  const hadSize = record.lastCols > 0 && record.lastRows > 0
  record.lastCols = cols
  record.lastRows = rows
  if (cols === record.ptyCols && rows === record.ptyRows) {
    refreshTerminal(record)
    return
  }
  // Avoid SIGWINCH redraws that clear the screen while restored history is showing.
  // Do notify while the gate is still closed so COLUMNS matches a full-width pane
  // (a sibling 2-way split is ~80 cols; default spawn is also 80).
  if (!shouldNotifyPtyResize(record.protectRestored, record.gateOpen)) {
    refreshTerminal(record)
    return
  }
  record.ptyCols = cols
  record.ptyRows = rows
  // Split/remount changes cols while the cursor still sits after the existing prompt.
  // Oh-my-zsh then reprints the prompt on the same line (and Enter can show zsh's `%`).
  if (record.pendingRemountFit && hadSize) {
    record.pendingRemountFit = false
    record.term.write(`${ESC}[2K\r`)
  }
  record.onResize?.(cols, rows)
  refreshTerminal(record)
}

function openPtyGate(record: HostRecord): void {
  if (record.gateOpen) return
  record.gateOpen = true
  const raw = record.pendingPty.join('')
  record.pendingPty = []

  // Restored scrollback already includes the prior prompt. Shell init (~500+ chars)
  // still contains clears that stripLeading cannot fully remove — discard it.
  let flushed = ''
  if (record.protectRestored) {
    flushed = ''
  } else {
    flushed = stripLeadingScreenClears(raw)
    if (flushed) record.term.write(flushed)
  }

  sealedScrollback.delete(record.sessionId)
  record.onGateOpened?.(flushed)
}

/**
 * Long-lived xterm host per session. Survives React remounts when the split
 * layout tree changes (avoids scrollback replay + spurious PTY SIGWINCH).
 * PTY exit is handled by the terminal store (closes the session).
 */
export async function acquireTerminalXtermHost(
  sessionId: string,
  theme: string,
  options: {
    onData: (data: string) => void
    onPtyData: (handler: (data: string) => void) => () => void
    onGateOpened?: (flushed: string) => void
    cols?: number
    rows?: number
  }
): Promise<TerminalXtermHost> {
  const existing = hosts.get(sessionId)
  if (existing) {
    if (existing.theme !== theme) {
      applyTheme(existing.term, theme)
      existing.theme = theme
    }
    if (options.onGateOpened) existing.onGateOpened = options.onGateOpened
    return existing.host
  }

  const { Terminal } = await import('@xterm/xterm')
  const { FitAddon } = await import('@xterm/addon-fit')
  const { SerializeAddon } = await import('@xterm/addon-serialize')
  await import('@xterm/xterm/css/xterm.css')

  const cols = options.cols && options.cols >= 2 ? options.cols : 80
  const rows = options.rows && options.rows >= 1 ? options.rows : 24
  const term = new Terminal({
    convertEol: true,
    cursorBlink: true,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: 12,
    scrollback: 5000,
    cols,
    rows,
  })
  applyTheme(term, theme)
  const fit = new FitAddon()
  term.loadAddon(fit)
  const serialize = new SerializeAddon()
  term.loadAddon(serialize)

  const record: HostRecord = {
    sessionId,
    host: null as unknown as TerminalXtermHost,
    term,
    fit,
    serialize,
    resizeObserver: null,
    lastCols: cols,
    lastRows: rows,
    ptyCols: 0,
    ptyRows: 0,
    theme,
    opened: false,
    scrollbackApplied: false,
    protectRestored: false,
    pendingRemountFit: false,
    gateOpen: false,
    pendingPty: [],
    unsubData: () => {},
    dataDisposable: term.onData((data) => {
      if (record.protectRestored) {
        record.protectRestored = false
        syncSize(record)
      }
      options.onData(data)
    }),
    onResize: null,
    onGateOpened: options.onGateOpened ?? null,
  }

  record.unsubData = options.onPtyData((data) => {
    if (!record.gateOpen) {
      record.pendingPty.push(data)
      return
    }
    if (record.protectRestored) {
      const cleaned = stripAllScreenClears(data)
      if (cleaned) term.write(cleaned)
      return
    }
    term.write(data)
  })

  const host: TerminalXtermHost = {
    term,
    fit,
    mount(el, onResize, scrollback = '') {
      record.onResize = onResize
      record.resizeObserver?.disconnect()

      const wasOpen = record.opened
      if (!record.opened) {
        term.open(el)
        record.opened = true
      } else if (term.element && term.element.parentElement !== el) {
        el.appendChild(term.element)
      }

      if (wasOpen) record.pendingRemountFit = true

      const applyScrollbackOnce = () => {
        if (record.scrollbackApplied) return
        if (scrollback) {
          const cleaned = stripTrailingShellInitClears(scrollback)
          // Weak restore (OSC title / zsh `%` only) must not block the live prompt.
          if (cleaned && hasVisibleTerminalText(cleaned)) {
            term.write(cleaned)
            record.protectRestored = true
          }
        }
        record.scrollbackApplied = true
      }

      const finishMount = () => {
        if (term.element && term.element.parentElement !== el) return
        // Fit (and SIGWINCH while the gate is closed) before painting history so
        // a full-width group is not stuck at the default 80 columns — the same
        // width a 2-way split pane happens to use.
        syncSize(record)
        applyScrollbackOnce()
        openPtyGate(record)
      }

      const tryFinish = (): boolean => {
        if (!containerHasUsableSize(el.clientWidth, el.clientHeight)) return false
        if (record.scrollbackApplied && record.gateOpen) {
          syncSize(record)
          return true
        }
        finishMount()
        return true
      }

      record.resizeObserver = new ResizeObserver(() => {
        tryFinish()
      })
      record.resizeObserver.observe(el)

      requestAnimationFrame(() => {
        if (tryFinish()) return
        requestAnimationFrame(() => {
          if (tryFinish()) return
          // Last resort: do not leave the gate closed if layout never reports a size.
          if (!record.scrollbackApplied) finishMount()
        })
      })
    },
    unmount() {
      record.resizeObserver?.disconnect()
      record.resizeObserver = null
      record.onResize = null
      if (term.element && parking && term.element.parentElement) {
        parking.appendChild(term.element)
      }
    },
    dispose() {
      record.resizeObserver?.disconnect()
      record.resizeObserver = null
      record.unsubData()
      record.dataDisposable.dispose()
      term.dispose()
      sealedScrollback.delete(sessionId)
      hosts.delete(sessionId)
    },
    focus() {
      term.focus()
    },
    clear() {
      term.clear()
      sealedScrollback.delete(sessionId)
    },
    selectAll() {
      term.selectAll()
    },
    getSelection() {
      return term.getSelection()
    },
    hasSelection() {
      return term.hasSelection()
    },
  }

  record.host = host
  hosts.set(sessionId, record)
  return host
}

export function disposeTerminalXtermHost(sessionId: string): void {
  hosts.get(sessionId)?.host.dispose()
}

export function disposeAllTerminalXtermHosts(): void {
  for (const id of [...hosts.keys()]) {
    disposeTerminalXtermHost(id)
  }
}

export function getTerminalXtermHost(sessionId: string): TerminalXtermHost | null {
  return hosts.get(sessionId)?.host ?? null
}

export function getTerminalHostSize(sessionId: string): { cols: number; rows: number } | null {
  const record = hosts.get(sessionId)
  if (!record || record.lastCols < 2 || record.lastRows < 1) return null
  return { cols: record.lastCols, rows: record.lastRows }
}

/** Refit xterm to its container and force a canvas redraw (e.g. after panel show). */
export function refitTerminalXtermHost(sessionId: string): void {
  const record = hosts.get(sessionId)
  if (!record?.opened) return
  syncSize(record)
}
