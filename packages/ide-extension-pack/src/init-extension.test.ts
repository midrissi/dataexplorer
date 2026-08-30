import { afterEach, describe, expect, it } from 'bun:test'
import { existsSync } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  buildScaffoldFiles,
  checkInitRequirements,
  defaultDisplayNameFromId,
  defaultIdFromFolder,
  detectMonorepoRoot,
  initExtension,
  isValidExtensionId,
  writeScaffoldFiles,
} from './init-extension'

const tmpRoot = resolve(import.meta.dir, '../.tmp-init-scaffold')

afterEach(async () => {
  await rm(tmpRoot, { recursive: true, force: true })
})

describe('init helpers', () => {
  it('validates extension ids', () => {
    expect(isValidExtensionId('user.my-ext')).toBe(true)
    expect(isValidExtensionId('4d.git')).toBe(true)
    expect(isValidExtensionId('myext')).toBe(false)
    expect(isValidExtensionId('User.Bad')).toBe(false)
  })

  it('derives defaults from folder / id', () => {
    expect(defaultIdFromFolder('Hello World')).toBe('user.hello-world')
    expect(defaultDisplayNameFromId('user.hello-world')).toBe('Hello World')
  })

  it('detects this monorepo from package dir', () => {
    const root = detectMonorepoRoot(import.meta.dir)
    expect(root).toBeTruthy()
    if (!root) return
    expect(existsSync(resolve(root, 'ext'))).toBe(true)
  })

  it('checkInitRequirements fails when target exists', async () => {
    await Bun.write(resolve(tmpRoot, 'keep.txt'), 'x')
    const checks = checkInitRequirements({
      targetDir: tmpRoot,
      interactive: false,
      forceYes: true,
    })
    expect(checks.some((c) => !c.ok && c.label.includes('Target'))).toBe(true)
  })
})

describe('scaffold generation', () => {
  it('writes a full feature set', async () => {
    const files = buildScaffoldFiles({
      root: tmpRoot,
      id: 'user.demo',
      displayName: 'Demo',
      description: 'Demo extension',
      publisher: 'Local',
      packageName: '@4d/ide-demo',
      icon: 'puzzle',
      environments: ['browser', 'desktop'],
      sidebar: true,
      editor: true,
      settings: true,
      fileExt: 'demo',
      monorepo: true,
    })
    expect(files['src/manifest.ts']).toContain('id: "user.demo"')
    expect(files['src/manifest.ts']).toContain('**/*.demo')
    expect(files['src/sidebar-view.tsx']).toBeTruthy()
    expect(files['src/editor-pane.tsx']).toBeTruthy()
    expect(files['package.json']).toContain('workspace:*')

    await writeScaffoldFiles(tmpRoot, files)
    expect(await Bun.file(resolve(tmpRoot, 'src/runtime.tsx')).text()).toContain('activate')
  })

  it('initExtension --yes scaffolds under tmp', async () => {
    await mkdir(tmpRoot, { recursive: true })
    const target = resolve(tmpRoot, 'hello-ext')
    const result = await initExtension(tmpRoot, {
      yes: true,
      dir: 'hello-ext',
      id: 'user.hello-ext',
      displayName: 'Hello Ext',
      sidebar: true,
      editor: false,
      settings: false,
    })
    expect(result.root).toBe(target)
    expect(result.id).toBe('user.hello-ext')
    expect(result.filesWritten).toContain('src/index.tsx')
    expect(result.filesWritten).toContain('src/sidebar-view.tsx')
    expect(result.filesWritten.some((f) => f.includes('editor-pane'))).toBe(false)
    const manifest = await Bun.file(resolve(target, 'src/manifest.ts')).text()
    expect(manifest).toContain('sidebar')
    expect(manifest).not.toContain('editors:')
  })
})
