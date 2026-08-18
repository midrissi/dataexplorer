export const DEFAULT_COPY_SESSION_PATH = '/rest/$singleton/CopySession/copySession'

/** Custom URL scheme used by the mobile app to receive a copied session. */
export const COPY_SESSION_DEEP_LINK = 'dataexplorer://copy-session'

export const COPY_SESSION_PATH_STORAGE_VERSION = 'v2'

export const COPY_SESSION_NO_COOKIES = 'NO_COOKIES'

export type CopySessionCallbackPayload = {
  state: string
  cookies: Record<string, string>
  sessionId?: string
}

export type CopySessionStartResult = {
  port?: number
  nonce?: string
  state: string
  callbackUrl: string
}

export type CopySessionBrowserId = 'chrome' | 'firefox' | 'safari' | 'edge'

export type CopySessionStatus = 'idle' | 'waiting' | 'received' | 'error'
