import { Braces } from 'lucide-react'
import {
  FRONTMATTER_HEADER_KEYS,
  flattenFrontmatter,
  frontmatterDescription,
  frontmatterTitle,
  groupFrontmatterRows,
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
  const blocks = groupFrontmatterRows(rows)

  return (
    <aside
      className="md-frontmatter mb-4 rounded-md bg-muted/50 px-2.5 py-2"
      aria-label="Document metadata"
    >
      <div className="mb-1.5 flex items-center gap-1 text-muted-foreground">
        <Braces className="size-3 shrink-0" aria-hidden />
        <span className="font-mono text-[9px] uppercase tracking-wider">Frontmatter</span>
      </div>

      {(title || description) && (
        <div className="mb-1.5 space-y-0.5">
          {title ? (
            <p className="m-0 truncate font-medium text-[12px] text-foreground leading-tight">
              {title}
            </p>
          ) : null}
          {description ? (
            <p className="m-0 text-pretty text-[11px] text-muted-foreground leading-tight">
              {description}
            </p>
          ) : null}
        </div>
      )}

      {blocks.length > 0 ? <MarkdownFrontmatterFields blocks={blocks} /> : null}
    </aside>
  )
}
