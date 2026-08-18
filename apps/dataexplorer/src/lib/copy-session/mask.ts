/** Mask a session id for display: `abcdef1234` → `abc***234`. */
export function maskSessionId(id: string): string {
  const value = id.trim()
  if (value.length <= 6) return value
  return `${value.slice(0, 3)}***${value.slice(-3)}`
}
