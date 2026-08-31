import { existsSync } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'

/** Host-provided peers — never bundle these into the extension. */
export const EXTENSION_PEER_EXTERNALS = [
  'react',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
  'react-dom',
  'react-dom/client',
  '@4d/ide-extension-api',
  '@4d/ide-host',
  '@4d/ui',
  '@4d/ui/code-editor',
  'lucide-react',
] as const

/** Default relative output path written into the `.4de` as `main`. */
export const EXTENSION_BUNDLE_OUT = 'dist/extension.js'

const DEFAULT_ENTRY_CANDIDATES = [
  'src/runtime.tsx',
  'src/runtime.ts',
  'src/runtime.jsx',
  'src/runtime.js',
  'runtime.tsx',
  'runtime.ts',
  'runtime.jsx',
  'runtime.js',
] as const

export type BuildExtensionRuntimeOptions = {
  /** Override entry (absolute or package-relative). */
  entry?: string
  /** Relative output path inside the package (default `dist/extension.js`). */
  out?: string
  /** Extra modules to leave external. */
  external?: string[]
  /** Skip when no entry is found (default true). */
  optional?: boolean
}

export type BuildExtensionRuntimeResult = {
  entry: string
  outPath: string
  /** Package-relative path for `ExtensionManifest.main`. */
  main: string
  size: number
}

/**
 * Resolve the React/TS runtime entry for an extension package.
 * Prefer `4dext.entry` / explicit option, then `src/runtime.{tsx,ts,jsx,js}`.
 */
export async function resolveExtensionEntry(
  dir: string,
  explicit?: string
): Promise<string | null> {
  if (explicit) {
    const abs = resolve(dir, explicit)
    if (!(await Bun.file(abs).exists())) {
      throw new Error(`Extension entry not found: ${explicit}`)
    }
    return abs
  }

  for (const candidate of DEFAULT_ENTRY_CANDIDATES) {
    const abs = join(dir, candidate)
    if (await Bun.file(abs).exists()) return abs
  }
  return null
}

/**
 * Bundle `activate` / `deactivate` to CommonJS for host install.
 * Uses Bun's bundler (no Vite config required in the extension).
 */
export async function buildExtensionRuntime(
  dir: string,
  options: BuildExtensionRuntimeOptions = {}
): Promise<BuildExtensionRuntimeResult | null> {
  const root = resolve(dir)
  if (!existsSync(root)) {
    throw new Error(`Directory not found: ${root}`)
  }

  const entry = await resolveExtensionEntry(root, options.entry)
  if (!entry) {
    if (options.optional === false) {
      throw new Error(
        `No extension runtime entry found in ${root}. Expected src/runtime.tsx (or set 4dext.entry).`
      )
    }
    return null
  }

  const main = (options.out ?? EXTENSION_BUNDLE_OUT).replaceAll('\\', '/')
  const outPath = resolve(root, main)
  const outDir = resolve(outPath, '..')

  await rm(outDir, { recursive: true, force: true })
  await mkdir(outDir, { recursive: true })

  const result = await Bun.build({
    entrypoints: [entry],
    outdir: outDir,
    naming: relative(outDir, outPath) || 'extension.js',
    format: 'cjs',
    target: 'browser',
    sourcemap: 'none',
    minify: false,
    // Production JSX (`jsx`/`jsxs`) — host peers do not ship `jsxDEV` for packed mains.
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    external: [...EXTENSION_PEER_EXTERNALS, ...(options.external ?? [])],
  })

  if (!result.success) {
    const detail = result.logs.map(String).join('\n')
    throw new Error(`Extension bundle failed:\n${detail}`)
  }

  const output = result.outputs[0]
  if (!output || !(await Bun.file(output.path).exists())) {
    throw new Error(`Extension bundle produced no output at ${outPath}`)
  }

  // Bun may name the file from the entrypoint; normalize to the expected main path.
  if (resolve(output.path) !== outPath) {
    await Bun.write(outPath, await Bun.file(output.path).arrayBuffer())
  }

  const size = (await Bun.file(outPath).arrayBuffer()).byteLength
  return {
    entry: relative(root, entry).replaceAll('\\', '/'),
    outPath,
    main,
    size,
  }
}
