import type { GitCommitEntry } from './git-types'

const MAX_LANES = 8
const LANE_WIDTH = 11

export interface HistoryGraphRow {
  /** Lane of this commit’s node. */
  lane: number
  /** True when a child already reserved this lane (draw line from row top into the node). */
  hasIncoming: boolean
  /**
   * Other active lanes that pass through this row (full-height verticals).
   */
  throughLanes: number[]
  /** Parent lane indices this commit links to (first parent first). */
  parentLanes: number[]
}

export interface HistoryGraphLayout {
  rowsByHash: Map<string, HistoryGraphRow>
  laneByHash: Map<string, number>
  laneCount: number
  laneWidth: number
}

/**
 * Keep parent edges inside the visible commit list. Filtered histories (file log,
 * truncated pages) often omit a commit’s real parent — without remapping, every
 * row looks like a new branch tip and we draw a separate lane per commit.
 */
export function commitsForGraphLayout(commits: GitCommitEntry[]): GitCommitEntry[] {
  const visible = new Set(commits.map((commit) => commit.hash))
  return commits.map((commit, index) => {
    const inView = commit.parents.filter((parent) => visible.has(parent))
    if (inView.length > 0) return { ...commit, parents: inView }
    const older = commits[index + 1]
    if (older && commit.parents.length > 0) {
      return { ...commit, parents: [older.hash] }
    }
    return { ...commit, parents: inView }
  })
}

/**
 * Newest-first lane layout with geometry for a real commit graph
 * (through-lines for active branches + parent links for merges).
 */
export function layoutCommitGraph(commits: GitCommitEntry[]): HistoryGraphLayout {
  const graphCommits = commitsForGraphLayout(commits)
  const active: Array<string | null> = []
  const rowsByHash = new Map<string, HistoryGraphRow>()
  const laneByHash = new Map<string, number>()

  const allocEmptyLane = (): number => {
    const empty = active.findIndex((slot) => slot == null)
    if (empty >= 0) return empty
    if (active.length >= MAX_LANES) return Math.max(0, active.length - 1)
    active.push(null)
    return active.length - 1
  }

  for (const commit of graphCommits) {
    let lane = active.indexOf(commit.hash)
    const hasIncoming = lane >= 0
    if (lane < 0) {
      lane = allocEmptyLane()
      active[lane] = commit.hash
    }

    const throughLanes = active
      .map((slot, index) => (slot != null && index !== lane ? index : -1))
      .filter((index) => index >= 0)

    const parents = commit.parents.filter(Boolean)
    const parentLanes: number[] = []

    active[lane] = null

    for (let parentIndex = 0; parentIndex < parents.length; parentIndex++) {
      const parent = parents[parentIndex]
      if (!parent) continue

      let parentLane = active.indexOf(parent)
      if (parentLane < 0) {
        parentLane = parentIndex === 0 ? lane : allocEmptyLane()
        active[parentLane] = parent
      }
      parentLanes.push(parentLane)
      laneByHash.set(parent, parentLane)
    }

    laneByHash.set(commit.hash, lane)
    rowsByHash.set(commit.hash, {
      lane,
      hasIncoming,
      throughLanes,
      parentLanes,
    })
  }

  let used = 1
  for (const lane of laneByHash.values()) used = Math.max(used, lane + 1)
  for (const row of rowsByHash.values()) {
    used = Math.max(used, row.lane + 1)
    for (const lane of row.throughLanes) used = Math.max(used, lane + 1)
    for (const lane of row.parentLanes) used = Math.max(used, lane + 1)
  }

  return {
    rowsByHash,
    laneByHash,
    laneCount: Math.min(MAX_LANES, used),
    laneWidth: LANE_WIDTH,
  }
}

export function formatCommitWhen(
  iso: string,
  now = Date.now(),
  t?: (key: string, params?: Record<string, string>) => string
): string {
  const label = (key: string, fallback: string, params?: Record<string, string>) => {
    if (!t) return fallback
    const resolved = t(key, params)
    return resolved === key ? fallback : resolved
  }
  const time = Date.parse(iso)
  if (Number.isNaN(time)) return iso.slice(0, 10)
  const deltaSec = Math.round((now - time) / 1000)
  if (deltaSec < 60) return label('time.justNow', 'just now')
  const mins = Math.round(deltaSec / 60)
  if (mins < 60) return label('time.minutesAgo', `${mins}m ago`, { count: String(mins) })
  const hours = Math.round(mins / 60)
  if (hours < 48) return label('time.hoursAgo', `${hours}h ago`, { count: String(hours) })
  const days = Math.round(hours / 24)
  if (days < 14) return label('time.daysAgo', `${days}d ago`, { count: String(days) })
  return new Date(time).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}
