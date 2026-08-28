import type { ExtensionManifest } from '@4d/ide-extension-api'
import { DisposableStore, toDisposable } from '@4d/ide-extension-api'
import type { NativeBridge } from './services/native-bridge'
import { configurationStore } from './services/configuration-store'
import { fileIconRegistry } from './services/file-icon-registry'
import { createExtensionContext } from './services/create-extension-context'
import { createIdeServices, type IdeServices } from './services/create-ide-services'
import { registerOutputPanel } from './workbench/output-panel'
import { startProjectSessionPersistence } from './services/workbench-session-store'
import { useWorkbenchStore } from './workbench/workbench-store'

export interface LoadedExtension {
  manifest: ExtensionManifest
  activate: (ctx: ReturnType<typeof createExtensionContext>) => Promise<void>
  deactivate?: () => void
}

export class ExtensionHost {
  private readonly disposables = new DisposableStore()
  private readonly activated = new Map<string, LoadedExtension>()
  private disposed = false
  services: IdeServices | null = null

  constructor(
    private readonly bridge: NativeBridge,
    private readonly extensions: LoadedExtension[],
  ) {}

  async start(): Promise<IdeServices> {
    this.disposed = false
    registerOutputPanel()
    const services = createIdeServices(this.bridge, useWorkbenchStore)
    this.services = services
    const { lspRegistry, documentManager } = services

    this.disposables.add(
      toDisposable(
        useWorkbenchStore.getState().subscribeDocumentChange((event) => {
          const doc = documentManager.get(event.uri)
          if (doc) void lspRegistry.didChange(doc)
        }).dispose,
      ),
    )

    for (const ext of this.extensions) {
      configurationStore.registerManifest(ext.manifest)
      fileIconRegistry.registerManifest(ext.manifest)
    }

    for (const ext of this.extensions) {
      if (this.disposed) return services
      const ctx = createExtensionContext(
        services,
        this.bridge,
        ext.manifest,
        useWorkbenchStore,
        lspRegistry,
      )
      await ext.activate(ctx)
      if (this.disposed) return services
      this.activated.set(ext.manifest.id, ext)
      for (const sub of ctx.subscriptions) {
        this.disposables.add(sub)
      }
      this.disposables.add(toDisposable(() => ext.deactivate?.()))
    }
    if (this.disposed) return services
    useWorkbenchStore.getState().registerExtensions(this.extensions.map((e) => e.manifest))
    const stopPersistence = startProjectSessionPersistence(useWorkbenchStore)
    this.disposables.add(toDisposable(stopPersistence))
    return services
  }

  dispose(): void {
    this.disposed = true
    this.disposables.dispose()
    this.activated.clear()
    this.services = null
  }
}
