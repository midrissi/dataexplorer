import type { ExtensionContext } from '@4d/ide-extension-api'
import {
  emptyCatalog,
  loadProjectCatalog,
  type CatalogErrorCode,
  type ProjectCatalog,
} from './project-catalog'

export type CatalogCacheStatus = 'idle' | 'loading' | 'ready' | 'error'

export type CatalogCacheSnapshot = {
  status: CatalogCacheStatus
  catalog: ProjectCatalog
  errorCode: CatalogErrorCode | null
  errorDetail: string | null
  /** Bumps on every successful or failed fetch so React can remount consumers. */
  revision: number
}

type Listener = () => void

/**
 * Shared project catalog cache for 4d.core editors.
 * Fetched once on activate / project open; waits for LSP before requesting.
 */
export class ProjectCatalogCache {
  private ctx: ExtensionContext | null = null
  private snapshot: CatalogCacheSnapshot = {
    status: 'idle',
    catalog: emptyCatalog(),
    errorCode: null,
    errorDetail: null,
    revision: 0,
  }
  private readonly listeners = new Set<Listener>()
  private inFlight: Promise<void> | null = null
  private fetchGeneration = 0

  bind(ctx: ExtensionContext): void {
    this.ctx = ctx
  }

  getSnapshot = (): CatalogCacheSnapshot => this.snapshot

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * Start a load if idle, still loading, or failed waiting for LSP.
   * Safe to call from editor mount — keeps showing loading until LSP is up.
   */
  ensureLoaded(): Promise<void> {
    if (this.snapshot.status === 'ready') return Promise.resolve()
    if (this.snapshot.status === 'loading' && this.inFlight) return this.inFlight
    if (
      this.snapshot.status === 'error' &&
      this.snapshot.errorCode !== 'lsp-unavailable' &&
      this.snapshot.errorCode !== 'no-project'
    ) {
      return Promise.resolve()
    }
    return this.fetch()
  }

  /** Force a fresh catalog fetch (still waits for LSP to become healthy). */
  reload(): Promise<void> {
    return this.fetch()
  }

  /** Clear cache when the project closes — no LSP wait. */
  reset(): void {
    this.fetchGeneration += 1
    this.inFlight = null
    this.setSnapshot({
      status: 'idle',
      catalog: emptyCatalog(),
      errorCode: null,
      errorDetail: null,
      revision: this.snapshot.revision + 1,
    })
  }

  private setSnapshot(next: CatalogCacheSnapshot): void {
    this.snapshot = next
    for (const listener of this.listeners) listener()
  }

  private fetch(): Promise<void> {
    if (!this.ctx) {
      this.setSnapshot({
        status: 'error',
        catalog: emptyCatalog(),
        errorCode: 'no-project',
        errorDetail: null,
        revision: this.snapshot.revision + 1,
      })
      return Promise.resolve()
    }

    const ctx = this.ctx
    const generation = ++this.fetchGeneration
    this.setSnapshot({
      ...this.snapshot,
      status: 'loading',
      errorCode: null,
      errorDetail: null,
    })

    const task = (async () => {
      const result = await loadProjectCatalog(ctx)
      if (generation !== this.fetchGeneration) return
      if (result.ok) {
        this.setSnapshot({
          status: 'ready',
          catalog: result.catalog,
          errorCode: null,
          errorDetail: null,
          revision: this.snapshot.revision + 1,
        })
        return
      }
      this.setSnapshot({
        status: 'error',
        catalog: result.catalog,
        errorCode: result.errorCode,
        errorDetail: result.errorDetail ?? null,
        revision: this.snapshot.revision + 1,
      })
    })().finally(() => {
      if (this.inFlight === task) this.inFlight = null
    })

    this.inFlight = task
    return task
  }
}

export const projectCatalogCache = new ProjectCatalogCache()
