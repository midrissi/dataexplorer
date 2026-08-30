/** Compact activity-bar badge labels: `7`, `99+`, `1k+`, `2M+`. */
export function formatViewBadgeValue(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return ''
  const n = Math.floor(value)
  if (n < 100) return String(n)
  if (n < 1000) return '99+'
  if (n < 1_000_000) return `${Math.floor(n / 1000)}k+`
  return `${Math.floor(n / 1_000_000)}M+`
}
