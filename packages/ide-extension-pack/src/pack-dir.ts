import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  type ExtensionEnvironment,
  type ExtensionManifest,
  readmeLocalesFromFiles,
} from '@4d/ide-extension-api'
import { buildExtensionRuntime } from './build-runtime'
import { encodeExtensionPackage, isExtensionManifest } from './format'
import { DEFAULT_PACK_OUT_PATH, expandPackOutPath, packOutPathVars } from './out-path'

const DEFAULT_SKIP = new Set(['node_modules', '.git', '.DS_Store', 'dist', 'out'])
/** When the manifest is loaded from a TS/TSX module, skip shipping source. */
const MODULE_PACK_SKIP = new Set([
  'node_modules',
  '.git',
  '.DS_Store',
  'out',
  'src',
  'scripts',
  'tsconfig.json',
  'vite-env.d.ts',
  'bun.lockb',
  'package-lock.json',
])
/** Bundled runtime entry preferred when present under `dist/`. */
const BUNDLE_MAIN_CANDIDATES = ['dist/extension.js', 'extension.js'] as const

export type PackExtensionDirOptions = {
  /** Override output file path. Mustache template; default `{{name}}_{{version}}.4de`. */
  outPath?: string
  /** Extra globs (relative to dir) to include in `files`. Default: all files. */
  include?: string[]
  /** Path segments / filenames to skip. */
  skip?: string[]
  /**
   * Bundle `src/runtime.tsx` (or `4dext.entry`) before packing.
   * @default true when an entry exists
   */
  build?: boolean
}

export type PackExtensionDirResult = {
  package: ExtensionManifest
  bytes: Uint8Array
  outPath: string
}

type SourceManifest = {
  id?: string
  name?: string
  displayName?: string
  version?: string
  publisher?: string
  description?: string
  environments?: ExtensionEnvironment[]
  icon?: string
  readme?: string
  main?: string
  files?: Record<string, string>
  binaries?: Record<string, string>
  contributes?: ExtensionManifest['contributes']
  messages?: ExtensionManifest['messages']
  readmeLocales?: ExtensionManifest['readmeLocales']
  /** Packer hints nested under `4dext`. */
  '4dext'?: {
    readme?: string
    files?: string[]
    skip?: string[]
    /** Source entry for the React/TS runtime bundle (default `src/runtime.tsx`). */
    entry?: string
  }
}

const VALID_ENVIRONMENTS = new Set<ExtensionEnvironment>(['browser', 'desktop'])

/** Missing / empty → desktop-only (safe default for legacy packs). */
function normalizeEnvironments(raw: unknown): ExtensionEnvironment[] {
  if (!Array.isArray(raw) || raw.length === 0) return ['desktop']
  const resolved = raw.filter(
    (entry): entry is ExtensionEnvironment =>
      typeof entry === 'string' && VALID_ENVIRONMENTS.has(entry as ExtensionEnvironment)
  )
  return resolved.length > 0 ? [...new Set(resolved)] : ['desktop']
}

async function readJson(path: string): Promise<unknown> {
  const file = Bun.file(path)
  if (!(await file.exists())) {
    throw new Error(`Missing file: ${path}`)
  }
  return file.json()
}

async function tryReadJson(path: string): Promise<Record<string, unknown> | null> {
  const file = Bun.file(path)
  if (!(await file.exists())) return null
  try {
    const json = await file.json()
    return json && typeof json === 'object' ? (json as Record<string, unknown>) : null
  } catch {
    return null
  }
}

async function tryReadText(path: string): Promise<string | undefined> {
  const file = Bun.file(path)
  if (!(await file.exists())) return undefined
  return file.text()
}

function sourceFromExtensionManifest(manifest: ExtensionManifest): SourceManifest {
  return {
    id: manifest.id,
    displayName: manifest.displayName,
    version: manifest.version,
    publisher: manifest.publisher,
    description: manifest.description,
    environments: manifest.environments,
    icon: manifest.icon,
    readme: manifest.readme,
    main: manifest.main,
    files: manifest.files,
    contributes: manifest.contributes,
    messages: manifest.messages,
    readmeLocales: manifest.readmeLocales,
  }
}

async function loadManifestFromModule(dir: string): Promise<SourceManifest | null> {
  for (const entry of [
    'src/manifest.ts',
    'src/manifest.tsx',
    'manifest.ts',
    'src/index.tsx',
    'src/index.ts',
    'index.tsx',
    'index.ts',
  ]) {
    const path = join(dir, entry)
    if (!(await Bun.file(path).exists())) continue
    try {
      const mod = (await import(pathToFileURL(path).href)) as Record<string, unknown>
      const candidate = mod.contributes ?? mod.manifest ?? mod.default
      if (isExtensionManifest(candidate)) {
        return sourceFromExtensionManifest(candidate)
      }
    } catch (error) {
      console.warn(
        `[4dext] could not load module manifest ${entry}:`,
        error instanceof Error ? error.message : error
      )
    }
  }
  return null
}

async function resolveSourceManifest(
  dir: string
): Promise<{ raw: SourceManifest; fromModule: boolean; packageName?: string }> {
  const pkg = await tryReadJson(join(dir, 'package.json'))
  const packageName = typeof pkg?.name === 'string' ? pkg.name : undefined
  const packageVersion = typeof pkg?.version === 'string' ? pkg.version : undefined

  for (const name of ['4dext.json', 'extension.json']) {
    const path = join(dir, name)
    if (!(await Bun.file(path).exists())) continue
    const raw = (await readJson(path)) as SourceManifest
    if (!raw.version && packageVersion) raw.version = packageVersion
    return { raw, fromModule: false, packageName }
  }

  const packagePath = join(dir, 'package.json')
  if (await Bun.file(packagePath).exists()) {
    const raw = (await readJson(packagePath)) as SourceManifest
    if (raw.contributes && typeof raw.contributes === 'object') {
      return { raw, fromModule: false, packageName }
    }
  }

  const fromModule = await loadManifestFromModule(dir)
  if (fromModule) {
    if (!fromModule.version && packageVersion) fromModule.version = packageVersion
    return { raw: fromModule, fromModule: true, packageName }
  }

  throw new Error(
    `No packable manifest in ${dir}. Expected 4dext.json, extension.json, package.json with contributes, or src/index exporting ExtensionManifest.`
  )
}

function looksBinary(bytes: Uint8Array): boolean {
  const sample = bytes.subarray(0, Math.min(bytes.length, 8000))
  for (const b of sample) {
    if (b === 0) return true
  }
  return false
}

async function collectFiles(
  dir: string,
  skipNames: Set<string>,
  includeGlobs: string[] | undefined
): Promise<{ files: Record<string, string>; binaries: Record<string, string> }> {
  const files: Record<string, string> = {}
  const binaries: Record<string, string> = {}
  const patterns = includeGlobs?.length ? includeGlobs : ['**/*']

  for (const pattern of patterns) {
    const glob = new Bun.Glob(pattern)
    for await (const match of glob.scan({ cwd: dir, onlyFiles: true, dot: false })) {
      const rel = match.replaceAll('\\', '/')
      const parts = rel.split('/')
      if (parts.some((p) => skipNames.has(p))) continue
      if (
        rel === 'package.json' ||
        rel === '4dext.json' ||
        rel === 'extension.json' ||
        rel === 'README.md' ||
        rel === 'readme.md'
      ) {
        continue
      }
      if (rel.endsWith('.4de') || rel.endsWith('.4dext')) continue
      if (rel.endsWith('.test.ts') || rel.endsWith('.test.tsx')) continue

      const abs = join(dir, rel)
      const bytes = new Uint8Array(await Bun.file(abs).arrayBuffer())
      if (looksBinary(bytes)) {
        binaries[rel] = encodeBinaryBase64(bytes)
        continue
      }
      files[rel] = new TextDecoder().decode(bytes)
    }
  }
  return { files, binaries }
}

function encodeBinaryBase64(bytes: Uint8Array): string {
  return `base64:${Buffer.from(bytes).toString('base64')}`
}

export type PrepareExtensionDirOptions = {
  /** Bundle runtime entry before resolving `main`. @default true when an entry exists */
  build?: boolean
  include?: string[]
  skip?: string[]
}

/**
 * Resolve + optionally build an authoring folder into an installable `ExtensionManifest`.
 * Used by `4dext pack`, `4dext prepare`, and 4D Code “Load unpacked folder” flow.
 */
export async function prepareExtensionDir(
  dir: string,
  options: PrepareExtensionDirOptions = {}
): Promise<ExtensionManifest> {
  const root = resolve(dir)
  if (!existsSync(root)) {
    throw new Error(`Directory not found: ${root}`)
  }

  const { raw, fromModule } = await resolveSourceManifest(root)
  const hints = raw['4dext'] ?? {}

  if (options.build !== false) {
    await buildExtensionRuntime(root, {
      entry: hints.entry,
      optional: true,
    })
  }

  const skip = new Set([
    ...(fromModule ? MODULE_PACK_SKIP : DEFAULT_SKIP),
    ...(options.skip ?? []),
    ...(hints.skip ?? []),
  ])

  const idRaw = raw.id ?? raw.name
  if (!idRaw || typeof idRaw !== 'string') {
    throw new Error('Manifest must include "id" or "name"')
  }
  const displayName = raw.displayName ?? raw.name
  if (!displayName || typeof displayName !== 'string') {
    throw new Error('Manifest must include "displayName" (or "name")')
  }
  if (!raw.contributes || typeof raw.contributes !== 'object') {
    throw new Error('Manifest must include "contributes" object')
  }

  const readmePath = hints.readme ?? 'README.md'
  const readme =
    typeof raw.readme === 'string' ? raw.readme : await tryReadText(join(root, readmePath))

  const include = options.include ?? hints.files
  const collected = await collectFiles(root, skip, include)
  const files: Record<string, string> = {
    ...(raw.files && typeof raw.files === 'object' ? raw.files : {}),
    ...collected.files,
  }
  const binaries: Record<string, string> = {
    ...(raw.binaries && typeof raw.binaries === 'object'
      ? (raw.binaries as Record<string, string>)
      : {}),
    ...collected.binaries,
  }

  const fromReadmeFiles = readmeLocalesFromFiles(files)
  const readmeLocales = {
    ...fromReadmeFiles,
    ...(raw.readmeLocales ?? {}),
  }
  if (readme && !readmeLocales.en) readmeLocales.en = readme

  const extension: ExtensionManifest = {
    id: idRaw,
    displayName,
    version: typeof raw.version === 'string' ? raw.version : '0.0.0',
    publisher: typeof raw.publisher === 'string' ? raw.publisher : 'Local',
    description: typeof raw.description === 'string' ? raw.description : undefined,
    environments: normalizeEnvironments(raw.environments),
    icon: typeof raw.icon === 'string' ? raw.icon : undefined,
    readme,
    readmeLocales: Object.keys(readmeLocales).length > 0 ? readmeLocales : undefined,
    messages: raw.messages,
    files: Object.keys(files).length > 0 ? files : undefined,
    binaries: Object.keys(binaries).length > 0 ? binaries : undefined,
    contributes: raw.contributes,
  }

  const mainHint = typeof raw.main === 'string' ? raw.main : undefined
  const main =
    (mainHint && files[mainHint] ? mainHint : undefined) ??
    BUNDLE_MAIN_CANDIDATES.find((candidate) => files[candidate])
  if (main) extension.main = main

  // Sidecar for IDE “Load unpacked folder” (no pack CLI at runtime).
  // Omit `binaries` — large helpers stay on disk via `contributes.executables`
  // and are only base64-embedded when packing to `.4de`.
  const sidecarDir = join(root, 'dist')
  if (!existsSync(sidecarDir)) {
    await Bun.write(join(sidecarDir, '.gitkeep'), '')
  }
  const slim: ExtensionManifest = {
    ...extension,
    binaries: undefined,
    files:
      extension.main && extension.files?.[extension.main]
        ? { [extension.main]: extension.files[extension.main] }
        : undefined,
  }
  await Bun.write(join(root, 'dist/extension.manifest.json'), `${JSON.stringify(slim, null, 2)}\n`)

  return extension
}

/**
 * Build an `ExtensionManifest` from an authoring folder, then gzip to `.4de`.
 *
 * Layout:
 * ```
 * my-ext/
 *   4dext.json | extension.json | package.json   # manifest
 *   README.md                                    # → readme
 *   README.fr.md                                 # → readmeLocales.fr (also de, es, it, nl)
 *   CHANGELOG.md, …                              # → files
 * ```
 *
 * Built-in `ext/*` packages may omit JSON contributes and instead export
 * `contributes: ExtensionManifest` from `src/index.tsx`.
 *
 * When `src/runtime.tsx` (or `4dext.entry`) exists, pack bundles it to
 * `dist/extension.js` and sets `main` automatically.
 */
export async function packExtensionDir(
  dir: string,
  options: PackExtensionDirOptions = {}
): Promise<PackExtensionDirResult> {
  const root = resolve(dir)
  const extension = await prepareExtensionDir(root, {
    build: options.build,
    include: options.include,
    skip: options.skip,
  })
  const pkgJson = await tryReadJson(join(root, 'package.json'))
  const packageName = typeof pkgJson?.name === 'string' ? pkgJson.name : undefined

  const bytes = await encodeExtensionPackage(extension)
  const vars = packOutPathVars(extension, packageName)
  const outPath = resolve(root, expandPackOutPath(options.outPath ?? DEFAULT_PACK_OUT_PATH, vars))

  await Bun.write(outPath, bytes)

  return { package: extension, bytes, outPath }
}

export {
  DEFAULT_PACK_OUT_PATH,
  expandPackOutPath,
  packOutPathVars,
  sanitizePackFilenameToken,
} from './out-path'
