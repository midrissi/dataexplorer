import { Globe } from 'lucide-react'
import { draftToHttpConfig, httpConfigToDraft, resolveHttpDraftTemplates } from '../http-config'
import { wrapSingleOutput } from '../ports'
import type { HttpConfig } from '../types'
import { asConfig, asString, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const httpBlock: FlowBlockDefinition = {
  type: 'http',
  category: 'network',
  clientOnly: true,
  defaultConfig: () => ({ method: 'GET', path: '/rest/$info' }),
  defaultPorts: standardInOutPorts,
  icon: Globe,
  accent: {
    bar: 'bg-sky-500',
    chip: 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-400',
    handle: '!bg-sky-500',
  },
  labelKey: 'flows.nodes.http.label',
  useCaseKey: 'flows.nodes.http.useCase',
  docKey: 'flows.nodes.http.doc',
  summary: (config) => {
    const method = asString(config.method) || 'GET'
    const path = asString(config.path) || asString(config.url)
    return truncateSummary(`${method} ${path}`.trim())
  },
  configEntries: (config) => {
    const entries: Array<{ key: string; value: string }> = []
    const method = asString(config.method).trim()
    const path = asString(config.path).trim() || asString(config.url).trim()
    if (method) entries.push({ key: 'method', value: method })
    if (path) entries.push({ key: 'path', value: path })
    return entries
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<HttpConfig>(node)
    const draft = resolveHttpDraftTemplates(httpConfigToDraft(cfg), ctx.resolveStr)
    const res = await ctx.host.invokeIo({
      kind: 'http',
      payload: draftToHttpConfig(draft) as unknown as Record<string, unknown>,
    })
    if (!res.ok) throw new Error(res.error ?? 'HTTP request failed')
    return { kind: 'output', result: wrapSingleOutput(node, res.result, ctx.ports) }
  },
}
