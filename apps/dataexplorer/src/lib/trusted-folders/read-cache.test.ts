import { describe, expect, it } from 'bun:test'
import { getTrustedFolders, saveTrustedFolders } from '~/lib/storage'
import { registerTrustedFolderFsAPI } from './fs-api'
import { splitTrustedIoDisplay } from './io-display'
import {
  invalidateTrustedFileReadCache,
  readTrustedFileBytesCached,
  resetTrustedFileReadCacheForTests,
} from './read-cache'

describe('splitTrustedIoDisplay', () => {
  it('uses the folder alias as host and a rooted relative path', () => {
    const previous = getTrustedFolders()
    saveTrustedFolders([
      {
        id: '1',
        alias: 'flows',
        path: '/Users/joker/Documents/projects/quadrokit/monorepo/flows',
        recursive: true,
      },
    ])
    expect(
      splitTrustedIoDisplay(
        '/Users/joker/Documents/projects/quadrokit/monorepo/flows/filters/Raw_data.json'
      )
    ).toEqual({ path: '/filters/Raw_data.json', folder: 'flows' })
    saveTrustedFolders(previous)
  })
})

describe('readTrustedFileBytesCached', () => {
  it('reads the disk once for concurrent and repeat calls', async () => {
    resetTrustedFileReadCacheForTests()
    let reads = 0
    registerTrustedFolderFsAPI({
      pickDirectory: async () => null,
      listDir: async () => [],
      readFile: async () => {
        reads += 1
        return { name: 'a.json', bytes: new Uint8Array([1, 2]), mime: 'application/json' }
      },
    })
    const [a, b] = await Promise.all([
      readTrustedFileBytesCached('/tmp/a.json'),
      readTrustedFileBytesCached('/tmp/a.json'),
    ])
    expect(reads).toBe(1)
    expect(a.bytes).toEqual(new Uint8Array([1, 2]))
    expect(b.bytes).toEqual(a.bytes)
    await readTrustedFileBytesCached('/tmp/a.json')
    expect(reads).toBe(1)
    invalidateTrustedFileReadCache('/tmp/a.json')
    await readTrustedFileBytesCached('/tmp/a.json')
    expect(reads).toBe(2)
    registerTrustedFolderFsAPI(null)
    resetTrustedFileReadCacheForTests()
  })
})
