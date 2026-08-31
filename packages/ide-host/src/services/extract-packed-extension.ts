import type { ExtensionManifest } from '@4d/ide-extension-api'
import type { NativeBridge } from './native-bridge'
import {
  decodeExtensionBinary,
  joinExtensionPath,
  setPackedExtensionRoot,
} from './extension-install-path'

/** Extract packed text + binary assets under `{home}/.4d-code/extensions/{id}/`. */
export async function extractPackedExtensionInstallRoot(
  bridge: NativeBridge,
  pkg: ExtensionManifest
): Promise<string> {
  let home: string | null = null
  try {
    home = (await bridge.getHomeDir?.()) ?? null
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? `Cannot determine home directory for extension install (${error.message})`
        : 'Cannot determine home directory for extension install'
    )
  }
  if (!home) {
    throw new Error('Cannot determine home directory for extension install')
  }
  if (!bridge.writeFileBytes) {
    throw new Error('Binary extract requires desktop 4D Code')
  }

  const root = joinExtensionPath(home.replace(/\\/g, '/'), `.4d-code/extensions/${pkg.id}`)
  await bridge.mkdir(root, { recursive: true })

  for (const [rel, content] of Object.entries(pkg.files ?? {})) {
    const target = joinExtensionPath(root, rel)
    await bridge.writeTextFile(target, content)
  }

  for (const [rel, encoded] of Object.entries(pkg.binaries ?? {})) {
    const target = joinExtensionPath(root, rel)
    const bytes = decodeExtensionBinary(encoded)
    await bridge.writeFileBytes(target, bytes)
  }

  setPackedExtensionRoot({ id: pkg.id, folderPath: root })
  return root
}
