import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import type {
  CopySessionBridge,
  CopySessionCallbackPayload,
  CopySessionStartResult,
} from '~/lib/copy-session'
import { parseCopySessionPayload } from '~/lib/copy-session'

const RECEIVED_EVENT = 'copy-session-received'

export function createDesktopCopySessionBridge(): CopySessionBridge {
  return {
    async start(expectedOrigin) {
      return invoke<CopySessionStartResult>('start_copy_session_listener', { expectedOrigin })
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
        void listen<CopySessionCallbackPayload>(RECEIVED_EVENT, (event) => {
          const payload = parseCopySessionPayload(event.payload) ?? event.payload
          if (payload.state !== expectedState) return
          finish(() => resolve(payload))
        }).then((unlistenFn) => {
          unlisten = unlistenFn
          if (settled) unlistenFn()
        })
      })
    },
    async cancel() {
      await invoke('cancel_copy_session_listener')
    },
  }
}
