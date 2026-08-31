const PACKED_ROOTS_KEY = '4d-ide:packed-extension-roots'
const BINARY_MARKER = 'base64:'

/** Absolute install root for a packed (extracted) user extension. */
export type PackedExtensionRoot = {
  id: string
  folderPath: string
}

export function loadPackedExtensionRoots(): PackedExtensionRoot[] {
  try {
    const raw = localStorage.getItem(PACKED_ROOTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isPackedRoot)
  } catch {
    return []
  }
}

function savePackedExtensionRoots(roots: PackedExtensionRoot[]): void {
  try {
    localStorage.setItem(PACKED_ROOTS_KEY, JSON.stringify(roots))
  } catch {
    /* private browsing */
  }
}

export function getPackedExtensionRoot(id: string): string | undefined {
  return loadPackedExtensionRoots().find((root) => root.id === id)?.folderPath
}

export function setPackedExtensionRoot(ref: PackedExtensionRoot): void {
  const folderPath = ref.folderPath.replace(/\\/g, '/').replace(/\/+$/, '')
  const next = loadPackedExtensionRoots().filter(
    (item) => item.id !== ref.id && item.folderPath !== folderPath
  )
  next.push({ id: ref.id, folderPath })
  savePackedExtensionRoots(next)
}

export function clearPackedExtensionRoot(id: string): void {
  savePackedExtensionRoots(loadPackedExtensionRoots().filter((item) => item.id !== id))
}

function isPackedRoot(value: unknown): value is PackedExtensionRoot {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return typeof record.id === 'string' && typeof record.folderPath === 'string'
}

/**
 * Resolve the absolute install root for an extension id.
 * Prefer unpacked folder; else packed extract cache.
 */
export function resolveExtensionInstallPath(
  id: string,
  getUnpacked: (id: string) => string | undefined
): string | undefined {
  return getUnpacked(id) ?? getPackedExtensionRoot(id)
}

/** Encode binary bytes for manifest.binaries. */
export function encodeExtensionBinary(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return `${BINARY_MARKER}${btoa(binary)}`
}

/** Decode manifest.binaries values. */
export function decodeExtensionBinary(encoded: string): Uint8Array {
  const raw = encoded.startsWith(BINARY_MARKER) ? encoded.slice(BINARY_MARKER.length) : encoded
  const binary = atob(raw)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i)
  return out
}

export function joinExtensionPath(root: string, relative: string): string {
  const base = root.replace(/\\/g, '/').replace(/\/+$/, '')
  const parts = relative.replace(/\\/g, '/').split('/').filter(Boolean)
  if (parts.some((part) => part === '..')) {
    throw new Error(`Invalid extension-relative path: ${relative}`)
  }
  return `${base}/${parts.join('/')}`
}
