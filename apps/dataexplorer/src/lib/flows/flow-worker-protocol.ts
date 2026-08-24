import type {
  FlowDocument,
  FlowIoRequest,
  FlowIoResponse,
  FlowRunLogEntry,
  FlowRunState,
} from './types'

export type FlowWorkerToMain =
  | { type: 'ready' }
  | { type: 'progress'; state: Partial<FlowRunState> }
  | { type: 'log'; entry: Omit<FlowRunLogEntry, 'id' | 'at'> & { id?: string; at?: number } }
  | { type: 'io'; id: string; request: Omit<FlowIoRequest, 'id'> & { id?: string } }
  | { type: 'done'; status: FlowRunState['status']; error?: string; log?: FlowRunLogEntry[] }

export type FlowWorkerFromMain =
  | {
      type: 'start'
      runId: string
      doc: FlowDocument
      env: Record<string, string>
      inputs?: Record<string, unknown>
      dryRun?: boolean
      verbose?: boolean
      breakpointsActive?: boolean
      seedLog?: FlowRunLogEntry[]
      logLimit?: number
    }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'stop' }
  | { type: 'step' }
  | { type: 'setBreakpointsActive'; active: boolean }
  | { type: 'ioResult'; id: string; response: FlowIoResponse }
