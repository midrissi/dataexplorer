import { describe, expect, it } from 'bun:test'
import { clampDialogSize, defaultFilePickerSize, resolveFilePickerSize } from './dialog-resize'

describe('dialog resize', () => {
  it('clamps to min and max', () => {
    expect(
      clampDialogSize(
        { width: 10, height: 10 },
        { minWidth: 100, minHeight: 80, maxWidth: 400, maxHeight: 300 }
      )
    ).toEqual({ width: 100, height: 80 })
    expect(
      clampDialogSize(
        { width: 9999, height: 9999 },
        { minWidth: 100, minHeight: 80, maxWidth: 400, maxHeight: 300 }
      )
    ).toEqual({ width: 400, height: 300 })
  })

  it('uses a narrower default without preview', () => {
    const withPreview = defaultFilePickerSize(true, { width: 1600, height: 1000 })
    const without = defaultFilePickerSize(false, { width: 1600, height: 1000 })
    expect(without.width).toBeLessThan(withPreview.width)
  })

  it('resolveFilePickerSize uses saved when present', () => {
    const viewport = { width: 1600, height: 1000 }
    const saved = { width: 700, height: 500 }
    expect(resolveFilePickerSize(false, saved, viewport)).toEqual(saved)
    expect(resolveFilePickerSize(true, saved, viewport)).toEqual(saved)
    expect(resolveFilePickerSize(false, null, viewport)).toEqual(
      defaultFilePickerSize(false, viewport)
    )
  })
})
