import { ExplorerFileIcon } from '@4d/ide-host'
import { ChevronRight } from 'lucide-react'
import { ExplorerInlineNameInput } from './explorer-inline-rename'

export type ExplorerCreateKind = 'file' | 'directory' | 'method' | 'class'

const DEFAULT_NAMES: Record<ExplorerCreateKind, string> = {
  file: 'untitled',
  directory: 'New Folder',
  method: 'NewMethod',
  class: 'NewClass',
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
  const isDir = kind === 'directory'
  const iconKind = isDir ? 'directory' : 'file'
  const iconPath =
    kind === 'method'
      ? 'Sources/Methods/NewMethod.4dm'
      : kind === 'class'
        ? 'Sources/Classes/NewClass.4dm'
        : kind === 'directory'
          ? 'New Folder'
          : 'untitled'

  return (
    <div
      className="flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-xs ring-1 ring-primary/40"
      style={{ paddingLeft: depth * 12 + 4 }}
    >
      {isDir ? (
        <ChevronRight className="size-3 shrink-0 opacity-50" aria-hidden />
      ) : (
        <span className="inline-block size-3 shrink-0" aria-hidden />
      )}
      <ExplorerFileIcon relativePath={iconPath} kind={iconKind} />
      <ExplorerInlineNameInput
        initialName={DEFAULT_NAMES[kind]}
        ariaLabel={ariaLabel}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    </div>
  )
}

export function defaultCreateName(kind: ExplorerCreateKind): string {
  return DEFAULT_NAMES[kind]
}
