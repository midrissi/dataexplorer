import { Button, cn } from '@4d/ui'
import { ChevronDown, ChevronUp, FileInput } from 'lucide-react'
import type { ReactNode } from 'react'

export function MergeEditorToolbar({
  title,
  conflictLabel,
  canOpenFile,
  previousLabel,
  nextLabel,
  acceptAllCurrentLabel,
  acceptAllIncomingLabel,
  openFileLabel,
  navDisabled,
  acceptAllDisabled,
  onOpenFile,
  onPrevious,
  onNext,
  onAcceptAllCurrent,
  onAcceptAllIncoming,
}: {
  title: string
  conflictLabel?: string
  canOpenFile: boolean
  previousLabel: string
  nextLabel: string
  acceptAllCurrentLabel: string
  acceptAllIncomingLabel: string
  openFileLabel: string
  navDisabled: boolean
  acceptAllDisabled: boolean
  onOpenFile: () => void
  onPrevious: () => void
  onNext: () => void
  onAcceptAllCurrent: () => void
  onAcceptAllIncoming: () => void
}) {
  return (
    <div className="border-border bg-muted/20 flex shrink-0 items-center gap-1 border-b px-2 py-1">
      <p className="text-foreground min-w-0 flex-1 truncate px-1 text-[11px] font-medium">
        {title}
      </p>
      {conflictLabel ? (
        <p
          className="text-muted-foreground shrink-0 px-1 text-[11px] font-medium tabular-nums"
          aria-live="polite"
        >
          {conflictLabel}
        </p>
      ) : null}
      <div className="flex shrink-0 items-center gap-0.5">
        <ToolbarIconButton label={previousLabel} disabled={navDisabled} onClick={onPrevious}>
          <ChevronUp className="size-3.5" aria-hidden />
        </ToolbarIconButton>
        <ToolbarIconButton label={nextLabel} disabled={navDisabled} onClick={onNext}>
          <ChevronDown className="size-3.5" aria-hidden />
        </ToolbarIconButton>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px]"
          disabled={acceptAllDisabled}
          onClick={onAcceptAllIncoming}
        >
          {acceptAllIncomingLabel}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px]"
          disabled={acceptAllDisabled}
          onClick={onAcceptAllCurrent}
        >
          {acceptAllCurrentLabel}
        </Button>
        <ToolbarIconButton label={openFileLabel} disabled={!canOpenFile} onClick={onOpenFile}>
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
  onClick,
}: {
  label: string
  children: ReactNode
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('size-7')}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}
