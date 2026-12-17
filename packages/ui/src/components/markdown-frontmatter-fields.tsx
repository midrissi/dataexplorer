import type { FrontmatterEntry } from './markdown-frontmatter'
import { MarkdownFrontmatterValue } from './markdown-frontmatter-value'

type Props = {
  rows: FrontmatterEntry[]
}

/** Single shared grid so every value column lines up, including nested fields. */
export function MarkdownFrontmatterFields({ rows }: Props) {
  if (rows.length === 0) return null

  return (
    <dl className="m-0 grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-2 gap-y-0.5">
      {rows.map((row) =>
        row.section ? (
          <div
            key={row.key}
            className="text-muted-foreground col-span-2 mt-1 font-mono text-[9px] leading-none tracking-wider uppercase first:mt-0"
          >
            {row.label}
          </div>
        ) : (
          <div key={row.key} className="contents">
            <dt
              className="text-muted-foreground m-0 truncate font-mono text-[10px] leading-snug"
              style={row.depth > 0 ? { paddingLeft: `${row.depth * 0.5}rem` } : undefined}
              title={row.key}
            >
              {row.label}
            </dt>
            <dd className="m-0 min-w-0 leading-snug">
              <MarkdownFrontmatterValue entry={row} />
            </dd>
          </div>
        )
      )}
    </dl>
  )
}
