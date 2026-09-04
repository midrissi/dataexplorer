import type { EditorTab } from '../workbench/workbench-store'

function basename(path: string): string {
  const trimmed = path.replace(/\\/g, '/').replace(/\/+$/, '')
  return trimmed.split('/').pop() || trimmed || path
}

function decodeEncodedPath(encoded: string): string {
  return encoded.replace(/__/g, '/')
}

/**
 * Prefer a human title for virtual git editors whose tab label fell back to the
 * artificial URI basename (`working-Project__Sources__….4dm.json`).
 */
export function friendlyEditorTabLabel(tab: Pick<EditorTab, 'uri' | 'label'>): string {
  const label = tab.label.trim()
  const path = tab.uri.path.replace(/\\/g, '/')

  const looksRaw =
    /^(working|staged|conflict|commit)-.+\.json$/i.test(label) || label.includes('__')

  const diff = path.match(/\/\.git\/4d-ide-diffs\/(working|staged|conflict|commit)-(.+)\.json$/i)
  if (diff) {
    if (!looksRaw && label) return label
    const kind = diff[1].toLowerCase()
    const filePath = decodeEncodedPath(diff[2])
    const base = basename(filePath)
    if (kind === 'staged') return `${base} (Staged)`
    if (kind === 'conflict') return `${base} (Conflict)`
    if (kind === 'commit') return base
    return `${base} (Working Tree)`
  }

  const merge = path.match(/\/\.git\/4d-ide-merges\/(.+)\.json$/i)
  if (merge) {
    if (!looksRaw && label) return label
    return `${basename(decodeEncodedPath(merge[1]))} (Merge)`
  }

  return label || basename(path)
}

/** Default tab title when openers omit `label` (uses path only). */
export function defaultEditorTabLabel(path: string): string {
  return friendlyEditorTabLabel({
    uri: { path } as EditorTab['uri'],
    label: basename(path),
  })
}
