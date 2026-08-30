import { Braces } from 'lucide-react'
import {
  FRONTMATTER_HEADER_KEYS,
  flattenFrontmatter,
  frontmatterDescription,
  frontmatterTitle,
  type MarkdownFrontmatter,
} from './markdown-frontmatter'
import { MarkdownFrontmatterFields } from './markdown-frontmatter-fields'

type Props = {
  data: MarkdownFrontmatter
}

export function MarkdownFrontmatterCard({ data }: Props) {
  const title = frontmatterTitle(data)
  const description = frontmatterDescription(data)
  const rows = flattenFrontmatter(data).filter((row) => !FRONTMATTER_HEADER_KEYS.has(row.key))

  return (
    <aside
      className="md-frontmatter mb-4 rounded-md bg-muted/50 px-2.5 py-2"
      aria-label="Document metadata"
    >
      <div className="mb-1 flex items-center gap-1 text-muted-foreground">
        <Braces className="size-3 shrink-0" aria-hidden />
        <span className="font-mono text-[9px] uppercase leading-none tracking-wider">
          Frontmatter
        </span>
      </div>

      {(title || description) && (
        <div className="mb-1 space-y-px">
          {title ? (
            <div className="truncate font-medium text-[12px] text-foreground leading-tight">
              {title}
            </div>
          ) : null}
          {description ? (
            <div className="text-pretty text-[11px] text-muted-foreground leading-relaxed">
              {description}
            </div>
          ) : null}
        </div>
      )}

      {rows.length > 0 ? <MarkdownFrontmatterFields rows={rows} /> : null}
    </aside>
  )
}
