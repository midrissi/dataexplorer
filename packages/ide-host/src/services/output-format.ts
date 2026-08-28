/** ISO time-of-day fragment (`HH:mm:ss.sss`) for output log timestamps. */
export function formatOutputTimestamp(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(11, 23)
}
