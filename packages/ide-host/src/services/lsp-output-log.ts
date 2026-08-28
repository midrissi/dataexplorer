import type { JsonRpcMessage, TransportAdapter } from '@4d/ide-protocol'
import { getLspOutputChannel } from './output-channel-service'
import { parseJsonPayload } from './output-payload'
import { shouldLogOutput } from './output-verbosity'

const LSP_EXTENSION_ID = '4d.lsp'

function summarizeRpc(message: JsonRpcMessage): string {
  if (message.method) {
    const id = message.id !== undefined ? ` #${message.id}` : ' (notification)'
    return `${message.method}${id}`
  }
  if (message.id !== undefined) {
    if (message.error) {
      return `response #${message.id} ERROR: ${message.error.message}`
    }
    return `response #${message.id} OK`
  }
  return 'message'
}

function summarizeParsedPayload(value: unknown): string {
  if (!value || typeof value !== 'object') return String(value)
  const record = value as Record<string, unknown>
  if (typeof record.method === 'string') {
    const id = record.id !== undefined ? ` #${String(record.id)}` : ' (notification)'
    return `${record.method}${id}`
  }
  if (record.id !== undefined && (record.result !== undefined || record.error !== undefined)) {
    if (record.error) return `response #${String(record.id)} ERROR`
    return `response #${String(record.id)} OK`
  }
  return 'message'
}

function logRpc(
  sessionLabel: string,
  summary: string,
  payload: unknown,
  kind: 'out' | 'in' | 'error',
): void {
  getLspOutputChannel().appendLine(`[${sessionLabel}] ${summary}`, kind, payload)
}

export function createLoggingLspTransport(
  sessionId: string,
  base: TransportAdapter,
): TransportAdapter {
  const sessionLabel = sessionId.slice(0, 8)
  const logVerbose = () =>
    shouldLogOutput(LSP_EXTENSION_ID, 'rpc') && !shouldLogOutput(LSP_EXTENSION_ID, 'raw')

  return {
    send: async (message) => {
      if (logVerbose()) {
        logRpc(sessionLabel, summarizeRpc(message), message, 'out')
      }
      await base.send(message)
    },
    onMessage: (handler) =>
      base.onMessage((message) => {
        if (logVerbose()) {
          const kind = message.error ? 'error' : 'in'
          logRpc(sessionLabel, summarizeRpc(message), message, kind)
        }
        handler(message)
      }),
  }
}

export function logLspRawOutgoing(sessionId: string, raw: string): void {
  if (!shouldLogOutput(LSP_EXTENSION_ID, 'raw')) return
  const sessionLabel = sessionId.slice(0, 8)
  const parsed = parseJsonPayload(raw)
  const summary = parsed ? summarizeParsedPayload(parsed) : raw.trim()
  getLspOutputChannel().appendLine(`[${sessionLabel}] ${summary}`, 'out', parsed)
}

export function logLspRawIncoming(sessionId: string, raw: string): void {
  if (!shouldLogOutput(LSP_EXTENSION_ID, 'raw')) return
  const sessionLabel = sessionId.slice(0, 8)
  const parsed = parseJsonPayload(raw)
  const summary = parsed ? summarizeParsedPayload(parsed) : raw.trim()
  const kind =
    parsed &&
    typeof parsed === 'object' &&
    parsed !== null &&
    'error' in parsed &&
    (parsed as Record<string, unknown>).error
      ? 'error'
      : 'in'
  getLspOutputChannel().appendLine(`[${sessionLabel}] ${summary}`, kind, parsed)
}

export function logLspEvent(message: string): void {
  if (!shouldLogOutput(LSP_EXTENSION_ID, 'event')) return
  const kind = /failed|error/i.test(message) ? 'error' : 'event'
  getLspOutputChannel().appendLine(message, kind)
}
