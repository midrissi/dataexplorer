import { describe, expect, test } from 'bun:test'
import {
  DEFAULT_EXPLORER_INDENT_SIZE,
  EXPLORER_INDENT_SIZE_PX,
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

  test('falls back to medium for invalid values', () => {
    expect(resolveExplorerIndentSize(undefined)).toBe(DEFAULT_EXPLORER_INDENT_SIZE)
    expect(resolveExplorerIndentSize('huge')).toBe('md')
    expect(resolveExplorerIndentSize(12)).toBe('md')
  })
})

describe('explorerIndentPx', () => {
  test('maps presets to pixel steps', () => {
    expect(explorerIndentPx('xs')).toBe(8)
    expect(explorerIndentPx('sm')).toBe(10)
    expect(explorerIndentPx('md')).toBe(12)
    expect(explorerIndentPx('lg')).toBe(16)
    expect(explorerIndentPx('xl')).toBe(20)
    expect(explorerIndentPx()).toBe(EXPLORER_INDENT_SIZE_PX.md)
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
    expect(explorerGuideLeftPx(0, 12)).toBe(4 + 4)
    expect(explorerGuideLeftPx(1, 12)).toBe(4 + 4 + 12)
  })
})
