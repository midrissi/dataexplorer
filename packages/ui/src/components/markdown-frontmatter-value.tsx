import { cn } from '../lib/utils'
import type { FrontmatterEntry } from './markdown-frontmatter'

function valueTone(label: string, value: string): string | null {
  const key = label.toLowerCase()
  if (key === 'license' || key === 'licence') {
    return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
  }
  if (key === 'version') {
    return 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400'
  }
  if (key === 'role') {
    return 'border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-400'
  }
  if (value === 'true' || value === 'false') {
    return value === 'true'
      ? 'border-emerald-500/10 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
      : 'border-border bg-muted text-muted-foreground'
  }
  return null
}

export function MarkdownFrontmatterValue({ entry }: { entry: FrontmatterEntry }) {
  const tone = valueTone(entry.label, entry.value)
  if (tone && entry.value.length <= 48) {
    return (
      <span
        className={cn(
          'inline-flex max-w-full items-center truncate rounded-sm border px-1 py-px font-medium font-mono text-[10px] leading-4',
          tone
        )}
        title={entry.value}
      >
        {entry.value}
      </span>
    )
  }
  return (
    <span
      className="wrap-break-word min-w-0 text-[11px] text-foreground leading-4"
      title={entry.value}
    >
      {entry.value}
    </span>
  )
}
