import { useCallback, useEffect, useMemo, useState } from 'react'
import type { GitMergePayload } from './git-types'
import {
  conflictIds,
  emptyResolutions,
  layoutMergeResult,
  type MergeResolutions,
  type MergeSegment,
  type MergeSide,
  parseMergeSegments,
  resolutionLabel,
  sequentialNeedleRanges,
  setAllSide,
  setSide,
  toMergeHighlights,
  unresolvedConflictIds,
} from './merge-model'

function focusedConflict(
  segments: readonly MergeSegment[],
  unresolved: readonly string[],
  selectedId: string | null
): Extract<MergeSegment, { kind: 'conflict' }> | null {
  const conflicts = segments.filter((segment) => segment.kind === 'conflict')
  if (conflicts.length === 0) return null
  if (selectedId) {
    const found = conflicts.find((segment) => segment.id === selectedId)
    if (found) return found
  }
  return conflicts.find((segment) => unresolved.includes(segment.id)) ?? conflicts[0] ?? null
}

export function useMergeSession(payload: GitMergePayload | null) {
  const segments = useMemo(
    () => (payload ? parseMergeSegments(payload.worktree, payload.base) : []),
    [payload]
  )
  const ids = useMemo(() => conflictIds(segments), [segments])
  const [resolutions, setResolutions] = useState<MergeResolutions>(() => emptyResolutions(segments))
  const [history, setHistory] = useState<MergeResolutions[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [resultOverride, setResultOverride] = useState<string | null>(null)
  const [focusEpoch, setFocusEpoch] = useState(0)

  useEffect(() => {
    setResolutions(emptyResolutions(segments))
    setHistory([])
    setSelectedId(null)
    setResultOverride(null)
    setFocusEpoch(0)
  }, [segments])

  const layout = useMemo(() => layoutMergeResult(segments, resolutions), [segments, resolutions])
  const result = resultOverride ?? layout.text
  const unresolved = useMemo(
    () => unresolvedConflictIds(segments, resolutions),
    [segments, resolutions]
  )
  const conflict = focusedConflict(segments, unresolved, selectedId)
  const flags = conflict ? resolutions[conflict.id] : undefined
  const selected = conflict?.id ?? null

  const incomingHighlights = useMemo(() => {
    if (!payload) return []
    const needles = segments
      .filter((segment) => segment.kind === 'conflict')
      .map((segment) => segment.incoming)
    return toMergeHighlights(
      ids,
      sequentialNeedleRanges(payload.incoming, needles),
      selected,
      resolutions
    )
  }, [ids, payload, resolutions, segments, selected])

  const currentHighlights = useMemo(() => {
    if (!payload) return []
    const needles = segments
      .filter((segment) => segment.kind === 'conflict')
      .map((segment) => segment.current)
    return toMergeHighlights(
      ids,
      sequentialNeedleRanges(payload.current, needles),
      selected,
      resolutions
    )
  }, [ids, payload, resolutions, segments, selected])

  const resultHighlights = useMemo(
    () =>
      toMergeHighlights(
        layout.conflicts.map((entry) => entry.id),
        layout.conflicts.map((entry) => entry.range),
        selected,
        resolutions
      ),
    [layout.conflicts, resolutions, selected]
  )

  const revealIncoming = incomingHighlights.find((item) => item.active)?.startLine ?? null
  const revealCurrent = currentHighlights.find((item) => item.active)?.startLine ?? null
  const revealResult = resultHighlights.find((item) => item.active)?.startLine ?? null

  const setResult = useCallback((value: string) => {
    setResultOverride(value)
  }, [])

  const commit = useCallback(
    (next: MergeResolutions) => {
      setHistory((current) => [...current, resolutions])
      setResolutions(next)
      setResultOverride(null)
    },
    [resolutions]
  )

  const accept = useCallback(
    (side: MergeSide) => {
      if (!conflict) return
      commit(setSide(resolutions, conflict.id, side, true))
    },
    [commit, conflict, resolutions]
  )

  const ignore = useCallback(
    (side: MergeSide) => {
      if (!conflict) return
      commit(setSide(resolutions, conflict.id, side, false))
    },
    [commit, conflict, resolutions]
  )

  const acceptAll = useCallback(
    (side: MergeSide) => {
      commit(setAllSide(segments, resolutions, side, true))
    },
    [commit, resolutions, segments]
  )

  const undo = useCallback(() => {
    const previous = history.at(-1)
    if (!previous) return
    setHistory((current) => current.slice(0, -1))
    setResolutions(previous)
    setResultOverride(null)
  }, [history])

  const goConflict = useCallback(
    (direction: -1 | 1) => {
      if (ids.length === 0) return
      const currentIndex = Math.max(0, ids.indexOf(conflict?.id ?? ids[0] ?? ''))
      const next = ids[(currentIndex + direction + ids.length) % ids.length]
      if (!next) return
      setSelectedId(next)
      setFocusEpoch((value) => value + 1)
    },
    [conflict?.id, ids]
  )

  return {
    result,
    setResult,
    remaining: unresolved.length,
    conflict,
    flags,
    status: resolutionLabel(flags),
    canUndo: history.length > 0,
    conflictIndex: conflict ? ids.indexOf(conflict.id) + 1 : 0,
    conflictCount: ids.length,
    incomingHighlights,
    currentHighlights,
    resultHighlights,
    revealIncoming,
    revealCurrent,
    revealResult,
    focusEpoch,
    accept,
    ignore,
    acceptAll,
    undo,
    goConflict,
  }
}
