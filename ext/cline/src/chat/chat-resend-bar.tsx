import { Button } from '@4d/ui'

export function ChatResendBar({
  label,
  resendLabel,
  resendWithRevertLabel,
  cancelLabel,
  error,
  busy,
  onResend,
  onCancel,
}: {
  label: string
  resendLabel: string
  resendWithRevertLabel: string
  cancelLabel: string
  error?: string | null
  busy: boolean
  onResend: (revert: boolean) => void
  onCancel: () => void
}) {
  return (
    <div className="rounded-md border border-border/80 bg-muted/20 px-2 py-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] text-muted-foreground">{label}</span>
        <div className="ml-auto flex flex-wrap gap-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-6 text-[10px]"
            disabled={busy}
            onClick={() => onResend(false)}
          >
            {resendLabel}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-6 text-[10px]"
            disabled={busy}
            onClick={() => onResend(true)}
          >
            {resendWithRevertLabel}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 text-[10px]"
            disabled={busy}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
        </div>
      </div>
      {error ? (
        <p className="mt-1 text-[10px] text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
