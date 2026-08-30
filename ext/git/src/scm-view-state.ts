import { EXT_ID } from './manifest'

/** Persisted tree collapse state (folder paths closed in the SCM tree). */
const TREE_COLLAPSED_KEY = `${EXT_ID}:scmTreeCollapsed`
/** Persisted list-mode expanded untracked folders. */
const LIST_EXPANDED_KEY = `${EXT_ID}:scmListExpanded`

type PathMap = Record<string, string[]>

function readPathMap(key: string): PathMap {
  try {
    const raw = localStorage.getItem(key)
    if (raw == null) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: PathMap = {}
    for (const [section, paths] of Object.entries(parsed)) {
      if (!Array.isArray(paths)) continue
      out[section] = paths.filter(
        (path): path is string => typeof path === 'string' && path.length > 0
      )
    }
    return out
  } catch {
    return {}
  }
}

function writePathMap(key: string, map: PathMap): void {
  try {
    localStorage.setItem(key, JSON.stringify(map))
  } catch {
    /* private browsing / quota */
  }
}

function loadSectionPaths(storageKey: string, sectionId: string): Set<string> {
  return new Set(readPathMap(storageKey)[sectionId] ?? [])
}

function saveSectionPaths(storageKey: string, sectionId: string, paths: ReadonlySet<string>): void {
  const map = readPathMap(storageKey)
  if (paths.size === 0) delete map[sectionId]
  else map[sectionId] = [...paths].sort()
  writePathMap(storageKey, map)
}

export function loadScmCollapsedDirs(sectionId: string): Set<string> {
  return loadSectionPaths(TREE_COLLAPSED_KEY, sectionId)
}

export function saveScmCollapsedDirs(sectionId: string, dirs: ReadonlySet<string>): void {
  saveSectionPaths(TREE_COLLAPSED_KEY, sectionId, dirs)
}

export function loadScmListExpandedDirs(sectionId: string): Set<string> {
  return loadSectionPaths(LIST_EXPANDED_KEY, sectionId)
}

export function saveScmListExpandedDirs(sectionId: string, dirs: ReadonlySet<string>): void {
  saveSectionPaths(LIST_EXPANDED_KEY, sectionId, dirs)
}
