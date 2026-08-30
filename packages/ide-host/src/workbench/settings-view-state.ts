import type { ConfigurationTarget } from '@4d/ide-extension-api'

/** Persisted UI for the workbench Settings editor tab (survives reload via session). */
export interface WorkbenchSettingsViewState {
  scope?: ConfigurationTarget
  sectionId?: string | null
  scrollTop?: number
}
