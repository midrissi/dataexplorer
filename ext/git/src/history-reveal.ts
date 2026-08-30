export const HISTORY_REVEAL_EVENT = 'ide-git-reveal-commit'

export type HistorySubTab = 'commits' | 'file'

export type HistoryRevealRequest = {
  hash: string
  tab: HistorySubTab
  id: number
}

type RevealStore = {
  latest: HistoryRevealRequest | null
  nextId: number
}

const STORE_KEY = '__ideGitHistoryReveal'

/** Survives duplicate module instances across editor/panel chunks. */
function revealStore(): RevealStore {
  const global = globalThis as typeof globalThis & {
    [STORE_KEY]?: RevealStore
  }
  if (!global[STORE_KEY]) {
    global[STORE_KEY] = { latest: null, nextId: 0 }
  }
  return global[STORE_KEY]
}

/** Open Git History (via listeners) and select/scroll to `hash`. */
export function revealCommitInHistory(
  hash: string,
  tab: HistorySubTab = 'file'
): HistoryRevealRequest | null {
  const trimmed = hash.trim()
  if (!trimmed) return null
  const store = revealStore()
  store.latest = { hash: trimmed, tab, id: ++store.nextId }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(HISTORY_REVEAL_EVENT, { detail: store.latest }))
  }
  return store.latest
}

export function getLatestHistoryReveal(): HistoryRevealRequest | null {
  return revealStore().latest
}

/** Match full or abbreviated SHAs from blame vs history list. */
export function matchCommitHash(
  commits: readonly { hash: string }[],
  target: string
): string | null {
  const needle = target.trim().toLowerCase()
  if (!needle) return null
  const exact = commits.find((c) => c.hash.toLowerCase() === needle)
  if (exact) return exact.hash
  if (needle.length < 7) return null
  const prefix = commits.find(
    (c) => c.hash.toLowerCase().startsWith(needle) || needle.startsWith(c.hash.toLowerCase())
  )
  return prefix?.hash ?? null
}
