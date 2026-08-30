import { describe, expect, it } from 'bun:test'
import { resolve } from 'node:path'
import type { ExtensionManifest } from '@4d/ide-extension-api'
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

const sampleDir = resolve(import.meta.dir, '../../../ext/daylane')

describe('extension pack format', () => {
  it('round-trips gzip encode/decode', async () => {
    const extension: ExtensionManifest = {
      id: 'user.demo',
      displayName: 'Demo',
      version: '1.0.0',
      publisher: 'Test',
      environments: ['browser', 'desktop'],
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

  it('accepts legacy 4dext envelope format id', () => {
    const result = parseExtensionPackJson({
      format: '4dext',
      version: EXTENSION_PACK_VERSION,
      packedAt: 1,
      extension: {
        id: 'user.legacy',
        displayName: 'Legacy',
        contributes: {},
      },
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.package.id).toBe('user.legacy')
  })
})

describe('packExtensionDir', () => {
  it('packs the daylane folder', async () => {
    const outPath = resolve(import.meta.dir, '../.tmp-daylane.4de')
    try {
      const result = await packExtensionDir(sampleDir, { outPath })
      expect(result.package.id).toBe('user.daylane')
      expect(result.package.readme).toContain('Daylane')
      expect(result.package.files?.['CHANGELOG.md']).toContain('0.3')
      expect(result.package.main).toBe('dist/extension.js')
      expect(result.package.files?.['dist/extension.js']?.length).toBeGreaterThan(100)
      expect(isGzipBytes(result.bytes)).toBe(true)

      const roundTrip = await decodeExtensionPackage(result.bytes)
      expect(roundTrip.ok).toBe(true)
      if (!roundTrip.ok) return
      expect(roundTrip.package.displayName).toBe('meta.displayName')
      expect(roundTrip.package.messages?.en?.['meta.displayName']).toBe('Daylane')
      expect(roundTrip.package.main).toBe('dist/extension.js')
    } finally {
      await Bun.$`rm -f ${outPath}`.quiet()
    }
  })

  it('defaults to {{name}}_{{version}}.4de when -o is omitted', async () => {
    const pkg = (await Bun.file(resolve(sampleDir, 'package.json')).json()) as {
      name: string
      version: string
    }
    const result = await packExtensionDir(sampleDir)
    try {
      const expected = expandPackOutPath('{{name}}_{{version}}.4de', {
        name: pkg.name,
        version: pkg.version,
        id: result.package.id,
        displayName: result.package.displayName,
      })
      expect(result.outPath.endsWith(expected)).toBe(true)
      expect(await Bun.file(result.outPath).exists()).toBe(true)
      expect(result.package.main).toBe('dist/extension.js')
    } finally {
      await Bun.$`rm -f ${result.outPath}`.quiet()
    }
  })

  it('expands custom out path templates', async () => {
    const result = await packExtensionDir(sampleDir, {
      outPath: 'custom-{{id}}.4de',
    })
    try {
      expect(result.outPath.endsWith('custom-user.daylane.4de')).toBe(true)
      expect(await Bun.file(result.outPath).exists()).toBe(true)
    } finally {
      await Bun.$`rm -f ${result.outPath}`.quiet()
    }
  })
})

describe('expandPackOutPath', () => {
  it('sanitizes scoped package names', () => {
    expect(
      expandPackOutPath('{{name}}_{{version}}.4de', {
        name: '@4d/ide-explorer',
        version: '0.1.0',
        id: '4d.explorer',
        displayName: 'Project Explorer',
      })
    ).toBe('4d-ide-explorer_0.1.0.4de')
  })
})
