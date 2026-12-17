import { cn } from '../lib/utils'
import type { FrontmatterEntry } from './markdown-frontmatter'

function valueTone(label: string, value: string): string | null {
  const key = label.toLowerCase()
  if (key === 'license' || key === 'licence') {
    return 'bg-success/10 text-success'
  }
  if (key === 'version') {
    return 'bg-primary/10 text-primary'
  }
  if (key === 'role' || key === 'type' || key === 'kind' || key === 'status') {
    return 'bg-muted text-foreground'
  }
  if (value === 'true' || value === 'false') {
    return value === 'true' ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'
  }
  return null
}

export function MarkdownFrontmatterValue({ entry }: { entry: FrontmatterEntry }) {
  const tone = valueTone(entry.label, entry.value)
  if (tone && entry.value.length <= 48) {
    return (
      <span
        className={cn(
          'inline-flex max-w-full items-center truncate rounded-sm px-1 py-px font-mono text-[10px] leading-snug font-medium',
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
      className="text-foreground min-w-0 text-[11px] leading-snug wrap-break-word"
      title={entry.value}
    >
      {entry.value}
    </span>
  )
}
