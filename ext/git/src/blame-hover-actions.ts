/**
 * Capture clicks on Monaco hover links for blame (http(s) + copy-SHA command URIs).
 * Avoids importing `monaco-editor` into the git extension (dual-instance risk).
 */

type OpenExternal = (url: string) => void | Promise<void>

const COPY_CMD = 'command:4d.git.copyCommitHash?'

let installed = false
let openExternal: OpenExternal | null = null

function parseCopyHash(href: string): string | null {
  if (!href.startsWith(COPY_CMD) && !href.startsWith('command:4d.git.copyCommitHash?')) {
    return null
  }
  const q = href.indexOf('?')
  if (q < 0) return null
  try {
    const parsed = JSON.parse(decodeURIComponent(href.slice(q + 1))) as unknown
    const args = Array.isArray(parsed) ? parsed : [parsed]
    return typeof args[0] === 'string' ? args[0] : null
  } catch {
    return null
  }
}

function onClick(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Element)) return
  const anchor = target.closest('a')
  if (!anchor) return
  const href = anchor.getAttribute('href')
  if (!href) return

  const hash = parseCopyHash(href)
  if (hash) {
    event.preventDefault()
    event.stopPropagation()
    void navigator.clipboard.writeText(hash).catch(() => {})
    return
  }

  if (href.startsWith('http://') || href.startsWith('https://')) {
    // Only intercept links inside Monaco hover widgets.
    if (!anchor.closest('.monaco-hover')) return
    event.preventDefault()
    event.stopPropagation()
    void openExternal?.(href)
  }
}

export function ensureBlameHoverClickHandler(openUrl: OpenExternal): void {
  openExternal = openUrl
  if (installed) return
  installed = true
  globalThis.document.addEventListener('click', onClick, true)
}
