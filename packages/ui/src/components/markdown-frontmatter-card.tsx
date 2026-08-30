import { Braces } from 'lucide-react'
import {
  FRONTMATTER_HEADER_KEYS,
  flattenFrontmatter,
  frontmatterDescription,
  frontmatterTitle,
  type MarkdownFrontmatter,
} from './markdown-frontmatter'
import { MarkdownFrontmatterValue } from './markdown-frontmatter-value'

type Props = {
  data: MarkdownFrontmatter
}

export function MarkdownFrontmatterCard({ data }: Props) {
  const title = frontmatterTitle(data)
  const description = frontmatterDescription(data)
  const rows = flattenFrontmatter(data).filter((row) => !FRONTMATTER_HEADER_KEYS.has(row.key))

  return (
    <aside
      className="mb-4 overflow-hidden rounded-md border border-border/70 bg-muted/40"
      aria-label="Document metadata"
    >
      <div className="flex items-center gap-1.5 border-border/60 border-b px-2.5 py-1.5">
        <span className="inline-flex items-center gap-1 rounded-sm border border-border/70 bg-background px-1.5 py-0.5 font-medium text-[9px] text-muted-foreground uppercase tracking-wider">
          <Braces className="size-2.5" aria-hidden />
          Frontmatter
        </span>
      </div>

      {(title || description) && (
        <div className="space-y-1 px-2.5 py-2">
          {title ? (
            <p className="m-0 truncate font-medium font-sans text-[12px] text-foreground leading-4">
              {title}
            </p>
          ) : null}
          {description ? (
            <p className="m-0 text-pretty text-[11px] text-muted-foreground leading-4">
              {description}
            </p>
          ) : null}
        </div>
      )}

      {rows.length > 0 ? (
        <dl className="m-0 border-border/60 border-t px-1.5 py-1">
          {rows.map((row) =>
            row.section ? (
              <div
                key={row.key}
                className="mt-1 flex items-center gap-1.5 px-1 pt-1 pb-0.5 first:mt-0"
                style={{ paddingLeft: `${0.25 + row.depth * 0.7}rem` }}
              >
                <span className="size-1 shrink-0 rounded-full bg-foreground/70" aria-hidden />
                <dt className="m-0 font-semibold text-[9px] text-foreground/80 uppercase tracking-wider">
                  {row.label}
                </dt>
              </div>
            ) : (
              <div
                key={row.key}
                className="grid grid-cols-[minmax(4.5rem,7.5rem)_auto_minmax(0,1fr)] items-center gap-x-1.5 px-1 py-0.5"
                style={{ paddingLeft: `${0.25 + row.depth * 0.7}rem` }}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="size-1 shrink-0 rounded-full bg-muted-foreground/55"
                    aria-hidden
                  />
                  <dt
                    className="m-0 truncate font-mono text-[10px] text-muted-foreground leading-4"
                    title={row.key}
                  >
                    {row.label}
                  </dt>
                </div>
                <span className="h-3 w-px shrink-0 bg-border" aria-hidden />
                <dd className="m-0 min-w-0">
                  <MarkdownFrontmatterValue entry={row} />
                </dd>
              </div>
            )
          )}
        </dl>
      ) : null}
    </aside>
  )
}
