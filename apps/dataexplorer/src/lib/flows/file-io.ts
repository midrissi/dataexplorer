import {
  parseStandaloneFilesTemplate,
  resolveTrustedWritePath,
  type TrustedFolder,
  trustedPathExists,
  writeTrustedPath,
} from '~/lib/trusted-folders'
import { resolveTrustedFile } from '~/lib/trusted-folders/resolve-file'
import { parseFlowDocument, serializeFlowDocument } from './document'
import type { FlowFileSource } from './file-ref'
import type { FlowDocument } from './types'

/** Cheap content fingerprint so disk watchers can ignore our own writes. */
export function hashFlowFileBytes(bytes: Uint8Array): string {
  let hash = 2166136261
  for (const byte of bytes) {
    hash ^= byte
    hash = Math.imul(hash, 16777619)
  }
  return `${bytes.length}:${(hash >>> 0).toString(16)}`
}

export type FlowFileSnapshot = {
  document: FlowDocument
  hash: string
  size: number
}

export async function readFlowFileSnapshot(
  source: FlowFileSource,
  folders: readonly TrustedFolder[]
): Promise<FlowFileSnapshot> {
  const token = `{{$files.${source.alias}/${source.relativePath}}}`
  const file = await resolveTrustedFile(token, folders)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const text = new TextDecoder().decode(bytes)
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'Invalid JSON')
  }
  const parsed = parseFlowDocument(json)
  if (!parsed.ok) throw new Error(parsed.error)
  return { document: parsed.document, hash: hashFlowFileBytes(bytes), size: bytes.length }
}

export async function readFlowDocumentFromTrustedFile(
  source: FlowFileSource,
  folders: readonly TrustedFolder[]
): Promise<FlowDocument> {
  const snap = await readFlowFileSnapshot(source, folders)
  return snap.document
}

export async function writeFlowDocumentToTrustedFile(
  doc: FlowDocument,
  source: FlowFileSource,
  folders: readonly TrustedFolder[]
): Promise<{ hash: string; size: number }> {
  const { absolutePath } = resolveTrustedWritePath(folders, source.alias, source.relativePath)
  const json = serializeFlowDocument(doc)
  const bytes = new TextEncoder().encode(json)
  await writeTrustedPath(absolutePath, bytes, folders)
  return { hash: hashFlowFileBytes(bytes), size: bytes.length }
}

export async function trustedFlowFileExists(
  source: FlowFileSource,
  folders: readonly TrustedFolder[]
): Promise<boolean> {
  const { absolutePath } = resolveTrustedWritePath(folders, source.alias, source.relativePath)
  return trustedPathExists(absolutePath, folders)
}

export function flowFileSourceFromPick(alias: string, relativePath: string): FlowFileSource {
  const parsed = parseStandaloneFilesTemplate(`{{$files.${alias}/${relativePath}}}`)
  if (!parsed.relativePath) throw new Error('Relative path is required')
  return { alias: parsed.alias, relativePath: parsed.relativePath }
}
