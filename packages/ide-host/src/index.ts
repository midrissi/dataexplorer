export {
  isBinaryPreviewPath,
  isImagePreviewPath,
  isLikelyBinaryPath,
  isPdfPreviewPath,
  looksLikeBinaryContent,
  mimeTypeForPath,
  shouldTreatAsBinary,
} from '@4d/ide-project'
export { ExtensionHost, type LoadedExtension } from './extension-host'
export { useDocumentDiagnosticAnnotations } from './hooks/use-document-diagnostic-annotations'
export { useExtensionTranslation, useLocalizedExtension } from './hooks/use-extension-translation'
export {
  fileDecorationColorClass,
  useFileDecoration,
} from './hooks/use-file-decoration'
export { useRecentProjects } from './hooks/use-recent-projects'
export {
  useDocumentHistory,
  useEditorViewStateField,
  useSyncedEditorViewState,
} from './hooks/use-synced-editor-view-state'
export { IdeI18nProvider, useIdeTranslation } from './i18n/provider'
export {
  adaptiveMaxSteps,
  applyContentPatch,
  applyInverseContentPatch,
  type ContentPatch,
  computeContentPatch,
  type DocumentHistoryEntry,
  DocumentHistoryManager,
  type DocumentHistorySnapshot,
  documentHistoryManager,
  EMPTY_HISTORY_SNAPSHOT,
  type PushOptions,
} from './lib/document-history'
export type { EditorDragPayload, EditorDropZone } from './lib/editor-dnd'
export {
  beginEditorDrag,
  endEditorDrag,
  getEditorDragData,
  IDE_EDITOR_DRAG_MIME,
  isEditorDragShiftHeld,
  isIdeEditorDrag,
  peekEditorDrag,
  setEditorDragData,
  visibleEditorDropZone,
} from './lib/editor-dnd'
export {
  getLastRecentProject,
  getRecentProjects,
  type RecentProjectEntry,
  removeRecentProject,
} from './lib/ide-storage'
export { matchGlob } from './lib/match-glob'
export {
  consumePendingEditorReveal,
  dispatchEditorReveal,
  revealEditorPosition,
  setPendingEditorReveal,
} from './lib/pending-editor-reveal'
export {
  clearPreserveLspOnReload,
  markPreserveLspOnReload,
  shouldPreserveLspOnUnload,
} from './lib/preserve-lsp-on-reload'
export { IdeNativeBridgeProvider, useNativeBridge } from './providers/native-bridge-context'
export { IdeThemeProvider, useIdeTheme, useIdeThemeName } from './providers/theme-provider'
export { aiPackFilesFromGlob } from './services/ai-pack-files'
export { aiPackRegistry } from './services/ai-pack-registry'
export { configurationStore } from './services/configuration-store'
export {
  createIdeServices,
  type IdeServices,
  whenConfigurationReady,
} from './services/create-ide-services'
export {
  type DiagnosticRegistry,
  diagnosticRegistry,
  LSP_DIAGNOSTICS_OWNER,
  normalizeDiagnosticPath,
} from './services/diagnostic-registry'
export { reconcileOpenDocumentsWithDisk } from './services/document-disk-reconcile'
export {
  activeEditorHasDocumentHistory,
  clearHistoryIfNoLongerOpen,
  type DocumentRestoreResult,
  editorContributionHasDocumentHistory,
  recordDocumentEdit,
  redoActiveDocument,
  undoActiveDocument,
} from './services/document-history-ops'
export {
  attachEditorNavigationTracking,
  clearEditorNavigationHistory,
  navigateEditorBack,
  navigateEditorForward,
  recordEditorNavigation,
  recordTabNavigation,
  useEditorNavigationState,
} from './services/editor-navigation'
export {
  findEditorContribution,
  inferDefaultLanguageId,
  listEditorsForFile,
  listLanguages,
  resolveEditor,
} from './services/editor-registry'
export {
  collectDependentsToDisable,
  collectDepsToEnable,
  type ExtensionDepNode,
  findDependents,
  isDependencySatisfied,
  type TopoSortResult,
  topoSortExtensions,
} from './services/extension-dependencies'
export {
  buildExtensionEnvironmentIndex,
  type ExtensionEnvironmentNode,
  extensionSupportsEffectiveHostEnvironment,
  extensionSupportsHostEnvironment,
  getIdeHostEnvironment,
  intersectEnvironments,
  resolveEffectiveEnvironments,
  resolveExtensionEnvironments,
} from './services/extension-environment'
export {
  extensionHasMessage,
  registerExtensionMessages,
  resolveContributionLabel,
  resolveExtensionReadme,
  resolveExtensionText,
  setManifestMessages,
  translateExtensionMessage,
  unregisterExtensionMessages,
} from './services/extension-i18n'
export {
  clearPackedExtensionRoot,
  getPackedExtensionRoot,
  resolveExtensionInstallPath,
  setPackedExtensionRoot,
} from './services/extension-install-path'
export {
  clearUnpackedExtension,
  getUnpackedFolderPath,
  installUserExtension,
  isExtensionEnabled,
  loadUnpackedExtensions,
  loadUserExtensions,
  normalizeUserExtensionPackage,
  parsePreparedExtensionJson,
  parseUserExtensionPackageBytes,
  REQUIRED_EXTENSION_IDS,
  setExtensionEnabled,
  setUnpackedExtension,
  type UnpackedExtensionRef,
  type UserExtensionPackage,
  uninstallUserExtension,
} from './services/extension-state-store'
export {
  FILE_DECORATION_COLOR_CLASS,
  fileDecorationRegistry,
} from './services/file-decoration-registry'
export { fileValidationRegistry } from './services/file-validation-registry'
export {
  listContributedKeybindings,
  matchKeybinding,
  type ParsedKeybinding,
  parseKeybindingKey,
} from './services/keybinding-registry'
export {
  createLoggingLspTransport,
  logLspEvent,
  logLspRawIncoming,
  logLspRawOutgoing,
} from './services/lsp-output-log'
export { createLspRegistry, type LspRegistry } from './services/lsp-registry'
export { createLspDiagnosticsHandler } from './services/lsp-service'
export {
  listExplorerContextMenuCommands,
  matchMenuWhen,
  type ResolvedMenuCommand,
} from './services/menu-registry'
export type { IdeHostOptions, NativeBridge, NativeFileDropEvent } from './services/native-bridge'
export { openProjectSettingsJson, openUserSettingsJson } from './services/open-settings-json'
export {
  formatLspPayload,
  getLspOutputChannel,
  LSP_OUTPUT_CHANNEL_ID,
  outputChannelService,
  useOutputChannelState,
} from './services/output-channel-service'
export {
  getOutputVerbosity,
  OUTPUT_VERBOSITY_PROPERTY,
  type OutputVerbosity,
  shouldLogOutput,
} from './services/output-verbosity'
export { scmCommitMessageRegistry } from './services/scm-commit-message-registry'
export {
  refreshUnpackedExtensionsFromDisk,
  startUnpackedExtensionWatcher,
} from './services/unpacked-extension-watcher'
export { AppearanceSettings } from './workbench/appearance-settings'
export { BinaryFileNotice } from './workbench/binary-file-notice'
export { CommandPalette } from './workbench/command-palette'
export { ConfigurationForm } from './workbench/configuration-form'
export { EditorArea } from './workbench/editor-area'
export { ExplorerFileIcon, resolveExplorerIconComponent } from './workbench/explorer-file-icon'
export { ExtensionManagerSettings } from './workbench/extension-manager-settings'
export {
  EXTENSIONS_EDITOR_ID,
  EXTENSIONS_TAB_PATH,
  isExtensionsTabPath,
} from './workbench/extensions-tab'
export { IdeSplashScreen } from './workbench/ide-splash-screen'
export { IdeWorkbench } from './workbench/ide-workbench'
export { OutputPanelView, registerOutputPanel } from './workbench/output-panel'
export { OutputVerbositySettings } from './workbench/output-verbosity-settings'
export {
  PROBLEMS_PANEL_ID,
  ProblemsPanelView,
  useProblemsBadge,
} from './workbench/problems-panel'
export { clampSize, ResizableHandle } from './workbench/resizable-handle'
export { SettingsChrome, SettingsChromeRow } from './workbench/settings-chrome'
export { SettingsPanel } from './workbench/settings-panel'
export {
  isSettingsTabPath,
  SETTINGS_EDITOR_ID,
  SETTINGS_TAB_PATH,
} from './workbench/settings-tab'
export { TabBar } from './workbench/tab-bar'
export {
  flushTerminalSnapshot,
  registerTerminalPanel,
  setTerminalBridge,
  TERMINAL_PANEL_ID,
  TERMINAL_SHELL_SETTING,
  useTerminalStore,
} from './workbench/terminal'
export { TerminalSettings } from './workbench/terminal-settings'
export { TextEditorAddonsHost } from './workbench/text-editor-addons-host'
export { Tool4dSessionsSettings } from './workbench/tool4d-sessions-settings'
export { type TextEditorAddonProps, useWorkbenchStore } from './workbench/workbench-store'
