import { describe, expect, test } from 'bun:test'
import {
  DEFAULT_EXPLORER_INDENT_SIZE,
  EXPLORER_ICON_ALIGN_INDENT_PX,
  EXPLORER_INDENT_SIZE_PX,
  EXPLORER_ROW_GAP_PX,
  EXPLORER_ROW_PAD_PX,
  EXPLORER_TWISTIE_PX,
  explorerGuideLeftPx,
  explorerIndentPx,
  explorerRowPaddingLeftPx,
  resolveExplorerIndentSize,
} from './explorer-indent-guides'

describe('resolveExplorerIndentSize', () => {
  test('accepts known presets', () => {
    expect(resolveExplorerIndentSize('xs')).toBe('xs')
    expect(resolveExplorerIndentSize('xl')).toBe('xl')
  })

  test('falls back to extra small for invalid values', () => {
    expect(resolveExplorerIndentSize(undefined)).toBe(DEFAULT_EXPLORER_INDENT_SIZE)
    expect(resolveExplorerIndentSize('huge')).toBe('xs')
    expect(resolveExplorerIndentSize(12)).toBe('xs')
  })
})

describe('explorerIndentPx', () => {
  test('maps presets to pixel steps', () => {
    expect(explorerIndentPx('xs')).toBe(18)
    expect(explorerIndentPx('sm')).toBe(20)
    expect(explorerIndentPx('md')).toBe(24)
    expect(explorerIndentPx('lg')).toBe(28)
    expect(explorerIndentPx('xl')).toBe(32)
    expect(explorerIndentPx()).toBe(EXPLORER_INDENT_SIZE_PX.xs)
  })

  test('extra small is the default and aligns nested file icons under the parent icon', () => {
    expect(DEFAULT_EXPLORER_INDENT_SIZE).toBe('xs')
    expect(EXPLORER_ICON_ALIGN_INDENT_PX).toBe(EXPLORER_TWISTIE_PX + EXPLORER_ROW_GAP_PX)
    expect(explorerIndentPx('xs')).toBe(EXPLORER_ICON_ALIGN_INDENT_PX)

    const parentIconLeft = EXPLORER_ROW_PAD_PX + EXPLORER_TWISTIE_PX + EXPLORER_ROW_GAP_PX
    const childFileIconLeft = explorerRowPaddingLeftPx(1, explorerIndentPx('xs'))
    expect(childFileIconLeft).toBe(parentIconLeft)
    expect(parentIconLeft).toBe(22)
  })
})

describe('explorerRowPaddingLeftPx', () => {
  test('scales with depth and indent step', () => {
    expect(explorerRowPaddingLeftPx(0, 12)).toBe(4)
    expect(explorerRowPaddingLeftPx(2, 12)).toBe(4 + 24)
    expect(explorerRowPaddingLeftPx(2, 20)).toBe(4 + 40)
  })
})

describe('explorerGuideLeftPx', () => {
  test('centers guides on twistie columns', () => {
    expect(explorerGuideLeftPx(0, 12)).toBe(4 + EXPLORER_TWISTIE_PX / 2)
    expect(explorerGuideLeftPx(1, 12)).toBe(4 + EXPLORER_TWISTIE_PX / 2 + 12)
  })
})
