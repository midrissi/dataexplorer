import { describe, expect, it } from 'bun:test'
import { resolve } from 'node:path'
import {
  decodeExtensionPackage,
  EXTENSION_PACK_FORMAT,
  EXTENSION_PACK_VERSION,
  encodeExtensionPackage,
  parseExtensionPackJson,
} from './format'
import { isGzipBytes } from './gzip'
import { expandPackOutPath } from './out-path'
import { packExtensionDir } from './pack-dir'

const sampleDir = resolve(import.meta.dir, '../../../ext/sample-notes')

describe('extension pack format', () => {
  it('round-trips gzip encode/decode', async () => {
    const extension = {
      id: 'user.demo',
      displayName: 'Demo',
      version: '1.0.0',
      publisher: 'Test',
      contributes: { commands: [{ id: 'user.demo.hi', title: 'Hi' }] },
      readme: '# Demo',
      files: { 'notes.txt': 'hello' },
    }
    const bytes = await encodeExtensionPackage(extension, 1)
    expect(isGzipBytes(bytes)).toBe(true)

    const decoded = await decodeExtensionPackage(bytes)
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) return
    expect(decoded.package.id).toBe('user.demo')
    expect(decoded.package.files?.['notes.txt']).toBe('hello')
    expect(decoded.packedAt).toBe(1)
  })

  it('rejects plain JSON bytes', async () => {
    const json = JSON.stringify({
      id: 'user.bare',
      displayName: 'Bare',
      contributes: {},
    })
    const decoded = await decodeExtensionPackage(new TextEncoder().encode(json))
    expect(decoded.ok).toBe(false)
  })

  it('parses envelope JSON', () => {
    const result = parseExtensionPackJson({
      format: EXTENSION_PACK_FORMAT,
      version: EXTENSION_PACK_VERSION,
      packedAt: 42,
      extension: {
        id: 'user.x',
        displayName: 'X',
        contributes: {},
      },
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.packedAt).toBe(42)
  })
})

describe('packExtensionDir', () => {
  it('packs the sample-notes folder', async () => {
    const outPath = resolve(import.meta.dir, '../.tmp-sample-notes.4dext')
    try {
      const result = await packExtensionDir(sampleDir, { outPath })
      expect(result.package.id).toBe('user.sample-notes')
      expect(result.package.readme).toContain('Sample Notes')
      expect(result.package.files?.['CHANGELOG.md']).toContain('0.1.0')
      expect(isGzipBytes(result.bytes)).toBe(true)

      const roundTrip = await decodeExtensionPackage(result.bytes)
      expect(roundTrip.ok).toBe(true)
      if (!roundTrip.ok) return
      expect(roundTrip.package.displayName).toBe('Sample Notes')
    } finally {
      await Bun.$`rm -f ${outPath}`.quiet()
    }
  })

  it('defaults to {{name}}_{{version}}.4dext when -o is omitted', async () => {
    const result = await packExtensionDir(sampleDir)
    try {
      expect(result.outPath.endsWith('4d-ide-sample-notes_0.1.0.4dext')).toBe(true)
      expect(await Bun.file(result.outPath).exists()).toBe(true)
    } finally {
      await Bun.$`rm -f ${result.outPath}`.quiet()
    }
  })

  it('expands custom out path templates', async () => {
    const result = await packExtensionDir(sampleDir, {
      outPath: 'custom-{{id}}.4dext',
    })
    try {
      expect(result.outPath.endsWith('custom-user.sample-notes.4dext')).toBe(true)
      expect(await Bun.file(result.outPath).exists()).toBe(true)
    } finally {
      await Bun.$`rm -f ${result.outPath}`.quiet()
    }
  })
})

describe('expandPackOutPath', () => {
  it('sanitizes scoped package names', () => {
    expect(
      expandPackOutPath('{{name}}_{{version}}.4dext', {
        name: '@4d/ide-explorer',
        version: '0.1.0',
        id: '4d.explorer',
        displayName: 'Project Explorer',
      })
    ).toBe('4d-ide-explorer_0.1.0.4dext')
  })
})
