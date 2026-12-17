import { Database, UserRound } from 'lucide-react'
import type { ListsSwitcherEntry, ListsSwitcherScopeId } from './lists-switcher-entries'

function ScopeIcon({ scope }: { scope: ListsSwitcherScopeId }) {
  if (scope === 'profile')
    return <UserRound className="text-muted-foreground size-2.5 shrink-0" aria-hidden />
  if (scope === 'base')
    return <Database className="text-muted-foreground size-2.5 shrink-0" aria-hidden />
  return (
    <span
      className="border-muted-foreground/50 size-2.5 shrink-0 rounded-full border border-dashed"
      aria-hidden
    />
  )
}

function ScopeBadge({ scope, label }: { scope: ListsSwitcherScopeId; label: string }) {
  return (
    <span className="border-border/70 bg-muted/60 text-muted-foreground inline-flex shrink-0 items-center gap-1 rounded-sm border px-1 py-px font-sans text-[9px] leading-none">
      <ScopeIcon scope={scope} />
      {label}
    </span>
  )
}

export function ListsSwitcherEntryList({
  entries,
  scopeLabel,
  typeDataclassLabel,
  typeHardcodedLabel,
  compact = false,
}: {
  entries: ListsSwitcherEntry[]
  scopeLabel: Record<ListsSwitcherScopeId, string>
  typeDataclassLabel: string
  typeHardcodedLabel: string
  compact?: boolean
}) {
  return (
    <ul
      className={
        compact
          ? 'max-h-52 overflow-y-auto overscroll-contain py-1'
          : 'max-h-64 overflow-y-auto overscroll-contain py-1'
      }
    >
      {entries.map((entry) => (
        <li
          key={entry.name}
          className={
            compact
              ? 'hover:bg-muted/40 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-2.5 py-1 transition-colors duration-150'
              : 'hover:bg-muted/40 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-2.5 py-1.5 transition-colors duration-150'
          }
        >
          <span className="min-w-0">
            <span className="text-foreground block truncate font-mono text-[11px]">
              {entry.name}
            </span>
            {entry.valueHint ? (
              <span className="text-muted-foreground block truncate font-mono text-[9px]">
                {entry.valueHint}
              </span>
            ) : null}
          </span>
          <span className="border-border/60 bg-muted/40 text-muted-foreground shrink-0 rounded-sm border px-1 py-px font-mono text-[9px]">
            {entry.type === 'dataclass' ? typeDataclassLabel : typeHardcodedLabel}
          </span>
          <ScopeBadge scope={entry.scope} label={scopeLabel[entry.scope]} />
        </li>
      ))}
    </ul>
  )
}
