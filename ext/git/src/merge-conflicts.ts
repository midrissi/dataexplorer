export type ConflictChoice = 'current' | 'incoming' | 'both'

export interface MergeConflictRegion {
  /** Inclusive 0-based line of `<<<<<<<`. */
  startLine: number
  /** Inclusive 0-based line of `>>>>>>>`. */
  endLine: number
  /** Inclusive 0-based line of `=======`. */
  separatorLine: number
  currentLabel: string
  incomingLabel: string
  current: string
  incoming: string
  base?: string
}

export interface ConflictSideRanges {
  current: { startLine: number; endLine: number }
  incoming: { startLine: number; endLine: number }
}

const START = /^<<<<<<<(?: (.+))?$/
const BASE = /^\|{7}(?: (.*))?$/
const SEP = /^=======\s*$/
const END = /^>>>>>>>(?: (.+))?$/

function joinLines(lines: string[]): string {
  return lines.join('\n')
}

function splitReplacement(text: string): string[] {
  if (text === '') return []
  return text.split('\n')
}

export function parseMergeConflicts(text: string): MergeConflictRegion[] {
  const lines = text.split('\n')
  const conflicts: MergeConflictRegion[] = []
  let i = 0
  while (i < lines.length) {
    const start = START.exec(lines[i] ?? '')
    if (!start) {
      i += 1
      continue
    }
    const startLine = i
    const currentLabel = start[1]?.trim() || 'HEAD'
    i += 1
    const currentLines: string[] = []
    const baseLines: string[] = []
    const incomingLines: string[] = []
    let phase: 'current' | 'base' | 'incoming' = 'current'
    let sawBase = false
    let incomingLabel = 'Incoming'
    let endLine = -1
    let separatorLine = -1

    while (i < lines.length) {
      const line = lines[i] ?? ''
      if (phase === 'current' && BASE.test(line)) {
        phase = 'base'
        sawBase = true
        i += 1
        continue
      }
      if ((phase === 'current' || phase === 'base') && SEP.test(line)) {
        separatorLine = i
        phase = 'incoming'
        i += 1
        continue
      }
      const end = END.exec(line)
      if (end && phase === 'incoming') {
        incomingLabel = end[1]?.trim() || 'Incoming'
        endLine = i
        i += 1
        break
      }
      if (phase === 'current') currentLines.push(line)
      else if (phase === 'base') baseLines.push(line)
      else incomingLines.push(line)
      i += 1
    }

    if (endLine < 0 || separatorLine < 0) break
    conflicts.push({
      startLine,
      endLine,
      separatorLine,
      currentLabel,
      incomingLabel,
      current: joinLines(currentLines),
      incoming: joinLines(incomingLines),
      base: sawBase ? joinLines(baseLines) : undefined,
    })
  }
  return conflicts
}

export function conflictReplacement(conflict: MergeConflictRegion, choice: ConflictChoice): string {
  if (choice === 'current') return conflict.current
  if (choice === 'incoming') return conflict.incoming
  if (conflict.current === '') return conflict.incoming
  if (conflict.incoming === '') return conflict.current
  return `${conflict.current}\n${conflict.incoming}`
}

export function replaceConflict(
  text: string,
  conflict: MergeConflictRegion,
  choice: ConflictChoice
): string {
  const lines = text.split('\n')
  const next = [
    ...lines.slice(0, conflict.startLine),
    ...splitReplacement(conflictReplacement(conflict, choice)),
    ...lines.slice(conflict.endLine + 1),
  ]
  return next.join('\n')
}

export function replaceAllConflicts(text: string, choice: Exclude<ConflictChoice, 'both'>): string {
  let current = text
  for (;;) {
    const [first] = parseMergeConflicts(current)
    if (!first) return current
    current = replaceConflict(current, first, choice)
  }
}

export function hasConflictMarkers(text: string): boolean {
  return parseMergeConflicts(text).length > 0
}

export function conflictSideRanges(conflict: MergeConflictRegion): ConflictSideRanges {
  return {
    current: {
      startLine: conflict.startLine,
      endLine: Math.max(conflict.startLine, conflict.separatorLine - 1),
    },
    incoming: {
      startLine: Math.min(conflict.separatorLine + 1, conflict.endLine),
      endLine: conflict.endLine,
    },
  }
}
