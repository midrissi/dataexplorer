import type { LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'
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
  | 'data'
  | 'network'
  | 'code'
  | 'logic'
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
}

export type FlowBlockExecResult =
  | { kind: 'output'; result: FlowNodeResult; handle?: string }
  | { kind: 'branch'; result: FlowNodeResult; handle: string }
  | { kind: 'for'; result: FlowNodeResult; items: unknown[] }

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
   * - `inputs` — add/rename/remove inputs only (e.g. evaluate fan-in)
   * - `full` — edit inputs and outputs
   * @default 'fixed'
   */
  portsMode?: 'none' | 'fixed' | 'inputs' | 'full'
  icon: LucideIcon
  accent: FlowBlockAccent
  labelKey: string
  useCaseKey: string
  docKey: string
  summary?: (config: Record<string, unknown>) => string
  configEntries?: (config: Record<string, unknown>) => Array<{ key: string; value: string }>
  execute?: (node: FlowNode, ctx: FlowBlockExecCtx) => Promise<FlowBlockExecResult>
  ConfigEditor?: ComponentType<FlowBlockEditorProps>
}

export type RegisterFlowBlockOptions = {
  /** Allow replacing an existing registration (marketplace overrides). */
  allowOverride?: boolean
}
