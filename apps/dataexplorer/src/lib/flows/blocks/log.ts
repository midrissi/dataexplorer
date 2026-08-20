import { MessageSquare } from 'lucide-react'
import { wrapSingleOutput } from '../ports'
import { resolveFlowTemplates } from '../templates'
import type { LogConfig } from '../types'
import { asConfig, asString, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const logBlock: FlowBlockDefinition = {
  type: 'log',
  category: 'misc',
  defaultConfig: () => ({ message: 'log' }),
  defaultPorts: standardInOutPorts,
  icon: MessageSquare,
  accent: {
    bar: 'bg-muted-foreground',
    chip: 'border-border bg-muted/40 text-muted-foreground',
  },
  labelKey: 'flows.nodes.log.label',
  useCaseKey: 'flows.nodes.log.useCase',
  docKey: 'flows.nodes.log.doc',
  summary: (config) => truncateSummary(asString(config.message)),
  configEntries: (config) => {
    const message = asString(config.message).trim()
    return message ? [{ key: 'message', value: message }] : []
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<LogConfig>(node)
    const rawMessage = cfg.message ?? ''
    const resolved = resolveFlowTemplates(rawMessage, {
      vars: ctx.vars,
      nodes: ctx.nodeOutputs,
      input: ctx.ports.input,
      inputs: ctx.ports.inputs,
      item: ctx.currentItem,
      index: ctx.currentIndex,
    })
    let message = resolved.text
    if (resolved.unresolved.length > 0) {
      ctx.log('warn', `Unresolved template(s): ${resolved.unresolved.join(', ')}`, node.id)
    }
    if (!message.trim() && ctx.ports.inputs.in !== undefined) {
      message =
        typeof ctx.ports.inputs.in === 'string'
          ? ctx.ports.inputs.in
          : JSON.stringify(ctx.ports.inputs.in)
    }
    ctx.log(cfg.level ?? 'info', message, node.id)
    return { kind: 'output', result: wrapSingleOutput(node, message, ctx.ports) }
  },
}
