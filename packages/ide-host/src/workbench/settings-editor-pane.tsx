import type { EditorPaneProps } from '@4d/ide-extension-api'
import { SettingsPanel } from './settings-panel'

/** Editor tab host for IDE settings (replaces the old full-page preferences view). */
export function SettingsEditorPane(_props: EditorPaneProps) {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
      <SettingsPanel />
    </div>
  )
}
