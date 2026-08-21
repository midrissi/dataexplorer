import { MessageSquare } from 'lucide-react'
import { wrapSingleOutput } from '../ports'
import { getPath, resolveFlowTemplates } from '../templates'
import type { LogConfig } from '../types'
import { asConfig, asString, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

const TEMPLATE_RE = /\{\{\s*([^}]+?)\s*\}\}/g

/** Short label for console message — avoid JSON.stringify of large entities. */
function shortLogLabel(data: unknown): string {
  if (data == null) return ''
  if (typeof data === 'string') return data
  if (typeof data !== 'object') return String(data)
  if (Array.isArray(data)) return `Array(${data.length})`
  const o = data as Record<string, unknown>
  const key = o.__KEY ?? o.id
  const dc = o.__DATACLASS ?? o.__entityModel ?? o.dataclass
  if (key != null && typeof dc === 'string' && dc) return `${dc}(${key})`
  if (key != null) return `entity(${key})`
  return 'Object'
}

export const logBlock: FlowBlockDefinition = {
  type: 'log',
  category: 'misc',
  defaultConfig: () => ({ message: '{{inputs.in}}', level: 'info' }),
  defaultPorts: standardInOutPorts,
  icon: MessageSquare,
  accent: {
    bar: 'bg-muted-foreground',
    chip: 'border-border bg-muted/40 text-muted-foreground',
  },
  labelKey: 'flows.nodes.log.label',
  useCaseKey: 'flows.nodes.log.useCase',
  docKey: 'flows.nodes.log.doc',
  summary: (config) => {
    const level = asString(config.level).trim() || 'info'
    const message = asString(config.message)
    return truncateSummary(message ? `${level}: ${message}` : level)
  },
  configEntries: (config) => {
    const entries: Array<{ key: string; value: string }> = []
    const level = asString(config.level).trim()
    if (level) entries.push({ key: 'level', value: level })
    const message = asString(config.message).trim()
    if (message) entries.push({ key: 'message', value: message })
    return entries
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<LogConfig>(node)
    const rawMessage = cfg.message ?? ''
    const pathRoot = {
      vars: ctx.vars,
      nodes: ctx.nodeOutputs,
      input: ctx.ports.input,
      inputs: ctx.ports.inputs,
      item: ctx.currentItem,
      index: ctx.currentIndex,
    }
    const resolved = resolveFlowTemplates(rawMessage, pathRoot)
    let message = resolved.text
    if (resolved.unresolved.length > 0) {
      ctx.log('warn', `Unresolved template(s): ${resolved.unresolved.join(', ')}`, node.id)
    }

    // Keep structured values for the console tree (not only the stringified message).
    const objects: unknown[] = []
    TEMPLATE_RE.lastIndex = 0
    let match: RegExpExecArray | null = TEMPLATE_RE.exec(rawMessage)
    while (match) {
      const value = getPath(pathRoot, match[1]?.trim() ?? '')
      if (value !== null && typeof value === 'object') objects.push(value)
      match = TEMPLATE_RE.exec(rawMessage)
    }

    let data: unknown
    if (!message.trim() && ctx.ports.inputs.in !== undefined) {
      data = ctx.ports.inputs.in
      message = shortLogLabel(data)
    } else if (objects.length === 1) {
      data = objects[0]
    } else if (objects.length > 1) {
      data = objects
    }

    const level =
      cfg.level === 'warn' || cfg.level === 'error' || cfg.level === 'debug' ? cfg.level : 'info'
    ctx.log(level, message || 'log', node.id, data)
    return { kind: 'output', result: wrapSingleOutput(node, message || 'log', ctx.ports) }
  },
}
