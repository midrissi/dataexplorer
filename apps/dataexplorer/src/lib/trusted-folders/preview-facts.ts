import {
  countDirKinds,
  formatDirListingSummary,
  formatEntryMeta,
  sumKnownFileSizes,
} from './dir-summary'
import { contentTypeFromFileName } from './file-meta'
import type { TrustedFolderDirEntry } from './types'

export type PreviewFact = {
  id: string
  label: string
  value: string
}

type Translate = (key: string, params?: Record<string, string | number>) => string

export function formatModifiedAt(ms: number | undefined, locale: string): string | null {
  if (ms == null || !Number.isFinite(ms)) return null
  return new Date(ms).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })
}

export function isUsableImageSize(size: { width: number; height: number } | null): boolean {
  return size != null && size.width >= 1 && size.height >= 1
}

export function buildPreviewFacts({
  entry,
  children,
  dimensions,
  t,
  formatBytes,
  locale,
}: {
  entry: TrustedFolderDirEntry
  children: readonly TrustedFolderDirEntry[] | null
  dimensions: { width: number; height: number } | null
  t: Translate
  formatBytes: (bytes: number) => string
  locale: string
}): PreviewFact[] {
  const facts: PreviewFact[] = []
  const modified = formatModifiedAt(entry.modifiedMs, locale)

  if (entry.kind === 'directory') {
    if (children) {
      const counts = countDirKinds(children)
      const summary = formatDirListingSummary(counts, t)
      facts.push({
        id: 'contents',
        label: t('trustedFolders.contents'),
        value: summary || t('trustedFolders.emptyFolderBadge'),
      })
      const totalSize = sumKnownFileSizes(children)
      if (typeof totalSize === 'number') {
        facts.push({ id: 'size', label: t('trustedFolders.size'), value: formatBytes(totalSize) })
      }
    } else {
      const items = formatEntryMeta(entry, t, formatBytes)
      if (items) {
        facts.push({ id: 'items', label: t('trustedFolders.items'), value: items })
      }
    }
    if (modified) {
      facts.push({ id: 'modified', label: t('trustedFolders.modified'), value: modified })
    }
    return facts
  }

  if (typeof entry.size === 'number') {
    facts.push({ id: 'size', label: t('trustedFolders.size'), value: formatBytes(entry.size) })
  }
  if (isUsableImageSize(dimensions) && dimensions) {
    facts.push({
      id: 'dimensions',
      label: t('trustedFolders.dimensions'),
      value: t('trustedFolders.dimensionsValue', {
        width: Math.round(dimensions.width),
        height: Math.round(dimensions.height),
      }),
    })
  }
  const mime = contentTypeFromFileName(entry.name)
  if (mime) {
    facts.push({ id: 'type', label: t('trustedFolders.type'), value: mime })
  }
  if (modified) {
    facts.push({ id: 'modified', label: t('trustedFolders.modified'), value: modified })
  }
  return facts
}
