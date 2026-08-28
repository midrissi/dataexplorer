import type { LoadedExtension } from '@4d/ide-host'
import * as ai from '@4d/ide-ext-ai'
import * as explorer from '@4d/ide-ext-explorer'
import * as method from '@4d/ide-ext-method'
import * as settings from '@4d/ide-ext-settings'
import * as structure from '@4d/ide-ext-structure'

export function loadBuiltInExtensions(): LoadedExtension[] {
  return [
    wrap(explorer),
    wrap(method),
    wrap(settings),
    wrap(structure),
    wrap(ai),
  ]
}

function wrap(mod: {
  contributes: LoadedExtension['manifest']
  activate: LoadedExtension['activate']
  deactivate?: () => void
}): LoadedExtension {
  return {
    manifest: mod.contributes,
    activate: mod.activate,
    deactivate: mod.deactivate,
  }
}
