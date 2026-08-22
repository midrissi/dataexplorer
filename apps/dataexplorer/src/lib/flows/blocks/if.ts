import { GitBranch } from 'lucide-react'
import { finalize, of } from 'rxjs'
import { concatMap } from 'rxjs/operators'
import { runEvaluateCode } from '../evaluate'
import { wrapSingleOutput } from '../ports'
import type { IfConfig } from '../types'
import { asConfig, asString, truncateSummary } from './helpers'
import type { FlowBlockDefinition } from './types'

export const ifBlock: FlowBlockDefinition = {
  type: 'if',
  category: 'logic',
  defaultConfig: () => ({ expression: 'true' }),
  defaultPorts: () => ({
    inputs: [{ name: 'in' }],
    outputs: [{ name: 'true' }, { name: 'false' }, { name: 'error' }],
  }),
  icon: GitBranch,
  accent: {
    bar: 'bg-amber-500',
    chip: 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-400',
  },
  labelKey: 'flows.nodes.if.label',
  useCaseKey: 'flows.nodes.if.useCase',
  docKey: 'flows.nodes.if.doc',
  summary: (config) => truncateSummary(asString(config.expression)),
  configEntries: (config) => {
    const expression = asString(config.expression).trim()
    return expression ? [{ key: 'expression', value: expression }] : []
  },
  run: (node, ctx) => {
    const in$ = ctx.inputs.in ?? of(undefined)
    return in$
      .pipe(
        concatMap(async (value) => {
          if (ctx.host.control.isStopRequested()) throw new Error('__FLOW_STOPPED__')
          const gate = await ctx.host.control.waitIfPaused()
          if (gate === 'stop') throw new Error('__FLOW_STOPPED__')

          const ports = ctx.refreshPorts()
          const cfg = asConfig<IfConfig>(node)
          const expr = cfg.expression ?? 'false'
          ctx.setItem(value)
          const base = ctx.evaluateBindings()
          const evalResult = await runEvaluateCode(expr, {
            ...base,
            item: value,
            input: [value],
            inputs: { ...ports.inputs, in: value },
          } as never)
          if (!evalResult.ok) throw new Error(evalResult.error)
          const truthy = Boolean(evalResult.value)
          const handle = truthy ? 'true' : 'false'
          // Preserve snapshot shape for tooling; emit the inbound value on the branch port.
          wrapSingleOutput(node, truthy, ports, handle)
          ctx.emit(handle, value !== undefined ? value : truthy)
        }),
        finalize(() => ctx.complete())
      )
      .subscribe({
        error: (err) => {
          const message = err instanceof Error ? err.message : String(err)
          ctx.log('error', message, node.id)
          ctx.emit('error', {
            message,
            name: err instanceof Error ? err.name : undefined,
          })
          ctx.complete()
        },
      })
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<IfConfig>(node)
    const expr = cfg.expression ?? 'false'
    const base = ctx.evaluateBindings() as {
      item?: unknown
      input?: unknown[]
      inputs?: Record<string, unknown>
    }
    const inbound = ctx.ports.inputs.in ?? ctx.ports.input[0]
    const item = inbound !== undefined ? inbound : base.item
    const evalResult = await runEvaluateCode(expr, {
      ...base,
      item,
      input: ctx.ports.input,
      inputs: ctx.ports.inputs,
    } as never)
    if (!evalResult.ok) throw new Error(evalResult.error)
    const truthy = Boolean(evalResult.value)
    const handle = truthy ? 'true' : 'false'
    return {
      kind: 'branch',
      result: wrapSingleOutput(node, truthy, ctx.ports, handle),
      handle,
    }
  },
}
