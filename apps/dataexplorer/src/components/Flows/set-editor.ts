/** Serialize set-block config for the assignments JSON editor. */
export function serializeSetConfig(config: Record<string, unknown>): string {
  if (typeof config.editorText === 'string') return config.editorText
  if (config.value !== undefined) {
    return typeof config.value === 'string' ? config.value : JSON.stringify(config.value, null, 2)
  }
  return JSON.stringify(config.assignments ?? [], null, 2)
}

export type ParsedSetEditor = {
  /** Text the parent must feed back through {@link serializeSetConfig} — never pretty-printed. */
  published: string
  /** Shallow config patch to merge. Invalid JSON only updates `editorText`. */
  patch: Record<string, unknown>
}

/**
 * Parse editor text into a set-block config patch without pretty-printing.
 * Formatting is left to the user (toolbar Format). String JSON primitives keep
 * their source text so quotes are not stripped on round-trip.
 */
export function parseSetEditorRaw(raw: string): ParsedSetEditor {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      return {
        published: raw,
        patch: { assignments: parsed, value: undefined, editorText: raw },
      }
    }
    if (typeof parsed === 'string') {
      return { published: raw, patch: { value: raw, assignments: undefined, editorText: raw } }
    }
    return {
      published: raw,
      patch: { value: parsed, assignments: undefined, editorText: raw },
    }
  } catch {
    return { published: raw, patch: { editorText: raw } }
  }
}
