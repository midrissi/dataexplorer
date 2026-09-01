import { Button, Checkbox, cn } from '@4d/ui'
import { Check, ChevronRight, X } from 'lucide-react'
import type { ParsedChoiceMode } from './chat-choice-parse'

export function ChatChoiceOptionRow({
  index,
  label,
  mode,
  selected,
  optionId,
  onSelect,
}: {
  index: number
  label: string
  mode: ParsedChoiceMode
  selected: boolean
  optionId: string
  onSelect: () => void
}) {
  if (mode === 'confirm') {
    const isNo = /^no$/i.test(label)
    return (
      <Button
        type="button"
        size="sm"
        variant={isNo ? 'outline' : 'default'}
        className="h-8 min-w-[4.5rem] flex-1 gap-1.5 text-[11px]"
        onClick={onSelect}
      >
        {isNo ? <X className="size-3.5" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
        {label}
      </Button>
    )
  }

  if (mode === 'multi') {
    return (
      <label
        htmlFor={optionId}
        className={cn(
          'group flex cursor-pointer items-start gap-2.5 rounded-md border bg-background px-2.5 py-2 text-[11px] transition-colors',
          'border-border/80 hover:border-primary/45 hover:bg-primary/5',
          'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
          selected && 'border-primary/50 bg-primary/10'
        )}
      >
        <IndexBadge index={index} active={selected} />
        <Checkbox
          id={optionId}
          checked={selected}
          onCheckedChange={() => onSelect()}
          className="mt-0.5"
        />
        <span className="min-w-0 flex-1 text-foreground leading-snug">{label}</span>
      </label>
    )
  }

  return (
    <Button
      type="button"
      variant="outline"
      className={cn(
        'group h-auto min-h-9 w-full justify-start gap-2.5 whitespace-normal px-2.5 py-2 text-left font-normal text-[11px]',
        'border-border/80 bg-background shadow-none',
        'hover:border-primary/45 hover:bg-primary/5 hover:text-foreground',
        'active:bg-primary/10'
      )}
      onClick={onSelect}
    >
      <IndexBadge index={index} />
      <span className="min-w-0 flex-1 leading-snug">{label}</span>
      <ChevronRight
        className="mt-0.5 size-3.5 shrink-0 text-muted-foreground opacity-40 transition-all group-hover:translate-x-0.5 group-hover:text-primary group-hover:opacity-100"
        aria-hidden
      />
    </Button>
  )
}

function IndexBadge({ index, active = false }: { index: number; active?: boolean }) {
  return (
    <span
      className={cn(
        'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-sm border font-mono text-[10px] tabular-nums transition-colors',
        active
          ? 'border-primary/50 bg-primary/15 text-primary'
          : 'border-border/70 bg-muted/50 text-muted-foreground group-hover:border-primary/40 group-hover:text-primary'
      )}
      aria-hidden
    >
      {index}
    </span>
  )
}
