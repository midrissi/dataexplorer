import type { CopySessionBrowserId } from './types'

export type CopySessionBrowserOption = {
  id: CopySessionBrowserId
  /** `openUrl` app name for the current OS. */
  openWith: string
}

function platformKind(): 'macos' | 'windows' | 'linux' {
  if (typeof navigator === 'undefined') return 'linux'
  const ua = navigator.userAgent
  if (/Mac/i.test(ua) && !/iPhone|iPad|iPod/i.test(ua)) return 'macos'
  if (/Win/i.test(ua)) return 'windows'
  return 'linux'
}

/** Browsers offered in the “Open with” menu (Safari only on macOS). */
export function copySessionBrowserOptions(): CopySessionBrowserOption[] {
  const platform = platformKind()
  const chrome =
    platform === 'macos' ? 'Google Chrome' : platform === 'windows' ? 'chrome' : 'google-chrome'
  const firefox = platform === 'macos' ? 'Firefox' : 'firefox'
  const edge =
    platform === 'macos' ? 'Microsoft Edge' : platform === 'windows' ? 'msedge' : 'microsoft-edge'
  const options: CopySessionBrowserOption[] = [
    { id: 'chrome', openWith: chrome },
    { id: 'firefox', openWith: firefox },
  ]
  if (platform === 'macos') {
    options.push({ id: 'safari', openWith: 'Safari' })
  }
  options.push({ id: 'edge', openWith: edge })
  return options
}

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
