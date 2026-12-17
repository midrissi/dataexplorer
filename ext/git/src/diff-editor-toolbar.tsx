import { Button, cn } from '@4d/ui'
import { ChevronDown, ChevronUp, FileInput, FoldVertical, UnfoldVertical } from 'lucide-react'
import type { ReactNode } from 'react'

export function DiffEditorToolbar({
  title,
  subtitle,
  canOpenFile,
  hideUnchanged,
  mediaMode = false,
  onOpenFile,
  onPreviousChange,
  onNextChange,
  onToggleCollapse,
}: {
  title: string
  subtitle: string
  canOpenFile: boolean
  hideUnchanged: boolean
  /** Image/PDF side-by-side: hide text-diff navigation controls. */
  mediaMode?: boolean
  onOpenFile: () => void
  onPreviousChange: () => void
  onNextChange: () => void
  onToggleCollapse: () => void
}) {
  return (
    <div className="border-border bg-muted/20 flex shrink-0 items-center gap-1 border-b px-2 py-1">
      <div className="min-w-0 flex-1 px-1">
        <p className="text-foreground truncate text-[11px] font-medium">{title}</p>
        <p className="text-muted-foreground truncate text-[10px] tabular-nums">{subtitle}</p>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {!mediaMode ? (
          <>
            <ToolbarIconButton label="Previous change" onClick={onPreviousChange}>
              <ChevronUp className="size-3.5" aria-hidden />
            </ToolbarIconButton>
            <ToolbarIconButton label="Next change" onClick={onNextChange}>
              <ChevronDown className="size-3.5" aria-hidden />
            </ToolbarIconButton>
            <ToolbarIconButton
              label={hideUnchanged ? 'Show unchanged regions' : 'Collapse unchanged regions'}
              pressed={hideUnchanged}
              onClick={onToggleCollapse}
            >
              {hideUnchanged ? (
                <UnfoldVertical className="size-3.5" aria-hidden />
              ) : (
                <FoldVertical className="size-3.5" aria-hidden />
              )}
            </ToolbarIconButton>
          </>
        ) : null}
        <ToolbarIconButton label="Open file" disabled={!canOpenFile} onClick={onOpenFile}>
          <FileInput className="size-3.5" aria-hidden />
        </ToolbarIconButton>
      </div>
    </div>
  )
}

function ToolbarIconButton({
  label,
  children,
  disabled,
  pressed,
  onClick,
}: {
  label: string
  children: ReactNode
  disabled?: boolean
  pressed?: boolean
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('size-7', pressed && 'bg-muted text-foreground')}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}
