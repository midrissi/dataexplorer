export const IMAGE_ZOOM_MIN = 0.5
export const IMAGE_ZOOM_MAX = 8
export const IMAGE_ZOOM_DEFAULT = 1
export const IMAGE_ZOOM_STEP = 0.25
export const IMAGE_ZOOM_WHEEL_STEP = 0.1

export function clampImageZoom(scale: number): number {
  if (!Number.isFinite(scale)) return IMAGE_ZOOM_DEFAULT
  return Math.min(IMAGE_ZOOM_MAX, Math.max(IMAGE_ZOOM_MIN, Math.round(scale * 100) / 100))
}

export function zoomImageIn(scale: number): number {
  return clampImageZoom(scale + IMAGE_ZOOM_STEP)
}

export function zoomImageOut(scale: number): number {
  return clampImageZoom(scale - IMAGE_ZOOM_STEP)
}

export function zoomImageBy(scale: number, delta: number): number {
  return clampImageZoom(scale + delta)
}

export function wheelZoomDelta(deltaY: number): number {
  if (!Number.isFinite(deltaY) || deltaY === 0) return 0
  return deltaY < 0 ? IMAGE_ZOOM_WHEEL_STEP : -IMAGE_ZOOM_WHEEL_STEP
}

export function imageZoomPercent(scale: number): number {
  return Math.round(clampImageZoom(scale) * 100)
}

export function isImageZoomDefault(scale: number): boolean {
  return clampImageZoom(scale) === IMAGE_ZOOM_DEFAULT
}
