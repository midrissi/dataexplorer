const MIME_BY_EXT: Record<string, string> = {
  csv: 'text/csv',
  gif: 'image/gif',
  html: 'text/html',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  json: 'application/json',
  md: 'text/markdown',
  pdf: 'application/pdf',
  png: 'image/png',
  svg: 'image/svg+xml',
  txt: 'text/plain',
  webp: 'image/webp',
  xml: 'application/xml',
  zip: 'application/zip',
  avif: 'image/avif',
  bmp: 'image/bmp',
  heic: 'image/heic',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  wav: 'audio/wav',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

export function fileExtension(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? fileName
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}

export function contentTypeFromFileName(fileName: string): string | undefined {
  const ext = fileExtension(fileName)
  return ext ? MIME_BY_EXT[ext] : undefined
}

export function extensionLabel(fileName: string): string {
  const ext = fileExtension(fileName).toUpperCase()
  if (!ext || ext.length > 5) return 'FILE'
  return ext
}

export function fileExtensionTone(fileName: string): string {
  const ext = fileExtension(fileName)
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'avif', 'bmp', 'heic'].includes(ext)) {
    return 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300'
  }
  if (['json', 'xml', 'yml', 'yaml', 'toml'].includes(ext)) {
    return 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
  }
  if (['js', 'ts', 'tsx', 'jsx', 'css', 'html'].includes(ext)) {
    return 'bg-sky-500/15 text-sky-800 dark:text-sky-300'
  }
  if (['pdf', 'doc', 'docx', 'txt', 'md'].includes(ext)) {
    return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
  }
  if (['zip', 'gz', 'tar', 'rar', '7z'].includes(ext)) {
    return 'bg-orange-500/15 text-orange-800 dark:text-orange-300'
  }
  return 'bg-muted text-muted-foreground'
}

export function isImageFileName(fileName: string): boolean {
  return ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'avif', 'bmp', 'heic'].includes(
    fileExtension(fileName)
  )
}

/** Whether `fileName` is allowed by an `<input accept>` list such as `image/*,.pdf`. */
export function fileMatchesAccept(fileName: string, accept: string | undefined): boolean {
  if (!accept?.trim()) return true
  const name = fileName.toLowerCase()
  const ext = fileExtension(fileName)
  const mime = contentTypeFromFileName(fileName)

  for (const raw of accept.split(',')) {
    const token = raw.trim().toLowerCase()
    if (!token) continue
    if (token === '*/*') return true
    if (token.startsWith('.')) {
      if (name.endsWith(token)) return true
      continue
    }
    if (token.endsWith('/*')) {
      const type = token.slice(0, -2)
      if (type === 'image' && isImageFileName(fileName)) return true
      if (mime?.startsWith(`${type}/`)) return true
      continue
    }
    if (token.includes('/')) {
      if (mime === token) return true
      const sub = token.split('/')[1]
      if (sub && ext === sub) return true
      continue
    }
    if (ext === token) return true
  }
  return false
}

export function bytesToFile(name: string, bytes: Uint8Array, mime?: string): File {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const type = mime || contentTypeFromFileName(name) || 'application/octet-stream'
  return new File([copy], name, { type })
}
