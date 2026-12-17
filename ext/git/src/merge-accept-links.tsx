import { Button } from '@4d/ui'

export function MergeAcceptLinks({
  acceptLabel,
  ignoreLabel,
  accepted,
  onAccept,
  onIgnore,
}: {
  acceptLabel: string
  ignoreLabel: string
  accepted: boolean
  onAccept: () => void
  onIgnore: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-1 text-[11px]">
      <Button
        type="button"
        variant="link"
        size="xs"
        className="text-warning h-auto px-0 text-[11px]"
        aria-pressed={accepted}
        onClick={onAccept}
      >
        {acceptLabel}
      </Button>
      <span className="text-muted-foreground" aria-hidden>
        |
      </span>
      <Button
        type="button"
        variant="link"
        size="xs"
        className="text-warning/80 h-auto px-0 text-[11px]"
        onClick={onIgnore}
      >
        {ignoreLabel}
      </Button>
    </div>
  )
}
