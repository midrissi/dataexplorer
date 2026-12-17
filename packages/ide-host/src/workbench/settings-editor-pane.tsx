import type { ConfigurationTarget, EditorPaneProps } from '@4d/ide-extension-api'
import { useEffect, useRef } from 'react'
import { isProjectSettingsJsonPath } from '../services/configuration-builtins'
import { SettingsPanel } from './settings-panel'
import type { WorkbenchSettingsViewState } from './settings-view-state'
import { useWorkbenchStore } from './workbench-store'

function resolveScope(
  saved: WorkbenchSettingsViewState | undefined,
  path: string,
  projectRoot: string | null
): ConfigurationTarget {
  if (saved?.scope === 'project') return projectRoot ? 'project' : 'user'
  if (saved?.scope === 'user') return 'user'
  return isProjectSettingsJsonPath(path, projectRoot) ? 'project' : 'user'
}

/** Editor tab host for IDE settings (replaces the old full-page preferences view). */
export function SettingsEditorPane({ document, viewState, onViewStateChange }: EditorPaneProps) {
  const projectRoot = useWorkbenchStore((s) => s.project?.rootPath ?? null)
  const setActiveSettingsSection = useWorkbenchStore((s) => s.setActiveSettingsSection)
  const saved = viewState as WorkbenchSettingsViewState | undefined
  const initialScope = resolveScope(saved, document.uri.path, projectRoot)
  const appliedSectionRef = useRef(false)

  // Restore left-nav section from editor viewState once (session also restores
  // `activeSettingsSection`; this covers remount / Open With races).
  useEffect(() => {
    if (appliedSectionRef.current) return
    appliedSectionRef.current = true
    if (saved?.sectionId) setActiveSettingsSection(saved.sectionId)
  }, [saved?.sectionId, setActiveSettingsSection])

  return (
    <div className="bg-background flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <SettingsPanel
        initialScope={initialScope}
        initialScrollTop={saved?.scrollTop}
        onViewStateChange={onViewStateChange}
      />
    </div>
  )
}

export type { WorkbenchSettingsViewState } from './settings-view-state'
