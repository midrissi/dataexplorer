import type { GitCommitEntry } from './git-types'

const MAX_LANES = 8
const LANE_WIDTH = 12

export interface HistoryGraphLayout {
  /** Lane index per commit hash (and parent placeholders). */
  laneByHash: Map<string, number>
  laneCount: number
  laneWidth: number
}

/**
 * Compact lane assignment for a newest-first commit list.
 * Caps lanes so the graph never swallows the message column.
 */
export function layoutCommitGraph(commits: GitCommitEntry[]): HistoryGraphLayout {
  const laneByHash = new Map<string, number>()
  const active: Array<string | null> = []

  const allocLane = (hash: string): number => {
    const existing = laneByHash.get(hash)
    if (existing !== undefined) return existing

    let lane = active.findIndex((occupant) => occupant === null)
    if (lane < 0) {
      if (active.length >= MAX_LANES) {
        lane = active.length - 1
      } else {
        lane = active.length
        active.push(hash)
      }
    } else {
      active[lane] = hash
    }
    laneByHash.set(hash, lane)
    return lane
  }

  for (const commit of commits) {
    const lane = allocLane(commit.hash)
    const firstParent = commit.parents[0]

    active[lane] = firstParent ?? null
    if (firstParent) {
      if (!laneByHash.has(firstParent)) laneByHash.set(firstParent, lane)
    }

    for (let i = 1; i < commit.parents.length; i++) {
      const parent = commit.parents[i]
      if (!parent || laneByHash.has(parent)) continue
      allocLane(parent)
    }
  }

  const used = Math.max(1, ...[...laneByHash.values()].map((n) => n + 1), 1)
  return {
    laneByHash,
    laneCount: Math.min(MAX_LANES, used),
    laneWidth: LANE_WIDTH,
  }
}

export function formatCommitWhen(iso: string, now = Date.now()): string {
  const time = Date.parse(iso)
  if (Number.isNaN(time)) return iso.slice(0, 10)
  const deltaSec = Math.round((now - time) / 1000)
  if (deltaSec < 60) return 'just now'
  const mins = Math.round(deltaSec / 60)
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 48) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 14) return `${days}d ago`
  return new Date(time).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}
