/** Sentinel value for the composer model picker — enables the cost router. */
export const AUTO_MODEL_VALUE = 'auto'

/** Short label for dense UI badges. */
export function shortModelLabel(modelId: string | undefined | null): string {
  if (!modelId?.trim()) return ''
  if (modelId === AUTO_MODEL_VALUE) return 'Auto'
  const base = modelId.split('/').pop()?.trim() || modelId
  if (/haiku/i.test(base)) return 'haiku'
  if (/sonnet/i.test(base)) return 'sonnet'
  if (/opus/i.test(base)) return 'opus'
  if (/gpt-4o-mini/i.test(base)) return '4o-mini'
  if (/gpt-4\.1-mini/i.test(base)) return '4.1-mini'
  if (/gpt-4\.1-nano/i.test(base)) return '4.1-nano'
  if (/gpt-4o/i.test(base)) return '4o'
  if (/gpt-4\.1/i.test(base)) return '4.1'
  if (/gpt-5/i.test(base)) return 'gpt-5'
  if (/o3-mini/i.test(base)) return 'o3-mini'
  if (/gemini/i.test(base)) {
    if (/flash/i.test(base)) return 'gemini-flash'
    if (/pro/i.test(base)) return 'gemini-pro'
    return 'gemini'
  }
  return base.length > 18 ? `${base.slice(0, 16)}…` : base
}
