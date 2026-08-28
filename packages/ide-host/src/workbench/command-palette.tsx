import { cn, Dialog, DialogContent, DialogTitle } from '@4d/ui'
import { Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { useWorkbenchStore } from './workbench-store'

export interface PaletteCommand {
  id: string
  title: string
  category: string
  run: () => void | Promise<void>
  when?: () => boolean
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  extraCommands?: PaletteCommand[]
}

export function CommandPalette({ open, onOpenChange, extraCommands = [] }: CommandPaletteProps) {
  const { t } = useIdeTranslation()
  const manifests = useWorkbenchStore((s) => s.manifests)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const [search, setSearch] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const extensionCommands = useMemo<PaletteCommand[]>(() => {
    return manifests.flatMap((manifest) =>
      (manifest.contributes.commands ?? []).map((cmd) => ({
        id: cmd.id,
        title: cmd.title,
        category: cmd.category ?? manifest.displayName,
        run: () => void executeCommand(cmd.id),
      }))
    )
  }, [manifests, executeCommand])

  const allCommands = useMemo(
    () => [...extraCommands, ...extensionCommands].filter((cmd) => cmd.when?.() ?? true),
    [extraCommands, extensionCommands]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return allCommands
    return allCommands.filter(
      (cmd) =>
        cmd.title.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q) ||
        cmd.id.toLowerCase().includes(q)
    )
  }, [allCommands, search])

  const grouped = useMemo(() => {
    const map = new Map<string, PaletteCommand[]>()
    for (const cmd of filtered) {
      const list = map.get(cmd.category) ?? []
      list.push(cmd)
      map.set(cmd.category, list)
    }
    return [...map.entries()]
  }, [filtered])

  const flatFiltered = useMemo(() => grouped.flatMap(([, cmds]) => cmds), [grouped])

  useEffect(() => {
    if (!open) {
      setSearch('')
      setSelectedIndex(0)
      return
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 0)
    return () => clearTimeout(timer)
  }, [open])

  useEffect(() => {
    setSelectedIndex(0)
  }, [])

  useEffect(() => {
    const item = listRef.current?.querySelector(`[data-index="${selectedIndex}"]`)
    item?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex])

  const runCommand = useCallback(
    async (cmd: PaletteCommand) => {
      onOpenChange(false)
      await cmd.run()
    },
    [onOpenChange]
  )

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setSelectedIndex((i) => Math.min(i + 1, flatFiltered.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setSelectedIndex((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter' && flatFiltered[selectedIndex]) {
      event.preventDefault()
      void runCommand(flatFiltered[selectedIndex])
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg" hideCloseButton>
        <DialogTitle className="sr-only">{t('workbench.commandPalette')}</DialogTitle>
        <div className="flex items-center gap-2 border-border border-b px-3 py-2">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('workbench.searchPlaceholder')}
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            aria-label={t('workbench.commandPalette')}
          />
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
            esc
          </kbd>
        </div>
        <div ref={listRef} className="max-h-80 overflow-y-auto p-1">
          {flatFiltered.length === 0 ? (
            <p className="px-3 py-6 text-center text-muted-foreground text-sm">
              {t('status.ready')}
            </p>
          ) : (
            grouped.map(([category, cmds]) => (
              <div key={category} className="mb-1">
                <p className="px-2 py-1 font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
                  {category}
                </p>
                {cmds.map((cmd) => {
                  const index = flatFiltered.indexOf(cmd)
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      data-index={index}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
                        index === selectedIndex
                          ? 'bg-primary text-primary-foreground'
                          : 'hover:bg-muted'
                      )}
                      onMouseEnter={() => setSelectedIndex(index)}
                      onClick={() => void runCommand(cmd)}
                    >
                      <span className="truncate">{cmd.title}</span>
                    </button>
                  )
                })}
              </div>
            ))
          )}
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
        'flex h-7 max-w-md flex-1 items-center gap-2 rounded-md border border-border bg-muted/40 px-3 text-left text-muted-foreground text-xs transition-colors hover:bg-muted/60',
        className
      )}
    >
      <Search className="size-3.5 shrink-0" />
      <span className="truncate">{t('workbench.searchPlaceholder')}</span>
      <kbd className="ml-auto rounded border border-border bg-background px-1.5 py-0.5 text-[10px]">
        ⌘K
      </kbd>
    </button>
  )
}
