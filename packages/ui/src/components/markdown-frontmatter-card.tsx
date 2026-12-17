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
      className="md-frontmatter bg-muted/50 mb-4 rounded-md px-2.5 py-2"
      aria-label="Document metadata"
    >
      <div className="text-muted-foreground mb-1 flex items-center gap-1">
        <Braces className="size-3 shrink-0" aria-hidden />
        <span className="font-mono text-[9px] leading-none tracking-wider uppercase">
          Frontmatter
        </span>
      </div>

      {(title || description) && (
        <div className="mb-1 space-y-px">
          {title ? (
            <div className="text-foreground truncate text-[12px] leading-tight font-medium">
              {title}
            </div>
          ) : null}
          {description ? (
            <div className="text-muted-foreground text-[11px] leading-relaxed text-pretty">
              {description}
            </div>
          ) : null}
        </div>
      )}

      {rows.length > 0 ? <MarkdownFrontmatterFields rows={rows} /> : null}
    </aside>
  )
}
