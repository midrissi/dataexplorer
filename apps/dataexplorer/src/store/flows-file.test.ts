import { afterEach, describe, expect, it } from 'bun:test'
import { createEmptyFlowDocument, serializeFlowDocument } from '~/lib/flows'
import { isFlowFileRef } from '~/lib/flows/file-ref'
import { getSavedFlows, saveSavedFlows, setCurrentBaseId } from '~/lib/storage'
import { registerTrustedFolderFsAPI } from '~/lib/trusted-folders/fs-api'
import { resetTrustedFileReadCacheForTests } from '~/lib/trusted-folders/read-cache'
import { useTrustedFoldersStore } from '~/store/trusted-folders'
import { flushPendingFlowFileWrites, useFlowsStore } from './flows'

const folder = { id: '1', alias: 'flows', path: '/tmp/flows', recursive: true }

function resetStore() {
  useFlowsStore.setState({
    flows: [],
    fileSources: {},
    fileStatus: {},
    selectedFlowId: null,
    hydrated: false,
  })
}

afterEach(() => {
  registerTrustedFolderFsAPI(null)
  resetTrustedFileReadCacheForTests()
  useFlowsStore.getState().clearFlows()
  resetStore()
  setCurrentBaseId('')
})

describe('file-backed flows store', () => {
  it('opens the same path once and persists a stub', async () => {
    setCurrentBaseId('base-flows-file')
    useTrustedFoldersStore.getState().setFolders([folder])
    const disk = new Map<string, Uint8Array>()
    const doc = createEmptyFlowDocument({ id: 'flow-disk', name: 'On disk' })
    disk.set('/tmp/flows/demo.json', new TextEncoder().encode(serializeFlowDocument(doc)))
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

    const first = await useFlowsStore
      .getState()
      .openFlowFromTrustedFile({ alias: 'flows', relativePath: 'demo.json' })
    expect(first.ok).toBe(true)
    const second = await useFlowsStore
      .getState()
      .openFlowFromTrustedFile({ alias: 'flows', relativePath: 'demo.json' })
    expect(second.ok).toBe(true)
    if (first.ok && second.ok) expect(second.id).toBe(first.id)
    expect(useFlowsStore.getState().flows).toHaveLength(1)

    const saved = getSavedFlows()
    expect(saved).toHaveLength(1)
    expect(isFlowFileRef(saved[0])).toBe(true)
  })

  it('flushes a pending disk write on demand', async () => {
    setCurrentBaseId('base-flows-flush')
    useTrustedFoldersStore.getState().setFolders([folder])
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
      statPath: async () => ({
        size: 1,
        modifiedMs: null,
        isDirectory: false,
      }),
    })
    const local = useFlowsStore.getState().createFlow('Local')
    const saved = await useFlowsStore
      .getState()
      .saveFlowToTrustedFile(local, { alias: 'flows', relativePath: 'a.json' }, { overwrite: true })
    expect(saved.ok).toBe(true)
    useFlowsStore.getState().selectFlow(local)
    useFlowsStore.getState().updateFlowMeta(local, { name: 'Renamed' })
    await flushPendingFlowFileWrites()
    const raw = new TextDecoder().decode(disk.get('/tmp/flows/a.json'))
    expect(JSON.parse(raw).name).toBe('Renamed')
    expect(raw).not.toContain('fileRef')
  })

  it('hydrates stubs without parsing them as empty documents', async () => {
    setCurrentBaseId('base-flows-hydrate')
    useTrustedFoldersStore.getState().setFolders([folder])
    const doc = createEmptyFlowDocument({ id: 'hydrated', name: 'From file' })
    const json = serializeFlowDocument(doc)
    registerTrustedFolderFsAPI({
      pickDirectory: async () => null,
      listDir: async () => [],
      readFile: async () => ({
        name: 'h.json',
        bytes: new TextEncoder().encode(json),
      }),
    })
    saveSavedFlows([
      {
        kind: 'file',
        id: 'hydrated',
        name: 'Stub name',
        updatedAt: '2026-01-01T00:00:00.000Z',
        fileRef: '{{$files.flows/h.json}}',
      },
    ])
    await useFlowsStore.getState().hydrate()
    const loaded = useFlowsStore.getState().flows[0]
    expect(loaded?.name).toBe('From file')
    expect(useFlowsStore.getState().fileStatus.hydrated).toBe('ok')
  })

  it('hydrates a file-backed stub only once when called concurrently', async () => {
    setCurrentBaseId('base-flows-hydrate-once')
    useTrustedFoldersStore.getState().setFolders([folder])
    const doc = createEmptyFlowDocument({ id: 'once', name: 'Once' })
    const json = serializeFlowDocument(doc)
    let reads = 0
    registerTrustedFolderFsAPI({
      pickDirectory: async () => null,
      listDir: async () => [],
      readFile: async () => {
        reads += 1
        return { name: 'h.json', bytes: new TextEncoder().encode(json) }
      },
    })
    saveSavedFlows([
      {
        kind: 'file',
        id: 'once',
        name: 'Stub',
        updatedAt: '2026-01-01T00:00:00.000Z',
        fileRef: '{{$files.flows/h.json}}',
      },
    ])
    await Promise.all([useFlowsStore.getState().hydrate(), useFlowsStore.getState().hydrate()])
    expect(reads).toBe(1)
    await useFlowsStore.getState().hydrate()
    expect(reads).toBe(1)
  })

  it('marks file-backed flows as error when the JSON is gone from disk', async () => {
    setCurrentBaseId('base-flows-missing')
    useTrustedFoldersStore.getState().setFolders([folder])
    const doc = createEmptyFlowDocument({ id: 'flow-missing', name: 'On disk' })
    const disk = new Map<string, Uint8Array>([
      ['/tmp/flows/demo.json', new TextEncoder().encode(serializeFlowDocument(doc))],
    ])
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
      statPath: async (path) => {
        if (!disk.has(path)) throw new Error('ENOENT')
        return { size: 1, modifiedMs: null, isDirectory: false }
      },
    })
    const opened = await useFlowsStore
      .getState()
      .openFlowFromTrustedFile({ alias: 'flows', relativePath: 'demo.json' })
    expect(opened.ok).toBe(true)
    if (!opened.ok) return
    expect(useFlowsStore.getState().fileStatus[opened.id]).toBe('ok')
    disk.delete('/tmp/flows/demo.json')
    await useFlowsStore.getState().refreshFileStatuses()
    expect(useFlowsStore.getState().fileStatus[opened.id]).toBe('error')
  })

  it('reloads when the file bytes change and does not rewrite after its own save', async () => {
    setCurrentBaseId('base-flows-watch')
    useTrustedFoldersStore.getState().setFolders([folder])
    const doc = createEmptyFlowDocument({ id: 'flow-watch', name: 'On disk' })
    const disk = new Map<string, Uint8Array>([
      ['/tmp/flows/demo.json', new TextEncoder().encode(serializeFlowDocument(doc))],
    ])
    let writes = 0
    let mtime = 1000
    registerTrustedFolderFsAPI({
      pickDirectory: async () => null,
      listDir: async () => [],
      readFile: async (path) => {
        const bytes = disk.get(path)
        if (!bytes) throw new Error('missing')
        return { name: 'demo.json', bytes }
      },
      writeFile: async (path, bytes) => {
        writes += 1
        mtime += 1
        disk.set(path, bytes)
      },
      statPath: async (path) => {
        const bytes = disk.get(path)
        if (!bytes) throw new Error('ENOENT')
        return { size: bytes.length, modifiedMs: mtime, isDirectory: false }
      },
    })
    const opened = await useFlowsStore
      .getState()
      .openFlowFromTrustedFile({ alias: 'flows', relativePath: 'demo.json' })
    expect(opened.ok).toBe(true)
    if (!opened.ok) return

    const before = useFlowsStore.getState().flows[0]
    await useFlowsStore.getState().refreshFileStatuses()
    expect(useFlowsStore.getState().flows[0]).toBe(before)

    const edited = { ...doc, name: 'From editor' }
    mtime += 1
    disk.set('/tmp/flows/demo.json', new TextEncoder().encode(serializeFlowDocument(edited)))
    await useFlowsStore.getState().refreshFileStatuses()
    expect(useFlowsStore.getState().flows[0]?.name).toBe('From editor')
    expect(writes).toBe(0)

    useFlowsStore.getState().updateFlowMeta(opened.id, { name: 'From app' })
    await flushPendingFlowFileWrites()
    expect(writes).toBe(1)
    await useFlowsStore.getState().refreshFileStatuses()
    await useFlowsStore.getState().refreshFileStatuses()
    expect(writes).toBe(1)
    expect(useFlowsStore.getState().flows[0]?.name).toBe('From app')
  })
})
