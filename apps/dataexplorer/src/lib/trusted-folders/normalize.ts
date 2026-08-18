import { isValidTrustedFolderAlias } from './parse'
import { aliasFromPath } from './path'
import type { TrustedFolder } from './types'

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function createTrustedFolder(partial: {
  alias?: string
  path: string
  recursive?: boolean
  id?: string
}): TrustedFolder {
  const path = partial.path.trim()
  const alias = (partial.alias?.trim() || aliasFromPath(path)).trim()
  return {
    id: partial.id ?? createId(),
    alias,
    path,
    recursive: partial.recursive !== false,
  }
}

export function normalizeTrustedFolder(value: unknown): TrustedFolder | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const path = typeof record.path === 'string' ? record.path.trim() : ''
  if (!path) return null
  const aliasRaw = typeof record.alias === 'string' ? record.alias.trim() : ''
  const alias = aliasRaw || aliasFromPath(path)
  const id = typeof record.id === 'string' && record.id.trim() ? record.id.trim() : createId()
  return {
    id,
    alias,
    path,
    recursive: record.recursive !== false,
  }
}

export function normalizeTrustedFolders(value: unknown): TrustedFolder[] {
  if (!Array.isArray(value)) return []
  const out: TrustedFolder[] = []
  const seenIds = new Set<string>()
  for (const item of value) {
    const folder = normalizeTrustedFolder(item)
    if (!folder) continue
    if (seenIds.has(folder.id)) continue
    seenIds.add(folder.id)
    out.push(folder)
  }
  return out
}

export function trustedFolderAliasIssue(
  folder: TrustedFolder,
  folders: readonly TrustedFolder[]
): 'invalid' | 'duplicate' | null {
  const alias = folder.alias.trim()
  if (!alias) return null
  if (!isValidTrustedFolderAlias(alias)) return 'invalid'
  let lastId: string | undefined
  let count = 0
  for (const item of folders) {
    if (item.alias.trim() !== alias) continue
    lastId = item.id
    count += 1
  }
  if (count > 1 && lastId === folder.id) return 'duplicate'
  return null
}

export function nextUniqueAlias(base: string, folders: readonly TrustedFolder[]): string {
  const trimmed = isValidTrustedFolderAlias(base) ? base : aliasFromPath(base)
  const used = new Set(folders.map((item) => item.alias.trim()))
  if (!used.has(trimmed)) return trimmed
  for (let i = 2; i < 1000; i++) {
    const candidate = `${trimmed}_${i}`
    if (!used.has(candidate)) return candidate
  }
  return `${trimmed}_${Date.now().toString(36)}`
}
