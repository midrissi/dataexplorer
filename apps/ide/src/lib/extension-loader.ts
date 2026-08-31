import * as fourDLsp from '@4d/ide-4d-lsp'
import * as core from '@4d/ide-core'
import * as explorer from '@4d/ide-explorer'
import * as git from '@4d/ide-git'
import type { LoadedExtension } from '@4d/ide-host'
import * as icons from '@4d/ide-icons'
import * as method from '@4d/ide-method'
import * as preferences from '@4d/ide-preferences'
import * as projectSettings from '@4d/ide-project-settings'
import * as structure from '@4d/ide-structure'

export function loadBuiltInExtensions(): LoadedExtension[] {
  return [
    wrap(icons),
    wrap(explorer),
    wrap(git),
    wrap(fourDLsp),
    wrap(method),
    wrap(core),
    wrap(projectSettings),
    wrap(structure),
    wrap(preferences),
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
    readme: mod.contributes.readme,
    builtin: true,
  }
}
