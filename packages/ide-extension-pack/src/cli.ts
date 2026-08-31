#!/usr/bin/env bun
import { join, resolve } from 'node:path'
import { buildExtensionRuntime } from './build-runtime'
import {
  decodeExtensionPackage,
  defaultExtensionPackFilename,
  EXTENSION_PACK_EXTENSION,
} from './format'
import { type ExtensionInitOptions, initExtension } from './init-extension'
import { packExtensionDir, prepareExtensionDir } from './pack-dir'

function printHelp(): void {
  console.log(`4dext — build / pack / inspect / init 4D Code extensions

Usage:
  4dext init [dir] [options]          # interactive scaffold (emojis included ✨)
  4dext pack <dir> [-o <file.4de|template>] [--no-build]
  4dext build <dir>
  4dext prepare <dir>                 # build + write dist/extension.manifest.json
  4dext inspect <file.4de>
  4dext help

Init options (optional; otherwise prompted):
  --yes                 Non-interactive (defaults + flags)
  --id <id>             Extension id (user.my-ext)
  --name <title>        Display name
  --description <text>
  --publisher <name>
  --package <npm-name>
  --icon <lucide-id>
  --env both|desktop|browser
  --sidebar / --no-sidebar
  --editor / --no-editor
  --settings / --no-settings
  --ext <extension>     File extension without dot (custom editor)

Pack creates a gzip ${EXTENSION_PACK_EXTENSION}. When the folder has a React/TS
runtime entry (src/runtime.tsx by default), pack bundles it to dist/extension.js
and sets manifest.main automatically — no custom Vite/Bun script needed.

  my-ext/
    src/runtime.tsx     # export activate / deactivate (optional)
    src/manifest.ts     # or 4dext.json
    README.md           # English; optional README.fr.md, README.de.md, …
    CHANGELOG.md

Peers left external (provided by 4D Code host):
  react, @4d/ide-extension-api, @4d/ide-host, @4d/ui, lucide-react

Default pack output: {{name}}_{{version}}.4de
Install in 4D Code: Extensions → Install from file, or Load unpacked folder…
`)
}

function parseInitArgs(rest: string[]): ExtensionInitOptions {
  const opts: ExtensionInitOptions = {}
  const positionals: string[] = []
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]
    if (arg === undefined) continue
    if (arg === '--yes' || arg === '-y') {
      opts.yes = true
      continue
    }
    if (arg === '--sidebar') {
      opts.sidebar = true
      continue
    }
    if (arg === '--no-sidebar') {
      opts.sidebar = false
      continue
    }
    if (arg === '--editor') {
      opts.editor = true
      continue
    }
    if (arg === '--no-editor') {
      opts.editor = false
      continue
    }
    if (arg === '--settings') {
      opts.settings = true
      continue
    }
    if (arg === '--no-settings') {
      opts.settings = false
      continue
    }
    const take = (flag: string): string | undefined => {
      if (arg === flag) {
        const value = rest[i + 1]
        if (!value || value.startsWith('-')) {
          throw new Error(`Missing value after ${flag}`)
        }
        i++
        return value
      }
      if (arg.startsWith(`${flag}=`)) return arg.slice(flag.length + 1)
      return undefined
    }
    const id = take('--id')
    if (id !== undefined) {
      opts.id = id
      continue
    }
    const name = take('--name')
    if (name !== undefined) {
      opts.displayName = name
      continue
    }
    const description = take('--description')
    if (description !== undefined) {
      opts.description = description
      continue
    }
    const publisher = take('--publisher')
    if (publisher !== undefined) {
      opts.publisher = publisher
      continue
    }
    const packageName = take('--package')
    if (packageName !== undefined) {
      opts.packageName = packageName
      continue
    }
    const icon = take('--icon')
    if (icon !== undefined) {
      opts.icon = icon
      continue
    }
    const env = take('--env')
    if (env !== undefined) {
      if (env !== 'both' && env !== 'desktop' && env !== 'browser') {
        throw new Error(`Invalid --env ${env} (use both|desktop|browser)`)
      }
      opts.environments = env
      continue
    }
    const fileExt = take('--ext')
    if (fileExt !== undefined) {
      opts.fileExt = fileExt
      continue
    }
    if (arg.startsWith('-')) {
      throw new Error(`Unknown init flag: ${arg}`)
    }
    positionals.push(arg)
  }
  if (positionals[0]) opts.dir = positionals[0]
  return opts
}

async function main(argv: string[]): Promise<void> {
  const [cmd, ...rest] = argv

  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printHelp()
    return
  }

  if (cmd === 'init') {
    try {
      const opts = parseInitArgs(rest)
      await initExtension(process.cwd(), opts)
    } catch (error) {
      console.error(`❌ ${error instanceof Error ? error.message : String(error)}`)
      process.exitCode = 1
    }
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
      const sidecar = join(resolve(dir), 'dist/extension.manifest.json')
      console.log(
        `✅ Prepared ${extension.id} → ${sidecar} (${extension.binaries ? `${Object.keys(extension.binaries).length} binary asset(s) for pack` : 'no binaries'})`
      )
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
      console.error('❌ Missing <file>. Try: 4dext inspect ./daylane.4de')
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
