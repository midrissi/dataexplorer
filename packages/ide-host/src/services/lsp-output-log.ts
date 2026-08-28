import type { JsonRpcMessage, TransportAdapter } from '@4d/ide-protocol'
import { formatLspPayload, getLspOutputChannel } from './output-channel-service'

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
  return JSON.stringify(message).slice(0, 200)
}

export function createLoggingLspTransport(
  sessionId: string,
  base: TransportAdapter,
): TransportAdapter {
  const log = getLspOutputChannel()
  const sessionLabel = sessionId.slice(0, 8)

  return {
    send: async (message) => {
      log.appendLine(`→ [${sessionLabel}] ${summarizeRpc(message)}`)
      await base.send(message)
    },
    onMessage: (handler) =>
      base.onMessage((message) => {
        log.appendLine(`← [${sessionLabel}] ${summarizeRpc(message)}`)
        handler(message)
      }),
  }
}

export function logLspRawOutgoing(sessionId: string, raw: string): void {
  getLspOutputChannel().appendLine(`→ [${sessionId.slice(0, 8)}] (raw) ${formatLspPayload(raw)}`)
}

export function logLspRawIncoming(sessionId: string, raw: string): void {
  getLspOutputChannel().appendLine(`← [${sessionId.slice(0, 8)}] (raw) ${formatLspPayload(raw)}`)
}

export function logLspEvent(message: string): void {
  getLspOutputChannel().appendLine(message)
}
