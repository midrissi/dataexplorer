import { Code2 } from 'lucide-react'
import { runEvaluateCode } from '../evaluate'
import { wrapSingleOutput } from '../ports'
import type { EvaluateConfig } from '../types'
import { asConfig, asString, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const evaluateBlock: FlowBlockDefinition = {
  type: 'evaluate',
  category: 'code',
  clientOnly: true,
  /** Named inputs are exposed as `inputs.<name>` in the script; outputs can be renamed for wiring. */
  portsMode: 'full',
  defaultConfig: () => ({
    code: `async function main() {
  return vars
}`,
  }),
  defaultPorts: standardInOutPorts,
  icon: Code2,
  accent: {
    bar: 'bg-foreground/50',
    chip: 'border-border bg-muted/50 text-foreground',
  },
  labelKey: 'flows.nodes.evaluate.label',
  useCaseKey: 'flows.nodes.evaluate.useCase',
  docKey: 'flows.nodes.evaluate.doc',
  summary: (config) => truncateSummary(asString(config.code)),
  configEntries: (config) => {
    const code = asString(config.code).trim()
    return code ? [{ key: 'code', value: code }] : []
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<EvaluateConfig>(node)
    const base = ctx.evaluateBindings() as {
      item?: unknown
      input?: unknown[]
      inputs?: Record<string, unknown>
      [key: string]: unknown
    }
    // Outside for-loops, `item` is unset — use the primary inbound value (e.g. forkJoin array).
    const inbound = base.inputs?.in ?? base.input?.[0]
    const item = base.item !== undefined ? base.item : inbound
    const evalResult = await runEvaluateCode(cfg.code ?? '', { ...base, item } as never)
    if (!evalResult.ok) throw new Error(evalResult.error)
    for (const entry of evalResult.logs) {
      ctx.log(
        entry.level === 'error' ? 'error' : entry.level === 'warn' ? 'warn' : 'debug',
        entry.args.map(String).join(' '),
        node.id
      )
    }
    return { kind: 'output', result: wrapSingleOutput(node, evalResult.value, ctx.ports) }
  },
}
