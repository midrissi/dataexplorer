import { Button, cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import { Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { RolesCreatePopover } from './roles-create-popover'

export type SidebarListItem = {
  id: string
  label: string
  meta?: ReactNode
  accentClassName?: string
  selected: boolean
  onSelect: () => void
  onDelete?: () => void
  deleteLabel?: string
}

type Props = {
  icon: LucideIcon
  title: string
  count: number
  addLabel: string
  createTitle: string
  nameLabel: string
  createLabel: string
  cancelLabel: string
  invalidNameLabel: string
  takenNameLabel: string
  isNameTaken: (name: string) => boolean
  onCreate: (name: string) => boolean
  emptyLabel: string
  items: SidebarListItem[]
}

/**
 * Favourites-style master list: muted panel chrome, count chip, dense rows
 * with accent bar and hover-revealed delete.
 */
export function RolesSidebarList({
  icon: Icon,
  title,
  count,
  addLabel,
  createTitle,
  nameLabel,
  createLabel,
  cancelLabel,
  invalidNameLabel,
  takenNameLabel,
  isNameTaken,
  onCreate,
  emptyLabel,
  items,
}: Props) {
  return (
    <aside className="flex w-[15.5rem] shrink-0 flex-col overflow-hidden border-border/70 border-r bg-muted/10">
      <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
        <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <p className="min-w-0 flex-1 truncate font-medium text-xs">{title}</p>
        {count > 0 ? (
          <span className="inline-flex h-3.5 shrink-0 items-center rounded-full border border-border/60 bg-background/80 px-1.5 font-mono text-[10px] text-muted-foreground tabular-nums leading-none">
            {count}
          </span>
        ) : null}
        <RolesCreatePopover
          addLabel={addLabel}
          title={createTitle}
          nameLabel={nameLabel}
          createLabel={createLabel}
          cancelLabel={cancelLabel}
          invalidNameLabel={invalidNameLabel}
          takenNameLabel={takenNameLabel}
          isNameTaken={isNameTaken}
          onCreate={onCreate}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background/40">
        {items.length === 0 ? (
          <p className="px-3 py-6 text-center text-[11px] text-muted-foreground leading-relaxed">
            {emptyLabel}
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={cn(
                'group relative flex h-7 items-center gap-1 border-border/50 border-b px-2 last:border-b-0',
                'transition-colors duration-150 hover:bg-muted/35',
                item.selected && 'bg-primary/8'
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full transition-opacity',
                  item.accentClassName ?? 'bg-primary',
                  item.selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'
                )}
              />
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 py-0 pl-1.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onClick={item.onSelect}
                aria-current={item.selected ? 'true' : undefined}
              >
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate font-mono text-[11px] leading-4',
                    item.selected ? 'font-medium text-foreground' : 'text-foreground/90'
                  )}
                >
                  {item.label}
                </span>
                {item.meta ? (
                  <span className="flex shrink-0 items-center gap-1">{item.meta}</span>
                ) : null}
              </button>
              {item.onDelete ? (
                <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center pr-1 opacity-0 transition-opacity focus-within:pointer-events-auto focus-within:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100">
                  <div className="flex items-center rounded-sm bg-muted/95 p-px shadow-sm ring-1 ring-border/50">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-5 text-muted-foreground hover:text-destructive"
                      onClick={(event) => {
                        event.stopPropagation()
                        item.onDelete?.()
                      }}
                      aria-label={item.deleteLabel}
                      title={item.deleteLabel}
                    >
                      <Trash2 className="size-3" aria-hidden />
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>
    </aside>
  )
}

export function MetaPill({
  children,
  className,
  title,
}: {
  children: ReactNode
  className?: string
  title?: string
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex h-3.5 shrink-0 items-center rounded border border-border/50 bg-muted/40 px-1 font-medium text-[9px] text-muted-foreground tabular-nums leading-none',
        className
      )}
    >
      {children}
    </span>
  )
}
