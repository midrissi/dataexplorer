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
    expect(defaultPortsForType('if').outputs.map((p) => p.name)).toEqual(['true', 'false'])
    expect(defaultPortsForType('for').outputs.map((p) => p.name)).toEqual([
      'item',
      'index',
      'items',
      'done',
    ])
    const paletteTypes = listPaletteBlocks().map((b) => b.type)
    expect(paletteTypes).toContain('ai')
    expect(paletteTypes).toContain('http')
    expect(paletteTypes).not.toContain('manual')
  })

  test('ai defaults and client-only flags', () => {
    const cfg = defaultConfigForType('ai')
    expect(cfg.prompt).toBe('{{inputs.in}}')
    expect(CLIENT_ONLY_NODE_TYPES.has('ai')).toBe(true)
    expect(EXECUTABLE_NODE_TYPES.has('note')).toBe(false)
    expect(EXECUTABLE_NODE_TYPES.has('ai')).toBe(true)
  })

  test('evaluate allows dynamic inputs; notes have no ports', () => {
    expect(getFlowBlock('evaluate')?.portsMode).toBe('inputs')
    expect(getFlowBlock('note')?.portsMode).toBe('none')
    expect(getFlowBlock('http')?.portsMode ?? 'fixed').toBe('fixed')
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
