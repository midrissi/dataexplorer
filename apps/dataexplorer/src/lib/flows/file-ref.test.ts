import { describe, expect, it } from 'bun:test'
import { createEmptyFlowDocument, serializeFlowDocument } from './document'
import {
  findFlowIdByFileSource,
  isFlowFileRef,
  persistFlowEntries,
  toFlowFileRefStub,
} from './file-ref'

describe('flow file refs', () => {
  it('detects stubs and does not treat them as documents', () => {
    const stub = {
      kind: 'file' as const,
      id: 'flow-1',
      name: 'Disk flow',
      updatedAt: '2026-01-01T00:00:00.000Z',
      fileRef: '{{$files.photos/demo.json}}',
    }
    expect(isFlowFileRef(stub)).toBe(true)
    expect(isFlowFileRef(createEmptyFlowDocument({ id: 'flow-1', name: 'Local' }))).toBe(false)
  })

  it('persists file-backed flows as stubs without nodes', () => {
    const doc = createEmptyFlowDocument({ id: 'flow-1', name: 'Disk flow' })
    const entries = persistFlowEntries([doc], {
      'flow-1': { alias: 'photos', relativePath: 'demo.json' },
    })
    expect(entries).toHaveLength(1)
    expect(isFlowFileRef(entries[0])).toBe(true)
    if (isFlowFileRef(entries[0])) {
      expect(entries[0].fileRef).toBe('{{$files.photos/demo.json}}')
      expect('nodes' in entries[0]).toBe(false)
    }
  })

  it('serializes disk JSON without fileRef', () => {
    const doc = createEmptyFlowDocument({ id: 'flow-1', name: 'Disk flow' })
    const json = serializeFlowDocument(doc)
    expect(json).not.toContain('fileRef')
    expect(json).not.toContain('"kind": "file"')
  })

  it('finds an existing flow by file source', () => {
    expect(
      findFlowIdByFileSource(
        { a: { alias: 'photos', relativePath: 'demo.json' } },
        { alias: 'photos', relativePath: 'demo.json' }
      )
    ).toBe('a')
  })

  it('builds a stub from a document', () => {
    const doc = createEmptyFlowDocument({ id: 'x', name: 'N' })
    const stub = toFlowFileRefStub(doc, { alias: 'flows', relativePath: 'n.json' })
    expect(stub.kind).toBe('file')
    expect(stub.id).toBe('x')
  })
})
