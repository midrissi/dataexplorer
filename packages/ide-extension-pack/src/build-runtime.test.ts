import { describe, expect, it } from 'bun:test'
import { resolve } from 'node:path'
import { buildExtensionRuntime, resolveExtensionEntry } from './build-runtime'

const sampleDir = resolve(import.meta.dir, '../../../ext/daylane')
const gitDir = resolve(import.meta.dir, '../../../ext/git')

describe('buildExtensionRuntime', () => {
  it('resolves src/runtime.tsx for daylane', async () => {
    const entry = await resolveExtensionEntry(sampleDir)
    expect(entry?.endsWith('src/runtime.tsx')).toBe(true)
  })

  it('bundles daylane to dist/extension.js', async () => {
    const result = await buildExtensionRuntime(sampleDir)
    expect(result).not.toBeNull()
    if (!result) return
    expect(result.main).toBe('dist/extension.js')
    expect(result.size).toBeGreaterThan(1000)
    expect(await Bun.file(result.outPath).exists()).toBe(true)
    const source = await Bun.file(result.outPath).text()
    expect(source).toContain('require("@4d/ide-extension-api")')
    expect(source).toContain('activate')
    expect(source).toContain('require("react/jsx-runtime")')
    expect(source).not.toContain('jsx-dev-runtime')
    expect(source).not.toContain('jsxDEV')
  })

  it('bundles git (manifest README ?raw imports) to dist/extension.js', async () => {
    const result = await buildExtensionRuntime(gitDir)
    expect(result).not.toBeNull()
    if (!result) return
    expect(result.main).toBe('dist/extension.js')
    expect(result.size).toBeGreaterThan(1000)
    const source = await Bun.file(result.outPath).text()
    expect(source).toContain('activate')
    expect(source).toContain('4d.git')
  })
})
