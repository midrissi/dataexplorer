import type { TextEditorAddonProps } from '@4d/ide-host'
import { configurationStore } from '@4d/ide-host'
import { useCallback, useEffect, useRef, useState } from 'react'
import { blameDecoration, blameLineAt } from './blame-inline'
import { tryGetGitService } from './git-runtime'
import type { GitBlameLine } from './git-types'
import { EXT_ID } from './manifest'
import { useGitT } from './use-git-t'

const CONFIG_KEY = `${EXT_ID}.blameEditorDecoration`
const webUrlCache = new Map<string, string | null>()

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

async function commitWebUrl(hash: string): Promise<string | null> {
  if (webUrlCache.has(hash)) return webUrlCache.get(hash) ?? null
  const service = tryGetGitService()
  if (!service) {
    webUrlCache.set(hash, null)
    return null
  }
  try {
    const links = await service.resolveCommitWebLinks(hash)
    const url = links[0]?.url ?? null
    webUrlCache.set(hash, url)
    return url
  } catch {
    webUrlCache.set(hash, null)
    return null
  }
}

/** Current-line Git Blame ghost text in the text editor. */
export function GitBlameInlineAddon({ document, editor }: TextEditorAddonProps) {
  const t = useGitT()
  const [enabled, setEnabled] = useState(readEnabled)
  const [blameLines, setBlameLines] = useState<GitBlameLine[]>([])
  const [activeLine, setActiveLine] = useState(1)
  const decorationIdsRef = useRef<string[]>([])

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
    if (!editor || decorationIdsRef.current.length === 0) return
    decorationIdsRef.current = editor.deltaDecorations(decorationIdsRef.current, [])
  }, [editor])

  const loadBlame = useCallback(async () => {
    if (!enabled) {
      setBlameLines([])
      return
    }
    if (document.virtual || document.deletedFromDisk || document.tooLargeForText) {
      setBlameLines([])
      return
    }
    const service = tryGetGitService()
    if (!service) {
      setBlameLines([])
      return
    }
    const relative = toRepoRelative(document.uri.path, service.getStatus().repoRoot)
    if (!relative) {
      setBlameLines([])
      return
    }
    try {
      setBlameLines(await service.blame(relative))
    } catch {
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
    return service.subscribe(() => {
      void loadBlame()
    })
  }, [loadBlame])

  useEffect(() => {
    if (!enabled) return
    const handle = window.setTimeout(() => {
      void loadBlame()
    }, 900)
    return () => window.clearTimeout(handle)
  }, [enabled, loadBlame])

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
    const apply = (webUrl: string | null) => {
      decorationIdsRef.current = editor.deltaDecorations(decorationIdsRef.current, [
        blameDecoration(blame, activeLine, { webUrl, endColumn, t }),
      ])
    }

    // Show ghost text immediately; enrich hover with commit URL when ready.
    apply(webUrlCache.has(blame.hash) ? (webUrlCache.get(blame.hash) ?? null) : null)

    let cancelled = false
    if (!webUrlCache.has(blame.hash)) {
      void commitWebUrl(blame.hash).then((webUrl) => {
        if (cancelled || !editor) return
        apply(webUrl)
      })
    }

    return () => {
      cancelled = true
    }
  }, [editor, enabled, blameLines, activeLine, t, clearDecorations])

  return null
}
