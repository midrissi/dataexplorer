import type { FrontmatterBlock } from './markdown-frontmatter'
import { MarkdownFrontmatterValue } from './markdown-frontmatter-value'

type Props = {
  blocks: FrontmatterBlock[]
}

export function MarkdownFrontmatterFields({ blocks }: Props) {
  if (blocks.length === 0) return null

  return (
    <div className="space-y-0">
      {blocks.map((block) =>
        block.type === 'section' ? (
          <div key={block.entry.key} className="pt-1.5 first:pt-0">
            <p className="m-0 px-0.5 pb-0.5 font-mono text-[9px] text-muted-foreground uppercase tracking-wider">
              {block.entry.label}
            </p>
            <div className="border-border/50 border-l pl-2">
              <MarkdownFrontmatterFields blocks={block.children} />
            </div>
          </div>
        ) : (
          <dl
            key={block.entry.key}
            className="m-0 grid grid-cols-[minmax(4.5rem,6.5rem)_minmax(0,1fr)] items-baseline gap-x-2 px-0.5 py-px"
          >
            <dt
              className="m-0 truncate font-mono text-[10px] text-muted-foreground"
              title={block.entry.key}
            >
              {block.entry.label}
            </dt>
            <dd className="m-0 min-w-0">
              <MarkdownFrontmatterValue entry={block.entry} />
            </dd>
          </dl>
        )
      )}
    </div>
  )
}
