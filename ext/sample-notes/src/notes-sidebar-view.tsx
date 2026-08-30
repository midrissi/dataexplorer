import type { ProjectTreeNode, ViewPaneProps } from '@4d/ide-extension-api'
import { useNativeBridge } from '@4d/ide-host'
import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  useConfirm,
} from '@4d/ui'
import { FilePlus, Kanban, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type DaylaneT, useDaylaneT } from './use-daylane-t'

type NotesFileEntry = {
  path: string
  name: string
}

function runCommand(id: string, ...args: unknown[]) {
  window.dispatchEvent(new CustomEvent('ide-command', { detail: { id, args } }))
}

function collectNotesFiles(nodes: ProjectTreeNode[], out: NotesFileEntry[]): void {
  for (const node of nodes) {
    if (node.kind === 'file' && node.name.toLowerCase().endsWith('.4dnotes')) {
      out.push({ path: node.path, name: node.name })
    }
    if (node.children?.length) collectNotesFiles(node.children, out)
  }
}

async function fetchTreeFromHost(): Promise<ProjectTreeNode[]> {
  return new Promise((resolve) => {
    const requestId = crypto.randomUUID()
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as { requestId: string; tree: ProjectTreeNode[] }
      if (detail.requestId !== requestId) return
      window.removeEventListener('ide-tree-response', handler)
      resolve(detail.tree)
    }
    window.addEventListener('ide-tree-response', handler)
    window.dispatchEvent(new CustomEvent('ide-tree-request', { detail: { requestId } }))
  })
}

/** Boards are created under Project/Notes, which the virtual explorer used to hide. */
async function listNotesDirBoards(
  listDir: (path: string) => Promise<Array<{ name: string; kind: 'file' | 'directory' }>>,
  projectDir: string
): Promise<NotesFileEntry[]> {
  const notesDir = `${projectDir.replace(/\\/g, '/').replace(/\/+$/, '')}/Notes`
  try {
    const entries = await listDir(notesDir)
    return entries
      .filter((entry) => entry.kind === 'file' && entry.name.toLowerCase().endsWith('.4dnotes'))
      .map((entry) => ({
        path: `${notesDir}/${entry.name}`,
        name: entry.name,
      }))
  } catch {
    return []
  }
}

function mergeBoardEntries(...groups: NotesFileEntry[][]): NotesFileEntry[] {
  const byPath = new Map<string, NotesFileEntry>()
  for (const group of groups) {
    for (const entry of group) {
      byPath.set(entry.path.replace(/\\/g, '/'), entry)
    }
  }
  return [...byPath.values()].sort((a, b) => a.name.localeCompare(b.name))
}

function ensureNotesExtension(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return trimmed
  return trimmed.toLowerCase().endsWith('.4dnotes') ? trimmed : `${trimmed}.4dnotes`
}

function BoardInlineRename({
  initialName,
  onSubmit,
  onCancel,
  t,
}: {
  initialName: string
  onSubmit: (next: string) => void
  onCancel: () => void
  t: DaylaneT
}) {
  const ref = useRef<HTMLInputElement>(null)
  const doneRef = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.focus()
    const dot = initialName.lastIndexOf('.')
    if (dot > 0) el.setSelectionRange(0, dot)
    else el.select()
  }, [initialName])

  const finish = (next: string | null) => {
    if (doneRef.current) return
    doneRef.current = true
    const value = next?.trim() ?? ''
    if (value && value !== initialName) onSubmit(ensureNotesExtension(value))
    else onCancel()
  }

  return (
    <Input
      ref={ref}
      size="inline"
      defaultValue={initialName}
      aria-label={t('sidebar.renameAria')}
      className="min-w-0 flex-1 text-xs leading-4"
      onBlur={() => finish(ref.current?.value ?? null)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          doneRef.current = true
          onCancel()
          return
        }
        if (event.key === 'Enter') {
          event.preventDefault()
          finish(event.currentTarget.value)
        }
      }}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
    />
  )
}

export function NotesSidebarView({ project }: ViewPaneProps) {
  const t = useDaylaneT()
  const bridge = useNativeBridge()
  const [tree, setTree] = useState<ProjectTreeNode[]>([])
  const [diskBoards, setDiskBoards] = useState<NotesFileEntry[]>([])
  const [renamingPath, setRenamingPath] = useState<string | null>(null)
  const { confirm, ConfirmDialog } = useConfirm()

  const refreshBoards = useCallback(async () => {
    const nodes = await fetchTreeFromHost()
    setTree(nodes)
    if (!project?.projectDir || !bridge) {
      setDiskBoards([])
      return
    }
    const fromDisk = await listNotesDirBoards((path) => bridge.listDir(path), project.projectDir)
    setDiskBoards(fromDisk)
  }, [bridge, project?.projectDir])

  useEffect(() => {
    if (!project) {
      setTree([])
      setDiskBoards([])
      return
    }
    window.dispatchEvent(new CustomEvent('ide-explorer-refresh'))
  }, [project])

  useEffect(() => {
    const handler = () => {
      void refreshBoards()
    }
    window.addEventListener('ide-explorer-refresh', handler)
    handler()
    return () => window.removeEventListener('ide-explorer-refresh', handler)
  }, [refreshBoards])

  const files = useMemo(() => {
    if (!project) return [] as NotesFileEntry[]
    const fromTree: NotesFileEntry[] = []
    collectNotesFiles(tree, fromTree)
    return mergeBoardEntries(fromTree, diskBoards)
  }, [diskBoards, project, tree])

  const deleteBoard = async (entry: NotesFileEntry) => {
    const ok = await confirm({
      title: t('sidebar.deleteTitle'),
      description: t('sidebar.deleteDescription', { name: entry.name }),
      confirmText: t('sidebar.deleteConfirm'),
      cancelText: t('sidebar.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
    runCommand('4d.explorer.delete', entry.path, true, 'file')
  }

  return (
    <div className="flex h-full flex-col">
      <ConfirmDialog />
      <div className="flex items-center justify-between gap-2 border-border border-b px-3 py-2">
        <div className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
          {t('sidebar.title')}
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 gap-1 px-2 text-xs"
          disabled={!project}
          onClick={() => runCommand('user.sample-notes.newFile')}
        >
          <FilePlus className="size-3.5" aria-hidden />
          {t('sidebar.new')}
        </Button>
      </div>

      {!project ? (
        <p className="px-3 py-4 text-muted-foreground text-xs">{t('sidebar.openProject')}</p>
      ) : files.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
          <Kanban className="size-8 text-muted-foreground/50" aria-hidden />
          <p className="text-muted-foreground text-xs">{t('sidebar.empty')}</p>
          <Button
            type="button"
            size="sm"
            className="h-7"
            onClick={() => runCommand('user.sample-notes.newFile')}
          >
            {t('sidebar.createBoard')}
          </Button>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-auto p-1.5">
          {files.map((entry) => {
            const isRenaming = renamingPath === entry.path
            return (
              <li key={entry.path} className="group flex items-center gap-0.5">
                {isRenaming ? (
                  <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5">
                    <Kanban
                      className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400"
                      aria-hidden
                    />
                    <BoardInlineRename
                      initialName={entry.name}
                      t={t}
                      onCancel={() => setRenamingPath(null)}
                      onSubmit={(next) => {
                        setRenamingPath(null)
                        runCommand('4d.explorer.rename', entry.path, next, 'file')
                      }}
                    />
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      className={cn(
                        'flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors',
                        'hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                      )}
                      onClick={() => runCommand('user.sample-notes.openFile', entry.path)}
                    >
                      <Kanban
                        className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400"
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">{entry.name}</span>
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          size="iconXs"
                          variant="ghost"
                          className="shrink-0 text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
                          aria-label={t('sidebar.manageAria', { name: entry.name })}
                          onClick={(event) => event.stopPropagation()}
                        >
                          <MoreHorizontal className="size-3.5" aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="min-w-36">
                        <DropdownMenuItem
                          onSelect={() => {
                            setRenamingPath(entry.path)
                          }}
                        >
                          <Pencil className="size-3.5" aria-hidden />
                          {t('sidebar.rename')}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onSelect={() => {
                            void deleteBoard(entry)
                          }}
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                          {t('sidebar.delete')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <div className="border-border border-t px-3 py-2 text-[10px] text-muted-foreground leading-relaxed">
        {t('sidebar.flowHint')}
      </div>
    </div>
  )
}
