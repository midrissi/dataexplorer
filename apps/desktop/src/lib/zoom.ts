/**
 * Desktop webview zoom (View menu + ⌘/Ctrl +/-/0 and ctrl-wheel).
 * Native `setZoom` is the source of truth; the factor is persisted in the store plugin.
 */

export const DESKTOP_ZOOM_MIN = 0.5
export const DESKTOP_ZOOM_MAX = 2
export const DESKTOP_ZOOM_DEFAULT = 1
export const DESKTOP_ZOOM_STEP = 0.1

export const ZOOM_IN_ITEM_ID = 'zoom-in'
export const ZOOM_OUT_ITEM_ID = 'zoom-out'
export const ZOOM_RESET_ITEM_ID = 'zoom-reset'

const PREFS_FILE = 'preferences.json'
const ZOOM_KEY = 'zoomFactor'

export type DesktopZoomAction = 'in' | 'out' | 'reset'

type PrefsStore = {
  get: (key: string) => Promise<unknown>
  set: (key: string, value: unknown) => Promise<void>
}

let prefsStore: PrefsStore | null = null
let currentZoom = DESKTOP_ZOOM_DEFAULT
let applyQueue: Promise<void> = Promise.resolve()

async function getPrefsStore(): Promise<PrefsStore> {
  if (!prefsStore) {
    const { load } = await import('@tauri-apps/plugin-store')
    prefsStore = await load(PREFS_FILE, {
      defaults: {},
      autoSave: true,
    })
  }
  return prefsStore
}

export function clampDesktopZoom(scale: number): number {
  if (!Number.isFinite(scale)) return DESKTOP_ZOOM_DEFAULT
  return Math.min(DESKTOP_ZOOM_MAX, Math.max(DESKTOP_ZOOM_MIN, Math.round(scale * 100) / 100))
}

export function zoomDesktopIn(scale: number): number {
  return clampDesktopZoom(scale + DESKTOP_ZOOM_STEP)
}

export function zoomDesktopOut(scale: number): number {
  return clampDesktopZoom(scale - DESKTOP_ZOOM_STEP)
}

export function desktopZoomPercent(scale: number): number {
  return Math.round(clampDesktopZoom(scale) * 100)
}

export function isDesktopZoomDefault(scale: number): boolean {
  return clampDesktopZoom(scale) === DESKTOP_ZOOM_DEFAULT
}

export function nextDesktopZoom(scale: number, action: DesktopZoomAction): number {
  if (action === 'in') return zoomDesktopIn(scale)
  if (action === 'out') return zoomDesktopOut(scale)
  return DESKTOP_ZOOM_DEFAULT
}

export function getDesktopZoomFactor(): number {
  return currentZoom
}

/** Browser-style zoom shortcuts: ⌘/Ctrl + =/+/-, ⌘/Ctrl + 0. */
export function desktopZoomActionFromKeyboard(event: {
  key: string
  code?: string
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  defaultPrevented?: boolean
  isComposing?: boolean
}): DesktopZoomAction | null {
  if (event.defaultPrevented || event.isComposing) return null
  if (!(event.metaKey || event.ctrlKey) || event.altKey) return null

  const key = event.key
  const code = event.code ?? ''

  if (key === '=' || key === '+' || code === 'NumpadAdd' || code === 'Equal') {
    return 'in'
  }
  if (key === '-' || key === '_' || code === 'NumpadSubtract' || code === 'Minus') {
    return 'out'
  }
  if (event.shiftKey) return null
  if (key === '0' || code === 'Numpad0' || code === 'Digit0') {
    return 'reset'
  }
  return null
}

/** ⌘/Ctrl + wheel zooms the page (same as browsers). */
export function desktopZoomActionFromWheel(event: {
  deltaY: number
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
}): DesktopZoomAction | null {
  if (!(event.metaKey || event.ctrlKey) || event.altKey) return null
  if (!Number.isFinite(event.deltaY) || event.deltaY === 0) return null
  return event.deltaY < 0 ? 'in' : 'out'
}

async function persistZoom(factor: number): Promise<void> {
  try {
    const store = await getPrefsStore()
    await store.set(ZOOM_KEY, factor)
  } catch {
    // Store plugin may be unavailable outside Tauri.
  }
}

async function applyWebviewZoom(factor: number): Promise<void> {
  try {
    const { getCurrentWebview } = await import('@tauri-apps/api/webview')
    await getCurrentWebview().setZoom(factor)
  } catch {
    // Permission missing or not running under Tauri — CSS zoom is a last resort.
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('zoom', String(factor))
    }
  }
}

function enqueueZoomApply(factor: number): Promise<void> {
  const run = async () => {
    await applyWebviewZoom(factor)
    await persistZoom(factor)
  }
  applyQueue = applyQueue.then(run, run)
  return applyQueue
}

export async function setDesktopZoomFactor(factor: number): Promise<number> {
  const next = clampDesktopZoom(factor)
  currentZoom = next
  await enqueueZoomApply(next)
  return next
}

export async function applyDesktopZoomAction(action: DesktopZoomAction): Promise<number> {
  return setDesktopZoomFactor(nextDesktopZoom(currentZoom, action))
}

export async function restoreDesktopZoom(): Promise<number> {
  let stored: unknown
  try {
    const store = await getPrefsStore()
    stored = await store.get(ZOOM_KEY)
  } catch {
    stored = undefined
  }
  const factor = typeof stored === 'number' ? stored : DESKTOP_ZOOM_DEFAULT
  return setDesktopZoomFactor(factor)
}

/** Key + wheel listeners so zoom works even when menu accelerators miss the webview. */
export function bindDesktopZoomInput(): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    const action = desktopZoomActionFromKeyboard(event)
    if (!action) return
    event.preventDefault()
    void applyDesktopZoomAction(action)
  }
  const onWheel = (event: WheelEvent) => {
    const action = desktopZoomActionFromWheel(event)
    if (!action) return
    event.preventDefault()
    void applyDesktopZoomAction(action)
  }
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('wheel', onWheel, { capture: true, passive: false })
  return () => {
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('wheel', onWheel, true)
  }
}
