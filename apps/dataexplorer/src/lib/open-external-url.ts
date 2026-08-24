/** Open a URL in the system browser (Tauri opener, otherwise `window.open`). */
export async function openExternalUrl(url: string, openWith?: string): Promise<void> {
  try {
    const { isTauri } = await import('~/lib/platform')
    if (isTauri()) {
      const { openUrl } = await import('@tauri-apps/plugin-opener')
      if (openWith) {
        await openUrl(url, openWith)
      } else {
        await openUrl(url)
      }
      return
    }
  } catch (error) {
    console.error('Failed to open URL via opener', url, error)
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

export function isExternalBrowserUrl(href: string): boolean {
  try {
    const url = new URL(
      href,
      typeof window !== 'undefined' ? window.location.href : 'https://local.invalid'
    )
    if (url.protocol !== 'http:' && url.protocol !== 'https:' && url.protocol !== 'mailto:') {
      return false
    }
    if (typeof window !== 'undefined' && url.origin === window.location.origin) return false
    return true
  } catch {
    return false
  }
}

/**
 * WebView ignores `target="_blank"`. Intercept external `<a>` clicks and open
 * them with the system browser.
 */
export function bindExternalLinkClicks(): () => void {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const target = event.target
    if (!(target instanceof Element)) return
    const anchor = target.closest('a[href]')
    if (!(anchor instanceof HTMLAnchorElement)) return
    const href = anchor.getAttribute('href')
    if (!href || !isExternalBrowserUrl(href)) return
    event.preventDefault()
    void openExternalUrl(new URL(href, window.location.href).href)
  }
  // Capture so this runs once before React (portaled tooltips sit outside the React root).
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}
