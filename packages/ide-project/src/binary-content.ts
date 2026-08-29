import { fileExtLower, isBinaryPreviewPath } from './media-preview'

/**
 * Heuristic for text buffers that should not be shown in a text editor
 * (NUL bytes, excessive controls, or Unicode replacement chars from bad UTF-8).
 */
export function looksLikeBinaryContent(content: string, sampleSize = 8_000): boolean {
  if (!content) return false
  if (content.includes('\0')) return true

  const sample = content.length > sampleSize ? content.slice(0, sampleSize) : content
  let suspicious = 0
  for (let i = 0; i < sample.length; i++) {
    const code = sample.charCodeAt(i)
    if (code === 0xfffd) {
      suspicious++
      continue
    }
    // Allow common whitespace; flag other C0 controls and DEL.
    if (code === 9 || code === 10 || code === 13) continue
    if (code < 32 || code === 127) suspicious++
  }
  return suspicious / sample.length > 0.1
}

/** Extensions that are almost always binary (beyond media preview types). */
const LIKELY_BINARY_EXTENSIONS = new Set([
  'lockb',
  'wasm',
  'zip',
  'gz',
  'tgz',
  'bz2',
  'xz',
  '7z',
  'rar',
  'exe',
  'dll',
  'so',
  'dylib',
  'o',
  'a',
  'lib',
  'class',
  'jar',
  'war',
  'bin',
  'dat',
  'sqlite',
  'sqlite3',
  'woff',
  'woff2',
  'ttf',
  'otf',
  'eot',
  'mp3',
  'mp4',
  'mov',
  'avi',
  'webm',
  'flac',
  'ogg',
  'psd',
  'ai',
  'sketch',
])

export function isLikelyBinaryPath(path: string): boolean {
  return isBinaryPreviewPath(path) || LIKELY_BINARY_EXTENSIONS.has(fileExtLower(path))
}

/** True when path or buffer content indicates a binary / non-text file. */
export function shouldTreatAsBinary(path: string, content: string): boolean {
  if (isLikelyBinaryPath(path)) return true
  return looksLikeBinaryContent(content)
}
