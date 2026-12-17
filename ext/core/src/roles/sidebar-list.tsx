import { Button, cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import { Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { RolesCreatePopover } from './create-popover'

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
    <aside className="border-border/70 bg-muted/10 flex w-[15.5rem] shrink-0 flex-col overflow-hidden border-r">
      <div className="border-border/60 bg-muted/25 flex items-center gap-2 border-b px-2 py-1.5">
        <Icon className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1 truncate text-xs font-medium">{title}</p>
        {count > 0 ? (
          <span className="border-border/60 bg-background/80 text-muted-foreground inline-flex h-3.5 shrink-0 items-center rounded-full border px-1.5 font-mono text-[10px] leading-none tabular-nums">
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

      <div className="bg-background/40 min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {items.length === 0 ? (
          <p className="text-muted-foreground px-3 py-6 text-center text-[11px] leading-relaxed">
            {emptyLabel}
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={cn(
                'group border-border/50 relative flex h-7 items-center gap-1 border-b px-2 last:border-b-0',
                'hover:bg-muted/35 transition-colors duration-150',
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
                className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-2 py-0 pl-1.5 text-left outline-none focus-visible:ring-1"
                onClick={item.onSelect}
                aria-current={item.selected ? 'true' : undefined}
              >
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate font-mono text-[11px] leading-4',
                    item.selected ? 'text-foreground font-medium' : 'text-foreground/90'
                  )}
                >
                  {item.label}
                </span>
                {item.meta ? (
                  <span className="flex shrink-0 items-center gap-1">{item.meta}</span>
                ) : null}
              </button>
              {item.onDelete ? (
                <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center pr-1 opacity-0 transition-opacity group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100">
                  <div className="bg-muted/95 ring-border/50 flex items-center rounded-sm p-px shadow-sm ring-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive size-5"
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
