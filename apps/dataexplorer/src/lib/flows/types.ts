/** Flow document model (persisted) — independent of React Flow internals. */

import type {
  HttpBodyState,
  HttpClientSettings,
  HttpKeyValuePair,
  HttpMethod,
} from '~/store/http-client-types'
import type { RuntimeArgument } from '~/store/method-executor-types'

export const FLOW_SCHEMA_VERSION = 2 as const

/** Built-in block type ids (registry may also hold external marketplace ids). */
export type BuiltinFlowNodeType =
  | 'manual'
  | 'end'
  | 'inject'
  | 'interval'
  | 'timestamp'
  | 'method'
  | 'http'
  | 'create'
  | 'generate'
  | 'update'
  | 'query'
  | 'purge'
  | 'csv'
  | 'set'
  | 'repeatEach'
  | 'file'
  | 'if'
  | 'delay'
  | 'for'
  | 'evaluate'
  | 'log'
  | 'timing'
  | 'note'
  | 'ai'
  | 'opMap'
  | 'opScan'
  | 'opReduce'
  | 'opConcatMap'
  | 'opMergeMap'
  | 'opSwitchMap'
  | 'opExhaustMap'
  | 'opBufferCount'
  | 'opBufferTime'
  | 'opPairwise'
  | 'opToArray'
  | 'opFilter'
  | 'opTake'
  | 'opTakeLast'
  | 'opTakeWhile'
  | 'opSkip'
  | 'opSkipWhile'
  | 'opDistinct'
  | 'opDebounce'
  | 'opThrottle'
  | 'opSample'
  | 'opAudit'
  | 'opFirst'
  | 'opLast'
  | 'opElementAt'
  | 'opIgnoreElements'
  | 'opMerge'
  | 'opCombineLatest'
  | 'opConcat'
  | 'opZip'
  | 'opWithLatestFrom'
  | 'opStartWith'
  | 'opRace'
  | 'opForkJoin'
  | 'opTap'
  | 'opDelay'
  | 'opTimeout'
  | 'opDefaultIfEmpty'
  | 'opCount'
  | 'opMax'
  | 'opMin'
  | 'opEvery'
  | 'opCatchError'
  | 'opRetry'

/** Node type on documents — builtins plus registered external block ids. */
export type FlowNodeType = BuiltinFlowNodeType | (string & {})

export type FlowEdgeHandle =
  | 'default'
  | 'true'
  | 'false'
  | 'item'
  | 'done'
  | 'index'
  | 'items'
  | string

export type FlowEdge = {
  id: string
  source: string
  target: string
  sourceHandle?: FlowEdgeHandle | null
  targetHandle?: string | null
}

/** Named input/output port (handle id = name). */
export type FlowPort = {
  name: string
  label?: string
}

export type FlowNodeData = {
  name: string
  color?: string
  notes?: string
  disabled?: boolean
  breakpoint?: boolean
  /** Target handles — each carries distinct inbound data at run time. */
  inputs?: FlowPort[]
  /** Source handles — indexed as output[n] and named as nodes.id.<name>. */
  outputs?: FlowPort[]
  config: Record<string, unknown>
}

/**
 * Structured per-node run result for templates / evaluate.
 * Named output ports are also mirrored as top-level keys (e.g. `stdout`).
 */
export type FlowNodeResult = {
  output: unknown[]
  input: unknown[]
  inputs: Record<string, unknown>
  error?: string
  [portName: string]: unknown
}

export type FlowNode = {
  id: string
  type: FlowNodeType
  position: { x: number; y: number }
  /** Explicit canvas size (notes are user-resizable). */
  width?: number
  height?: number
  data: FlowNodeData
}

export type FlowVariable = {
  key: string
  value: string
  secret?: boolean
}

export type FlowDocument = {
  schemaVersion: typeof FLOW_SCHEMA_VERSION
  id: string
  name: string
  description?: string
  tags?: string[]
  nodes: FlowNode[]
  edges: FlowEdge[]
  viewport?: { x: number; y: number; zoom: number }
  variables?: FlowVariable[]
  updatedAt: string
}

export type FlowRunStatus =
  | 'idle'
  | 'running'
  | 'pausing'
  | 'paused'
  | 'stopping'
  | 'done'
  | 'error'
  | 'cancelled'

export type FlowNodeRunStatus = 'pending' | 'running' | 'done' | 'error' | 'skipped' | 'paused'

export type FlowRunLogEntry = {
  id: string
  at: number
  nodeId: string | null
  level: 'info' | 'warn' | 'error' | 'debug'
  message: string
  data?: unknown
}

export type FlowRunPauseReason = 'breakpoint' | 'step' | 'manual'

export type FlowRunState = {
  runId: string
  flowId: string
  flowName: string
  status: FlowRunStatus
  /** Why the run is paused (when status is paused / pausing). */
  pauseReason?: FlowRunPauseReason
  currentNodeId: string | null
  currentNodeName: string | null
  completed: number
  total: number
  nodeStatus: Record<string, FlowNodeRunStatus>
  /** Per-node wall timing (populated during / after the run). */
  nodeTimings?: Record<string, { startedAt: number; endedAt?: number; durationMs?: number }>
  startedAt: number
  error?: string
  log: FlowRunLogEntry[]
  /** Last output per node id for inspector / evaluate context. */
  nodeOutputs: Record<string, unknown>
  /** Live flow variables (run console / evaluate bindings). */
  vars?: Record<string, unknown>
  /** Active env map at run start (and updates). */
  env?: Record<string, string>
  /** Preview pass: no datastore writes; log shows what a live run would do. */
  dryRun?: boolean
  /** Per-block debug rows (pending → inputs / outputs / duration). */
  verbose?: boolean
  /** Current for-loop item when inside a loop body. */
  item?: unknown
  /** Current for-loop index when inside a loop body. */
  index?: number
}

export type FlowIoKind =
  | 'method'
  | 'http'
  | 'create'
  | 'update'
  | 'purge'
  | 'query'
  | 'fetchAllEntities'
  | 'file'
  | 'csvImport'
  | 'awaitJob'
  | 'filesRead'
  | 'filesList'
  | 'resolveTemplates'
  | 'llm'

export type FlowIoRequest = {
  id: string
  kind: FlowIoKind
  payload: Record<string, unknown>
}

export type FlowIoResponse = {
  id: string
  ok: boolean
  result?: unknown
  error?: string
}

export type ManualConfig = {
  inputs?: { key: string; label?: string; defaultValue?: string }[]
}

export type MethodConfig = {
  scope: 'catalog' | 'singleton' | 'dataclass' | 'entity' | 'entitySelection'
  methodName: string
  dataClass?: string
  singletonName?: string
  key?: string | number
  entitySetId?: string
  filter?: string
  orderby?: string
  /** Legacy positional args (templates / older flows). Prefer `arguments`. */
  args?: unknown[]
  /** Method Executor runtime arguments (typed params UI). */
  arguments?: RuntimeArgument[]
  allowedOnHTTPGET?: boolean
  useGet?: boolean
  wrapperEnabled?: boolean
  wrapperText?: string
  queryParams?: HttpKeyValuePair[]
  headers?: HttpKeyValuePair[]
  awaitJob?: {
    singleton: string
    statusFn: string
    until?: 'idle' | 'done'
    pollMs?: number
  }
}

export type HttpConfig = {
  method?: HttpMethod | string
  customMethod?: string
  path?: string
  headers?: HttpKeyValuePair[] | { key: string; value: string; enabled?: boolean }[]
  params?: HttpKeyValuePair[] | { key: string; value: string; enabled?: boolean }[]
  /** Legacy raw string or full HTTP Client body state. */
  body?: string | Partial<HttpBodyState>
  targetMode?: 'current' | 'custom'
  customOrigin?: string
  settings?: Partial<HttpClientSettings>
  disabledBuiltInHeaders?: string[]
}

export type GenerateZipSpec = {
  /** Stable inspector row id (optional; ignored at runtime). */
  id?: string
  /** Attribute on the new row (usually an FK). */
  field: string
  /** Binding path to a parent entity list, e.g. `nodes.addr_hq.stdout.entities`. */
  from: string
  /** Parent attribute to copy (default `ID`, with `__KEY` fallback). */
  attr?: string
}

export type CreateConfig = {
  dataClass: string
  fields?: Record<string, unknown>
  count?: number | string
  /**
   * Distinct rows for bulk create (array, or a template that resolves to JSON array,
   * e.g. `{{inputs.in}}`). When set, takes precedence over repeating `fields` × `count`.
   */
  entities?: Record<string, unknown>[] | string
  /** Row `i` copies `entities[i][attr]` onto `field` (same length; sets count when present). */
  zip?: GenerateZipSpec[]
}

export type RepeatEachConfig = {
  /** Times to repeat each inbound item (number or template, resolved per parent). */
  count?: number | string
}

/** Import a trusted-folder CSV into a dataclass (dataInit `$rel_*` headers). */
export type CsvImportItem = {
  /** Stable editor row id (optional; ignored at runtime). */
  id?: string
  /** Output port name (defaults to `dataClass`). */
  port?: string
  dataClass: string
  template: string
  skipIfNotEmpty?: boolean
}

export type CsvImportConfig = {
  /** @deprecated Prefer `imports` — still read for older single-file flows. */
  template?: string
  /** @deprecated Prefer `imports`. */
  dataClass?: string
  /** When true on a single-file config, skip import if the dataclass already has rows. */
  skipIfNotEmpty?: boolean
  /** One or more CSV → dataclass imports; each emits on its port. */
  imports?: CsvImportItem[]
}

export type UpdateConfig = {
  dataClass: string
  key?: string | number
  fields?: Record<string, unknown>
}

export type PurgeMode = 'query' | 'entitySet' | 'all'

export type PurgeConfig = {
  /**
   * How to select entities:
   * - `query` — 4D REST filter (required non-empty)
   * - `entitySet` — delete by entity set key (single dataclass)
   * - `all` — entire dataclass
   * When omitted, inferred from legacy `filter` / `entitySetId` (empty filter ⇒ all).
   */
  mode?: PurgeMode
  /** @deprecated Prefer `dataClasses` — still read for older flows. */
  dataClass?: string
  /** One or more dataclasses to purge (parallel REST deletes; one out port each). */
  dataClasses?: string[]
  filter?: string
  entitySetId?: string
}

export type QueryItem = {
  /** Stable editor row id (optional; ignored at runtime). */
  id?: string
  /** Output port name (defaults to `dataClass`). */
  port?: string
  dataClass: string
  filter?: string
  top?: number | string
}

export type QueryConfig = {
  /** @deprecated Prefer `queries` — still read for older single-list flows. */
  dataClass?: string
  filter?: string
  top?: number | string
  /** One or more list queries; each emits on its port. */
  queries?: QueryItem[]
}

export type SetConfig = {
  assignments?: { key: string; value: string }[]
  value?: unknown
  /** Editor JSON text. Preserves formatting; runtime still uses assignments/value. */
  editorText?: string
}

export type FileConfig = {
  template: string
  mode?: 'file' | 'text' | 'json' | 'bytes' | 'list' | 'csv'
}

export type IfConfig = {
  expression: string
}

export type DelayConfig = {
  ms: number | string
}

export type InjectPayloadType = 'string' | 'number' | 'boolean' | 'date' | 'json' | 'timestamp'

export type InjectConfig = {
  payloadType?: InjectPayloadType
  payload?: string
  /** Wait before emitting (templates allowed). */
  delayMs?: number | string
}

export type IntervalConfig = {
  /** Period between ticks. */
  ms?: number | string
  /** Max emissions; 0 = until the run is stopped. */
  count?: number | string
  /** Emit the first tick without waiting for `ms`. */
  immediate?: boolean
}

export type TimestampFormat = 'epoch' | 'unix' | 'iso'

export type TimestampConfig = {
  format?: TimestampFormat
}

export type ForConfig = {
  /** Expression or path resolving to a number (count) or array. */
  source: string
  /** When false, `done`/`items` emit `{ iterations }` instead of accumulated body results. */
  collect?: boolean
}

export type EvaluateConfig = {
  code: string
}

export type LogConfig = {
  message: string
  level?: 'info' | 'warn' | 'error' | 'debug'
}

export type TimingConfig = {
  /** Log heading (templates allowed). */
  title?: string
  level?: 'info' | 'warn' | 'error' | 'debug'
  /** order = canvas/document order; duration = slowest first; name = A→Z. */
  sort?: 'order' | 'duration' | 'name'
  /** When true, also list pending/skipped blocks. */
  includePending?: boolean
}

export type NoteConfig = {
  text?: string
}

export type AiConfig = {
  systemPrompt?: string
  prompt?: string
  model?: string
}

/** Canonical builtin type list (registry is source of truth at runtime after bootstrap). */
export const BUILTIN_FLOW_NODE_TYPES: BuiltinFlowNodeType[] = [
  'manual',
  'end',
  'inject',
  'interval',
  'timestamp',
  'method',
  'http',
  'create',
  'generate',
  'update',
  'query',
  'purge',
  'csv',
  'set',
  'repeatEach',
  'file',
  'if',
  'delay',
  'for',
  'evaluate',
  'log',
  'timing',
  'note',
  'ai',
  'opMap',
  'opScan',
  'opReduce',
  'opConcatMap',
  'opMergeMap',
  'opSwitchMap',
  'opExhaustMap',
  'opBufferCount',
  'opBufferTime',
  'opPairwise',
  'opToArray',
  'opFilter',
  'opTake',
  'opTakeLast',
  'opTakeWhile',
  'opSkip',
  'opSkipWhile',
  'opDistinct',
  'opDebounce',
  'opThrottle',
  'opSample',
  'opAudit',
  'opFirst',
  'opLast',
  'opElementAt',
  'opIgnoreElements',
  'opMerge',
  'opCombineLatest',
  'opConcat',
  'opZip',
  'opWithLatestFrom',
  'opStartWith',
  'opRace',
  'opForkJoin',
  'opTap',
  'opDelay',
  'opTimeout',
  'opDefaultIfEmpty',
  'opCount',
  'opMax',
  'opMin',
  'opEvery',
  'opCatchError',
  'opRetry',
]

/** @deprecated Prefer getFlowNodeTypes() from the block registry after builtins load. */
export const FLOW_NODE_TYPES: BuiltinFlowNodeType[] = BUILTIN_FLOW_NODE_TYPES

/**
 * Executable-node set — kept for sync consumers; prefer isExecutableFlowNodeType().
 * Updated when builtins register (see blocks/index).
 */
export const EXECUTABLE_NODE_TYPES = new Set<string>(
  BUILTIN_FLOW_NODE_TYPES.filter((t) => t !== 'note')
)

/**
 * Client-only types — prefer isClientOnlyFlowNodeType().
 * Seeded with known builtins; registry registration keeps this in sync.
 */
export const CLIENT_ONLY_NODE_TYPES = new Set<string>([
  'evaluate',
  'http',
  'file',
  'csv',
  'ai',
  'opMap',
  'opScan',
  'opReduce',
  'opConcatMap',
  'opMergeMap',
  'opSwitchMap',
  'opExhaustMap',
  'opBufferCount',
  'opBufferTime',
  'opPairwise',
  'opToArray',
  'opFilter',
  'opTake',
  'opTakeLast',
  'opTakeWhile',
  'opSkip',
  'opSkipWhile',
  'opDistinct',
  'opDebounce',
  'opThrottle',
  'opSample',
  'opAudit',
  'opFirst',
  'opLast',
  'opElementAt',
  'opIgnoreElements',
  'opMerge',
  'opCombineLatest',
  'opConcat',
  'opZip',
  'opWithLatestFrom',
  'opStartWith',
  'opRace',
  'opForkJoin',
  'opTap',
  'opDelay',
  'opTimeout',
  'opDefaultIfEmpty',
  'opCount',
  'opMax',
  'opMin',
  'opEvery',
  'opCatchError',
  'opRetry',
])
