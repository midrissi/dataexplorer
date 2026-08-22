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

export async function readFlowDocumentFromTrustedFile(
  source: FlowFileSource,
  folders: readonly TrustedFolder[]
): Promise<FlowDocument> {
  const token = `{{$files.${source.alias}/${source.relativePath}}}`
  const file = await resolveTrustedFile(token, folders)
  const text = await file.text()
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'Invalid JSON')
  }
  const parsed = parseFlowDocument(json)
  if (!parsed.ok) throw new Error(parsed.error)
  return parsed.document
}

export async function writeFlowDocumentToTrustedFile(
  doc: FlowDocument,
  source: FlowFileSource,
  folders: readonly TrustedFolder[]
): Promise<void> {
  const { absolutePath } = resolveTrustedWritePath(folders, source.alias, source.relativePath)
  const json = serializeFlowDocument(doc)
  await writeTrustedPath(absolutePath, new TextEncoder().encode(json), folders)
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
