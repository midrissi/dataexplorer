import {
  countDirKinds,
  formatDirListingSummary,
  formatEntryMeta,
  sumKnownFileSizes,
} from './dir-summary'
import { contentTypeFromFileName, isImageFileName } from './file-meta'
import type { TrustedFolderDirEntry } from './types'

export const PREVIEW_FACT_PLACEHOLDER = '\u2014'

export type PreviewFact = {
  id: string
  label: string
  value?: string
  pending?: boolean
}

type Translate = (key: string, params?: Record<string, string | number>) => string

export function formatModifiedAt(ms: number | undefined, locale: string): string | null {
  if (ms == null || !Number.isFinite(ms)) return null
  return new Date(ms).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })
}

export function isUsableImageSize(size: { width: number; height: number } | null): boolean {
  return size != null && size.width >= 1 && size.height >= 1
}

function pushFact(
  facts: PreviewFact[],
  id: string,
  label: string,
  value: string | null | undefined,
  pending: boolean
) {
  if (pending) {
    facts.push({ id, label, pending: true })
    return
  }
  facts.push({ id, label, value: value || PREVIEW_FACT_PLACEHOLDER })
}

export function buildPreviewFacts({
  entry,
  children,
  dimensions,
  t,
  formatBytes,
  locale,
  listingPending,
  statPending,
}: {
  entry: TrustedFolderDirEntry
  children: readonly TrustedFolderDirEntry[] | null
  dimensions: { width: number; height: number } | null
  t: Translate
  formatBytes: (bytes: number) => string
  locale: string
  listingPending?: boolean
  statPending?: boolean
}): PreviewFact[] {
  const facts: PreviewFact[] = []
  const modified = formatModifiedAt(entry.modifiedMs, locale)
  const waitingForListing = listingPending ?? (entry.kind === 'directory' && children === null)
  const waitingForStat = statPending ?? false

  if (entry.kind === 'directory') {
    const listedSummary = children
      ? formatDirListingSummary(countDirKinds(children), t) || t('trustedFolders.emptyFolderBadge')
      : null
    const childCountSummary = formatEntryMeta(entry, t, formatBytes)
    pushFact(
      facts,
      'contents',
      t('trustedFolders.contents'),
      listedSummary ?? childCountSummary,
      waitingForListing && !listedSummary && !childCountSummary
    )
    const totalSize = children ? sumKnownFileSizes(children) : null
    pushFact(
      facts,
      'size',
      t('trustedFolders.size'),
      typeof totalSize === 'number' ? formatBytes(totalSize) : null,
      waitingForListing
    )
    pushFact(
      facts,
      'modified',
      t('trustedFolders.modified'),
      modified,
      waitingForListing && !modified
    )
    return facts
  }

  pushFact(
    facts,
    'size',
    t('trustedFolders.size'),
    typeof entry.size === 'number' ? formatBytes(entry.size) : null,
    waitingForStat && typeof entry.size !== 'number'
  )
  if (isImageFileName(entry.name)) {
    pushFact(
      facts,
      'dimensions',
      t('trustedFolders.dimensions'),
      isUsableImageSize(dimensions) && dimensions
        ? t('trustedFolders.dimensionsValue', {
            width: Math.round(dimensions.width),
            height: Math.round(dimensions.height),
          })
        : null,
      dimensions === null
    )
  }
  const mime = contentTypeFromFileName(entry.name)
  if (mime) {
    facts.push({ id: 'type', label: t('trustedFolders.type'), value: mime })
  }
  pushFact(facts, 'modified', t('trustedFolders.modified'), modified, waitingForStat && !modified)
  return facts
}
