/** Soft cap for loading a file into the Monaco text editor (bytes on disk). */
export const MAX_TEXT_EDITOR_BYTES = 2 * 1024 * 1024

export function isTooLargeForTextEditor(byteSize: number): boolean {
  return byteSize > MAX_TEXT_EDITOR_BYTES
}

export function formatByteSize(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`
  return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`
}
