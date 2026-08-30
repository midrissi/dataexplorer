import type { TextEditorAddonProps } from '@4d/ide-host'
import { configurationStore } from '@4d/ide-host'
import type { CodeEditorInstance } from '@4d/ui/code-editor'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BlameHoverCard } from './blame-hover-card'
import { BlameHoverOverlay } from './blame-hover-overlay'
import {
  BLAME_HOVER_CARD_HEIGHT_EST,
  BLAME_HOVER_CARD_WIDTH,
  type BlameHoverSide,
  resolveBlameHoverPlacement,
} from './blame-hover-placement'
import { BLAME_INLINE_CLASS, blameDecorations, blameLineAt } from './blame-inline'
import { tryGetGitService } from './git-runtime'
import type { GitBlameLine, GitCommitStats } from './git-types'
import { revealCommitInHistory } from './history-reveal'
import { EXT_ID } from './manifest'
import type { ScmCommitLink } from './scm-remote-url'
import { useGitT } from './use-git-t'

const CONFIG_KEY = `${EXT_ID}.blameEditorDecoration`
const HOVER_CLOSE_MS = 180

type CommitHoverExtras = {
  links: ScmCommitLink[]
  stats: GitCommitStats | null
}

type BlameHoverPlacement = {
  blame: GitBlameLine
  top: number
  left: number
  side: BlameHoverSide
}

type CardSize = { width: number; height: number }

const commitExtrasCache = new Map<string, CommitHoverExtras>()

function readEnabled(): boolean {
  return configurationStore.get<boolean>(CONFIG_KEY) === true
}

function toRepoRelative(absolutePath: string, repoRoot: string | null): string | null {
  if (!repoRoot) return null
  const normalized = absolutePath.replace(/\\/g, '/')
  const root = repoRoot.replace(/\\/g, '/')
  if (normalized === root) return null
  if (!normalized.startsWith(`${root}/`)) return null
  const relative = normalized.slice(root.length + 1)
  if (!relative || relative.startsWith('.git/')) return null
  return relative
}

function isUncommitted(hash: string): boolean {
  return hash.length === 0 || /^0+$/.test(hash)
}

function blameFingerprint(lines: readonly GitBlameLine[]): string {
  if (lines.length === 0) return ''
  const head = lines[0]
  const mid = lines[Math.floor(lines.length / 2)]
  const tail = lines[lines.length - 1]
  return `${lines.length}:${head?.hash}:${head?.line}:${mid?.hash}:${tail?.hash}:${tail?.line}`
}

async function loadCommitExtras(hash: string): Promise<CommitHoverExtras> {
  const cached = commitExtrasCache.get(hash)
  if (cached) return cached
  const service = tryGetGitService()
  if (!service) {
    const empty = { links: [], stats: null }
    commitExtrasCache.set(hash, empty)
    return empty
  }
  try {
    const [links, stats] = await Promise.all([
      service.resolveCommitWebLinks(hash),
      service.commitStats(hash),
    ])
    const extras = { links, stats }
    commitExtrasCache.set(hash, extras)
    return extras
  } catch {
    const empty = { links: [], stats: null }
    commitExtrasCache.set(hash, empty)
    return empty
  }
}

function placementForLine(
  editor: CodeEditorInstance,
  lineNumber: number,
  cardSize: CardSize
): { top: number; left: number; side: BlameHoverSide } | null {
  const model = editor.getModel()
  const endColumn = model?.getLineMaxColumn(lineNumber) ?? 1
  const pos = editor.getScrolledVisiblePosition({
    lineNumber,
    column: endColumn,
  })
  if (!pos) return null
  const layout = editor.getLayoutInfo()
  return resolveBlameHoverPlacement({
    anchorTop: pos.top,
    anchorLeft: pos.left,
    anchorHeight: pos.height,
    viewportWidth: layout.width,
    viewportHeight: layout.height,
    cardWidth: cardSize.width,
    cardHeight: cardSize.height,
  })
}

/** Current-line Git Blame ghost text + design-system hover card. */
export function GitBlameInlineAddon({ document, editor }: TextEditorAddonProps) {
  const t = useGitT()
  const [enabled, setEnabled] = useState(readEnabled)
  const [blameLines, setBlameLines] = useState<GitBlameLine[]>([])
  const [activeLine, setActiveLine] = useState(1)
  const [hover, setHover] = useState<BlameHoverPlacement | null>(null)
  const [hoverExtras, setHoverExtras] = useState<CommitHoverExtras | null>(null)
  const collectionRef = useRef<ReturnType<
    CodeEditorInstance['createDecorationsCollection']
  > | null>(null)
  const fingerprintRef = useRef('')
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const blameLinesRef = useRef(blameLines)
  const activeLineRef = useRef(activeLine)
  const cardSizeRef = useRef<CardSize>({
    width: BLAME_HOVER_CARD_WIDTH,
    height: BLAME_HOVER_CARD_HEIGHT_EST,
  })

  blameLinesRef.current = blameLines
  activeLineRef.current = activeLine

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const scheduleClose = useCallback(() => {
    clearCloseTimer()
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null
      setHover(null)
      setHoverExtras(null)
    }, HOVER_CLOSE_MS)
  }, [clearCloseTimer])

  const openHover = useCallback(
    (blame: GitBlameLine, lineNumber: number) => {
      if (!editor) return
      const place = placementForLine(editor, lineNumber, cardSizeRef.current)
      if (!place) return
      clearCloseTimer()
      setHover({ blame, ...place })
      const cached = commitExtrasCache.get(blame.hash) ?? null
      setHoverExtras(cached)
      if (!commitExtrasCache.has(blame.hash)) {
        void loadCommitExtras(blame.hash).then((extras) => {
          setHoverExtras(extras)
        })
      }
    },
    [editor, clearCloseTimer]
  )

  const onCardSizeChange = useCallback(
    (width: number, height: number) => {
      if (width <= 0 || height <= 0) return
      const prev = cardSizeRef.current
      if (prev.width === width && prev.height === height) return
      cardSizeRef.current = { width, height }
      if (!editor) return
      setHover((current) => {
        if (!current) return current
        const place = placementForLine(editor, activeLineRef.current, {
          width,
          height,
        })
        if (!place) return current
        return { ...current, ...place }
      })
    },
    [editor]
  )

  useEffect(() => {
    return configurationStore.onDidChangeConfiguration((event) => {
      if (event.key === CONFIG_KEY) setEnabled(readEnabled())
    })
  }, [])

  useEffect(() => {
    if (!editor || !enabled) return
    const sync = () => setActiveLine(editor.getPosition()?.lineNumber ?? 1)
    sync()
    const disposable = editor.onDidChangeCursorPosition(sync)
    return () => disposable.dispose()
  }, [editor, enabled])

  const clearDecorations = useCallback(() => {
    collectionRef.current?.clear()
  }, [])

  const loadBlame = useCallback(async () => {
    if (!enabled) {
      fingerprintRef.current = ''
      setBlameLines([])
      return
    }
    if (document.virtual || document.deletedFromDisk || document.tooLargeForText) {
      fingerprintRef.current = ''
      setBlameLines([])
      return
    }
    const service = tryGetGitService()
    if (!service) {
      fingerprintRef.current = ''
      setBlameLines([])
      return
    }
    const relative = toRepoRelative(document.uri.path, service.getStatus().repoRoot)
    if (!relative) {
      fingerprintRef.current = ''
      setBlameLines([])
      return
    }
    try {
      const lines = await service.blame(relative)
      const nextFp = blameFingerprint(lines)
      if (nextFp === fingerprintRef.current) return
      fingerprintRef.current = nextFp
      setBlameLines(lines)
    } catch {
      fingerprintRef.current = ''
      setBlameLines([])
    }
  }, [
    enabled,
    document.uri.path,
    document.virtual,
    document.deletedFromDisk,
    document.tooLargeForText,
  ])

  useEffect(() => {
    void loadBlame()
    const service = tryGetGitService()
    if (!service) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const unsub = service.subscribe(() => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        void loadBlame()
      }, 2500)
    })
    return () => {
      if (timer) clearTimeout(timer)
      unsub()
    }
  }, [loadBlame])

  useEffect(() => {
    if (!editor) {
      collectionRef.current = null
      return
    }
    collectionRef.current ??= editor.createDecorationsCollection()
  }, [editor])

  useEffect(() => {
    if (!editor || !enabled) {
      clearDecorations()
      setHover(null)
      return
    }

    const blame = blameLineAt(blameLines, activeLine)
    if (!blame || isUncommitted(blame.hash)) {
      clearDecorations()
      setHover(null)
      return
    }

    const model = editor.getModel()
    const endColumn = model?.getLineMaxColumn(activeLine) ?? 1
    const collection = collectionRef.current ?? editor.createDecorationsCollection()
    collectionRef.current = collection
    collection.set(
      blameDecorations(blame, activeLine, {
        endColumn,
        t,
      })
    )
  }, [editor, enabled, blameLines, activeLine, t, clearDecorations])

  useEffect(() => {
    if (!editor || !enabled) return
    const dom = editor.getDomNode()
    if (!dom) return

    const onMouseOver = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const span = target.closest(`.${BLAME_INLINE_CLASS}`)
      if (!span) return
      const related = event.relatedTarget
      if (related instanceof Node && span.contains(related)) return

      const line = activeLineRef.current
      const blame = blameLineAt(blameLinesRef.current, line)
      if (!blame || isUncommitted(blame.hash)) return
      openHover(blame, line)
    }

    const onMouseOut = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (!target.closest(`.${BLAME_INLINE_CLASS}`)) return
      const related = event.relatedTarget
      if (related instanceof Element) {
        if (related.closest(`.${BLAME_INLINE_CLASS}`)) return
        if (related.closest('[data-blame-hover-card]')) return
      }
      scheduleClose()
    }

    dom.addEventListener('mouseover', onMouseOver)
    dom.addEventListener('mouseout', onMouseOut)

    const syncPlacement = () => {
      setHover((prev) => {
        if (!prev) return prev
        const place = placementForLine(editor, activeLineRef.current, cardSizeRef.current)
        if (!place) return null
        return { ...prev, ...place }
      })
    }
    const scroll = editor.onDidScrollChange(syncPlacement)
    const layout = editor.onDidLayoutChange(syncPlacement)

    return () => {
      dom.removeEventListener('mouseover', onMouseOver)
      dom.removeEventListener('mouseout', onMouseOut)
      scroll.dispose()
      layout.dispose()
      clearCloseTimer()
    }
  }, [editor, enabled, openHover, scheduleClose, clearCloseTimer])

  if (!hover) return null

  return (
    <BlameHoverOverlay
      top={hover.top}
      left={hover.left}
      side={hover.side}
      onSizeChange={onCardSizeChange}
    >
      <BlameHoverCard
        blame={hover.blame}
        stats={hoverExtras?.stats ?? null}
        links={hoverExtras?.links ?? []}
        side={hover.side}
        onMouseEnter={clearCloseTimer}
        onMouseLeave={scheduleClose}
        onOpenInHistory={() => {
          revealCommitInHistory(hover.blame.hash, 'commits')
          setHover(null)
          setHoverExtras(null)
        }}
      />
    </BlameHoverOverlay>
  )
}
