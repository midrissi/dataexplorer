import type { ExtensionManifest } from '@4d/ide-extension-api'
import { DisposableStore, toDisposable } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'
import { t } from './i18n/messages'
import { shouldPreserveLspOnUnload } from './lib/preserve-lsp-on-reload'
import { configurationStore } from './services/configuration-store'
import { createExtensionContext } from './services/create-extension-context'
import { createIdeServices, type IdeServices } from './services/create-ide-services'
import { setExtensionCatalog, toCatalogEntry } from './services/extension-catalog'
import {
  extensionSupportsHostEnvironment,
  getIdeHostEnvironment,
} from './services/extension-environment'
import { setManifestMessages, translateExtensionMessage } from './services/extension-i18n'
import {
  getUnpackedFolderPath,
  isExtensionEnabled,
  loadUserExtensions,
  REQUIRED_EXTENSION_IDS,
} from './services/extension-state-store'
import { fileIconRegistry } from './services/file-icon-registry'
import type { NativeBridge } from './services/native-bridge'
import {
  refreshUnpackedExtensionsFromDisk,
  startUnpackedExtensionWatcher,
} from './services/unpacked-extension-watcher'
import { loadUserExtensionMain } from './services/user-extension-runtime'
import { registerWorkbenchDocumentCommands } from './services/workbench-document-commands'
import { startProjectSessionPersistence } from './services/workbench-session-store'
import {
  BUILTIN_EXTENSION_MANIFEST,
  registerBuiltInEditors,
} from './workbench/built-in-contributions'
import { registerOutputPanel } from './workbench/output-panel'
import { useWorkbenchStore } from './workbench/workbench-store'

export interface LoadedExtension {
  manifest: ExtensionManifest
  activate: (ctx: ReturnType<typeof createExtensionContext>) => Promise<void>
  deactivate?: () => void
  /**
   * @deprecated Prefer `manifest.readme`. Kept as a load-time override.
   */
  readme?: string
  /** Built-in workspace extension (cannot uninstall). */
  builtin?: boolean
}

export class ExtensionHost {
  private readonly disposables = new DisposableStore()
  private readonly activated = new Map<string, LoadedExtension>()
  private disposed = false
  services: IdeServices | null = null

  constructor(
    private readonly bridge: NativeBridge,
    private readonly extensions: LoadedExtension[]
  ) {}

  async start(): Promise<IdeServices> {
    this.disposed = false
    registerOutputPanel()
    registerBuiltInEditors(useWorkbenchStore)
    const services = createIdeServices(this.bridge, useWorkbenchStore)
    this.services = services
    const { lspRegistry, documentManager } = services
    const documentSyncVersions = new Map<string, number>()

    const emitDocumentChange = (event: {
      uri: Parameters<DocumentManager['get']>[0]
      content: string
      isDirty: boolean
    }) => {
      useWorkbenchStore.getState().onDocumentChange(event)
    }

    this.disposables.add(
      toDisposable(
        registerWorkbenchDocumentCommands({
          store: useWorkbenchStore,
          documentManager,
          lspRegistry,
          emitDocumentChange,
        })
      )
    )

    this.disposables.add(
      toDisposable(
        useWorkbenchStore.getState().subscribeDocumentChange((event) => {
          const doc = documentManager.get(event.uri)
          if (!doc) return
          const lastVersion = documentSyncVersions.get(event.uri.path)
          if (lastVersion === doc.version) return
          documentSyncVersions.set(event.uri.path, doc.version)
          void lspRegistry.didChange(doc)
        }).dispose
      )
    )

    // Rebuild unpacked (dev) folders from disk before activating so source edits stick.
    const unpackedRefresh = await refreshUnpackedExtensionsFromDisk(this.bridge)
    for (const failure of unpackedRefresh.errors) {
      console.warn(`[extensions] unpacked prepare failed for ${failure.id}:`, failure.error)
      useWorkbenchStore.getState().setToast({
        type: 'error',
        message: t('extensions.unpackedPrepareFailed', {
          name: failure.id,
          error: failure.error,
        }),
      })
    }

    const hostEnvironment = getIdeHostEnvironment()
    const userPackages = loadUserExtensions()
    const enabledUserPackages = userPackages.filter(
      (pkg) => isExtensionEnabled(pkg.id) && extensionSupportsHostEnvironment(pkg, hostEnvironment)
    )

    const allCodeExtensions = this.extensions
    const enabledCodeExtensions = allCodeExtensions.filter(
      (ext) =>
        (REQUIRED_EXTENSION_IDS.has(ext.manifest.id) || isExtensionEnabled(ext.manifest.id)) &&
        extensionSupportsHostEnvironment(ext.manifest, hostEnvironment)
    )

    setManifestMessages(BUILTIN_EXTENSION_MANIFEST.id, BUILTIN_EXTENSION_MANIFEST.messages)
    for (const ext of allCodeExtensions) {
      setManifestMessages(ext.manifest.id, ext.manifest.messages)
    }
    for (const pkg of userPackages) {
      setManifestMessages(pkg.id, pkg.messages)
    }

    for (const ext of enabledCodeExtensions) {
      configurationStore.registerManifest(ext.manifest)
      fileIconRegistry.registerManifest(ext.manifest)
    }
    for (const pkg of enabledUserPackages) {
      configurationStore.registerManifest(pkg)
      fileIconRegistry.registerManifest(pkg)
    }

    for (const ext of enabledCodeExtensions) {
      if (this.disposed) return services
      const ctx = createExtensionContext(
        services,
        this.bridge,
        ext.manifest,
        useWorkbenchStore,
        lspRegistry
      )
      try {
        await ext.activate(ctx)
      } catch (error) {
        console.error(`[extensions] failed to activate ${ext.manifest.id}:`, error)
        for (const sub of ctx.subscriptions) {
          try {
            sub.dispose()
          } catch {
            /* ignore */
          }
        }
        useWorkbenchStore.getState().setToast({
          type: 'error',
          message: t('extensions.activateFailed', {
            name: translateExtensionMessage(ext.manifest.id, ext.manifest.displayName),
          }),
        })
        continue
      }
      if (this.disposed) return services
      this.activated.set(ext.manifest.id, ext)
      for (const sub of ctx.subscriptions) {
        this.disposables.add(sub)
      }
      this.disposables.add(toDisposable(() => ext.deactivate?.()))
    }
    if (this.disposed) return services

    for (const pkg of enabledUserPackages) {
      if (this.disposed) return services
      let runtime: ReturnType<typeof loadUserExtensionMain> = null
      try {
        runtime = loadUserExtensionMain(pkg.files, pkg.main)
      } catch (error) {
        console.error(`[extensions] failed to load ${pkg.id}:`, error)
        continue
      }
      if (!runtime) continue

      const loaded: LoadedExtension = {
        manifest: pkg,
        activate: runtime.activate,
        deactivate: runtime.deactivate,
        builtin: false,
      }
      const ctx = createExtensionContext(services, this.bridge, pkg, useWorkbenchStore, lspRegistry)
      try {
        await loaded.activate(ctx)
      } catch (error) {
        console.error(`[extensions] failed to activate ${pkg.id}:`, error)
        for (const sub of ctx.subscriptions) {
          try {
            sub.dispose()
          } catch {
            /* ignore dispose errors from a broken activate */
          }
        }
        useWorkbenchStore.getState().setToast({
          type: 'error',
          message: t('extensions.activateFailed', {
            name: translateExtensionMessage(pkg.id, pkg.displayName),
          }),
        })
        continue
      }
      if (this.disposed) return services
      this.activated.set(pkg.id, loaded)
      for (const sub of ctx.subscriptions) {
        this.disposables.add(sub)
      }
      this.disposables.add(toDisposable(() => loaded.deactivate?.()))
    }
    if (this.disposed) return services

    useWorkbenchStore
      .getState()
      .registerExtensions([
        BUILTIN_EXTENSION_MANIFEST,
        ...enabledCodeExtensions.map((e) => e.manifest),
        ...enabledUserPackages,
      ])

    setExtensionCatalog([
      toCatalogEntry(BUILTIN_EXTENSION_MANIFEST, {
        builtin: true,
        required: true,
        enabled: true,
        hostSupported: extensionSupportsHostEnvironment(
          BUILTIN_EXTENSION_MANIFEST,
          hostEnvironment
        ),
      }),
      ...allCodeExtensions.map((ext) => {
        const hostSupported = extensionSupportsHostEnvironment(ext.manifest, hostEnvironment)
        return toCatalogEntry(ext.manifest, {
          builtin: ext.builtin !== false,
          required: REQUIRED_EXTENSION_IDS.has(ext.manifest.id),
          enabled: hostSupported && isExtensionEnabled(ext.manifest.id),
          hostSupported,
          readme: ext.readme,
        })
      }),
      ...userPackages.map((pkg) => {
        const hostSupported = extensionSupportsHostEnvironment(pkg, hostEnvironment)
        return toCatalogEntry(pkg, {
          builtin: false,
          required: false,
          enabled: hostSupported && isExtensionEnabled(pkg.id),
          hostSupported,
          unpackedPath: getUnpackedFolderPath(pkg.id),
        })
      }),
    ])

    this.disposables.add(toDisposable(startUnpackedExtensionWatcher(this.bridge)))

    const stopPersistence = startProjectSessionPersistence(useWorkbenchStore, documentManager)
    this.disposables.add(toDisposable(stopPersistence))
    return services
  }

  dispose(): void {
    this.disposed = true
    const services = this.services
    if (services && !shouldPreserveLspOnUnload()) {
      void services.lspRegistry.notifyProjectClosed()
    }
    this.disposables.dispose()
    this.activated.clear()
    this.services = null
  }
}
