import { isExpressionCode } from '~/lib/terminal/execute-snippet'
import { isNodeResult } from './ports'
import type { FlowRunState } from './types'

export type EvaluateBindings = {
  env: Record<string, string>
  vars: Record<string, unknown>
  nodes: Record<
    string,
    {
      output: unknown[]
      input: unknown[]
      inputs: Record<string, unknown>
      error?: string
      stdout?: unknown
      // Named ports (multi-output list/csv) — loose so evaluate snippets can dig into payloads.
      [portName: string]: unknown
    }
  >
  /** Current node's ordered input values (same as templates). */
  input: unknown[]
  /** Current node's named inputs (e.g. `inputs.in`). */
  inputs: Record<string, unknown>
  item: unknown
  index: number
  /** Accumulator for Scan / Reduce operator expressions. */
  acc?: unknown
  files?: {
    read: (template: string) => Promise<{
      name: string
      type: string
      text: string
      bytes: Uint8Array
    }>
    list: (
      template: string
    ) => Promise<{ name: string; path: string; kind: 'file' | 'directory' }[]>
  }
}

export type EvaluateResult =
  | { ok: true; value: unknown; logs: { level: string; args: unknown[] }[] }
  | { ok: false; error: string; logs: { level: string; args: unknown[] }[] }

/**
 * Run TypeScript/JS evaluate-node source locally.
 * Expects already-transpiled JS when `transpile` is false; otherwise strips types lightly
 * (AsyncFunction cannot parse TS). Prefer transpile on the host before calling.
 */
export async function runEvaluateCode(
  code: string,
  bindings: EvaluateBindings,
  options?: { alreadyJs?: boolean }
): Promise<EvaluateResult> {
  const logs: { level: string; args: unknown[] }[] = []
  const capturedConsole = {
    log: (...args: unknown[]) => logs.push({ level: 'log', args }),
    info: (...args: unknown[]) => logs.push({ level: 'info', args }),
    warn: (...args: unknown[]) => logs.push({ level: 'warn', args }),
    error: (...args: unknown[]) => logs.push({ level: 'error', args }),
  }

  const files = bindings.files ?? {
    read: async () => {
      throw new Error('files.read is not available in this context')
    },
    list: async () => {
      throw new Error('files.list is not available in this context')
    },
  }

  const input = bindings.input ?? []
  const inputs = bindings.inputs ?? {}

  const ctx = {
    env: bindings.env,
    vars: bindings.vars,
    nodes: bindings.nodes,
    input,
    inputs,
    item: bindings.item,
    index: bindings.index,
    acc: bindings.acc,
    files,
  }

  let source = code
  if (!options?.alreadyJs) {
    // Strip simple type annotations for browser AsyncFunction when typescript isn't available.
    source = stripLightTypescript(code)
  }

  const trimmed = source.trim()
  let body: string
  if (!trimmed) {
    body = 'return undefined'
  } else if (hasEvaluateMain(trimmed)) {
    body = `${trimmed}\n;return await main();`
  } else if (isExpressionCode(trimmed)) {
    body = `return (${trimmed})`
  } else {
    body = trimmed
  }

  try {
    const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
      ...args: string[]
    ) => (...args: unknown[]) => Promise<unknown>
    const fn = new AsyncFunction(
      'env',
      'vars',
      'nodes',
      'input',
      'inputs',
      'item',
      'index',
      'acc',
      'console',
      'files',
      'ctx',
      `"use strict";\n${body}`
    )
    const value = await fn(
      bindings.env,
      bindings.vars,
      bindings.nodes,
      input,
      inputs,
      bindings.item,
      bindings.index,
      bindings.acc,
      capturedConsole,
      files,
      ctx
    )
    return { ok: true, value, logs }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      logs,
    }
  }
}

/** True when the snippet defines an entry `main` (function or async arrow). */
export function hasEvaluateMain(code: string): boolean {
  return (
    /\b(?:async\s+)?function\s+main\s*\(/.test(code) ||
    /\b(?:const|let|var)\s+main\s*=\s*async\s*(?:function\b|\()/.test(code) ||
    /\b(?:const|let|var)\s+main\s*=\s*function\b/.test(code)
  )
}

/** Type token for light stripping — primitives / common utilities / PascalCase only. */
const TS_TYPE_ATOM = String.raw`(?:(?:string|number|boolean|bigint|symbol|object|any|unknown|void|never|Promise|Array|Record|Partial|Required|Readonly|ReadonlyArray|Map|Set|Date|Error|Uint8Array|RegExp|NonNullable|ReturnType|Parameters|InstanceType)\b|[A-Z][\w$]*)(?:<[^>;\n]+>)?`

/** Very light TS strip for evaluate snippets (types / as / interfaces). Not a full compiler. */
export function stripLightTypescript(code: string): string {
  // Assertion targets only — never lowercase English like `as soon` inside strings.
  const asTarget = String.raw`(?:const\b|typeof\b|${TS_TYPE_ATOM})`
  return (
    code
      // remove interface / type blocks
      .replace(
        /^\s*(export\s+)?(interface|type)\s+\w+[\s\S]*?(?=^[\s]*(?:export\s+)?(?:const|let|var|function|async|class|return|$))/gm,
        ''
      )
      // remove `as Type` / `as const` / `as typeof x` (not `as soon` in prose)
      .replace(new RegExp(String.raw`\s+as\s+${asTarget}`, 'g'), '')
      // remove import type lines
      .replace(/^\s*import\s+type\s+.*$/gm, '')
      // Param annotations: (x: string, y: number) — never object props like `inMaintenance: false`
      .replace(
        new RegExp(
          String.raw`(\(|,\s*)([A-Za-z_$][\w$]*)(\??)\s*:\s*${TS_TYPE_ATOM}(?=\s*[,)=])`,
          'g'
        ),
        '$1$2$3'
      )
      // Binding annotations: const x: string = …
      .replace(
        new RegExp(
          String.raw`\b((?:const|let|var)\s+[A-Za-z_$][\w$]*(?:\s*,\s*[A-Za-z_$][\w$]*)*)\s*:\s*${TS_TYPE_ATOM}(?=\s*=)`,
          'g'
        ),
        '$1'
      )
      // Return types: ): Promise<void> {  / ): string =>
      .replace(new RegExp(String.raw`\)\s*:\s*${TS_TYPE_ATOM}(?=\s*[{=>])`, 'g'), ')')
  )
}

const NODE_RESULT_SHAPE = `{
  output: any[]
  input: any[]
  inputs: Record<string, any>
  error?: string
  stdout?: any
  /** Named output ports (e.g. nodes.list.CarModel.entities). */
  [portName: string]: any
}`

/** Static ambient types for the evaluate / run-console editors. */
export const EVALUATE_EXTRALIB = `
declare const env: Record<string, string>
declare const vars: Record<string, unknown>
declare const nodes: Record<string, ${NODE_RESULT_SHAPE}>
declare const input: unknown[]
declare const inputs: Record<string, unknown>
declare const item: unknown
declare const index: number
declare const acc: unknown
declare const console: Pick<Console, 'log' | 'info' | 'warn' | 'error'>
declare const files: {
  read(template: string): Promise<{ name: string; type: string; text: string; bytes: Uint8Array }>
  list(template: string): Promise<{ name: string; path: string; kind: 'file' | 'directory' }[]>
}
declare const ctx: {
  env: typeof env
  vars: typeof vars
  nodes: typeof nodes
  input: typeof input
  inputs: typeof inputs
  item: unknown
  index: number
  acc: unknown
  files: typeof files
}
`

function propKey(key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)
}

/** Infer a shallow TypeScript type from a runtime value (for Monaco autocomplete). */
export function inferTsType(value: unknown, depth = 0): string {
  if (depth > 5) return 'unknown'
  if (value === null) return 'null'
  if (value === undefined) return 'undefined'
  switch (typeof value) {
    case 'string':
      return 'string'
    case 'number':
      return Number.isInteger(value) ? 'number' : 'number'
    case 'boolean':
      return 'boolean'
    case 'bigint':
      return 'bigint'
    case 'function':
      return '(...args: unknown[]) => unknown'
    case 'symbol':
      return 'symbol'
    case 'object': {
      if (Array.isArray(value)) {
        if (value.length === 0) return 'unknown[]'
        const variants = [
          ...new Set(value.slice(0, 8).map((entry) => inferTsType(entry, depth + 1))),
        ]
        return `(${variants.join(' | ')})[]`
      }
      if (value instanceof Date) return 'Date'
      if (value instanceof Error) return 'Error'
      if (value instanceof Map) return 'Map<unknown, unknown>'
      if (value instanceof Set) return 'Set<unknown>'
      if (value instanceof Uint8Array) return 'Uint8Array'
      const keys = Object.keys(value as object)
      if (keys.length === 0) return 'Record<string, unknown>'
      const props = keys.slice(0, 80).map((key) => {
        const child = (value as Record<string, unknown>)[key]
        return `  ${propKey(key)}: ${inferTsType(child, depth + 1)}`
      })
      return `{\n${props.join('\n')}\n}`
    }
    default:
      return 'unknown'
  }
}

/**
 * Build Monaco extraLib declarations shaped like the current evaluate bindings
 * so nested paths (e.g. `inputs.in.status`) autocomplete.
 */
export function buildEvaluateExtraLib(bindings: EvaluateBindings): string {
  const envType = inferTsType(bindings.env)
  const varsType = inferTsType(bindings.vars)
  const nodesType = inferTsType(bindings.nodes)
  const inputType = inferTsType(bindings.input)
  const inputsType = inferTsType(bindings.inputs)
  const itemType = inferTsType(bindings.item)
  const accType = inferTsType(bindings.acc)
  return `
declare const env: ${envType}
declare const vars: ${varsType}
declare const nodes: ${nodesType}
declare const input: ${inputType}
declare const inputs: ${inputsType}
declare const item: ${itemType}
declare const index: number
declare const acc: ${accType}
declare const console: Pick<Console, 'log' | 'info' | 'warn' | 'error'>
declare const files: {
  read(template: string): Promise<{ name: string; type: string; text: string; bytes: Uint8Array }>
  list(template: string): Promise<{ name: string; path: string; kind: 'file' | 'directory' }[]>
}
declare const ctx: {
  env: typeof env
  vars: typeof vars
  nodes: typeof nodes
  input: typeof input
  inputs: typeof inputs
  item: typeof item
  index: number
  acc: typeof acc
  files: typeof files
}
`
}

function normalizeNodeEntry(raw: unknown): EvaluateBindings['nodes'][string] {
  if (isNodeResult(raw)) {
    return { ...raw, error: raw.error }
  }
  return {
    output: raw === undefined ? [] : [raw],
    input: [],
    inputs: {},
    ...(raw !== undefined ? { stdout: raw } : {}),
  }
}

/** Rebuild evaluate/console bindings from a persisted run snapshot. */
export function buildRunEvaluateBindings(run: FlowRunState): EvaluateBindings {
  const nodes: EvaluateBindings['nodes'] = {}
  for (const [id, raw] of Object.entries(run.nodeOutputs)) {
    nodes[id] = normalizeNodeEntry(raw)
  }

  const focusId =
    run.currentNodeId && nodes[run.currentNodeId] != null
      ? run.currentNodeId
      : Object.keys(nodes).at(-1)

  const focused = focusId ? nodes[focusId] : undefined
  const ports = focused
    ? { input: focused.input ?? [], inputs: focused.inputs ?? {} }
    : { input: [] as unknown[], inputs: {} as Record<string, unknown> }

  return {
    env: run.env ?? {},
    vars: run.vars ?? {},
    nodes,
    input: [...ports.input],
    // Clone so REPL / watches never share a mutable reference with run state.
    inputs: { ...ports.inputs },
    item: run.item,
    index: run.index ?? 0,
  }
}
