export {
  isLikelyBinaryPath,
  looksLikeBinaryContent,
  shouldTreatAsBinary,
} from './binary-content'
export { parseCatalogSummary } from './catalog-summary'
export {
  type CatalogDocument,
  type CatalogField,
  type CatalogTable,
  displayTableName,
  emptyTrash,
  isTrashedTable,
  parseCatalogXml,
  permanentlyDeleteTable,
  restoreTable,
  serializeCatalogXml,
  trashTable,
} from './catalog-xml'
export {
  type FileLanguageAssociation,
  inferLanguageIdWithAssociations,
  parseFileAssociationLines,
} from './language-bindings'
export {
  BUILTIN_LANGUAGE_EXTENSIONS,
  fileExtensionOf,
  inferLanguageId,
} from './language-id'
export {
  fileExtLower,
  isBinaryPreviewPath,
  isImagePreviewPath,
  isPdfPreviewPath,
  isTextPreviewPath,
  mimeTypeForPath,
} from './media-preview'
export {
  DEFAULT_EXCLUDE_GLOBS,
  isPathExcluded,
  matchGlob,
  normalizeExcludeGlobs,
} from './path-exclusion'
export { DocumentManager, ProjectManager, pathToUri } from './project-manager'
export { parseSettingsXml, type SettingsDocument, serializeSettingsXml } from './settings-xml'
export {
  formatByteSize,
  isTooLargeForTextEditor,
  MAX_TEXT_EDITOR_BYTES,
} from './text-editor-limits'
export {
  DATABASE_METHODS,
  type DatabaseMethodSpec,
  databaseMethodLabelKey,
  defaultContentForPath,
  VIRTUAL_EXPLORER_ENTRIES,
  type VirtualExplorerEntry,
  type VirtualFileEntry,
  type VirtualFolderEntry,
} from './virtual-explorer-config'
export { buildVirtualExplorerTree } from './virtual-explorer-tree'
