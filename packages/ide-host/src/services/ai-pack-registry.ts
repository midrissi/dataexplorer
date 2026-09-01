import type {
  AiPackDescriptor,
  AiPackFile,
  ContributeAiPackInput,
  ExtensionManifest,
} from '@4d/ide-extension-api'
import { type Disposable, toDisposable } from '@4d/ide-extension-api'
import { joinExtensionPath } from './extension-install-path'
import type { NativeBridge } from './native-bridge'

type DeclaredPack = {
  extensionId: string
  id: string
  relativePath: string
  priority: number
  extensionPath: string
}

type EmbeddedPack = {
  extensionId: string
  id: string
  priority: number
  files: readonly AiPackFile[]
}

function packKey(extensionId: string, id: string): string {
  return `${extensionId}::${id}`
}

class AiPackRegistry {
  private declared: DeclaredPack[] = []
  private embedded = new Map<string, EmbeddedPack>()

  clear(): void {
    this.declared = []
    this.embedded.clear()
  }

  unregisterExtension(extensionId: string): void {
    this.declared = this.declared.filter((entry) => entry.extensionId !== extensionId)
    for (const key of [...this.embedded.keys()]) {
      if (key.startsWith(`${extensionId}::`)) this.embedded.delete(key)
    }
  }

  registerManifest(manifest: ExtensionManifest, extensionPath: string): void {
    const packs = manifest.contributes.ai?.packs ?? []
    for (const pack of packs) {
      this.declared.push({
        extensionId: manifest.id,
        id: pack.id,
        relativePath: pack.path.replace(/^\/+/, '').replace(/\\/g, '/'),
        priority: pack.priority ?? 0,
        extensionPath,
      })
    }
  }

  contributePack(extensionId: string, pack: ContributeAiPackInput): Disposable {
    const key = packKey(extensionId, pack.id)
    this.embedded.set(key, {
      extensionId,
      id: pack.id,
      priority: pack.priority ?? 0,
      files: pack.files.map((file) => ({
        relativePath: file.relativePath.replace(/^\/+/, '').replace(/\\/g, '/'),
        content: file.content,
      })),
    })
    return toDisposable(() => {
      this.embedded.delete(key)
    })
  }

  listPacks(): AiPackDescriptor[] {
    const byKey = new Map<string, AiPackDescriptor>()

    for (const pack of this.declared) {
      const key = packKey(pack.extensionId, pack.id)
      const rootPath =
        pack.extensionPath.trim().length > 0
          ? joinExtensionPath(pack.extensionPath, pack.relativePath)
          : undefined
      byKey.set(key, {
        id: pack.id,
        extensionId: pack.extensionId,
        priority: pack.priority,
        rootPath,
      })
    }

    for (const pack of this.embedded.values()) {
      const key = packKey(pack.extensionId, pack.id)
      const existing = byKey.get(key)
      byKey.set(key, {
        id: pack.id,
        extensionId: pack.extensionId,
        priority: pack.priority,
        rootPath: existing?.rootPath,
        files: pack.files,
      })
    }

    return [...byKey.values()].sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
  }

  async resolvePackRootsForSidecar(bridge: NativeBridge): Promise<string[]> {
    const packs = this.listPacks()
    const roots: string[] = []

    for (const pack of packs) {
      if (pack.rootPath) {
        roots.push(pack.rootPath)
        continue
      }
      if (!pack.files?.length) continue
      const materialized = await this.materializeEmbedded(bridge, pack)
      if (materialized) roots.push(materialized)
    }

    return roots
  }

  private async materializeEmbedded(
    bridge: NativeBridge,
    pack: AiPackDescriptor
  ): Promise<string | null> {
    if (!pack.files?.length) return null
    if (!bridge.getHomeDir || !bridge.writeTextFile || !bridge.mkdir) return null

    let home: string | null = null
    try {
      home = await bridge.getHomeDir()
    } catch {
      return null
    }
    if (!home) return null

    const root = joinExtensionPath(
      home.replace(/\\/g, '/'),
      `.4d-code/ai-packs/${pack.extensionId}/${pack.id}`
    )
    try {
      await bridge.mkdir(root, { recursive: true })
      for (const file of pack.files) {
        const target = joinExtensionPath(root, file.relativePath)
        const parent = target.replace(/\\/g, '/').split('/').slice(0, -1).join('/')
        if (parent) await bridge.mkdir(parent, { recursive: true })
        await bridge.writeTextFile(target, file.content)
      }
      return root
    } catch (error) {
      console.error(`[ai-packs] failed to materialize ${pack.extensionId}/${pack.id}:`, error)
      return null
    }
  }
}

export const aiPackRegistry = new AiPackRegistry()
