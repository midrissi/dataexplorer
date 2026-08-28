export { ExtensionHost, type LoadedExtension } from './extension-host'
export { IdeWorkbench } from './workbench/ide-workbench'
export { EditorArea } from './workbench/editor-area'
export { IdeI18nProvider, useIdeTranslation } from './i18n/provider'
export type { IdeHostOptions, NativeBridge } from './services/native-bridge'
export { createExtensionContext } from './services/create-extension-context'
export { createIdeServices, type IdeServices } from './services/create-ide-services'
export { createLspDiagnosticsHandler } from './services/lsp-service'
export { createLoggingLspTransport, logLspEvent, logLspRawIncoming, logLspRawOutgoing } from './services/lsp-output-log'
export { type LspRegistry, createLspRegistry } from './services/lsp-registry'
export { IdeThemeProvider, useIdeTheme, useIdeThemeName } from './providers/theme-provider'
export { IdeNativeBridgeProvider, useNativeBridge } from './providers/native-bridge-context'
export { AppearanceControls } from './workbench/appearance-controls'
export { CommandPalette } from './workbench/command-palette'
export { TabBar } from './workbench/tab-bar'
export { ConfigurationForm } from './workbench/configuration-form'
export { ExplorerFileIcon, resolveExplorerIconComponent } from './workbench/explorer-file-icon'
export { fileIconRegistry } from './services/file-icon-registry'
export {
  listEditorsForFile,
  listLanguages,
  resolveEditor,
  inferDefaultLanguageId,
} from './services/editor-registry'
export { matchGlob } from './lib/match-glob'
export { SettingsPanel } from './workbench/settings-panel'
export { configurationStore } from './services/configuration-store'
export {
  getLastRecentProject,
  getRecentProjects,
  removeRecentProject,
  type RecentProjectEntry,
} from './lib/ide-storage'
export { useRecentProjects } from './hooks/use-recent-projects'
export { useWorkbenchStore } from './workbench/workbench-store'
export {
  consumePendingEditorReveal,
  dispatchEditorReveal,
  revealEditorPosition,
  setPendingEditorReveal,
} from './lib/pending-editor-reveal'
export {
  formatLspPayload,
  getLspOutputChannel,
  LSP_OUTPUT_CHANNEL_ID,
  outputChannelService,
  useOutputChannelState,
} from './services/output-channel-service'
export { OutputPanelView, registerOutputPanel } from './workbench/output-panel'
export { OutputVerbositySettings } from './workbench/output-verbosity-settings'
export {
  OUTPUT_VERBOSITY_PROPERTY,
  type OutputVerbosity,
  getOutputVerbosity,
  shouldLogOutput,
} from './services/output-verbosity'
