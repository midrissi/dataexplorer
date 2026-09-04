import { existsSync } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve } from 'node:path'
import type { BunPlugin } from 'bun'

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
 * Vite-compatible `import x from './file.md?raw'` for Bun.build.
 * The runtime loader handles `?raw` natively; the bundler needs a plugin.
 */
export const rawTextImportPlugin: BunPlugin = {
  name: '4dext-raw-text-import',
  setup(build) {
    build.onResolve({ filter: /\?raw$/ }, (args) => {
      const bare = args.path.slice(0, -'?raw'.length)
      const baseDir =
        'resolveDir' in args && typeof args.resolveDir === 'string' && args.resolveDir
          ? args.resolveDir
          : args.importer
            ? resolve(args.importer, '..')
            : process.cwd()
      const abs = isAbsolute(bare) ? bare : resolve(baseDir, bare)
      return { path: abs, namespace: '4dext-raw-text' }
    })
    build.onLoad({ filter: /.*/, namespace: '4dext-raw-text' }, async (args) => {
      const text = await Bun.file(args.path).text()
      return {
        contents: `export default ${JSON.stringify(text)}`,
        loader: 'js',
      }
    })
  },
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
    plugins: [rawTextImportPlugin],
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
