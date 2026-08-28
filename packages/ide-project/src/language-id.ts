const EXTENSION_LANGUAGE: Record<string, string> = {
  '.4dm': '4d',
  '.4dcatalog': 'xml',
  '.4dsettings': 'xml',
  '.json': 'json',
  '.4dform': 'json',
}

export function inferLanguageId(filePath: string): string {
  const lower = filePath.toLowerCase()
  for (const [ext, lang] of Object.entries(EXTENSION_LANGUAGE)) {
    if (lower.endsWith(ext)) return lang
  }
  return 'plaintext'
}
