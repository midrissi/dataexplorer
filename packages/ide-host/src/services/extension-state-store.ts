import type { ExtensionManifest } from '@4d/ide-extension-api'
import { decodeExtensionPackage, isExtensionManifest } from '@4d/ide-extension-pack'

const DISABLED_KEY = '4d-ide:disabled-extensions'
const USER_EXTENSIONS_KEY = '4d-ide:user-extensions'

/** Extensions that must stay enabled (settings / host). */
export const REQUIRED_EXTENSION_IDS = new Set(['workbench', '4d.preferences'])

export type UserExtensionPackage = ExtensionManifest

export function getDisabledExtensionIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DISABLED_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((id): id is string => typeof id === 'string'))
  } catch {
    return new Set()
  }
}

export function setExtensionEnabled(id: string, enabled: boolean): void {
  if (REQUIRED_EXTENSION_IDS.has(id)) return
  const disabled = getDisabledExtensionIds()
  if (enabled) disabled.delete(id)
  else disabled.add(id)
  try {
    localStorage.setItem(DISABLED_KEY, JSON.stringify([...disabled]))
  } catch {
    /* private browsing */
  }
}

export function isExtensionEnabled(id: string): boolean {
  if (REQUIRED_EXTENSION_IDS.has(id)) return true
  return !getDisabledExtensionIds().has(id)
}

export function loadUserExtensions(): UserExtensionPackage[] {
  try {
    const raw = localStorage.getItem(USER_EXTENSIONS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isUserExtensionPackage)
  } catch {
    return []
  }
}

export function saveUserExtensions(extensions: UserExtensionPackage[]): void {
  try {
    localStorage.setItem(USER_EXTENSIONS_KEY, JSON.stringify(extensions))
  } catch {
    /* private browsing / quota */
  }
}

export function installUserExtension(pkg: UserExtensionPackage): void {
  const existing = loadUserExtensions().filter((item) => item.id !== pkg.id)
  saveUserExtensions([...existing, pkg])
}

export function uninstallUserExtension(id: string): void {
  saveUserExtensions(loadUserExtensions().filter((item) => item.id !== id))
  const disabled = getDisabledExtensionIds()
  if (disabled.delete(id)) {
    try {
      localStorage.setItem(DISABLED_KEY, JSON.stringify([...disabled]))
    } catch {
      /* ignore */
    }
  }
}

function isUserExtensionPackage(value: unknown): value is UserExtensionPackage {
  return isExtensionManifest(value)
}

/** Normalize a decoded manifest for local install (user. prefix, defaults). */
export function normalizeUserExtensionPackage(parsed: ExtensionManifest): UserExtensionPackage {
  const id = parsed.id.startsWith('user.') ? parsed.id : `user.${parsed.id}`
  return {
    ...parsed,
    id,
    version: typeof parsed.version === 'string' ? parsed.version : '0.0.0',
    publisher: typeof parsed.publisher === 'string' ? parsed.publisher : 'Local',
    description: typeof parsed.description === 'string' ? parsed.description : undefined,
    icon: typeof parsed.icon === 'string' ? parsed.icon : undefined,
    readme: typeof parsed.readme === 'string' ? parsed.readme : undefined,
    files: isStringRecord(parsed.files) ? parsed.files : undefined,
    contributes: parsed.contributes ?? {},
  }
}

/** Parse an installable gzip `.4dext` file. */
export async function parseUserExtensionPackageBytes(
  bytes: Uint8Array
): Promise<UserExtensionPackage> {
  const decoded = await decodeExtensionPackage(bytes)
  if (!decoded.ok) {
    throw new Error(decoded.error)
  }
  return normalizeUserExtensionPackage(decoded.package)
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.values(value).every((entry) => typeof entry === 'string')
}
