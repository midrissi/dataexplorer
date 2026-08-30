import type { ExtensionManifest } from '@4d/ide-extension-api'
import { gzipCompress, gzipDecompress, isGzipBytes } from './gzip'

export const EXTENSION_PACK_FORMAT = '4de' as const
/** Older packs used this format id — still accepted when decoding. */
export const EXTENSION_PACK_FORMAT_LEGACY = '4dext' as const
export const EXTENSION_PACK_VERSION = 1 as const
export const EXTENSION_PACK_EXTENSION = '.4de'
export const EXTENSION_PACK_MIME = 'application/gzip'

/** Envelope written inside the gzip payload. */
export type ExtensionPackEnvelope = {
  format: typeof EXTENSION_PACK_FORMAT
  version: typeof EXTENSION_PACK_VERSION
  packedAt: number
  extension: ExtensionManifest
}

export type DecodeExtensionPackResult =
  | { ok: true; package: ExtensionManifest; packedAt?: number }
  | { ok: false; error: string }

function textEncoder(): TextEncoder {
  return new TextEncoder()
}

function textDecoder(): TextDecoder {
  return new TextDecoder()
}

function isKnownPackFormat(format: unknown): boolean {
  return format === EXTENSION_PACK_FORMAT || format === EXTENSION_PACK_FORMAT_LEGACY
}

export function isExtensionManifest(value: unknown): value is ExtensionManifest {
  if (!value || typeof value !== 'object') return false
  const pkg = value as Record<string, unknown>
  return (
    typeof pkg.id === 'string' &&
    pkg.id.length > 0 &&
    typeof pkg.displayName === 'string' &&
    pkg.contributes != null &&
    typeof pkg.contributes === 'object'
  )
}

export function buildExtensionPackEnvelope(
  extension: ExtensionManifest,
  packedAt = Date.now()
): ExtensionPackEnvelope {
  return {
    format: EXTENSION_PACK_FORMAT,
    version: EXTENSION_PACK_VERSION,
    packedAt,
    extension,
  }
}

/** Gzip-compress an extension package into `.4de` bytes. */
export async function encodeExtensionPackage(
  extension: ExtensionManifest,
  packedAt = Date.now()
): Promise<Uint8Array> {
  const envelope = buildExtensionPackEnvelope(extension, packedAt)
  return gzipCompress(textEncoder().encode(JSON.stringify(envelope)))
}

export function parseExtensionPackJson(raw: unknown): DecodeExtensionPackResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid extension package: expected a JSON object' }
  }
  const obj = raw as Record<string, unknown>

  // Envelope (packed .4de; legacy .4dext format id still accepted)
  if (isKnownPackFormat(obj.format)) {
    if (obj.version !== EXTENSION_PACK_VERSION) {
      return {
        ok: false,
        error: `Unsupported extension pack version: ${String(obj.version)}`,
      }
    }
    if (!isExtensionManifest(obj.extension)) {
      return {
        ok: false,
        error: 'Invalid extension package: envelope.extension missing id/displayName/contributes',
      }
    }
    return {
      ok: true,
      package: obj.extension,
      packedAt: typeof obj.packedAt === 'number' ? obj.packedAt : undefined,
    }
  }

  return {
    ok: false,
    error: 'Invalid extension package: expected a 4de envelope',
  }
}

/**
 * Decode a gzip `.4de` file (envelope JSON inside).
 */
export async function decodeExtensionPackage(
  bytes: Uint8Array
): Promise<DecodeExtensionPackResult> {
  if (bytes.length === 0) {
    return { ok: false, error: 'Invalid extension package: empty file' }
  }

  if (!isGzipBytes(bytes)) {
    return {
      ok: false,
      error: 'Invalid extension package: expected a gzip .4de file',
    }
  }

  try {
    const inflated = await gzipDecompress(bytes)
    const text = textDecoder().decode(inflated)
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      return { ok: false, error: 'Invalid extension package: not valid JSON after decompress' }
    }
    return parseExtensionPackJson(parsed)
  } catch {
    return { ok: false, error: 'Invalid extension package: could not decompress gzip' }
  }
}

export function defaultExtensionPackFilename(id: string): string {
  const safe = id.replace(/^user\./, '').replace(/[^a-zA-Z0-9._-]+/g, '-')
  return `${safe || 'extension'}${EXTENSION_PACK_EXTENSION}`
}
