import { parseMergeConflicts } from './merge-conflicts'

export type MergeSide = 'incoming' | 'current'

export interface MergeSideFlags {
  incoming: boolean
  current: boolean
}

export type MergeSegment =
  | { kind: 'text'; text: string }
  | {
      kind: 'conflict'
      id: string
      current: string
      incoming: string
      base: string
      currentLabel: string
      incomingLabel: string
    }

export type MergeResolutions = Record<string, MergeSideFlags>

/** Inclusive 0-based line range. */
export interface LineRange {
  startLine: number
  endLine: number
}

export interface MergeLineHighlight extends LineRange {
  active: boolean
  resolved: boolean
}

export interface MergeResultLayout {
  text: string
  conflicts: Array<{ id: string; range: LineRange }>
}

export function parseMergeSegments(worktree: string, fileBase = ''): MergeSegment[] {
  const conflicts = parseMergeConflicts(worktree)
  if (conflicts.length === 0) {
    return worktree ? [{ kind: 'text', text: worktree }] : []
  }
  const lines = worktree.split('\n')
  const segments: MergeSegment[] = []
  let cursor = 0
  let index = 0
  for (const conflict of conflicts) {
    if (conflict.startLine > cursor) {
      segments.push({ kind: 'text', text: lines.slice(cursor, conflict.startLine).join('\n') })
    }
    segments.push({
      kind: 'conflict',
      id: `c${index}`,
      current: conflict.current,
      incoming: conflict.incoming,
      base: conflict.base ?? (conflicts.length === 1 ? fileBase : ''),
      currentLabel: conflict.currentLabel,
      incomingLabel: conflict.incomingLabel,
    })
    index += 1
    cursor = conflict.endLine + 1
  }
  if (cursor < lines.length) {
    segments.push({ kind: 'text', text: lines.slice(cursor).join('\n') })
  }
  return segments
}

export function emptyResolutions(segments: readonly MergeSegment[]): MergeResolutions {
  const next: MergeResolutions = {}
  for (const segment of segments) {
    if (segment.kind === 'conflict') next[segment.id] = { incoming: false, current: false }
  }
  return next
}

export function conflictIds(segments: readonly MergeSegment[]): string[] {
  return segments.filter((segment) => segment.kind === 'conflict').map((segment) => segment.id)
}

export function unresolvedConflictIds(
  segments: readonly MergeSegment[],
  resolutions: MergeResolutions
): string[] {
  return conflictIds(segments).filter((id) => {
    const flags = resolutions[id]
    return !flags?.incoming && !flags?.current
  })
}

function conflictBody(
  segment: Extract<MergeSegment, { kind: 'conflict' }>,
  flags: MergeSideFlags
): string {
  if (flags.incoming && flags.current) {
    if (segment.incoming === '') return segment.current
    if (segment.current === '') return segment.incoming
    return `${segment.incoming}\n${segment.current}`
  }
  if (flags.incoming) return segment.incoming
  if (flags.current) return segment.current
  return segment.base
}

function appendChunk(text: string, chunk: string): { text: string; range: LineRange } {
  if (chunk === '') {
    const startLine =
      text === '' ? 0 : text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length
    return { text, range: { startLine, endLine: startLine } }
  }
  if (text === '') {
    return {
      text: chunk,
      range: { startLine: 0, endLine: chunk.split('\n').length - 1 },
    }
  }
  const startLine = text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length
  const next = text.endsWith('\n') ? text + chunk : `${text}\n${chunk}`
  return {
    text: next,
    range: { startLine, endLine: startLine + chunk.split('\n').length - 1 },
  }
}

export function layoutMergeResult(
  segments: readonly MergeSegment[],
  resolutions: MergeResolutions
): MergeResultLayout {
  let text = ''
  const conflicts: MergeResultLayout['conflicts'] = []
  for (const segment of segments) {
    const chunk =
      segment.kind === 'text'
        ? segment.text
        : conflictBody(segment, resolutions[segment.id] ?? { incoming: false, current: false })
    const appended = appendChunk(text, chunk)
    text = appended.text
    if (segment.kind === 'conflict') {
      conflicts.push({ id: segment.id, range: appended.range })
    }
  }
  return { text, conflicts }
}

export function buildMergeResult(
  segments: readonly MergeSegment[],
  resolutions: MergeResolutions
): string {
  return layoutMergeResult(segments, resolutions).text
}

export function sequentialNeedleRanges(
  haystack: string,
  needles: readonly string[]
): Array<LineRange | null> {
  let from = 0
  return needles.map((needle) => {
    if (!needle) {
      const startLine = from <= 0 ? 0 : haystack.slice(0, from).split('\n').length - 1
      return { startLine, endLine: startLine }
    }
    const index = haystack.indexOf(needle, from)
    if (index < 0) return null
    const startLine = haystack.slice(0, index).split('\n').length - 1
    from = index + needle.length
    return { startLine, endLine: startLine + needle.split('\n').length - 1 }
  })
}

export function toMergeHighlights(
  ids: readonly string[],
  ranges: readonly (LineRange | null)[],
  selectedId: string | null,
  resolutions: MergeResolutions
): MergeLineHighlight[] {
  const highlights: MergeLineHighlight[] = []
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i]
    const range = ranges[i]
    if (!id || !range) continue
    highlights.push({
      ...range,
      active: id === selectedId,
      resolved: Boolean(resolutions[id]?.incoming || resolutions[id]?.current),
    })
  }
  return highlights
}

export function setSide(
  resolutions: MergeResolutions,
  id: string,
  side: MergeSide,
  value: boolean
): MergeResolutions {
  const current = resolutions[id] ?? { incoming: false, current: false }
  return { ...resolutions, [id]: { ...current, [side]: value } }
}

export function setAllSide(
  segments: readonly MergeSegment[],
  resolutions: MergeResolutions,
  side: MergeSide,
  value: boolean
): MergeResolutions {
  const next = { ...resolutions }
  for (const id of conflictIds(segments)) {
    const current = next[id] ?? { incoming: false, current: false }
    next[id] = { ...current, [side]: value }
  }
  return next
}

export function resolutionLabel(
  flags: MergeSideFlags | undefined
): 'none' | 'incoming' | 'current' | 'both' {
  if (!flags) return 'none'
  if (flags.incoming && flags.current) return 'both'
  if (flags.incoming) return 'incoming'
  if (flags.current) return 'current'
  return 'none'
}
