import { FileSpreadsheet } from 'lucide-react'
import { resolveCsvImports } from '../csv-config'
import { wrapMultiOutput, wrapSingleOutput } from '../ports'
import type { CsvImportConfig } from '../types'
import { asConfig, asString, truncateSummary } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const csvBlock: FlowBlockDefinition = {
  type: 'csv',
  category: 'data',
  clientOnly: true,
  portsMode: 'fixed',
  defaultConfig: () => ({
    imports: [{ port: '', dataClass: '', template: '', skipIfNotEmpty: false }],
    skipIfNotEmpty: false,
  }),
  defaultPorts: standardInOutPorts,
  icon: FileSpreadsheet,
  accent: {
    bar: 'bg-emerald-600',
    chip: 'border-emerald-600/40 bg-emerald-600/15 text-emerald-800 dark:text-emerald-300',
  },
  labelKey: 'flows.nodes.csv.label',
  useCaseKey: 'flows.nodes.csv.useCase',
  docKey: 'flows.nodes.csv.doc',
  summary: (config) => {
    const imports = resolveCsvImports(config as CsvImportConfig)
    if (imports.length > 1) return truncateSummary(`${imports.length} CSVs`)
    const first = imports[0]
    if (first?.dataClass && first.template) {
      return truncateSummary(`${first.dataClass} ← ${first.template}`)
    }
    return truncateSummary(first?.dataClass || first?.template || asString(config.dataClass))
  },
  configEntries: (config) => {
    const imports = resolveCsvImports(config as CsvImportConfig)
    if (imports.length === 0) return []
    if (imports.length === 1) {
      const item = imports[0]
      const entries: Array<{ key: string; value: string }> = []
      if (item?.dataClass) entries.push({ key: 'dataClass', value: item.dataClass })
      if (item?.template) entries.push({ key: 'template', value: item.template })
      return entries
    }
    return [
      {
        key: 'dataClass',
        value: imports.map((i) => i.port || i.dataClass).join(', '),
      },
    ]
  },
  execute: async (node, ctx) => {
    const cfg = asConfig<CsvImportConfig>(node)
    const imports = resolveCsvImports(cfg)
    if (imports.length === 0) throw new Error('csv requires at least one import')

    const resolvedImports = imports.map((item) => {
      const dataClass = ctx.resolveStr(item.dataClass).trim()
      const template = ctx.resolveStr(item.template)
      if (!dataClass) throw new Error('csv import requires dataClass')
      if (!template.trim()) {
        throw new Error(`csv import for ${dataClass} requires a {{$files…}} template`)
      }
      return {
        port: item.port || dataClass,
        dataClass,
        template,
        skipIfNotEmpty: Boolean(item.skipIfNotEmpty),
      }
    })

    // One IO call: parallel file reads, dependency waves, prefetched $rel_ indexes, skip media.
    const res = await ctx.host.invokeIo({
      kind: 'csvImport',
      payload: {
        imports: resolvedImports,
        skipMedia: true,
      },
    })
    if (!res.ok) throw new Error(res.error ?? 'CSV import failed')

    if (resolvedImports.length === 1) {
      const only = resolvedImports[0]
      const port = only?.port || only?.dataClass || 'stdout'
      return {
        kind: 'output',
        result: wrapSingleOutput(node, res.result, ctx.ports, port),
      }
    }

    const batch = res.result as { imports?: Record<string, unknown> } | null
    const valuesByPort =
      batch && typeof batch === 'object' && batch.imports && typeof batch.imports === 'object'
        ? batch.imports
        : (res.result as Record<string, unknown>)

    return {
      kind: 'output',
      result: wrapMultiOutput(node, valuesByPort, ctx.ports),
    }
  },
}
