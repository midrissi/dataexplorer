export {
  buildExtensionPackEnvelope,
  type DecodeExtensionPackResult,
  decodeExtensionPackage,
  defaultExtensionPackFilename,
  EXTENSION_PACK_EXTENSION,
  EXTENSION_PACK_FORMAT,
  EXTENSION_PACK_FORMAT_LEGACY,
  EXTENSION_PACK_MIME,
  EXTENSION_PACK_VERSION,
  type ExtensionPackEnvelope,
  encodeExtensionPackage,
  isExtensionManifest,
  parseExtensionPackJson,
} from './format'
export { gzipCompress, gzipDecompress, isGzipBytes } from './gzip'
export {
  DEFAULT_PACK_OUT_PATH,
  expandPackOutPath,
  type PackOutPathVars,
  packOutPathVars,
  sanitizePackFilenameToken,
} from './out-path'
// packExtensionDir lives in `@4d/ide-extension-pack/pack-dir` (Bun/CLI only — not for the Vite client).
