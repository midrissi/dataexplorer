export function filterChatModels(models: string[], query: string): string[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return models
  return models.filter((model) => model.toLowerCase().includes(needle))
}

export function chatModelSuggestions(models: string[], query: string): string[] {
  const filtered = filterChatModels(models, query)
  const trimmed = query.trim()
  if (trimmed && !models.some((model) => model.toLowerCase() === trimmed.toLowerCase())) {
    return [trimmed, ...filtered.filter((model) => model !== trimmed)]
  }
  return filtered
}

export function resolveChatModelEnterSelection(input: {
  query: string
  models: string[]
  suggestions: string[]
  open: boolean
  activeIndex: number
}): string | null {
  const { query, models, suggestions, open, activeIndex } = input

  if (open && suggestions.length > 0) {
    return suggestions[activeIndex] ?? suggestions[0] ?? null
  }

  const trimmed = query.trim()
  if (!trimmed) return null

  const exact = models.find((model) => model.toLowerCase() === trimmed.toLowerCase())
  if (exact) return exact
  if (suggestions.length > 0) return suggestions[0] ?? trimmed
  return trimmed
}
