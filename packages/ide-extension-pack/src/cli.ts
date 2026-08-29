#!/usr/bin/env bun
import { resolve } from 'node:path'
import {
  decodeExtensionPackage,
  defaultExtensionPackFilename,
  EXTENSION_PACK_EXTENSION,
} from './format'
import { packExtensionDir } from './pack-dir'

function printHelp(): void {
  console.log(`4dext — pack / inspect 4D IDE extensions

Usage:
  4dext pack <dir> [-o <file.4dext|template>]
  4dext inspect <file.4dext>
  4dext help

Pack builds a gzip-compressed ${EXTENSION_PACK_EXTENSION} from a folder:

  my-ext/
    4dext.json | package.json   # id, displayName, contributes, …
    README.md                   # inlined as readme
    CHANGELOG.md, …             # inlined into files

Default output: {{name}}_{{version}}.4dext (Mustache; in the extension directory).
-o overrides that path and may use {{name}} {{version}} {{id}} {{displayName}}.

Install the output in the IDE: Extensions → Install from file.
`)
}

async function main(argv: string[]): Promise<void> {
  const [cmd, ...rest] = argv

  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printHelp()
    return
  }

  if (cmd === 'pack') {
    const dir = rest.find((arg) => !arg.startsWith('-'))
    if (!dir) {
      console.error('Missing <dir>. Try: 4dext pack .')
      process.exitCode = 1
      return
    }
    let outPath: string | undefined
    const oIdx = rest.indexOf('-o')
    if (oIdx >= 0) {
      outPath = rest[oIdx + 1]
      if (!outPath) {
        console.error('Missing path after -o')
        process.exitCode = 1
        return
      }
    }
    const result = await packExtensionDir(resolve(dir), { outPath })
    console.log(`Packed ${result.package.id}@${result.package.version ?? '0.0.0'}`)
    console.log(`  → ${result.outPath} (${result.bytes.byteLength} bytes)`)
    return
  }

  if (cmd === 'inspect') {
    const file = rest[0]
    if (!file) {
      console.error('Missing <file>. Try: 4dext inspect ./sample-notes.4dext')
      process.exitCode = 1
      return
    }
    const bytes = new Uint8Array(await Bun.file(resolve(file)).arrayBuffer())
    const decoded = await decodeExtensionPackage(bytes)
    if (!decoded.ok) {
      console.error(decoded.error)
      process.exitCode = 1
      return
    }
    const pkg = decoded.package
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

  console.error(`Unknown command: ${cmd}`)
  printHelp()
  process.exitCode = 1
}

await main(process.argv.slice(2))
