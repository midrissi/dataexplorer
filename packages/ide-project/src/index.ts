export {
  isLikelyBinaryPath,
  looksLikeBinaryContent,
  shouldTreatAsBinary,
} from './binary-content'
export { type CatalogSummary, parseCatalogSummary } from './catalog-summary'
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
  excludeGlobsOnlyAdded,
  excludePatternForRelativePath,
  isPathExcluded,
  matchGlob,
  normalizeExcludeGlobs,
} from './path-exclusion'
export { DocumentManager, ProjectManager, pathToUri } from './project-manager'
export { pruneExcludedFromTree } from './prune-excluded-tree'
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
  PACKAGE_PROMOTE_IF_PRESENT,
  VIRTUAL_EXPLORER_ENTRIES,
  type VirtualExplorerEntry,
  type VirtualFileEntry,
  type VirtualFolderEntry,
} from './virtual-explorer-config'
export {
  type BuildVirtualExplorerTreeOptions,
  buildVirtualExplorerTree,
  type ContributedVirtualFolder,
  mergeVirtualExplorerEntries,
  sortExplorerNodes,
} from './virtual-explorer-tree'
