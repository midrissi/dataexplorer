import { Flag } from 'lucide-react'
import { wrapSingleOutput } from '../ports'
import type { FlowBlockDefinition } from './types'

/**
 * Immutable flow terminator (paired with Start). Hidden from the palette;
 * always present on the canvas and not user-removable.
 */
export const endBlock: FlowBlockDefinition = {
  type: 'end',
  category: 'misc',
  palette: false,
  defaultConfig: () => ({}),
  defaultPorts: () => ({ inputs: [{ name: 'in' }], outputs: [] }),
  portsMode: 'fixed',
  icon: Flag,
  accent: {
    bar: 'bg-slate-500',
    chip: 'border-slate-500/40 bg-slate-500/15 text-slate-700 dark:text-slate-300',
  },
  labelKey: 'flows.nodes.end.label',
  useCaseKey: 'flows.nodes.end.useCase',
  docKey: 'flows.nodes.end.doc',
  summary: () => '',
  execute: async (node, ctx) => ({
    kind: 'output',
    result: wrapSingleOutput(
      node,
      ctx.ports.inputs.in ?? ctx.ports.input[0] ?? { ended: true },
      ctx.ports
    ),
  }),
}
