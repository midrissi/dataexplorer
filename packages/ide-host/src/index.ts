export { ExtensionHost, type LoadedExtension } from './extension-host'
export { IdeWorkbench } from './workbench/ide-workbench'
export { EditorArea } from './workbench/editor-area'
export { IdeI18nProvider, useIdeTranslation } from './i18n/provider'
export type { IdeHostOptions, NativeBridge } from './services/native-bridge'
export { createExtensionContext } from './services/create-extension-context'
export { createIdeServices, type IdeServices } from './services/create-ide-services'
export { IdeThemeProvider, useIdeTheme, useIdeThemeName } from './providers/theme-provider'
export { IdeNativeBridgeProvider, useNativeBridge } from './providers/native-bridge-context'
export { AppearanceControls } from './workbench/appearance-controls'
export { CommandPalette } from './workbench/command-palette'
export { TabBar } from './workbench/tab-bar'
export { ConfigurationForm } from './workbench/configuration-form'
export { SettingsPanel } from './workbench/settings-panel'
export { configurationStore } from './services/configuration-store'
export {
  getLastRecentProject,
  getRecentProjects,
  removeRecentProject,
  type RecentProjectEntry,
} from './lib/ide-storage'
export { useRecentProjects } from './hooks/use-recent-projects'
export { lspService } from './services/lsp-service'
export { useWorkbenchStore } from './workbench/workbench-store'
