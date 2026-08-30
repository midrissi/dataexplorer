import { ExplorerFileIcon } from '@4d/ide-host'
import { cn } from '@4d/ui'
import { FilePlus2, FolderPlus } from 'lucide-react'
import { ExplorerIndentGuides, explorerRowPaddingLeftPx } from './explorer-indent-guides'
import { ExplorerInlineNameInput } from './explorer-inline-rename'

export type ExplorerCreateKind = 'file' | 'directory' | 'method' | 'class'

const DEFAULT_NAMES: Record<ExplorerCreateKind, string> = {
  file: 'untitled',
  directory: 'New Folder',
  method: 'NewMethod',
  class: 'NewClass',
}

const KIND_HINT: Record<ExplorerCreateKind, string> = {
  file: 'New file',
  directory: 'New folder',
  method: 'New method',
  class: 'New class',
}

/**
 * Leading icon matched to sibling tree rows (same twistie gutter + icon size).
 */
function CreateLeadingIcon({ kind, depth }: { kind: ExplorerCreateKind; depth: number }) {
  const twistie = depth === 0 ? <span className="inline-block size-4 shrink-0" aria-hidden /> : null

  if (kind === 'directory') {
    return (
      <>
        {twistie}
        <span className="inline-flex size-4 shrink-0 items-center justify-center">
          <FolderPlus className="size-3 shrink-0 text-muted-foreground" aria-hidden />
        </span>
      </>
    )
  }
  if (kind === 'file') {
    return (
      <>
        {twistie}
        <span className="inline-flex size-4 shrink-0 items-center justify-center">
          <FilePlus2 className="size-3 shrink-0 text-muted-foreground" aria-hidden />
        </span>
      </>
    )
  }

  const iconPath =
    kind === 'method' ? 'Sources/Methods/NewMethod.4dm' : 'Sources/Classes/NewClass.4dm'
  return (
    <>
      {twistie}
      <span className="inline-flex size-4 shrink-0 items-center justify-center">
        <ExplorerFileIcon relativePath={iconPath} kind="file" />
      </span>
    </>
  )
}

/**
 * Inline create row — same chrome as a normal explorer row, with only the
 * label replaced by a focused name field (no outer card / double borders).
 */
export function ExplorerCreateRow({
  depth,
  kind,
  indentGuides = true,
  indentPx,
  ariaLabel,
  onSubmit,
  onCancel,
}: {
  depth: number
  kind: ExplorerCreateKind
  indentGuides?: boolean
  indentPx?: number
  ariaLabel: string
  onSubmit: (name: string) => void
  onCancel: () => void
}) {
  return (
    <fieldset
      className={cn(
        'relative m-0 flex h-full w-full min-w-0 items-center gap-0.5 rounded-sm border-0 p-0 py-0.5 pr-1 text-left text-[11px] leading-snug',
        'bg-muted/60',
        'fade-in-0 animate-in duration-100'
      )}
      style={{ paddingLeft: explorerRowPaddingLeftPx(depth, indentPx) }}
      aria-label={KIND_HINT[kind]}
    >
      <ExplorerIndentGuides depth={depth} enabled={indentGuides} indentPx={indentPx} />
      <CreateLeadingIcon kind={kind} depth={depth} />
      <ExplorerInlineNameInput
        initialName={DEFAULT_NAMES[kind]}
        ariaLabel={ariaLabel}
        allowUnchanged
        className={cn(
          'min-w-0 flex-1 rounded-sm px-0.5',
          'bg-background/80',
          'ring-1 ring-ring/60 ring-inset',
          'focus-visible:ring-1 focus-visible:ring-ring'
        )}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    </fieldset>
  )
}

export function defaultCreateName(kind: ExplorerCreateKind): string {
  return DEFAULT_NAMES[kind]
}
