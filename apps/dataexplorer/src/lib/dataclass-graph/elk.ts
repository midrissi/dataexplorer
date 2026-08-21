import ELK, { type ELK as ElkInstance } from 'elkjs/lib/elk.bundled.js'

let elk: ElkInstance | null = null

/**
 * Main-thread ELK (bundled). The worker + `?url` build hangs in Vite
 * (`/…/@fs/…/elk-worker.min.js` never answers), which left Flows auto-organize spinning forever.
 */
export function getElk(): ElkInstance {
  if (!elk) {
    elk = new ELK()
  }
  return elk
}

export function terminateElkWorker(): void {
  try {
    elk?.terminateWorker()
  } catch {
    /* bundled build may not expose a worker */
  }
  elk = null
}
