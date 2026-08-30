import type { TextEditorAddonProps } from '@4d/ide-host'
import { configurationStore, useNativeBridge } from '@4d/ide-host'
import type { CodeEditorInstance } from '@4d/ui/code-editor'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ensureBlameHoverClickHandler } from './blame-hover-actions'
import { blameDecorations, blameLineAt } from './blame-inline'
import { tryGetGitService } from './git-runtime'
import type { GitBlameLine, GitCommitStats } from './git-types'
import { EXT_ID } from './manifest'
import type { ScmCommitLink } from './scm-remote-url'
import { useGitT } from './use-git-t'

const CONFIG_KEY = `${EXT_ID}.blameEditorDecoration`

type CommitHoverExtras = {
  links: ScmCommitLink[]
  stats: GitCommitStats | null
}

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

/** Current-line Git Blame ghost text in the text editor. */
export function GitBlameInlineAddon({ document, editor }: TextEditorAddonProps) {
  const t = useGitT()
  const bridge = useNativeBridge()
  const [enabled, setEnabled] = useState(readEnabled)
  const [blameLines, setBlameLines] = useState<GitBlameLine[]>([])
  const [activeLine, setActiveLine] = useState(1)
  const collectionRef = useRef<ReturnType<
    CodeEditorInstance['createDecorationsCollection']
  > | null>(null)
  const fingerprintRef = useRef('')

  useEffect(() => {
    ensureBlameHoverClickHandler((url) => {
      void (
        bridge?.openExternalUrl(url) ??
        Promise.resolve(window.open(url, '_blank', 'noopener,noreferrer'))
      )
    })
  }, [bridge])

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
      return
    }

    const blame = blameLineAt(blameLines, activeLine)
    if (!blame || isUncommitted(blame.hash)) {
      clearDecorations()
      return
    }

    const model = editor.getModel()
    const endColumn = model?.getLineMaxColumn(activeLine) ?? 1
    const collection = collectionRef.current ?? editor.createDecorationsCollection()
    collectionRef.current = collection

    const apply = (extras: CommitHoverExtras | null) => {
      collection.set(
        blameDecorations(blame, activeLine, {
          endColumn,
          t,
          links: extras?.links,
          stats: extras?.stats ?? null,
          webUrl: extras?.links[0]?.url ?? null,
        })
      )
    }

    apply(commitExtrasCache.get(blame.hash) ?? null)

    let cancelled = false
    if (!commitExtrasCache.has(blame.hash)) {
      void loadCommitExtras(blame.hash).then((extras) => {
        if (cancelled || !editor) return
        apply(extras)
      })
    }

    return () => {
      cancelled = true
    }
  }, [editor, enabled, blameLines, activeLine, t, clearDecorations])

  return null
}
