import { Play } from 'lucide-react'
import { wrapSingleOutput } from '../ports'
import type { FlowBlockDefinition } from './types'

export const manualBlock: FlowBlockDefinition = {
  type: 'manual',
  category: 'start',
  palette: false,
  defaultConfig: () => ({}),
  defaultPorts: () => ({ inputs: [], outputs: [{ name: 'stdout' }] }),
  icon: Play,
  accent: {
    bar: 'bg-orange-500',
    chip: 'border-orange-500/40 bg-orange-500/15 text-orange-600 dark:text-orange-400',
  },
  labelKey: 'flows.nodes.manual.label',
  useCaseKey: 'flows.nodes.manual.useCase',
  docKey: 'flows.nodes.manual.doc',
  summary: () => '',
  execute: async (node, ctx) => ({
    kind: 'output',
    result: wrapSingleOutput(node, { started: true }, ctx.ports),
  }),
}
