const PRESERVE_LSP_KEY = '4d-ide:preserve-lsp'

/** Mark that the next unload should keep tool4d running (workbench reload). */
export function markPreserveLspOnReload(): void {
  try {
    sessionStorage.setItem(PRESERVE_LSP_KEY, '1')
  } catch {
    /* sessionStorage unavailable */
  }
}

export function shouldPreserveLspOnUnload(): boolean {
  try {
    return sessionStorage.getItem(PRESERVE_LSP_KEY) === '1'
  } catch {
    return false
  }
}

export function clearPreserveLspOnReload(): void {
  try {
    sessionStorage.removeItem(PRESERVE_LSP_KEY)
  } catch {
    /* sessionStorage unavailable */
  }
}
