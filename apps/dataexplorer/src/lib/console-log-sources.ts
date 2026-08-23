export function logSourcesCheckState(flags: readonly boolean[]): boolean | 'indeterminate' {
  const on = flags.filter(Boolean).length
  if (on === 0) return false
  if (on === flags.length) return true
  return 'indeterminate'
}

/** Parent tri-state: mixed or off → enable all; all on → disable all. */
export function nextLogSourcesEnabled(state: boolean | 'indeterminate'): boolean {
  return state !== true
}
