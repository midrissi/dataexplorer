import { StickyNote } from 'lucide-react'
import { asString, truncateSummary } from './helpers'
import type { FlowBlockDefinition } from './types'

export const noteBlock: FlowBlockDefinition = {
  type: 'note',
  category: 'misc',
  executable: false,
  portsMode: 'none',
  defaultConfig: () => ({ text: '' }),
  defaultPorts: () => ({ inputs: [], outputs: [] }),
  icon: StickyNote,
  accent: {
    bar: 'bg-amber-400',
    chip: 'border-amber-400/40 bg-amber-400/10 text-amber-800 dark:text-amber-300',
  },
  labelKey: 'flows.nodes.note.label',
  useCaseKey: 'flows.nodes.note.useCase',
  docKey: 'flows.nodes.note.doc',
  summary: (config) => truncateSummary(asString(config.text)),
  configEntries: (config) => {
    const text = asString(config.text).trim()
    return text ? [{ key: 'text', value: text }] : []
  },
}
