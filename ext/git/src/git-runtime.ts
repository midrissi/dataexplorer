import type { ExtensionContext } from '@4d/ide-extension-api'
import { configurationStore } from '@4d/ide-host'
import { GitService } from './git-service'
import { EXT_ID } from './manifest'

let service: GitService | null = null
let lastErrorHandler: ((message: string) => void) | null = null

export function getGitPath(): string {
  const configured = configurationStore.get<string>(`${EXT_ID}.path`)?.trim()
  return configured || 'git'
}

export function getAutofetchMs(): number {
  const seconds = configurationStore.get<number>(`${EXT_ID}.autofetchSeconds`) ?? 0
  return Math.max(0, Number(seconds) || 0) * 1000
}

export function initGitService(ctx: ExtensionContext): GitService {
  service?.dispose()
  service = new GitService(ctx, { getGitPath, getAutofetchMs })
  return service
}

export function getGitService(): GitService {
  if (!service) throw new Error('Git service not initialized')
  return service
}

export function setGitErrorHandler(handler: (message: string) => void) {
  lastErrorHandler = handler
}

export function reportGitError(message: string) {
  lastErrorHandler?.(message)
}
