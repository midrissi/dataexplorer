import { describe, expect, it } from 'bun:test'
import {
  clampImageZoom,
  IMAGE_ZOOM_DEFAULT,
  IMAGE_ZOOM_MAX,
  IMAGE_ZOOM_MIN,
  IMAGE_ZOOM_STEP,
  IMAGE_ZOOM_WHEEL_STEP,
  imageZoomPercent,
  isImageZoomDefault,
  wheelZoomDelta,
  zoomImageBy,
  zoomImageIn,
  zoomImageOut,
} from './image-zoom'

describe('image-zoom', () => {
  it('clamps to min and max and replaces non-finite values', () => {
    expect(clampImageZoom(0)).toBe(IMAGE_ZOOM_MIN)
    expect(clampImageZoom(99)).toBe(IMAGE_ZOOM_MAX)
    expect(clampImageZoom(Number.NaN)).toBe(IMAGE_ZOOM_DEFAULT)
    expect(clampImageZoom(Number.POSITIVE_INFINITY)).toBe(IMAGE_ZOOM_DEFAULT)
  })

  it('steps in and out without leaving the allowed range', () => {
    expect(zoomImageIn(1)).toBe(1 + IMAGE_ZOOM_STEP)
    expect(zoomImageOut(1)).toBe(1 - IMAGE_ZOOM_STEP)
    expect(zoomImageIn(IMAGE_ZOOM_MAX)).toBe(IMAGE_ZOOM_MAX)
    expect(zoomImageOut(IMAGE_ZOOM_MIN)).toBe(IMAGE_ZOOM_MIN)
  })

  it('applies a relative delta and maps wheel direction', () => {
    expect(zoomImageBy(1, 0.5)).toBe(1.5)
    expect(wheelZoomDelta(-120)).toBe(IMAGE_ZOOM_WHEEL_STEP)
    expect(wheelZoomDelta(120)).toBe(-IMAGE_ZOOM_WHEEL_STEP)
    expect(wheelZoomDelta(0)).toBe(0)
  })

  it('reports percent and default scale', () => {
    expect(imageZoomPercent(1)).toBe(100)
    expect(imageZoomPercent(1.25)).toBe(125)
    expect(isImageZoomDefault(1)).toBe(true)
    expect(isImageZoomDefault(1.25)).toBe(false)
  })
})
