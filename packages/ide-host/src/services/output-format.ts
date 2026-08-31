/** ISO time-of-day fragment (`HH:mm:ss.sss`) for output log timestamps. */
export function formatOutputTimestamp(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(11, 23)
}

export type OutputCopyLine = {
  text: string
  timestamp: number
  payload?: unknown
  channelName?: string
}

/** Single log line as plain text for the clipboard. */
export function formatOutputLineForCopy(
  line: OutputCopyLine,
  options?: { includeChannel?: boolean }
): string {
  const time = formatOutputTimestamp(line.timestamp)
  const channel = options?.includeChannel && line.channelName ? `[${line.channelName}] ` : ''
  const head = `${time} ${channel}${line.text}`
  if (line.payload === undefined) return head
  try {
    return `${head}\n${JSON.stringify(line.payload, null, 2)}`
  } catch {
    return head
  }
}

/** Multiple log lines joined for the clipboard. */
export function formatOutputLinesForCopy(
  lines: readonly OutputCopyLine[],
  options?: { includeChannel?: boolean }
): string {
  return lines.map((line) => formatOutputLineForCopy(line, options)).join('\n')
}
