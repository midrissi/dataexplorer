import { Database } from 'lucide-react'
import {
  methodConfigToSeed,
  resolveMethodSeedTemplates,
  seedToMethodConfig,
} from '../method-config'
import { wrapSingleOutput } from '../ports'
import type { MethodConfig } from '../types'
import { asConfig, asString, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const methodBlock: FlowBlockDefinition = {
  type: 'method',
  category: 'code',
  defaultConfig: () => ({ scope: 'singleton', methodName: '', args: [], arguments: [] }),
  defaultPorts: standardInOutPorts,
  icon: Database,
  accent: {
    bar: 'bg-indigo-500',
    chip: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-700 dark:text-indigo-400',
  },
  labelKey: 'flows.nodes.method.label',
  useCaseKey: 'flows.nodes.method.useCase',
  docKey: 'flows.nodes.method.doc',
  summary: (config) => {
    const name = asString(config.methodName)
    const scope = asString(config.scope)
    const target =
      asString(config.singletonName) || asString(config.dataClass) || asString(config.entityKey)
    if (name && target) return truncateSummary(`${target}.${name}`)
    if (name) return truncateSummary(scope ? `${scope}: ${name}` : name)
    return truncateSummary(scope || asString(config.singletonName))
  },
  configEntries: (config) => {
    const entries: Array<{ key: string; value: string }> = []
    const scope = asString(config.scope).trim()
    const methodName = asString(config.methodName).trim()
    if (scope) entries.push({ key: 'scope', value: scope })
    if (methodName) entries.push({ key: 'methodName', value: methodName })
    return entries
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<MethodConfig>(node)
    const resolvedSeed = resolveMethodSeedTemplates(methodConfigToSeed(cfg), (s) =>
      ctx.resolveStr(s)
    )
    const resolvedCfg = seedToMethodConfig(resolvedSeed, cfg.awaitJob)
    const res = await ctx.host.invokeIo({
      kind: 'method',
      payload: resolvedCfg as unknown as Record<string, unknown>,
    })
    if (!res.ok) throw new Error(res.error ?? 'Method call failed')
    if (cfg.awaitJob) {
      const job = await ctx.host.invokeIo({
        kind: 'awaitJob',
        payload: cfg.awaitJob as unknown as Record<string, unknown>,
      })
      if (!job.ok) throw new Error(job.error ?? 'awaitJob failed')
      return {
        kind: 'output',
        result: wrapSingleOutput(node, { method: res.result, job: job.result }, ctx.ports),
      }
    }
    return { kind: 'output', result: wrapSingleOutput(node, res.result, ctx.ports) }
  },
}
