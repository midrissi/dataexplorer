import type { ExtensionManifest } from '@4d/ide-extension-api'
import { DisposableStore, toDisposable } from '@4d/ide-extension-api'
import type { DocumentManager } from '@4d/ide-project'
import { t } from './i18n/messages'
import { shouldPreserveLspOnUnload } from './lib/preserve-lsp-on-reload'
import { aiPackRegistry } from './services/ai-pack-registry'
import { configurationStore } from './services/configuration-store'
import { createExtensionContext } from './services/create-extension-context'
import {
  createIdeServices,
  type IdeServices,
  whenConfigurationReady,
} from './services/create-ide-services'
import { setExtensionCatalog, toCatalogEntry } from './services/extension-catalog'
import { topoSortExtensions } from './services/extension-dependencies'
import {
  buildExtensionEnvironmentIndex,
  extensionSupportsEffectiveHostEnvironment,
  getIdeHostEnvironment,
  resolveEffectiveEnvironments,
} from './services/extension-environment'
import { setManifestMessages, translateExtensionMessage } from './services/extension-i18n'
import { resolveExtensionInstallPath } from './services/extension-install-path'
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
import { loadUserExtensionMain, preloadUserExtensionPeers } from './services/user-extension-runtime'
import { registerWorkbenchDocumentCommands } from './services/workbench-document-commands'
import { startProjectSessionPersistence } from './services/workbench-session-store'
import {
  BUILTIN_EXTENSION_MANIFEST,
  registerBuiltInEditors,
} from './workbench/built-in-contributions'
import { registerOutputPanel } from './workbench/output-panel'
import {
  flushTerminalSnapshot,
  registerTerminalPanel,
  setTerminalBridge,
  useTerminalStore,
} from './workbench/terminal'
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
    setTerminalBridge(this.bridge)
    registerOutputPanel()
    registerTerminalPanel()
    registerBuiltInEditors(useWorkbenchStore)
    const services = createIdeServices(this.bridge, useWorkbenchStore)
    await whenConfigurationReady()
    if (this.disposed) return services
    // Reattach live PTYs after workbench.reload (scrollback + layout from sessionStorage).
    await useTerminalStore.getState().restoreAfterReload()
    if (this.disposed) return services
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
    const environmentIndex = buildExtensionEnvironmentIndex([
      {
        id: BUILTIN_EXTENSION_MANIFEST.id,
        environments: BUILTIN_EXTENSION_MANIFEST.environments,
        extensionDependencies: BUILTIN_EXTENSION_MANIFEST.extensionDependencies,
      },
      ...this.extensions.map((ext) => ({
        id: ext.manifest.id,
        environments: ext.manifest.environments,
        extensionDependencies: ext.manifest.extensionDependencies,
      })),
      ...userPackages.map((pkg) => ({
        id: pkg.id,
        environments: pkg.environments,
        extensionDependencies: pkg.extensionDependencies,
      })),
    ])
    const hostSupportedFor = (id: string) =>
      extensionSupportsEffectiveHostEnvironment(id, environmentIndex, hostEnvironment)
    const environmentsFor = (id: string) => resolveEffectiveEnvironments(id, environmentIndex)

    const enabledUserPackages = userPackages.filter(
      (pkg) => isExtensionEnabled(pkg.id) && hostSupportedFor(pkg.id)
    )

    const allCodeExtensions = this.extensions
    const enabledCodeExtensions = allCodeExtensions.filter(
      (ext) =>
        (REQUIRED_EXTENSION_IDS.has(ext.manifest.id) || isExtensionEnabled(ext.manifest.id)) &&
        hostSupportedFor(ext.manifest.id)
    )

    setManifestMessages(BUILTIN_EXTENSION_MANIFEST.id, BUILTIN_EXTENSION_MANIFEST.messages)
    for (const ext of allCodeExtensions) {
      setManifestMessages(ext.manifest.id, ext.manifest.messages)
    }
    for (const pkg of userPackages) {
      setManifestMessages(pkg.id, pkg.messages)
    }

    aiPackRegistry.clear()
    for (const ext of enabledCodeExtensions) {
      configurationStore.registerManifest(ext.manifest)
      fileIconRegistry.registerManifest(ext.manifest)
    }
    for (const pkg of enabledUserPackages) {
      configurationStore.registerManifest(pkg)
      fileIconRegistry.registerManifest(pkg)
    }

    type Activatable = {
      id: string
      extensionDependencies?: string[]
      hostSupported: boolean
      enabled: boolean
      kind: 'code' | 'user'
      loaded?: LoadedExtension
      userPkg?: (typeof enabledUserPackages)[number]
    }

    const activationNodes: Activatable[] = [
      ...allCodeExtensions.map((ext) => {
        const hostSupported = hostSupportedFor(ext.manifest.id)
        const enabled =
          REQUIRED_EXTENSION_IDS.has(ext.manifest.id) || isExtensionEnabled(ext.manifest.id)
        return {
          id: ext.manifest.id,
          extensionDependencies: ext.manifest.extensionDependencies,
          hostSupported,
          enabled: hostSupported && enabled,
          kind: 'code' as const,
          loaded: ext,
        }
      }),
      ...userPackages.map((pkg) => {
        const hostSupported = hostSupportedFor(pkg.id)
        return {
          id: pkg.id,
          extensionDependencies: pkg.extensionDependencies,
          hostSupported,
          enabled: hostSupported && isExtensionEnabled(pkg.id),
          kind: 'user' as const,
          userPkg: pkg,
        }
      }),
    ]

    const sorted = topoSortExtensions(activationNodes)

    for (const id of sorted.cycleIds) {
      console.error(`[extensions] dependency cycle involving ${id}; skipping activation`)
      useWorkbenchStore.getState().setToast({
        type: 'error',
        message: t('extensions.dependencyCycle', { id }),
      })
    }
    for (const id of sorted.blockedIds) {
      console.warn(`[extensions] blocked by unmet dependency: ${id}`)
      useWorkbenchStore.getState().setToast({
        type: 'error',
        message: t('extensions.dependencyBlocked', { id }),
      })
    }

    const activateLoaded = async (loaded: LoadedExtension) => {
      const extensionPath =
        resolveExtensionInstallPath(loaded.manifest.id, getUnpackedFolderPath) ?? ''
      const ctx = createExtensionContext(
        services,
        this.bridge,
        loaded.manifest,
        useWorkbenchStore,
        lspRegistry,
        extensionPath
      )
      try {
        await loaded.activate(ctx)
      } catch (error) {
        console.error(`[extensions] failed to activate ${loaded.manifest.id}:`, error)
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
            name: translateExtensionMessage(loaded.manifest.id, loaded.manifest.displayName),
          }),
        })
        return
      }
      if (this.disposed) return
      this.activated.set(loaded.manifest.id, loaded)
      for (const sub of ctx.subscriptions) {
        this.disposables.add(sub)
      }
      this.disposables.add(toDisposable(() => loaded.deactivate?.()))
    }

    const hasUserPkgs = sorted.order.some((node) => node.kind !== 'code' && node.userPkg)
    if (hasUserPkgs) {
      try {
        await preloadUserExtensionPeers()
      } catch (error) {
        console.error('[extensions] failed to preload peer modules:', error)
      }
    }

    for (const node of sorted.order) {
      if (this.disposed) return services
      if (node.kind === 'code' && node.loaded) {
        await activateLoaded(node.loaded)
        continue
      }
      const pkg = node.userPkg
      if (!pkg) continue
      let runtime: ReturnType<typeof loadUserExtensionMain> = null
      try {
        runtime = loadUserExtensionMain(pkg.files, pkg.main)
      } catch (error) {
        console.error(`[extensions] failed to load ${pkg.id}:`, error)
        continue
      }
      if (!runtime) continue
      await activateLoaded({
        manifest: pkg,
        activate: runtime.activate,
        deactivate: runtime.deactivate,
        builtin: false,
      })
    }
    if (this.disposed) return services

    const activatedManifests = sorted.order
      .map((node) => {
        if (node.kind === 'code') return node.loaded?.manifest ?? null
        return node.userPkg ?? null
      })
      .filter((m): m is NonNullable<typeof m> => m != null)

    useWorkbenchStore
      .getState()
      .registerExtensions([BUILTIN_EXTENSION_MANIFEST, ...activatedManifests])

    setExtensionCatalog([
      toCatalogEntry(BUILTIN_EXTENSION_MANIFEST, {
        builtin: true,
        required: true,
        enabled: true,
        environments: environmentsFor(BUILTIN_EXTENSION_MANIFEST.id),
        hostSupported: hostSupportedFor(BUILTIN_EXTENSION_MANIFEST.id),
      }),
      ...allCodeExtensions.map((ext) => {
        const hostSupported = hostSupportedFor(ext.manifest.id)
        return toCatalogEntry(ext.manifest, {
          builtin: ext.builtin !== false,
          required: REQUIRED_EXTENSION_IDS.has(ext.manifest.id),
          enabled: hostSupported && isExtensionEnabled(ext.manifest.id),
          environments: environmentsFor(ext.manifest.id),
          hostSupported,
          readme: ext.readme,
        })
      }),
      ...userPackages.map((pkg) => {
        const hostSupported = hostSupportedFor(pkg.id)
        return toCatalogEntry(pkg, {
          builtin: false,
          required: false,
          enabled: hostSupported && isExtensionEnabled(pkg.id),
          environments: environmentsFor(pkg.id),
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
    const preserve = shouldPreserveLspOnUnload()
    if (services && !preserve) {
      void services.lspRegistry.notifyProjectClosed()
    }
    // Never kill PTYs here — React Strict Mode remounts ExtensionHost after reload
    // once the preserve flag is already cleared, and killAll would wipe live shells.
    // Real teardown: beforeunload (tauri-bridge) when not preserving, or closeProject.
    // Only flush when there is in-memory state — empty flush must not erase the
    // sessionStorage snapshot written by reloadIde() before navigation.
    if (useTerminalStore.getState().sessions.size > 0) {
      flushTerminalSnapshot()
    }
    this.disposables.dispose()
    this.activated.clear()
    this.services = null
  }
}
