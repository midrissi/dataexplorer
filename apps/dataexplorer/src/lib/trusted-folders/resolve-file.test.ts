import { afterEach, describe, expect, it } from 'bun:test'
import { flushConsoleLogQueue } from '~/lib/console-log-queue'
import { useConsoleStore } from '~/store/console'
import { registerTrustedFolderFsAPI } from './fs-api'
import { invalidateTrustedListingCache, listTrustedDir, resolveTrustedFile } from './resolve-file'
import type { TrustedFolder, TrustedFolderDirEntry, TrustedFolderFileBytes } from './types'
import { TrustedFolderError } from './types'

const folder: TrustedFolder = {
  id: '1',
  alias: 'photos',
  path: '/tmp/photos',
  recursive: true,
}

function entry(name: string, kind: TrustedFolderDirEntry['kind'] = 'file'): TrustedFolderDirEntry {
  return { name, path: `${folder.path}/${name}`, kind }
}

function mockFs(files: Record<string, Uint8Array>, dirs: Record<string, TrustedFolderDirEntry[]>) {
  registerTrustedFolderFsAPI({
    pickDirectory: async () => null,
    listDir: async (path) => dirs[path] ?? [],
    readFile: async (path) => {
      const bytes = files[path]
      if (!bytes) throw new Error('missing')
      const name = path.split('/').pop() ?? 'file'
      return { name, bytes } satisfies TrustedFolderFileBytes
    },
  })
}

afterEach(() => {
  registerTrustedFolderFsAPI(null)
  invalidateTrustedListingCache()
  useConsoleStore.setState({ entries: [] })
})

describe('resolveTrustedFile', () => {
  it('loads a specific relative file', async () => {
    mockFs(
      { '/tmp/photos/cat.jpg': new Uint8Array([1, 2, 3]) },
      { '/tmp/photos': [entry('cat.jpg')] }
    )
    const file = await resolveTrustedFile('{{$files.photos/cat.jpg}}', [folder])
    expect(file.name).toBe('cat.jpg')
    expect(file.size).toBe(3)
    expect(file.type).toBe('image/jpeg')
  })

  it('picks a random file matching a glob', async () => {
    mockFs(
      {
        '/tmp/photos/cat.jpg': new Uint8Array([1]),
        '/tmp/photos/Black/truck.png': new Uint8Array([2, 3]),
        '/tmp/photos/notes.txt': new Uint8Array([4]),
      },
      {
        '/tmp/photos': [entry('cat.jpg'), entry('notes.txt'), entry('Black', 'directory')],
        '/tmp/photos/Black': [
          { name: 'truck.png', path: '/tmp/photos/Black/truck.png', kind: 'file' },
        ],
      }
    )
    const file = await resolveTrustedFile('{{$files.photos/**/*.png}}', [folder])
    expect(file.name).toBe('truck.png')
    expect(file.size).toBe(2)
  })

  it('rejects path escape', async () => {
    mockFs({}, { '/tmp/photos': [] })
    await expect(
      resolveTrustedFile('{{$files.photos/../secret.txt}}', [folder])
    ).rejects.toBeInstanceOf(TrustedFolderError)
    await expect(
      resolveTrustedFile('{{$files.photos/../**/*.png}}', [folder])
    ).rejects.toBeInstanceOf(TrustedFolderError)
  })

  it('picks a random file with ext filter', async () => {
    mockFs(
      {
        '/tmp/photos/cat.jpg': new Uint8Array([1]),
        '/tmp/photos/notes.txt': new Uint8Array([2]),
      },
      { '/tmp/photos': [entry('cat.jpg'), entry('notes.txt')] }
    )
    const file = await resolveTrustedFile('{{$files.photos | ext:jpg}}', [folder])
    expect(file.name).toBe('cat.jpg')
  })

  it('throws when the folder is empty', async () => {
    mockFs({}, { '/tmp/photos': [] })
    await expect(resolveTrustedFile('{{$files.photos}}', [folder])).rejects.toMatchObject({
      code: 'empty',
    })
  })

  it('throws when the alias is missing', async () => {
    mockFs({}, {})
    await expect(resolveTrustedFile('{{$files.missing}}', [folder])).rejects.toMatchObject({
      code: 'missing-folder',
    })
  })
})

describe('listTrustedDir', () => {
  it('logs directory listings in the console', async () => {
    mockFs({}, { '/tmp/photos': [entry('cat.jpg')] })
    const listed = await listTrustedDir('/tmp/photos')
    expect(listed).toHaveLength(1)
    flushConsoleLogQueue()
    const files = useConsoleStore.getState().entries.filter((e) => e.level === 'file')
    expect(files.some((e) => e.file?.method === 'LIST' && e.file?.pending === false)).toBe(true)
  })

  it('skips console when log is disabled (glob walks)', async () => {
    mockFs({}, { '/tmp/photos': [entry('cat.jpg')] })
    await listTrustedDir('/tmp/photos', { log: false })
    expect(useConsoleStore.getState().entries.filter((e) => e.level === 'file')).toHaveLength(0)
  })
})

describe('collectFiles listing cache', () => {
  it('reuses a folder walk for repeated random picks', async () => {
    let lists = 0
    registerTrustedFolderFsAPI({
      pickDirectory: async () => null,
      listDir: async (path) => {
        lists += 1
        return path === '/tmp/photos' ? [entry('cat.jpg')] : []
      },
      readFile: async () => ({ name: 'cat.jpg', bytes: new Uint8Array([1]) }),
    })
    await resolveTrustedFile('{{$files.photos}}', [folder])
    await resolveTrustedFile('{{$files.photos}}', [folder])
    expect(lists).toBe(1)
  })
})
