import {
  fileExtensionOf,
  inferLanguageIdWithAssociations,
  parseFileAssociationLines,
} from '@4d/ide-project'
import { configurationStore } from './configuration-store'

export const FILE_ASSOCIATIONS_KEY = '4d.preferences.fileAssociations'

export function getConfiguredFileAssociations() {
  const lines = configurationStore.get<string[]>(FILE_ASSOCIATIONS_KEY) ?? []
  return parseFileAssociationLines(lines)
}

export function resolveConfiguredLanguageId(path: string): string {
  return inferLanguageIdWithAssociations(path, getConfiguredFileAssociations())
}

/** Persist `*.ext=languageId`, replacing any prior mapping for the same pattern. */
export async function upsertFileAssociation(pattern: string, languageId: string): Promise<void> {
  const lines = configurationStore.get<string[]>(FILE_ASSOCIATIONS_KEY) ?? []
  const patternLower = pattern.trim().toLowerCase()
  const next = lines.filter((line) => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) return true
    const separator = trimmed.indexOf('=')
    if (separator <= 0) return true
    return trimmed.slice(0, separator).trim().toLowerCase() !== patternLower
  })
  next.push(`${pattern}=${languageId}`)
  await configurationStore.update(FILE_ASSOCIATIONS_KEY, next)
}

export function associationPatternForPath(path: string): string | null {
  const ext = fileExtensionOf(path)
  if (!ext) return null
  return `*${ext}`
}
