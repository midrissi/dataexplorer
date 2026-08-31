import { describe, expect, test } from 'bun:test'
import { isTerminalSessionListCompact } from '../lib/workbench-layout-defaults'
import { DEFAULT_WORKBENCH_LAYOUT, normalizeWorkbenchLayout } from '../lib/workbench-layout-storage'

describe('normalizeWorkbenchLayout', () => {
  test('clamps and fills defaults', () => {
    expect(normalizeWorkbenchLayout(undefined)).toEqual(DEFAULT_WORKBENCH_LAYOUT)
    expect(normalizeWorkbenchLayout({ sidebarWidth: 10, panelHeight: 900 }).sidebarWidth).toBe(180)
    expect(normalizeWorkbenchLayout({ sidebarWidth: 10, panelHeight: 900 }).panelHeight).toBe(640)
    expect(normalizeWorkbenchLayout({ settingsNavWidth: 200 }).settingsNavWidth).toBe(200)
    expect(
      normalizeWorkbenchLayout({ terminalSessionListWidth: 10 }).terminalSessionListWidth
    ).toBe(32)
    expect(
      normalizeWorkbenchLayout({ terminalSessionListWidth: 40 }).terminalSessionListWidth
    ).toBe(40)
  })

  test('rounds fractional sizes to integers', () => {
    expect(
      normalizeWorkbenchLayout({
        sidebarWidth: 465.71875,
        panelHeight: 362.12109375,
        settingsNavWidth: 224.4,
        terminalSessionListWidth: 191.6,
      })
    ).toEqual({
      sidebarWidth: 466,
      panelHeight: 362,
      settingsNavWidth: 224,
      terminalSessionListWidth: 192,
    })
  })

  test('session list is icon-only at compact widths', () => {
    expect(isTerminalSessionListCompact(32)).toBe(true)
    expect(isTerminalSessionListCompact(48)).toBe(true)
    expect(isTerminalSessionListCompact(49)).toBe(false)
    expect(isTerminalSessionListCompact(192)).toBe(false)
  })
})
