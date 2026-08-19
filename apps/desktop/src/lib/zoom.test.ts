import { describe, expect, it } from 'bun:test'
import {
  clampDesktopZoom,
  DESKTOP_ZOOM_DEFAULT,
  DESKTOP_ZOOM_MAX,
  DESKTOP_ZOOM_MIN,
  DESKTOP_ZOOM_STEP,
  desktopZoomActionFromKeyboard,
  desktopZoomActionFromWheel,
  desktopZoomPercent,
  isDesktopZoomDefault,
  nextDesktopZoom,
  zoomDesktopIn,
  zoomDesktopOut,
} from './zoom'

describe('desktop zoom', () => {
  it('clamps to min and max and replaces non-finite values', () => {
    expect(clampDesktopZoom(0)).toBe(DESKTOP_ZOOM_MIN)
    expect(clampDesktopZoom(9)).toBe(DESKTOP_ZOOM_MAX)
    expect(clampDesktopZoom(Number.NaN)).toBe(DESKTOP_ZOOM_DEFAULT)
    expect(clampDesktopZoom(Number.POSITIVE_INFINITY)).toBe(DESKTOP_ZOOM_DEFAULT)
  })

  it('steps in and out without leaving the allowed range', () => {
    expect(zoomDesktopIn(1)).toBe(1 + DESKTOP_ZOOM_STEP)
    expect(zoomDesktopOut(1)).toBe(1 - DESKTOP_ZOOM_STEP)
    expect(zoomDesktopIn(DESKTOP_ZOOM_MAX)).toBe(DESKTOP_ZOOM_MAX)
    expect(zoomDesktopOut(DESKTOP_ZOOM_MIN)).toBe(DESKTOP_ZOOM_MIN)
  })

  it('maps actions and reports percent', () => {
    expect(nextDesktopZoom(1, 'in')).toBe(1.1)
    expect(nextDesktopZoom(1, 'out')).toBe(0.9)
    expect(nextDesktopZoom(1.4, 'reset')).toBe(DESKTOP_ZOOM_DEFAULT)
    expect(desktopZoomPercent(1.25)).toBe(125)
    expect(isDesktopZoomDefault(1)).toBe(true)
    expect(isDesktopZoomDefault(1.1)).toBe(false)
  })

  it('parses browser-style keyboard shortcuts', () => {
    const mod = { metaKey: true, ctrlKey: false, altKey: false, shiftKey: false }
    expect(desktopZoomActionFromKeyboard({ ...mod, key: '=' })).toBe('in')
    expect(desktopZoomActionFromKeyboard({ ...mod, key: '+', shiftKey: true })).toBe('in')
    expect(desktopZoomActionFromKeyboard({ ...mod, key: '-' })).toBe('out')
    expect(desktopZoomActionFromKeyboard({ ...mod, key: '0' })).toBe('reset')
    expect(desktopZoomActionFromKeyboard({ ...mod, key: '0', shiftKey: true })).toBe(null)
    expect(desktopZoomActionFromKeyboard({ ...mod, key: 'r' })).toBe(null)
    expect(desktopZoomActionFromKeyboard({ ...mod, key: '=', altKey: true })).toBe(null)
    expect(
      desktopZoomActionFromKeyboard({
        key: '=',
        metaKey: false,
        ctrlKey: true,
        altKey: false,
        shiftKey: false,
      })
    ).toBe('in')
    expect(
      desktopZoomActionFromKeyboard({
        key: '=',
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
      })
    ).toBe(null)
  })

  it('parses ctrl/cmd wheel zoom', () => {
    const mod = { metaKey: true, ctrlKey: false, altKey: false }
    expect(desktopZoomActionFromWheel({ ...mod, deltaY: -40 })).toBe('in')
    expect(desktopZoomActionFromWheel({ ...mod, deltaY: 40 })).toBe('out')
    expect(desktopZoomActionFromWheel({ ...mod, deltaY: 0 })).toBe(null)
    expect(desktopZoomActionFromWheel({ ...mod, deltaY: -40, altKey: true })).toBe(null)
  })
})
