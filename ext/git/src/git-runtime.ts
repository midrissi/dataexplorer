import type { ExtensionContext } from '@4d/ide-extension-api'
import { configurationStore } from '@4d/ide-host'
import { GitService } from './git-service'
import { EXT_ID } from './manifest'

/** Survives Vite HMR of this module so SCM views can recover without re-activate. */
const GIT_RUNTIME_KEY = '__4d_ide_git_runtime__' as const

type GitRuntimeState = {
  service: GitService | null
  ctx: ExtensionContext | null
  errorHandler: ((message: string) => void) | null
}

function runtimeState(): GitRuntimeState {
  const g = globalThis as typeof globalThis & { [GIT_RUNTIME_KEY]?: GitRuntimeState }
  if (!g[GIT_RUNTIME_KEY]) {
    g[GIT_RUNTIME_KEY] = { service: null, ctx: null, errorHandler: null }
  }
  return g[GIT_RUNTIME_KEY]
}

export function getGitPath(): string {
  const configured = configurationStore.get<string>(`${EXT_ID}.path`)?.trim()
  return configured || 'git'
}

export function getAutofetchMs(): number {
  const seconds = configurationStore.get<number>(`${EXT_ID}.autofetchSeconds`) ?? 0
  return Math.max(0, Number(seconds) || 0) * 1000
}

export function initGitService(ctx: ExtensionContext): GitService {
  const state = runtimeState()
  state.service?.dispose()
  state.ctx = ctx
  state.service = new GitService(ctx, { getGitPath, getAutofetchMs })
  return state.service
}

/** Tear down the singleton (extension deactivate / dispose). */
export function disposeGitService(): void {
  const state = runtimeState()
  state.service?.dispose()
  state.service = null
  state.ctx = null
}

/**
 * Returns the live service, recreating it from the last activate context after HMR
 * wiped the module binding. Returns null only before the first successful activate.
 */
export function tryGetGitService(): GitService | null {
  const state = runtimeState()
  if (state.service) return state.service
  if (state.ctx) {
    state.service = new GitService(state.ctx, { getGitPath, getAutofetchMs })
    void state.service.refresh()
    return state.service
  }
  return null
}

export function tryGetGitContext(): ExtensionContext | null {
  return runtimeState().ctx
}

export function getGitService(): GitService {
  const service = tryGetGitService()
  if (!service) throw new Error('Git service not initialized')
  return service
}

export function setGitErrorHandler(handler: (message: string) => void) {
  runtimeState().errorHandler = handler
}

export function reportGitError(message: string) {
  runtimeState().errorHandler?.(message)
}
