import { FileText } from 'lucide-react'
import { wrapSingleOutput } from '../ports'
import type { FileConfig } from '../types'
import { asConfig, asString, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const fileBlock: FlowBlockDefinition = {
  type: 'file',
  category: 'files',
  clientOnly: true,
  defaultConfig: () => ({ template: '', mode: 'text' }),
  defaultPorts: standardInOutPorts,
  icon: FileText,
  accent: {
    bar: 'bg-foreground/40',
    chip: 'border-border bg-muted/40 text-foreground',
  },
  labelKey: 'flows.nodes.file.label',
  useCaseKey: 'flows.nodes.file.useCase',
  docKey: 'flows.nodes.file.doc',
  summary: (config) => truncateSummary(asString(config.template)),
  configEntries: (config) => {
    const entries: Array<{ key: string; value: string }> = []
    const template = asString(config.template).trim()
    const mode = asString(config.mode).trim()
    if (template) entries.push({ key: 'template', value: template })
    if (mode) entries.push({ key: 'mode', value: mode })
    return entries
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<FileConfig>(node)
    const template = ctx.resolveStr(cfg.template ?? '')
    const mode = cfg.mode ?? 'text'
    if (mode === 'list') {
      const res = await ctx.host.invokeIo({
        kind: 'filesList',
        payload: { template },
      })
      if (!res.ok) throw new Error(res.error ?? 'files.list failed')
      return { kind: 'output', result: wrapSingleOutput(node, res.result, ctx.ports) }
    }
    const res = await ctx.host.invokeIo({
      kind: 'file',
      payload: { template, mode: mode === 'csv' ? 'csv' : mode },
    })
    if (!res.ok) throw new Error(res.error ?? 'file load failed')
    return { kind: 'output', result: wrapSingleOutput(node, res.result, ctx.ports) }
  },
}
