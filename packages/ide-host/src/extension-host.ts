import type { ExtensionManifest } from '@4d/ide-extension-api'
import { DisposableStore, toDisposable } from '@4d/ide-extension-api'
import type { NativeBridge } from './services/native-bridge'
import { createExtensionContext } from './services/create-extension-context'
import { createIdeServices, type IdeServices } from './services/create-ide-services'
import { useWorkbenchStore } from './workbench/workbench-store'

export interface LoadedExtension {
  manifest: ExtensionManifest
  activate: (ctx: ReturnType<typeof createExtensionContext>) => Promise<void>
  deactivate?: () => void
}

export class ExtensionHost {
  private readonly disposables = new DisposableStore()
  private readonly activated = new Map<string, LoadedExtension>()
  services: IdeServices | null = null

  constructor(
    private readonly bridge: NativeBridge,
    private readonly extensions: LoadedExtension[],
  ) {}

  async start(): Promise<IdeServices> {
    this.services = createIdeServices(this.bridge, useWorkbenchStore)

    for (const ext of this.extensions) {
      const ctx = createExtensionContext(this.services, this.bridge, ext.manifest, useWorkbenchStore)
      await ext.activate(ctx)
      this.activated.set(ext.manifest.id, ext)
      for (const sub of ctx.subscriptions) {
        this.disposables.add(sub)
      }
      this.disposables.add(toDisposable(() => ext.deactivate?.()))
    }
    useWorkbenchStore.getState().registerExtensions(this.extensions.map((e) => e.manifest))
    return this.services
  }

  dispose(): void {
    this.disposables.dispose()
    this.activated.clear()
    this.services = null
  }
}
