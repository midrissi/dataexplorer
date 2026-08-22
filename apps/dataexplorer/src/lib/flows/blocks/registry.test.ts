import { beforeEach, describe, expect, test } from 'bun:test'
import { HelpCircle } from 'lucide-react'
import { CLIENT_ONLY_NODE_TYPES, EXECUTABLE_NODE_TYPES } from '../types'
import {
  __resetBuiltinFlowBlocksForTests,
  defaultConfigForType,
  defaultPortsForType,
  getFlowBlock,
  listPaletteBlocks,
  registerBuiltinFlowBlocks,
  registerFlowBlock,
  syncLegacyFlowNodeTypeSets,
} from './index'
import type { FlowBlockDefinition } from './types'

describe('flow block registry', () => {
  beforeEach(() => {
    __resetBuiltinFlowBlocksForTests()
    registerBuiltinFlowBlocks({ force: true })
    syncLegacyFlowNodeTypeSets()
  })

  test('builtins register ports and palette entries', () => {
    expect(getFlowBlock('http')?.clientOnly).toBe(true)
    expect(defaultPortsForType('if').outputs.map((p) => p.name)).toEqual(['true', 'false', 'error'])
    expect(defaultPortsForType('log').outputs.map((p) => p.name)).toEqual(['stdout', 'error'])
    expect(defaultPortsForType('for').outputs.map((p) => p.name)).toEqual([
      'item',
      'index',
      'items',
      'done',
      'error',
    ])
    const paletteTypes = listPaletteBlocks().map((b) => b.type)
    expect(paletteTypes).toContain('ai')
    expect(paletteTypes).toContain('http')
    expect(paletteTypes).not.toContain('manual')
    expect(paletteTypes).not.toContain('end')
    expect(paletteTypes).toContain('inject')
    expect(paletteTypes).toContain('interval')
    expect(paletteTypes).toContain('timestamp')
    expect(paletteTypes).not.toContain('random')
    expect(getFlowBlock('inject')?.category).toBe('inputs')
    expect(defaultPortsForType('inject').inputs).toEqual([])
    expect(defaultPortsForType('interval').outputs.map((p) => p.name)).toEqual(['stdout', 'error'])
  })

  test('ai defaults and client-only flags', () => {
    const cfg = defaultConfigForType('ai')
    expect(cfg.prompt).toBe('{{inputs.in}}')
    expect(CLIENT_ONLY_NODE_TYPES.has('ai')).toBe(true)
    expect(EXECUTABLE_NODE_TYPES.has('note')).toBe(false)
    expect(EXECUTABLE_NODE_TYPES.has('ai')).toBe(true)
  })

  test('evaluate and multi-input operators allow dynamic ports', () => {
    expect(getFlowBlock('evaluate')?.portsMode).toBe('full')
    expect(getFlowBlock('opForkJoin')?.portsMode).toBe('inputs')
    expect(getFlowBlock('opMerge')?.portsMode).toBe('inputs')
    expect(getFlowBlock('opCombineLatest')?.portsMode).toBe('inputs')
    expect(getFlowBlock('opWithLatestFrom')?.portsMode).toBe('inputs')
    expect(getFlowBlock('note')?.portsMode).toBe('none')
    expect(getFlowBlock('http')?.portsMode ?? 'fixed').toBe('fixed')
  })

  test('timing block is in the palette', () => {
    expect(getFlowBlock('timing')?.palette).not.toBe(false)
    expect(listPaletteBlocks().map((b) => b.type)).toContain('timing')
    expect(listPaletteBlocks().map((b) => b.type)).toContain('repeatEach')
  })

  test('RxJS delay is hidden from the palette (logic Delay covers wait)', () => {
    expect(getFlowBlock('opDelay')).toBeDefined()
    expect(getFlowBlock('opDelay')?.palette).toBe(false)
    expect(listPaletteBlocks().map((b) => b.type)).not.toContain('opDelay')
    expect(listPaletteBlocks().map((b) => b.type)).toContain('delay')
  })

  test('csv block is client-only and in the palette', () => {
    expect(getFlowBlock('csv')?.clientOnly).toBe(true)
    expect(CLIENT_ONLY_NODE_TYPES.has('csv')).toBe(true)
    expect(CLIENT_ONLY_NODE_TYPES.has('opCombineLatest')).toBe(true)
    expect(getFlowBlock('opZip')?.clientOnly).toBe(true)
    expect(listPaletteBlocks().map((b) => b.type)).toContain('csv')
    const cfg = defaultConfigForType('csv')
    expect(cfg.imports).toBeDefined()
    expect(Array.isArray(cfg.imports)).toBe(true)
  })

  test('query block defaults to a queries list', () => {
    const cfg = defaultConfigForType('query')
    expect(Array.isArray(cfg.queries)).toBe(true)
  })

  test('registerFlowBlock allows external types', () => {
    const custom: FlowBlockDefinition = {
      type: 'vendor.custom',
      category: 'misc',
      defaultConfig: () => ({ x: 1 }),
      defaultPorts: () => ({
        inputs: [{ name: 'in' }],
        outputs: [{ name: 'stdout' }],
      }),
      icon: HelpCircle,
      accent: { bar: 'bg-muted', chip: 'border-border' },
      labelKey: 'flows.nodes.log.label',
      useCaseKey: 'flows.nodes.log.useCase',
      docKey: 'flows.nodes.log.doc',
    }
    registerFlowBlock(custom)
    expect(getFlowBlock('vendor.custom')).toBeDefined()
    expect(defaultConfigForType('vendor.custom')).toEqual({ x: 1 })
  })
})
