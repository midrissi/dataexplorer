export type DialogResizeAxis = 'width' | 'height' | 'both'

export type DialogSize = { width: number; height: number }

export function clampDialogSize(
  size: DialogSize,
  bounds: { minWidth: number; minHeight: number; maxWidth: number; maxHeight: number }
): DialogSize {
  return {
    width: Math.min(bounds.maxWidth, Math.max(bounds.minWidth, Math.round(size.width))),
    height: Math.min(bounds.maxHeight, Math.max(bounds.minHeight, Math.round(size.height))),
  }
}

export function defaultFilePickerSize(showPreview: boolean, viewport = getViewport()): DialogSize {
  const maxWidth = Math.max(320, viewport.width - 32)
  const maxHeight = Math.max(280, viewport.height - 32)
  return clampDialogSize(
    {
      width: Math.min(viewport.width * 0.96, showPreview ? 72 * 16 : 56 * 16),
      height: Math.min(viewport.height * 0.8, showPreview ? 42 * 16 : 40 * 16),
    },
    { minWidth: 480, minHeight: 320, maxWidth, maxHeight }
  )
}

export function filePickerSizeBounds(viewport = getViewport()) {
  return {
    minWidth: 480,
    minHeight: 320,
    maxWidth: Math.max(480, viewport.width - 32),
    maxHeight: Math.max(320, viewport.height - 32),
  }
}

export function resolveFilePickerSize(
  showPreview: boolean,
  saved: DialogSize | null | undefined,
  viewport = getViewport()
): DialogSize {
  const fallback = defaultFilePickerSize(showPreview, viewport)
  if (!saved) return fallback
  return clampDialogSize(saved, filePickerSizeBounds(viewport))
}

function getViewport() {
  if (typeof window === 'undefined') return { width: 1280, height: 800 }
  return { width: window.innerWidth, height: window.innerHeight }
}
