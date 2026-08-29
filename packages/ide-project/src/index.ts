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
} from './media-preview'
export {
  DEFAULT_EXCLUDE_GLOBS,
  isPathExcluded,
  matchGlob,
  normalizeExcludeGlobs,
} from './path-exclusion'
export { DocumentManager, ProjectManager, pathToUri } from './project-manager'
export { parseSettingsXml, type SettingsDocument, serializeSettingsXml } from './settings-xml'
