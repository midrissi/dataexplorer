import { inferLanguageId } from './language-id'
import { matchGlob } from './path-exclusion'

export interface FileLanguageAssociation {
  pattern: string
  languageId: string
}

/** Parse `*.4DProject=json` lines from settings. */
export function parseFileAssociationLines(lines: readonly string[]): FileLanguageAssociation[] {
  const associations: FileLanguageAssociation[] = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const separator = trimmed.indexOf('=')
    if (separator <= 0) continue
    const pattern = trimmed.slice(0, separator).trim()
    const languageId = trimmed.slice(separator + 1).trim()
    if (pattern && languageId) associations.push({ pattern, languageId })
  }
  return associations
}

function matchesFilePattern(filePath: string, pattern: string): boolean {
  const normalized = filePath.replace(/\\/g, '/')
  const base = normalized.slice(normalized.lastIndexOf('/') + 1)
  return matchGlob(pattern, normalized) || matchGlob(pattern, base)
}

export function inferLanguageIdWithAssociations(
  filePath: string,
  associations: readonly FileLanguageAssociation[]
): string {
  for (const { pattern, languageId } of associations) {
    if (matchesFilePattern(filePath, pattern)) return languageId
  }
  return inferLanguageId(filePath)
}
