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

export { openExternalUrl } from '~/lib/open-external-url'
