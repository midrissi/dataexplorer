import type { EditorPaneProps } from '@4d/ide-extension-api'
import { ExtensionManagerSettings } from './extension-manager-settings'

/** Editor tab host for the Extensions manager (replaces the old full-page view). */
export function ExtensionsEditorPane(_props: EditorPaneProps) {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
      <ExtensionManagerSettings />
    </div>
  )
}
