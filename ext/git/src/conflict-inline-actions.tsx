import { Button } from '@4d/ui'

function LinkAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="link"
      size="xs"
      className="text-muted-foreground hover:text-foreground h-auto px-0 text-[11px]"
      onClick={onClick}
    >
      {label}
    </Button>
  )
}

function Sep() {
  return (
    <span className="text-muted-foreground/60" aria-hidden>
      |
    </span>
  )
}

export function ConflictInlineActions({
  acceptCurrentLabel,
  acceptIncomingLabel,
  acceptBothLabel,
  compareLabel,
  onAcceptCurrent,
  onAcceptIncoming,
  onAcceptBoth,
  onCompare,
}: {
  acceptCurrentLabel: string
  acceptIncomingLabel: string
  acceptBothLabel: string
  compareLabel: string
  onAcceptCurrent: () => void
  onAcceptIncoming: () => void
  onAcceptBoth: () => void
  onCompare: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 text-[11px]">
      <LinkAction label={acceptCurrentLabel} onClick={onAcceptCurrent} />
      <Sep />
      <LinkAction label={acceptIncomingLabel} onClick={onAcceptIncoming} />
      <Sep />
      <LinkAction label={acceptBothLabel} onClick={onAcceptBoth} />
      <Sep />
      <LinkAction label={compareLabel} onClick={onCompare} />
    </div>
  )
}
