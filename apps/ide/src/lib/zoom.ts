/**
 * 4D Code webview zoom (View menu + ⌘/Ctrl +/-/0 and ctrl-wheel).
 * Native `setZoom` when available; factor persisted in localStorage.
 */

export const DESKTOP_ZOOM_MIN = 0.5
export const DESKTOP_ZOOM_MAX = 2
export const DESKTOP_ZOOM_DEFAULT = 1
export const DESKTOP_ZOOM_STEP = 0.1

export const ZOOM_IN_ITEM_ID = 'zoom-in'
export const ZOOM_OUT_ITEM_ID = 'zoom-out'
export const ZOOM_RESET_ITEM_ID = 'zoom-reset'

const ZOOM_STORAGE_KEY = '4d-ide:zoomFactor'

export type DesktopZoomAction = 'in' | 'out' | 'reset'

let currentZoom = DESKTOP_ZOOM_DEFAULT
let applyQueue: Promise<void> = Promise.resolve()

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

/** Wheel ticks closer than this belong to the same trackpad/mouse gesture (incl. inertia). */
export const DESKTOP_WHEEL_ZOOM_GESTURE_IDLE_MS = 400

export type DesktopWheelZoomEvent = {
  deltaY: number
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
  timeStamp?: number
}

type WheelZoomGestureState = {
  lastTime: number
  /** True when this gesture started with ⌘/Ctrl held (user-initiated zoom). */
  zoomGesture: boolean
}

export function createDesktopWheelZoomGestureState(): WheelZoomGestureState {
  return { lastTime: Number.NEGATIVE_INFINITY, zoomGesture: false }
}

/**
 * ⌘/Ctrl + wheel zooms the page (same as browsers).
 * Inertial trackpad ticks after a normal scroll must not zoom if ⌘/Ctrl is pressed mid-coast.
 */
export function desktopZoomActionFromWheel(
  event: DesktopWheelZoomEvent,
  gesture: WheelZoomGestureState = createDesktopWheelZoomGestureState()
): DesktopZoomAction | null {
  const time = event.timeStamp ?? 0
  const isNewGesture = time - gesture.lastTime > DESKTOP_WHEEL_ZOOM_GESTURE_IDLE_MS
  gesture.lastTime = time

  if (event.altKey) {
    gesture.zoomGesture = false
    return null
  }

  const modifierHeld = event.metaKey || event.ctrlKey
  if (isNewGesture) {
    gesture.zoomGesture = modifierHeld
  } else if (!modifierHeld) {
    gesture.zoomGesture = false
  }

  if (!gesture.zoomGesture) return null
  if (!Number.isFinite(event.deltaY) || event.deltaY === 0) return null
  return event.deltaY < 0 ? 'in' : 'out'
}

function persistZoom(factor: number): void {
  try {
    localStorage.setItem(ZOOM_STORAGE_KEY, String(factor))
  } catch {
    /* private browsing / quota */
  }
}

function clearCssZoomFallback(): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.style.removeProperty('zoom')
  root.style.removeProperty('width')
  root.style.removeProperty('height')
  document.body.style.removeProperty('overflow')
}

/**
 * CSS `zoom` alone shrinks/grows the layout box and leaves letterboxing or clips chrome.
 * Compensate width/height so the scaled UI still fills the window (browser / no-permission fallback).
 */
function applyCssZoomFallback(factor: number): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (factor === DESKTOP_ZOOM_DEFAULT) {
    clearCssZoomFallback()
    return
  }
  const layoutPct = `${100 / factor}%`
  root.style.setProperty('zoom', String(factor))
  root.style.width = layoutPct
  root.style.height = layoutPct
  document.body.style.overflow = 'hidden'
}

async function applyWebviewZoom(factor: number): Promise<void> {
  try {
    const { getCurrentWebview } = await import('@tauri-apps/api/webview')
    await getCurrentWebview().setZoom(factor)
    // Clear any leftover CSS fallback from earlier runs without the zoom permission.
    clearCssZoomFallback()
  } catch {
    applyCssZoomFallback(factor)
  }
}

function enqueueZoomApply(factor: number): Promise<void> {
  const run = async () => {
    await applyWebviewZoom(factor)
    persistZoom(factor)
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
    const raw = localStorage.getItem(ZOOM_STORAGE_KEY)
    stored = raw != null ? Number(raw) : undefined
  } catch {
    stored = undefined
  }
  const factor =
    typeof stored === 'number' && Number.isFinite(stored) ? stored : DESKTOP_ZOOM_DEFAULT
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
  const wheelGesture = createDesktopWheelZoomGestureState()
  const onWheel = (event: WheelEvent) => {
    const action = desktopZoomActionFromWheel(event, wheelGesture)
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
