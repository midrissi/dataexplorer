import { describe, expect, it } from 'bun:test'
import { asFlowsDockTab, DEFAULT_FLOWS_UI, normalizeFlowsUi } from './ui-state'

describe('normalizeFlowsUi', () => {
  it('keeps classic inspector/log tabs and ignores unknown tabs', () => {
    expect(normalizeFlowsUi({ dockTab: 'log' }).dockTab).toBe('log')
    expect(normalizeFlowsUi({ dockTab: 'inspector' }).dockTab).toBe('inspector')
    expect(normalizeFlowsUi({ dockTab: 'library' }).dockTab).toBe('library')
    expect(normalizeFlowsUi({ dockTab: 'nodes' }).dockTab).toBe('nodes')
    expect(normalizeFlowsUi({ dockTab: 'nope' }).dockTab).toBe(DEFAULT_FLOWS_UI.dockTab)
  })

  it('preserves dock collapsed without leftover side-panel flags', () => {
    const ui = normalizeFlowsUi({
      ...DEFAULT_FLOWS_UI,
      dockCollapsed: true,
      libraryWidth: 300,
    })
    expect(ui.dockCollapsed).toBe(true)
    expect(ui.libraryWidth).toBe(300)
    expect(ui).not.toHaveProperty('libraryCollapsed')
  })
})

describe('asFlowsDockTab', () => {
  it('falls back to the default tab', () => {
    expect(asFlowsDockTab('nodes')).toBe('nodes')
    expect(asFlowsDockTab(undefined)).toBe(DEFAULT_FLOWS_UI.dockTab)
  })
})
