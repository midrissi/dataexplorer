/** IDE desktop release catalog helpers (GitHub Releases). */

export type IdeReleaseRef = {
  /** GitHub release tag, e.g. `v1.5.4-c81b33c` (shared with Data Explorer). */
  tag: string
  /** Version without the `v` / `ide-v` prefix, matching Tauri / ide-latest.json. */
  version: string
  publishedAt: string | null
}

const REPO = 'midrissi/4d-dataexplorer'
/** Rolling tag — same RELEASE_REPO as product, without stealing GitHub "latest". */
export const IDE_UPDATER_TAG = 'ide-latest'
export const IDE_UPDATER_JSON = 'ide-latest.json'
export const IDE_LATEST_JSON_URL = `https://github.com/${REPO}/releases/download/${IDE_UPDATER_TAG}/latest.json`
export const IDE_RELEASES_INDEX_URL = `https://github.com/${REPO}/releases`

type LatestJson = {
  version?: string
}

type GhReleaseAsset = {
  name?: string
}

type GhRelease = {
  tag_name?: string
  published_at?: string | null
  draft?: boolean
  prerelease?: boolean
  assets?: GhReleaseAsset[]
}

/** Normalize a tag or version string to the bare version used in manifests. */
export function normalizeIdeVersion(tagOrVersion: string): string {
  return tagOrVersion
    .trim()
    .replace(/^ide-v/i, '')
    .replace(/^v/i, '')
}

/** Channel tip from the rolling `ide-latest` feed (may match the installed build). */
export async function fetchChannelLatestVersion(): Promise<string | null> {
  try {
    const res = await fetch(IDE_LATEST_JSON_URL, {
      headers: { Accept: 'application/octet-stream' },
    })
    if (!res.ok) return null
    const json = (await res.json()) as LatestJson
    return typeof json.version === 'string' ? normalizeIdeVersion(json.version) : null
  } catch {
    return null
  }
}

/**
 * List published releases that include IDE updater assets (`ide-latest.json`).
 * IDE shares product `v*` releases with Data Explorer desktop / mobile.
 */
export async function listIdeReleases(): Promise<IdeReleaseRef[]> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=40`, {
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (!res.ok) {
    throw new Error(`Failed to load releases (${res.status})`)
  }
  const releases = (await res.json()) as GhRelease[]
  const refs: IdeReleaseRef[] = []

  for (const release of releases) {
    if (release.draft || !release.tag_name?.startsWith('v')) continue
    if (release.tag_name === IDE_UPDATER_TAG) continue
    const hasIdeFeed = release.assets?.some((a) => a.name === IDE_UPDATER_JSON)
    if (!hasIdeFeed) continue
    const version = normalizeIdeVersion(release.tag_name)
    if (!version) continue
    refs.push({
      tag: release.tag_name,
      version,
      publishedAt: release.published_at ?? null,
    })
  }

  return refs.slice().sort((a, b) => {
    const at = a.publishedAt ? Date.parse(a.publishedAt) : 0
    const bt = b.publishedAt ? Date.parse(b.publishedAt) : 0
    if (bt !== at) return bt - at
    return b.version.localeCompare(a.version)
  })
}
