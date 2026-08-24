import type { LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'
import type { Observable, Subscription } from 'rxjs'
import type { FlowTimingSnapshot } from '../timing'
import type {
  FlowIoRequest,
  FlowIoResponse,
  FlowNode,
  FlowNodeResult,
  FlowPort,
  FlowRunLogEntry,
} from '../types'

/** Palette / taxonomy categories for the block registry. */
export type FlowBlockCategory =
  | 'start'
  | 'inputs'
  | 'data'
  | 'network'
  | 'code'
  | 'logic'
  | 'operators'
  | 'files'
  | 'ai'
  | 'misc'

export type FlowBlockAccent = {
  bar: string
  chip: string
  handle?: string
}

/** Subset of runner host needed by block execute handlers. */
export type FlowBlockHost = {
  invokeIo: (request: Omit<FlowIoRequest, 'id'> & { id?: string }) => Promise<FlowIoResponse>
  control: {
    waitIfPaused: () => Promise<'continue' | 'stop'>
    isStopRequested: () => boolean
    shouldPauseAtBreakpoint: (nodeId: string, nodeHasBreakpoint: boolean) => boolean
    areBreakpointsActive: () => boolean
    requestPause: () => void
  }
}

/** Execution context passed into each block's `execute` handler. */
export type FlowBlockExecCtx = {
  resolveStr: (s: string) => string
  evaluateBindings: () => Record<string, unknown>
  host: FlowBlockHost
  vars: Record<string, unknown>
  nodeOutputs: Record<string, unknown>
  currentItem: unknown
  currentIndex: number
  ports: { input: unknown[]; inputs: Record<string, unknown> }
  log: (
    level: FlowRunLogEntry['level'],
    message: string,
    nodeId: string | null,
    data?: unknown
  ) => void
  /** Snapshot of per-block wall timings for the current run (timing block). */
  getTimingSnapshot?: () => FlowTimingSnapshot
}

export type FlowBlockExecResult =
  | { kind: 'output'; result: FlowNodeResult; handle?: string }
  | { kind: 'branch'; result: FlowNodeResult; handle: string }
  | { kind: 'for'; result: FlowNodeResult; items: unknown[] }

/** Stream-oriented context: subscribe to inputs, emit on output ports. */
export type FlowBlockStreamCtx = {
  inputs: Record<string, Observable<unknown>>
  emit: (port: string, value: unknown) => void
  complete: (port?: string) => void
  resolveStr: (s: string) => string
  evaluateBindings: () => Record<string, unknown>
  host: FlowBlockHost
  vars: Record<string, unknown>
  nodeOutputs: Record<string, unknown>
  getItem: () => unknown
  getIndex: () => number
  setItem: (v: unknown) => void
  setIndex: (v: number) => void
  ports: { input: unknown[]; inputs: Record<string, unknown> }
  refreshPorts: () => { input: unknown[]; inputs: Record<string, unknown> }
  log: (
    level: FlowRunLogEntry['level'],
    message: string,
    nodeId: string | null,
    data?: unknown
  ) => void
  /** Snapshot of per-block wall timings for the current run (timing block). */
  getTimingSnapshot?: () => FlowTimingSnapshot
  /**
   * For-loop helper: subscribe to body targets' next primary emissions.
   * Returns null when there are no body edges. Call before emitting `item` / `index`.
   */
  waitNextBodyResults?: () => Promise<unknown[]> | null
  /**
   * Pause at breakpoints / step-over before doing work. The runner also wraps
   * input streams; source `run()` handlers (interval) should call this themselves.
   */
  onBeforeExecute?: () => Promise<'continue' | 'stop'>
}

export type FlowBlockEditorProps = {
  nodeId: string
  config: Record<string, unknown>
  onChange: (next: Record<string, unknown>) => void
}

export type FlowBlockDefinition = {
  /** Stable block id (builtin short names, marketplace-qualified ids later). */
  type: string
  category: FlowBlockCategory
  /** When false, hidden from palette (e.g. manual start). Default true. */
  palette?: boolean
  /** When false, skipped by executable-node counts (e.g. note). Default true. */
  executable?: boolean
  /** Forces client-side runner. Default false. */
  clientOnly?: boolean
  defaultConfig: () => Record<string, unknown>
  defaultPorts: () => { inputs: FlowPort[]; outputs: FlowPort[] }
  /**
   * How the inspector treats ports.
   * - `none` — hide ports (e.g. note)
   * - `fixed` — show defaults read-only (most blocks)
   * - `inputs` — add/rename/remove inputs only (multi-in operators, evaluate fan-in)
   * - `outputs` — add/rename/remove outputs only
   * - `full` — edit inputs and outputs
   * @default 'fixed'
   */
  portsMode?: 'none' | 'fixed' | 'inputs' | 'outputs' | 'full'
  icon: LucideIcon
  accent: FlowBlockAccent
  labelKey: string
  useCaseKey: string
  docKey: string
  /** Official RxJS API page when this block wraps a named operator/function. */
  rxjsDocsUrl?: string
  summary?: (config: Record<string, unknown>) => string
  configEntries?: (config: Record<string, unknown>) => Array<{ key: string; value: string }>
  /**
   * Preferred stream handler. When set, the runner wires Observables and ignores `execute`
   * special-casing (except as a fallback inside adapters).
   */
  run?: (node: FlowNode, ctx: FlowBlockStreamCtx) => undefined | Subscription
  /** Legacy one-shot handler — adapted to streams when `run` is absent. */
  execute?: (node: FlowNode, ctx: FlowBlockExecCtx) => Promise<FlowBlockExecResult>
  ConfigEditor?: ComponentType<FlowBlockEditorProps>
}

export type RegisterFlowBlockOptions = {
  /** Allow replacing an existing registration (marketplace overrides). */
  allowOverride?: boolean
}
