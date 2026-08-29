#!/usr/bin/env bun
import { resolve } from 'node:path'
import { buildExtensionRuntime } from './build-runtime'
import {
  decodeExtensionPackage,
  defaultExtensionPackFilename,
  EXTENSION_PACK_EXTENSION,
} from './format'
import { packExtensionDir, prepareExtensionDir } from './pack-dir'

function printHelp(): void {
  console.log(`4dext — build / pack / inspect 4D IDE extensions

Usage:
  4dext pack <dir> [-o <file.4dext|template>] [--no-build]
  4dext build <dir>
  4dext prepare <dir>   # build + print ExtensionManifest JSON (IDE unpacked load)
  4dext inspect <file.4dext>
  4dext help

Pack creates a gzip ${EXTENSION_PACK_EXTENSION}. When the folder has a React/TS
runtime entry (src/runtime.tsx by default), pack bundles it to dist/extension.js
and sets manifest.main automatically — no custom Vite/Bun script needed.

  my-ext/
    src/runtime.tsx     # export activate / deactivate (optional)
    src/manifest.ts     # or 4dext.json
    README.md           # English; optional README.fr.md, README.de.md, …
    CHANGELOG.md

Peers left external (provided by the IDE host):
  react, @4d/ide-extension-api, @4d/ide-host, @4d/ui, lucide-react

Default pack output: {{name}}_{{version}}.4dext
Install in the IDE: Extensions → Install from file, or Load unpacked folder…
`)
}

async function main(argv: string[]): Promise<void> {
  const [cmd, ...rest] = argv

  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printHelp()
    return
  }

  if (cmd === 'build') {
    const dir = rest.find((arg) => !arg.startsWith('-'))
    if (!dir) {
      console.error('❌ Missing <dir>. Try: 4dext build .')
      process.exitCode = 1
      return
    }
    const result = await buildExtensionRuntime(resolve(dir), { optional: false })
    if (!result) {
      console.error('❌ No runtime entry found')
      process.exitCode = 1
      return
    }
    console.log(`✅ Built ${result.entry} → ${result.main} (${formatBytes(result.size)})`)
    return
  }

  if (cmd === 'prepare') {
    const dir = rest.find((arg) => !arg.startsWith('-'))
    if (!dir) {
      console.error('❌ Missing <dir>. Try: 4dext prepare .')
      process.exitCode = 1
      return
    }
    const noBuild = rest.includes('--no-build')
    try {
      const extension = await prepareExtensionDir(resolve(dir), { build: !noBuild })
      // stdout must be JSON-only (tools may parse this); also writes dist/extension.manifest.json
      process.stdout.write(`${JSON.stringify(extension)}\n`)
    } catch (error) {
      console.error(`❌ ${error instanceof Error ? error.message : String(error)}`)
      process.exitCode = 1
    }
    return
  }

  if (cmd === 'pack') {
    const dir = rest.find((arg) => !arg.startsWith('-'))
    if (!dir) {
      console.error('❌ Missing <dir>. Try: 4dext pack .')
      process.exitCode = 1
      return
    }
    let outPath: string | undefined
    const oIdx = rest.indexOf('-o')
    if (oIdx >= 0) {
      outPath = rest[oIdx + 1]
      if (!outPath) {
        console.error('❌ Missing path after -o')
        process.exitCode = 1
        return
      }
    }
    const noBuild = rest.includes('--no-build')
    const result = await packExtensionDir(resolve(dir), {
      outPath,
      build: !noBuild,
    })
    console.log(`📦 Packed ${result.package.id}@${result.package.version ?? '0.0.0'}`)
    if (result.package.main) {
      console.log(`   🧩 main ${result.package.main}`)
    }
    console.log(`   → ${result.outPath} (${formatBytes(result.bytes.byteLength)})`)
    return
  }

  if (cmd === 'inspect') {
    const file = rest[0]
    if (!file) {
      console.error('❌ Missing <file>. Try: 4dext inspect ./sample-notes.4dext')
      process.exitCode = 1
      return
    }
    const bytes = new Uint8Array(await Bun.file(resolve(file)).arrayBuffer())
    const decoded = await decodeExtensionPackage(bytes)
    if (!decoded.ok) {
      console.error(`❌ ${decoded.error}`)
      process.exitCode = 1
      return
    }
    const pkg = decoded.package
    console.log(`🔎 ${pkg.displayName} (${pkg.id}@${pkg.version ?? '0.0.0'})`)
    console.log(
      JSON.stringify(
        {
          id: pkg.id,
          displayName: pkg.displayName,
          version: pkg.version,
          publisher: pkg.publisher,
          icon: pkg.icon,
          readmeChars: pkg.readme?.length ?? 0,
          fileCount: pkg.files ? Object.keys(pkg.files).length : 0,
          files: pkg.files ? Object.keys(pkg.files) : [],
          main: pkg.main ?? null,
          contributes: Object.keys(pkg.contributes ?? {}),
          packedAt: decoded.packedAt,
          suggestedFilename: defaultExtensionPackFilename(pkg.id),
        },
        null,
        2
      )
    )
    return
  }

  console.error(`❌ Unknown command: ${cmd}`)
  printHelp()
  process.exitCode = 1
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

await main(process.argv.slice(2))
