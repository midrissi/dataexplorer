import type { CopySessionBridge, CopySessionCallbackPayload } from '~/lib/copy-session'
import { COPY_SESSION_DEEP_LINK, parseCopySessionDeepLink } from '~/lib/copy-session'

function firstMatchingPayload(
  urls: string[] | null | undefined,
  expectedState: string
): CopySessionCallbackPayload | null {
  if (!urls) return null
  for (const url of urls) {
    const payload = parseCopySessionDeepLink(url)
    if (payload?.state === expectedState) return payload
  }
  return null
}

export function createMobileCopySessionBridge(): CopySessionBridge {
  return {
    async start() {
      return {
        state: crypto.randomUUID(),
        callbackUrl: COPY_SESSION_DEEP_LINK,
      }
    },
    wait(expectedState, signal) {
      return new Promise((resolve, reject) => {
        let unlisten: (() => void) | undefined
        let settled = false
        const finish = (fn: () => void) => {
          if (settled) return
          settled = true
          signal.removeEventListener('abort', onAbort)
          unlisten?.()
          fn()
        }
        const onAbort = () => {
          finish(() => reject(new DOMException('Aborted', 'AbortError')))
        }
        if (signal.aborted) {
          onAbort()
          return
        }
        signal.addEventListener('abort', onAbort)

        void import('@tauri-apps/plugin-deep-link')
          .then(async ({ getCurrent, onOpenUrl }) => {
            const initial = firstMatchingPayload(await getCurrent(), expectedState)
            if (initial) {
              finish(() => resolve(initial))
              return
            }
            unlisten = await onOpenUrl((urls) => {
              const payload = firstMatchingPayload(urls, expectedState)
              if (payload) finish(() => resolve(payload))
            })
            if (settled) unlisten?.()
          })
          .catch((err: unknown) => {
            finish(() => reject(err instanceof Error ? err : new Error(String(err))))
          })
      })
    },
    async cancel() {},
  }
}
