import type { PalettePickItem, ProjectTreeNode } from '@4d/ide-extension-api'
import { cn, Dialog, DialogContent, DialogTitle } from '@4d/ui'
import {
  Code2,
  Command,
  FileCode2,
  Files,
  FolderTree,
  Languages,
  LayoutPanelLeft,
  Search,
  Settings,
} from 'lucide-react'
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { dispatchEditorReveal, setPendingEditorReveal } from '../lib/pending-editor-reveal'
import {
  addRecentCommand,
  getRecentCommandIds,
  RECENT_COMMANDS_CHANGED_EVENT,
} from '../lib/recent-commands'
import { listLanguages } from '../services/editor-registry'
import { translateExtensionMessage } from '../services/extension-i18n'
import { resolveConfiguredLanguageId } from '../services/language-bindings'
import { resolveManifestIcon } from './extension-manager-icons'
import { useWorkbenchStore } from './workbench-store'

export interface PaletteCommand {
  id: string
  title: string
  category: string
  run: () => void | Promise<void>
  when?: () => boolean
  shortcut?: string
  icon?: ReactNode
}

/** Built-in modes plus extension `contributes.paletteModes` ids. */
export type PaletteMode = string

/** Shared with the title-bar search trigger so both match in width. */
export const COMMAND_PALETTE_WIDTH_CLASS = 'w-full max-w-[min(560px,calc(100vw-4rem))]'

export const COMMAND_PALETTE_ANCHOR_ATTR = 'data-command-palette-anchor'

interface PaletteItem {
  id: string
  title: string
  subtitle?: string
  category?: string
  icon?: ReactNode
  shortcut?: string
  run: () => void | Promise<void>
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  extraCommands?: PaletteCommand[]
  /** Initial mode when opening (e.g. Cmd+P → files, Cmd+Shift+P → commands). */
  initialMode?: PaletteMode
}

function flattenFiles(nodes: ProjectTreeNode[], out: Array<{ path: string; name: string }> = []) {
  for (const node of nodes) {
    if (node.kind === 'file') out.push({ path: node.path, name: node.name })
    if (node.children?.length) flattenFiles(node.children, out)
  }
  return out
}

function requestProjectTree(): Promise<ProjectTreeNode[]> {
  return new Promise((resolve) => {
    const requestId = `palette-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const onResponse = (event: Event) => {
      const detail = (event as CustomEvent).detail as {
        requestId: string
        tree: ProjectTreeNode[]
      }
      if (detail.requestId !== requestId) return
      window.removeEventListener('ide-tree-response', onResponse)
      resolve(detail.tree ?? [])
    }
    window.addEventListener('ide-tree-response', onResponse)
    window.dispatchEvent(new CustomEvent('ide-tree-request', { detail: { requestId } }))
    window.setTimeout(() => {
      window.removeEventListener('ide-tree-response', onResponse)
      resolve([])
    }, 1500)
  })
}

function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase()
  const t = text.toLowerCase()
  if (!q) return 1
  if (t === q) return 100
  if (t.startsWith(q)) return 80
  if (t.includes(q)) return 60
  let qi = 0
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi++
  }
  return qi === q.length ? 20 : 0
}

function relativePath(fullPath: string, root: string | null): string {
  if (!root) return fullPath
  const normalizedRoot = root.replace(/\\/g, '/')
  const normalized = fullPath.replace(/\\/g, '/')
  if (normalized.startsWith(normalizedRoot)) {
    return normalized.slice(normalizedRoot.length).replace(/^\/+/, '')
  }
  return fullPath
}

function parseFileQuery(raw: string): { query: string; line: number | null } {
  const match = raw.match(/^(.*?):(\d+)\s*$/)
  if (!match) return { query: raw, line: null }
  return { query: match[1]?.trim() ?? '', line: Number(match[2]) }
}

export function CommandPalette({
  open,
  onOpenChange,
  extraCommands = [],
  initialMode = 'home',
}: CommandPaletteProps) {
  const { t, locale } = useIdeTranslation()
  const manifests = useWorkbenchStore((s) => s.manifests)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const tabs = useWorkbenchStore((s) => s.tabs)
  const activeTabUri = useWorkbenchStore((s) => s.activeTabUri)
  const setActiveTab = useWorkbenchStore((s) => s.setActiveTab)
  const project = useWorkbenchStore((s) => s.project)
  const setActiveSidebarView = useWorkbenchStore((s) => s.setActiveSidebarView)
  const paletteModeProviders = useWorkbenchStore((s) => s.paletteModeProviders)

  const [mode, setMode] = useState<PaletteMode>(initialMode)
  const [search, setSearch] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [projectFiles, setProjectFiles] = useState<Array<{ path: string; name: string }>>([])
  const [extensionPicks, setExtensionPicks] = useState<PalettePickItem[]>([])
  const [recentCommandIds, setRecentCommandIds] = useState<string[]>(() => getRecentCommandIds())
  const [anchorRect, setAnchorRect] = useState<{
    top: number
    left: number
    width: number
  } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const refresh = () => setRecentCommandIds(getRecentCommandIds())
    window.addEventListener(RECENT_COMMANDS_CHANGED_EVENT, refresh)
    return () => window.removeEventListener(RECENT_COMMANDS_CHANGED_EVENT, refresh)
  }, [])

  const updateAnchor = useCallback(() => {
    const el = document.querySelector(`[${COMMAND_PALETTE_ANCHOR_ATTR}]`)
    if (!(el instanceof HTMLElement)) {
      setAnchorRect(null)
      return
    }
    const r = el.getBoundingClientRect()
    setAnchorRect({ top: r.top, left: r.left, width: r.width })
  }, [])

  useEffect(() => {
    if (!open) {
      setAnchorRect(null)
      return
    }
    updateAnchor()
    window.addEventListener('resize', updateAnchor)
    return () => window.removeEventListener('resize', updateAnchor)
  }, [open, updateAnchor])

  const extensionCommands = useMemo<PaletteCommand[]>(
    () =>
      manifests.flatMap((manifest) =>
        (manifest.contributes.commands ?? []).map((cmd) => ({
          id: cmd.id,
          title: translateExtensionMessage(manifest.id, cmd.title, undefined, locale),
          category: cmd.category
            ? translateExtensionMessage(manifest.id, cmd.category, undefined, locale)
            : translateExtensionMessage(manifest.id, manifest.displayName, undefined, locale),
          run: () => void executeCommand(cmd.id),
        }))
      ),
    [manifests, executeCommand, locale]
  )

  const allCommands = useMemo(
    () => [...extraCommands, ...extensionCommands].filter((cmd) => cmd.when?.() ?? true),
    [extraCommands, extensionCommands]
  )

  const languages = useMemo(() => listLanguages(manifests), [manifests])

  const sidebarViewEntries = useMemo(
    () =>
      manifests.flatMap((m) =>
        (m.contributes.views?.sidebar ?? []).map((view) => ({
          ...view,
          extensionId: m.id,
          title: translateExtensionMessage(m.id, view.title, undefined, locale),
        }))
      ),
    [manifests, locale]
  )

  const contributedPaletteModes = useMemo(
    () =>
      manifests.flatMap((manifest) =>
        (manifest.contributes.paletteModes ?? []).map((modeContribution) => ({
          extensionId: manifest.id,
          ...modeContribution,
        }))
      ),
    [manifests]
  )

  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  const openFile = useCallback(
    async (path: string, line?: number | null) => {
      close()
      if (line && line > 0) {
        setPendingEditorReveal(path, line, 1)
      }
      await executeCommand('4d.explorer.openFile', path)
      if (line && line > 0) {
        requestAnimationFrame(() => dispatchEditorReveal(path, line, 1))
      }
    },
    [close, executeCommand]
  )

  const goToLineInActive = useCallback(
    (line: number) => {
      if (!activeTabUri || line < 1) return
      close()
      dispatchEditorReveal(activeTabUri, line, 1)
    },
    [activeTabUri, close]
  )

  useEffect(() => {
    if (!open) {
      setSearch('')
      setSelectedIndex(0)
      setMode(initialMode)
      return
    }
    setRecentCommandIds(getRecentCommandIds())
    setMode(initialMode)
    setSearch(initialMode === 'commands' ? '>' : '')
    const timer = setTimeout(() => inputRef.current?.focus(), 0)
    if (initialMode === 'files' || initialMode === 'home') {
      void requestProjectTree().then((tree) => setProjectFiles(flattenFiles(tree)))
    }
    return () => clearTimeout(timer)
  }, [open, initialMode])

  useEffect(() => {
    if (!open) return
    if (mode === 'files' && projectFiles.length === 0) {
      void requestProjectTree().then((tree) => setProjectFiles(flattenFiles(tree)))
    }
  }, [open, mode, projectFiles.length])

  const effectiveMode: PaletteMode = useMemo(() => {
    if (search.startsWith('>')) return 'commands'
    if (mode === 'home' && search.trim() && !search.startsWith('>')) return 'files'
    return mode
  }, [mode, search])

  const activeExtensionMode = useMemo(
    () => contributedPaletteModes.find((entry) => entry.id === effectiveMode) ?? null,
    [contributedPaletteModes, effectiveMode]
  )

  useEffect(() => {
    if (!open || !activeExtensionMode) {
      setExtensionPicks([])
      return
    }
    const provider = paletteModeProviders.get(activeExtensionMode.id)
    if (!provider) {
      setExtensionPicks([])
      return
    }
    let cancelled = false
    void Promise.resolve(provider.provideItems(search.trim())).then((items) => {
      if (!cancelled) setExtensionPicks(items)
    })
    return () => {
      cancelled = true
    }
  }, [open, activeExtensionMode, paletteModeProviders, search])

  const queryText = useMemo(() => {
    if (effectiveMode === 'commands' && search.startsWith('>')) return search.slice(1).trim()
    return search.trim()
  }, [effectiveMode, search])

  const items = useMemo<PaletteItem[]>(() => {
    const root = project?.rootPath ?? project?.projectDir ?? null

    if (effectiveMode === 'home' && !queryText) {
      const quick: Array<PaletteItem & { when?: boolean }> = [
        {
          id: 'quick.files',
          title: t('palette.goToFile'),
          subtitle: t('palette.goToFileHint'),
          icon: <Files className="size-4 shrink-0" />,
          shortcut: '⌘P',
          run: () => {
            setMode('files')
            setSearch('')
          },
        },
        {
          id: 'quick.commands',
          title: t('palette.showCommands'),
          subtitle: t('palette.showCommandsHint'),
          icon: <Command className="size-4 shrink-0" />,
          shortcut: '⇧⌘P',
          run: () => {
            setMode('commands')
            setSearch('>')
          },
        },
        {
          id: 'quick.tabs',
          title: t('palette.switchTab'),
          subtitle: t('palette.switchTabHint'),
          icon: <FileCode2 className="size-4 shrink-0" />,
          run: () => {
            setMode('tabs')
            setSearch('')
          },
          when: tabs.length > 0,
        },
        {
          id: 'quick.language',
          title: t('palette.changeLanguage'),
          subtitle: t('palette.changeLanguageHint'),
          icon: <Languages className="size-4 shrink-0" />,
          run: () => {
            setMode('languages')
            setSearch('')
          },
          when: Boolean(activeTabUri),
        },
        {
          id: 'quick.gotoLine',
          title: t('palette.goToLineAction'),
          subtitle: t('palette.goToLineHint'),
          icon: <Search className="size-4 shrink-0" />,
          run: () => {
            setMode('files')
            setSearch(':')
          },
          when: Boolean(activeTabUri),
        },
        {
          id: 'quick.views',
          title: t('palette.openView'),
          subtitle: t('palette.openViewHint'),
          icon: <LayoutPanelLeft className="size-4 shrink-0" />,
          run: () => {
            setMode('views')
            setSearch('')
          },
        },
        ...contributedPaletteModes.map((modeContribution) => {
          const Icon = resolveManifestIcon(modeContribution.icon)
          return {
            id: `quick.ext:${modeContribution.id}`,
            title: translateExtensionMessage(modeContribution.extensionId, modeContribution.title),
            subtitle: modeContribution.hint
              ? translateExtensionMessage(modeContribution.extensionId, modeContribution.hint)
              : undefined,
            icon: <Icon className="size-4 shrink-0" />,
            run: () => {
              setMode(modeContribution.id)
              setSearch('')
            },
          }
        }),
        {
          id: 'quick.settings',
          title: t('palette.openSettings'),
          icon: <Settings className="size-4 shrink-0" />,
          run: () => {
            close()
            void executeCommand('4d.preferences.open')
          },
        },
      ]

      const recentTabs: PaletteItem[] = tabs.map((tab) => ({
        id: `recent-tab:${tab.uri.path}`,
        title: tab.label,
        subtitle: relativePath(tab.uri.path, root),
        category: t('palette.recent'),
        icon: <FileCode2 className="text-muted-foreground size-4 shrink-0" />,
        run: () => {
          close()
          setActiveTab(tab.uri)
        },
      }))

      return [...quick.filter((item) => item.when !== false), ...recentTabs]
    }

    if (effectiveMode === 'commands') {
      const q = queryText.toLowerCase()
      return allCommands
        .filter(
          (cmd) =>
            !q ||
            cmd.title.toLowerCase().includes(q) ||
            cmd.category.toLowerCase().includes(q) ||
            cmd.id.toLowerCase().includes(q)
        )
        .map((cmd) => ({
          id: cmd.id,
          title: cmd.title,
          subtitle: cmd.category,
          category: cmd.category,
          shortcut: cmd.shortcut,
          icon: cmd.icon ?? <Code2 className="text-muted-foreground size-4 shrink-0" />,
          run: async () => {
            addRecentCommand(cmd.id)
            close()
            await cmd.run()
          },
        }))
    }

    if (effectiveMode === 'files') {
      if (queryText.startsWith(':') && activeTabUri) {
        const lineOnly = Number(queryText.slice(1))
        if (queryText === ':' || !Number.isFinite(lineOnly) || lineOnly < 1) {
          return [
            {
              id: 'goto-line-prompt',
              title: t('palette.goToLineHint'),
              subtitle: tabs.find((tab) => tab.uri.path === activeTabUri)?.label,
              icon: <Search className="size-4 shrink-0" />,
              run: () => undefined,
            },
          ]
        }
        return [
          {
            id: `goto-line:${lineOnly}`,
            title: t('palette.goToLine', { line: String(lineOnly) }),
            subtitle: tabs.find((tab) => tab.uri.path === activeTabUri)?.label,
            icon: <Search className="size-4 shrink-0" />,
            run: () => goToLineInActive(lineOnly),
          },
        ]
      }

      const { query, line } = parseFileQuery(queryText)
      const scored = projectFiles
        .map((file) => {
          const rel = relativePath(file.path, root)
          const score = Math.max(fuzzyScore(query, file.name), fuzzyScore(query, rel))
          return { file, rel, score }
        })
        .filter((entry) => (query ? entry.score > 0 : true))
        .sort((a, b) => b.score - a.score || a.rel.localeCompare(b.rel))
        .slice(0, 80)

      return scored.map(({ file, rel }) => ({
        id: `file:${file.path}`,
        title: file.name,
        subtitle: rel,
        category: t('palette.files'),
        icon: <Files className="text-muted-foreground size-4 shrink-0" />,
        run: () => void openFile(file.path, line),
      }))
    }

    if (effectiveMode === 'tabs') {
      const q = queryText.toLowerCase()
      return tabs
        .filter(
          (tab) =>
            !q || tab.label.toLowerCase().includes(q) || tab.uri.path.toLowerCase().includes(q)
        )
        .map((tab) => ({
          id: `tab:${tab.uri.path}`,
          title: tab.label,
          subtitle: relativePath(tab.uri.path, root),
          category: t('palette.tabs'),
          icon: <FileCode2 className="text-muted-foreground size-4 shrink-0" />,
          run: () => {
            close()
            setActiveTab(tab.uri)
          },
        }))
    }

    if (effectiveMode === 'languages') {
      const q = queryText.toLowerCase()
      const active = tabs.find((tab) => tab.uri.path === activeTabUri)
      const itemsLang: PaletteItem[] = [
        {
          id: 'lang:auto',
          title: t('workbench.autoDetectLanguage'),
          subtitle: active ? resolveConfiguredLanguageId(active.uri.path) : undefined,
          icon: <Languages className="size-4 shrink-0" />,
          run: async () => {
            if (!active) return
            close()
            await executeCommand('workbench.autoDetectLanguage', active.uri)
          },
        },
      ]
      for (const language of languages) {
        if (
          q &&
          !language.label.toLowerCase().includes(q) &&
          !language.id.toLowerCase().includes(q)
        ) {
          continue
        }
        itemsLang.push({
          id: `lang:${language.id}`,
          title: language.label,
          subtitle: language.id,
          category: t('palette.languages'),
          icon: <Languages className="text-muted-foreground size-4 shrink-0" />,
          run: async () => {
            if (!active) return
            close()
            await executeCommand('workbench.setTabLanguage', active.uri, language.id)
          },
        })
      }
      return itemsLang
    }

    if (effectiveMode === 'views') {
      const q = queryText.toLowerCase()
      return sidebarViewEntries
        .filter(
          (view) => !q || view.title.toLowerCase().includes(q) || view.id.toLowerCase().includes(q)
        )
        .map((view) => ({
          id: `view:${view.id}`,
          title: view.title,
          subtitle: view.id,
          category: t('palette.views'),
          icon: <FolderTree className="text-muted-foreground size-4 shrink-0" />,
          run: () => {
            close()
            setActiveSidebarView(view.id)
          },
        }))
    }

    if (activeExtensionMode) {
      const provider = paletteModeProviders.get(activeExtensionMode.id)
      return extensionPicks.map((pick) => {
        const Icon = resolveManifestIcon(pick.icon)
        return {
          id: `ext-pick:${activeExtensionMode.id}:${pick.id}`,
          title: pick.label,
          subtitle: pick.description,
          category: pick.group,
          icon: <Icon className="text-muted-foreground size-4 shrink-0" />,
          run: async () => {
            close()
            await provider?.accept(pick)
          },
        }
      })
    }

    return []
  }, [
    effectiveMode,
    queryText,
    t,
    tabs,
    activeTabUri,
    allCommands,
    projectFiles,
    extensionPicks,
    activeExtensionMode,
    paletteModeProviders,
    contributedPaletteModes,
    project,
    languages,
    sidebarViewEntries,
    close,
    setActiveTab,
    setActiveSidebarView,
    openFile,
    goToLineInActive,
    executeCommand,
  ])

  const grouped = useMemo(() => {
    if (effectiveMode === 'home' && !queryText) {
      const quick = items.filter((item) => item.id.startsWith('quick.'))
      const recent = items.filter((item) => item.id.startsWith('recent-tab:'))
      const groups: Array<[string, PaletteItem[]]> = []
      if (quick.length) groups.push([t('palette.quickActions'), quick])
      if (recent.length) groups.push([t('palette.recent'), recent])
      return groups
    }
    if (effectiveMode === 'commands') {
      const byId = new Map(items.map((item) => [item.id, item]))
      const recentItems = recentCommandIds
        .map((id) => byId.get(id))
        .filter((item): item is PaletteItem => item != null)
      const recentIds = new Set(recentItems.map((item) => item.id))
      const map = new Map<string, PaletteItem[]>()
      for (const item of items) {
        if (recentIds.has(item.id)) continue
        const key = item.category ?? t('commands.workbench')
        const list = map.get(key) ?? []
        list.push(item)
        map.set(key, list)
      }
      const groups: Array<[string, PaletteItem[]]> = []
      if (recentItems.length) groups.push([t('palette.recentCommands'), recentItems])
      groups.push(...map.entries())
      return groups
    }
    if (activeExtensionMode) {
      const map = new Map<string, PaletteItem[]>()
      for (const item of items) {
        const key =
          item.category ??
          translateExtensionMessage(activeExtensionMode.extensionId, activeExtensionMode.title)
        const list = map.get(key) ?? []
        list.push(item)
        map.set(key, list)
      }
      return [...map.entries()]
    }
    const label =
      effectiveMode === 'files'
        ? t('palette.files')
        : effectiveMode === 'tabs'
          ? t('palette.tabs')
          : effectiveMode === 'languages'
            ? t('palette.languages')
            : t('palette.views')
    return items.length ? [[label, items] as [string, PaletteItem[]]] : []
  }, [effectiveMode, queryText, items, t, activeExtensionMode, recentCommandIds])

  const flat = useMemo(() => grouped.flatMap(([, list]) => list), [grouped])

  useEffect(() => {
    setSelectedIndex(0)
  }, [])

  useEffect(() => {
    const item = listRef.current?.querySelector(`[data-index="${selectedIndex}"]`)
    item?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex])

  const runItem = useCallback(async (item: PaletteItem) => {
    await item.run()
  }, [])

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setSelectedIndex((i) => Math.min(i + 1, Math.max(flat.length - 1, 0)))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setSelectedIndex((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter' && flat[selectedIndex]) {
      event.preventDefault()
      void runItem(flat[selectedIndex])
    } else if (event.key === 'Backspace' && search === '' && mode !== 'home') {
      event.preventDefault()
      setMode('home')
    } else if (event.key === 'Escape') {
      event.preventDefault()
      if (mode !== 'home' && initialMode === 'home') {
        setMode('home')
        setSearch('')
      } else {
        close()
      }
    }
  }

  const placeholder =
    effectiveMode === 'commands'
      ? t('palette.placeholderCommands')
      : effectiveMode === 'files'
        ? t('palette.placeholderFiles')
        : effectiveMode === 'tabs'
          ? t('palette.placeholderTabs')
          : effectiveMode === 'languages'
            ? t('palette.placeholderLanguages')
            : effectiveMode === 'views'
              ? t('palette.placeholderViews')
              : activeExtensionMode
                ? translateExtensionMessage(
                    activeExtensionMode.extensionId,
                    activeExtensionMode.placeholder ?? activeExtensionMode.title
                  )
                : t('palette.placeholderHome')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'max-h-[min(70vh,560px)] origin-top gap-0 overflow-hidden p-0 sm:max-w-none',
          anchorRect
            ? 'translate-x-0 translate-y-0'
            : cn(
                'top-[12%] left-[50%] translate-x-[-50%] translate-y-0',
                COMMAND_PALETTE_WIDTH_CLASS
              )
        )}
        style={
          anchorRect
            ? {
                top: anchorRect.top,
                left: anchorRect.left,
                width: anchorRect.width,
                maxWidth: 'none',
                transform: 'none',
              }
            : undefined
        }
        hideCloseButton
      >
        <DialogTitle className="sr-only">{t('workbench.commandPalette')}</DialogTitle>
        <div className="border-border flex items-center gap-2 border-b px-3 py-2.5">
          <Search className="text-muted-foreground size-4 shrink-0" />
          <input
            ref={inputRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            className="placeholder:text-muted-foreground flex-1 bg-transparent text-sm outline-none"
            aria-label={t('workbench.commandPalette')}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <kbd className="border-border bg-muted text-muted-foreground rounded border px-1.5 py-0.5 text-[10px]">
            esc
          </kbd>
        </div>
        <div ref={listRef} className="max-h-[min(56vh,480px)] overflow-y-auto p-1">
          {flat.length === 0 ? (
            <p className="text-muted-foreground px-3 py-8 text-center text-sm">
              {t('palette.empty')}
            </p>
          ) : (
            grouped.map(([category, list]) => (
              <div key={category} className="mb-1">
                <p className="text-muted-foreground px-2 py-1.5 text-[10px] font-medium tracking-wide uppercase">
                  {category}
                </p>
                {list.map((item) => {
                  const index = flat.indexOf(item)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-index={index}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
                        index === selectedIndex
                          ? 'bg-accent text-accent-foreground'
                          : 'hover:bg-muted'
                      )}
                      onMouseEnter={() => setSelectedIndex(index)}
                      onClick={() => void runItem(item)}
                    >
                      {item.icon}
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-medium">{item.title}</span>
                        {item.subtitle ? (
                          <span className="text-muted-foreground ml-2 text-xs">
                            {item.subtitle}
                          </span>
                        ) : null}
                      </span>
                      {item.shortcut ? (
                        <kbd className="border-border bg-muted/60 text-muted-foreground shrink-0 rounded border px-1.5 py-0.5 text-[10px]">
                          {item.shortcut}
                        </kbd>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>
        <div className="border-border text-muted-foreground flex items-center gap-3 border-t px-3 py-1.5 text-[10px]">
          <span>↑↓ {t('palette.nav')}</span>
          <span>↵ {t('palette.select')}</span>
          <span>
            <kbd className="border-border rounded border px-1">&gt;</kbd>{' '}
            {t('palette.commandsHint')}
          </span>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function CommandPaletteTrigger({
  onClick,
  className,
}: {
  onClick: () => void
  className?: string
}) {
  const { t } = useIdeTranslation()
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'border-border/50 bg-muted/40 text-muted-foreground hover:bg-muted/70 hover:text-foreground flex h-6 w-full items-center justify-center gap-1.5 rounded-md border px-2.5 text-[11px] shadow-none transition-colors',
        className
      )}
    >
      <Search className="size-3 shrink-0 opacity-70" />
      <span className="truncate">{t('palette.triggerPlaceholder')}</span>
    </button>
  )
}
