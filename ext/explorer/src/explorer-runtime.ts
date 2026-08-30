import type { ExtensionContext } from '@4d/ide-extension-api'

const RUNTIME_KEY = '__4d_ide_explorer_runtime__' as const

type ExplorerRuntime = {
  ctx: ExtensionContext | null
}

function runtime(): ExplorerRuntime {
  const g = globalThis as typeof globalThis & { [RUNTIME_KEY]?: ExplorerRuntime }
  if (!g[RUNTIME_KEY]) g[RUNTIME_KEY] = { ctx: null }
  return g[RUNTIME_KEY]
}

export function setExplorerContext(ctx: ExtensionContext | null) {
  runtime().ctx = ctx
}

export function tryGetExplorerContext(): ExtensionContext | null {
  return runtime().ctx
}
