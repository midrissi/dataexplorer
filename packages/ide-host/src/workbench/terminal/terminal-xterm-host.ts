import type { FitAddon } from '@xterm/addon-fit'
import type { IDisposable, Terminal as XTerm } from '@xterm/xterm'

export interface TerminalXtermHost {
  term: XTerm
  fit: FitAddon
  mount: (el: HTMLElement, onResize: (cols: number, rows: number) => void) => void
  unmount: () => void
  dispose: () => void
  focus: () => void
}

type HostRecord = {
  host: TerminalXtermHost
  term: XTerm
  fit: FitAddon
  resizeObserver: ResizeObserver | null
  lastCols: number
  lastRows: number
  theme: string
  opened: boolean
  scrollbackApplied: boolean
  unsubData: () => void
  dataDisposable: IDisposable
  initialScrollback: string
  onResize: ((cols: number, rows: number) => void) | null
}

const hosts = new Map<string, HostRecord>()
/** Holds xterm DOM while React tears down / rebuilds split layout cells. */
const parking = typeof document !== 'undefined' ? document.createDocumentFragment() : null

function readCssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

function applyTheme(term: XTerm, theme: string): void {
  const isDark = theme === 'dark'
  term.options.theme = {
    background: readCssVar('--background', isDark ? '#0a0a0a' : '#ffffff'),
    foreground: readCssVar('--foreground', isDark ? '#fafafa' : '#0a0a0a'),
    cursor: readCssVar('--foreground', isDark ? '#fafafa' : '#0a0a0a'),
    selectionBackground: isDark ? '#334155' : '#cbd5e1',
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
  if (cols === record.lastCols && rows === record.lastRows) return
  record.lastCols = cols
  record.lastRows = rows
  record.onResize?.(cols, rows)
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
    initialScrollback: string
    onData: (data: string) => void
    onPtyData: (handler: (data: string) => void) => () => void
  }
): Promise<TerminalXtermHost> {
  const existing = hosts.get(sessionId)
  if (existing) {
    if (existing.theme !== theme) {
      applyTheme(existing.term, theme)
      existing.theme = theme
    }
    return existing.host
  }

  const { Terminal } = await import('@xterm/xterm')
  const { FitAddon } = await import('@xterm/addon-fit')
  await import('@xterm/xterm/css/xterm.css')

  const term = new Terminal({
    convertEol: true,
    cursorBlink: true,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: 12,
    scrollback: 5000,
  })
  applyTheme(term, theme)
  const fit = new FitAddon()
  term.loadAddon(fit)

  const unsubData = options.onPtyData((data) => {
    term.write(data)
  })
  const dataDisposable = term.onData((data) => {
    options.onData(data)
  })

  const record: HostRecord = {
    host: null as unknown as TerminalXtermHost,
    term,
    fit,
    resizeObserver: null,
    lastCols: 0,
    lastRows: 0,
    theme,
    opened: false,
    scrollbackApplied: false,
    unsubData,
    dataDisposable,
    initialScrollback: options.initialScrollback,
    onResize: null,
  }

  const host: TerminalXtermHost = {
    term,
    fit,
    mount(el, onResize) {
      record.onResize = onResize
      record.resizeObserver?.disconnect()

      if (!record.opened) {
        term.open(el)
        record.opened = true
        if (!record.scrollbackApplied && record.initialScrollback) {
          term.write(record.initialScrollback)
          record.scrollbackApplied = true
        }
      } else if (term.element) {
        if (term.element.parentElement !== el) {
          el.appendChild(term.element)
        }
      }

      // Defer fit until after layout paints — avoids oversized row counts mid-split.
      requestAnimationFrame(() => {
        syncSize(record)
        requestAnimationFrame(() => syncSize(record))
      })

      record.resizeObserver = new ResizeObserver(() => {
        syncSize(record)
      })
      record.resizeObserver.observe(el)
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
      hosts.delete(sessionId)
    },
    focus() {
      term.focus()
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
