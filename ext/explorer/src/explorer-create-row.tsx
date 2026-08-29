import { ExplorerFileIcon } from '@4d/ide-host'
import { cn } from '@4d/ui'
import { FilePlus2, FolderPlus } from 'lucide-react'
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

function CreateLeadingIcon({ kind }: { kind: ExplorerCreateKind }) {
  if (kind === 'directory') {
    return <FolderPlus className="size-3.5 shrink-0 text-primary" aria-hidden />
  }
  if (kind === 'file') {
    return <FilePlus2 className="size-3.5 shrink-0 text-primary" aria-hidden />
  }
  const iconPath =
    kind === 'method' ? 'Sources/Methods/NewMethod.4dm' : 'Sources/Classes/NewClass.4dm'
  return (
    <>
      <span className="inline-block size-3 shrink-0" aria-hidden />
      <ExplorerFileIcon relativePath={iconPath} kind="file" />
    </>
  )
}

export function ExplorerCreateRow({
  depth,
  kind,
  ariaLabel,
  onSubmit,
  onCancel,
}: {
  depth: number
  kind: ExplorerCreateKind
  ariaLabel: string
  onSubmit: (name: string) => void
  onCancel: () => void
}) {
  return (
    <div
      className={cn(
        'mx-0.5 flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-xs',
        'bg-primary/5 shadow-sm ring-1 ring-primary/30 ring-inset',
        'animate-in fade-in-0 zoom-in-95 duration-150'
      )}
      style={{ paddingLeft: depth * 12 + 6 }}
      role="group"
      aria-label={KIND_HINT[kind]}
    >
      <CreateLeadingIcon kind={kind} />

      <div
        className={cn(
          'flex min-w-0 flex-1 items-center rounded-sm bg-background px-1.5 py-0.5',
          'ring-1 ring-border/80 ring-inset',
          'focus-within:ring-ring'
        )}
      >
        <ExplorerInlineNameInput
          initialName={DEFAULT_NAMES[kind]}
          ariaLabel={ariaLabel}
          allowUnchanged
          className="h-4 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
          onSubmit={onSubmit}
          onCancel={onCancel}
        />
      </div>
    </div>
  )
}

export function defaultCreateName(kind: ExplorerCreateKind): string {
  return DEFAULT_NAMES[kind]
}
