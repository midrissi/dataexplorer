import { afterEach, describe, expect, it } from 'bun:test'
import { registerTrustedFolderFsAPI } from '~/lib/trusted-folders/fs-api'
import type { TrustedFolder } from '~/lib/trusted-folders/types'
import { createEmptyFlowDocument, serializeFlowDocument } from './document'
import {
  hashFlowFileBytes,
  readFlowDocumentFromTrustedFile,
  writeFlowDocumentToTrustedFile,
} from './file-io'

const folders: TrustedFolder[] = [{ id: '1', alias: 'flows', path: '/tmp/flows', recursive: true }]

afterEach(() => {
  registerTrustedFolderFsAPI(null)
})

describe('flow file io', () => {
  it('round-trips a document without writing fileRef', async () => {
    const disk = new Map<string, Uint8Array>()
    registerTrustedFolderFsAPI({
      pickDirectory: async () => null,
      listDir: async () => [],
      readFile: async (path) => {
        const bytes = disk.get(path)
        if (!bytes) throw new Error('missing')
        return { name: 'demo.json', bytes }
      },
      writeFile: async (path, bytes) => {
        disk.set(path, bytes)
      },
    })
    const doc = createEmptyFlowDocument({ id: 'flow-1', name: 'Demo' })
    await writeFlowDocumentToTrustedFile(
      doc,
      { alias: 'flows', relativePath: 'demo.json' },
      folders
    )
    const raw = new TextDecoder().decode(disk.get('/tmp/flows/demo.json'))
    expect(raw).not.toContain('fileRef')
    expect(JSON.parse(raw).name).toBe('Demo')
    const loaded = await readFlowDocumentFromTrustedFile(
      { alias: 'flows', relativePath: 'demo.json' },
      folders
    )
    expect(loaded.id).toBe('flow-1')
    expect(loaded.name).toBe('Demo')
    expect(serializeFlowDocument(loaded)).not.toContain('fileRef')
  })

  it('fingerprints file bytes by length and content', () => {
    const a = new TextEncoder().encode('{"name":"a"}')
    const b = new TextEncoder().encode('{"name":"b"}')
    expect(hashFlowFileBytes(a)).not.toBe(hashFlowFileBytes(b))
    expect(hashFlowFileBytes(a)).toBe(hashFlowFileBytes(a))
  })
})
