#!/usr/bin/env bun
/**
 * Pack every `ext/*` workspace that declares a `pack` script into `.4de` files.
 * Each package's own script runs (e.g. Cline builds its sidecar first).
 *
 * Usage:
 *   bun scripts/pack-ide-extensions.ts [OutputDir]
 */
import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'

export async function listExtensionPackDirs(extRoot: string): Promise<string[]> {
  const entries = await readdir(extRoot, { withFileTypes: true })
  const dirs: string[] = []
  for (const entry of entries.toSorted((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue
    const pkgPath = join(extRoot, entry.name, 'package.json')
    const file = Bun.file(pkgPath)
    if (!(await file.exists())) continue
    const pkg = (await file.json()) as { scripts?: { pack?: string } }
    if (typeof pkg.scripts?.pack === 'string' && pkg.scripts.pack.trim()) {
      dirs.push(entry.name)
    }
  }
  return dirs
}

async function collectPackedFiles(extRoot: string): Promise<string[]> {
  const names = await readdir(extRoot, { withFileTypes: true })
  const files: string[] = []
  for (const entry of names) {
    if (!entry.isDirectory()) continue
    const dir = join(extRoot, entry.name)
    for (const file of await readdir(dir)) {
      if (file.endsWith('.4de')) files.push(join(dir, file))
    }
  }
  return files.toSorted()
}

export async function packIdeExtensions(extRoot: string, outDir: string): Promise<string[]> {
  const dirs = await listExtensionPackDirs(extRoot)
  if (dirs.length === 0) {
    throw new Error(`no ext/*/package.json with a pack script under ${extRoot}`)
  }

  for (const name of dirs) {
    console.log(`Packing ${name}…`)
    const proc = Bun.spawn(['bun', 'run', 'pack'], {
      cwd: join(extRoot, name),
      stdout: 'inherit',
      stderr: 'inherit',
    })
    const code = await proc.exited
    if (code !== 0) {
      throw new Error(`pack failed for ext/${name} (exit ${code})`)
    }
  }

  const packed = await collectPackedFiles(extRoot)
  if (packed.length === 0) {
    throw new Error('no .4de files produced')
  }

  await mkdir(outDir, { recursive: true })
  const copied: string[] = []
  for (const file of packed) {
    const dest = join(outDir, file.split('/').pop() ?? file)
    await copyFile(file, dest)
    copied.push(dest)
  }
  return copied
}

if (import.meta.main) {
  const root = resolve(import.meta.dir, '..')
  const extRoot = join(root, 'ext')
  const outDir = resolve(process.argv[2] ?? join(root, 'dist/ide-extensions'))
  const copied = await packIdeExtensions(extRoot, outDir)
  console.log(`wrote ${copied.length} extension(s) to ${outDir}`)
}
