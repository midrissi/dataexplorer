import { afterEach, describe, expect, it } from 'bun:test'
import { registerTrustedFolderFsAPI } from './fs-api'
import { type TrustedFolder, TrustedFolderError } from './types'
import { findTrustedFolderForPath, removeTrustedPath, writeTrustedPath } from './write-path'

const folders: TrustedFolder[] = [
  { id: '1', alias: 'photos', path: '/tmp/photos', recursive: true },
]

afterEach(() => {
  registerTrustedFolderFsAPI(null)
})

describe('writeTrustedPath', () => {
  it('writes inside a trusted root', async () => {
    const written: Array<{ path: string; bytes: Uint8Array }> = []
    registerTrustedFolderFsAPI({
      pickDirectory: async () => null,
      listDir: async () => [],
      readFile: async () => ({ name: 'x', bytes: new Uint8Array() }),
      writeFile: async (path, bytes) => {
        written.push({ path, bytes })
      },
    })
    await writeTrustedPath('/tmp/photos/flow.json', new Uint8Array([1, 2]), folders)
    expect(written).toHaveLength(1)
    expect(written[0]?.path).toBe('/tmp/photos/flow.json')
  })

  it('rejects paths outside a trusted root', async () => {
    registerTrustedFolderFsAPI({
      pickDirectory: async () => null,
      listDir: async () => [],
      readFile: async () => ({ name: 'x', bytes: new Uint8Array() }),
      writeFile: async () => {
        throw new Error('should not write')
      },
    })
    await expect(
      writeTrustedPath('/tmp/other/secret.json', new Uint8Array([1]), folders)
    ).rejects.toBeInstanceOf(TrustedFolderError)
  })
})

describe('removeTrustedPath', () => {
  it('rejects paths outside a trusted root', async () => {
    registerTrustedFolderFsAPI({
      pickDirectory: async () => null,
      listDir: async () => [],
      readFile: async () => ({ name: 'x', bytes: new Uint8Array() }),
      removeFile: async () => {
        throw new Error('should not remove')
      },
    })
    await expect(removeTrustedPath('/etc/passwd', folders)).rejects.toBeInstanceOf(
      TrustedFolderError
    )
  })
})

describe('findTrustedFolderForPath', () => {
  it('prefers the longest matching root', () => {
    const nested: TrustedFolder[] = [
      { id: 'a', alias: 'root', path: '/tmp/photos', recursive: true },
      { id: 'b', alias: 'sub', path: '/tmp/photos/album', recursive: true },
    ]
    expect(findTrustedFolderForPath(nested, '/tmp/photos/album/x.json')?.alias).toBe('sub')
  })
})
