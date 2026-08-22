import { filesTemplateToken, parseStandaloneFilesTemplate } from '~/lib/trusted-folders/parse'
import { FLOW_SCHEMA_VERSION, type FlowDocument } from './types'

export type FlowFileSource = {
  alias: string
  relativePath: string
}

export type FlowFileRef = {
  kind: 'file'
  id: string
  name: string
  updatedAt: string
  fileRef: string
}

export type PersistedFlowEntry = FlowDocument | FlowFileRef

export type FlowFileStatus = 'ok' | 'loading' | 'error'

export function isFlowFileRef(value: unknown): value is FlowFileRef {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return (
    record.kind === 'file' &&
    typeof record.id === 'string' &&
    record.id.trim().length > 0 &&
    typeof record.name === 'string' &&
    record.name.trim().length > 0 &&
    typeof record.fileRef === 'string' &&
    record.fileRef.trim().length > 0
  )
}

export function flowFileRefToken(source: FlowFileSource): string {
  return filesTemplateToken(source.alias, source.relativePath)
}

export function parseFlowFileRefToken(fileRef: string): FlowFileSource {
  const parsed = parseStandaloneFilesTemplate(fileRef)
  if (!parsed.relativePath) {
    throw new Error('File-backed flow must include a relative path')
  }
  return { alias: parsed.alias, relativePath: parsed.relativePath }
}

export function toFlowFileRefStub(doc: FlowDocument, source: FlowFileSource): FlowFileRef {
  return {
    kind: 'file',
    id: doc.id,
    name: doc.name,
    updatedAt: doc.updatedAt,
    fileRef: flowFileRefToken(source),
  }
}

export function persistFlowEntries(
  flows: readonly FlowDocument[],
  fileSources: Record<string, FlowFileSource>
): PersistedFlowEntry[] {
  return flows.map((doc) => {
    const source = fileSources[doc.id]
    return source ? toFlowFileRefStub(doc, source) : doc
  })
}

export function findFlowIdByFileSource(
  fileSources: Record<string, FlowFileSource>,
  source: FlowFileSource
): string | undefined {
  const needle = flowFileRefToken(source)
  for (const [id, item] of Object.entries(fileSources)) {
    if (flowFileRefToken(item) === needle) return id
  }
  return undefined
}

export function placeholderFlowFromStub(stub: FlowFileRef): FlowDocument {
  return {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id: stub.id,
    name: stub.name,
    nodes: [],
    edges: [],
    variables: [],
    updatedAt: stub.updatedAt,
  }
}
