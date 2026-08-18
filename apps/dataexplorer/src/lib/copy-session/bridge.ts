import type { CopySessionCallbackPayload, CopySessionStartResult } from './types'

/**
 * Platform implementation for receiving a copied 4D session.
 * Desktop: loopback HTTP listener. Mobile: custom URL scheme.
 */
export type CopySessionBridge = {
  start: (expectedOrigin: string) => Promise<CopySessionStartResult>
  wait: (state: string, signal: AbortSignal) => Promise<CopySessionCallbackPayload>
  cancel: () => Promise<void>
}
