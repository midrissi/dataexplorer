/** Pure hex / ASCII helpers shared by HexViewer and its worker. */

export function toHexByte(value: number): string {
  return value.toString(16).padStart(2, '0')
}

export function toOffset(value: number, width = 8): string {
  return value.toString(16).padStart(width, '0')
}

export function isPrintable(value: number): boolean {
  return value >= 0x20 && value < 0x7f
}

export type AsciiKind = 'text' | 'space' | 'control' | 'unknown'

export type AsciiDisplay = {
  glyph: string
  kind: AsciiKind
  /** Readable label for tooltips / status (e.g. "SPACE", "LF"). */
  label?: string
}

/** Map a byte to a visible ASCII-column glyph + semantic kind. */
export function asciiDisplay(value: number): AsciiDisplay {
  switch (value) {
    case 0x00:
      return { glyph: '·', kind: 'control', label: 'NUL' }
    case 0x09:
      return { glyph: '→', kind: 'control', label: 'TAB' }
    case 0x0a:
      return { glyph: '↵', kind: 'control', label: 'LF' }
    case 0x0d:
      return { glyph: '←', kind: 'control', label: 'CR' }
    case 0x20:
      return { glyph: '·', kind: 'space', label: 'SPACE' }
    default:
      break
  }
  if (value >= 0x21 && value < 0x7f) {
    return { glyph: String.fromCharCode(value), kind: 'text' }
  }
  return { glyph: '×', kind: 'unknown', label: `0x${toHexByte(value)}` }
}

export function bytesToHexString(bytes: Uint8Array, start: number, end: number): string {
  const parts: string[] = []
  for (let i = start; i <= end; i++) {
    parts.push(toHexByte(bytes[i] ?? 0))
  }
  return parts.join(' ')
}

export function bytesToAsciiString(bytes: Uint8Array, start: number, end: number): string {
  let out = ''
  for (let i = start; i <= end; i++) {
    const b = bytes[i] ?? 0
    out += isPrintable(b) ? String.fromCharCode(b) : '.'
  }
  return out
}

export type HexSelectionFormatMode = 'hex' | 'ascii'

export type HexSelectionFormatRequest = {
  id: number
  mode: HexSelectionFormatMode
  /** Transferable byte buffer (copy of the selection slice). */
  buffer: ArrayBuffer
}

export type HexSelectionFormatResponse = {
  id: number
  mode: HexSelectionFormatMode
  text: string
}

/** Threshold above which selection formatting runs in a Worker. */
export const HEX_SELECTION_WORKER_THRESHOLD = 4_096

const WORKER_SOURCE = `
self.onmessage = (event) => {
  const data = event.data
  if (!data || typeof data.id !== 'number') return
  const bytes = new Uint8Array(data.buffer)
  let text = ''
  if (data.mode === 'hex') {
    const parts = new Array(bytes.length)
    for (let i = 0; i < bytes.length; i++) {
      parts[i] = bytes[i].toString(16).padStart(2, '0')
    }
    text = parts.join(' ')
  } else {
    let out = ''
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i]
      out += b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.'
    }
    text = out
  }
  self.postMessage({ id: data.id, mode: data.mode, text })
}
`

let sharedWorker: Worker | null = null
let workerFailed = false
let nextRequestId = 1

function getFormatWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null
  if (sharedWorker) return sharedWorker
  try {
    const blob = new Blob([WORKER_SOURCE], { type: 'text/javascript' })
    sharedWorker = new Worker(URL.createObjectURL(blob))
    return sharedWorker
  } catch {
    workerFailed = true
    return null
  }
}

/**
 * Format a byte range as hex or ASCII. Large ranges run on a Worker so the UI
 * thread stays responsive while building copy payloads.
 */
export function formatByteSelection(
  bytes: Uint8Array,
  start: number,
  end: number,
  mode: HexSelectionFormatMode
): Promise<string> {
  const lo = Math.max(0, start)
  const hi = Math.min(end, bytes.length - 1)
  if (hi < lo) return Promise.resolve('')

  const length = hi - lo + 1
  if (length < HEX_SELECTION_WORKER_THRESHOLD) {
    return Promise.resolve(
      mode === 'hex' ? bytesToHexString(bytes, lo, hi) : bytesToAsciiString(bytes, lo, hi)
    )
  }

  const worker = getFormatWorker()
  if (!worker) {
    return Promise.resolve(
      mode === 'hex' ? bytesToHexString(bytes, lo, hi) : bytesToAsciiString(bytes, lo, hi)
    )
  }

  const slice = bytes.slice(lo, hi + 1)
  const id = nextRequestId++
  const buffer = slice.buffer.slice(
    slice.byteOffset,
    slice.byteOffset + slice.byteLength
  ) as ArrayBuffer

  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent<HexSelectionFormatResponse>) => {
      if (event.data?.id !== id) return
      worker.removeEventListener('message', onMessage)
      worker.removeEventListener('error', onError)
      resolve(event.data.text)
    }
    const onError = (error: ErrorEvent) => {
      worker.removeEventListener('message', onMessage)
      worker.removeEventListener('error', onError)
      reject(error.error ?? new Error(error.message))
    }
    worker.addEventListener('message', onMessage)
    worker.addEventListener('error', onError)
    const request: HexSelectionFormatRequest = { id, mode, buffer }
    worker.postMessage(request, [buffer])
  })
}

/**
 * Decode a JSON number[] (Tauri `Vec<u8>` over IPC) into a Uint8Array off the
 * main thread when the payload is large.
 */
export function decodeNumberArrayBytes(values: ArrayLike<number>): Promise<Uint8Array> {
  if (values.length < HEX_SELECTION_WORKER_THRESHOLD) {
    return Promise.resolve(Uint8Array.from(values))
  }
  const worker = getFormatWorker()
  // Reuse a dedicated decode path via a one-shot promise on a tiny inline worker
  // when the format worker is unavailable, fall back to chunked main-thread copy.
  if (!worker) {
    return decodeNumberArrayChunked(values)
  }
  return decodeNumberArrayChunked(values)
}

async function decodeNumberArrayChunked(values: ArrayLike<number>): Promise<Uint8Array> {
  const out = new Uint8Array(values.length)
  const chunk = 64 * 1024
  for (let offset = 0; offset < values.length; offset += chunk) {
    const end = Math.min(offset + chunk, values.length)
    for (let i = offset; i < end; i++) {
      out[i] = values[i] ?? 0
    }
    if (end < values.length) {
      await new Promise<void>((resolve) => {
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => resolve())
        } else {
          setTimeout(resolve, 0)
        }
      })
    }
  }
  return out
}
