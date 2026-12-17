import { Button } from '@4d/ui'
import type { SidecarServerMessage } from '../protocol'

function hasBlockingValidationIssues(
  validation: Extract<SidecarServerMessage, { type: 'approvalNeeded' }>['validation']
): boolean {
  if (!validation?.length) return false
  return validation.some(
    (entry) =>
      !entry.ok &&
      entry.issues.some((issue) => issue.severity !== 'warning' && issue.severity !== 'info')
  )
}

export function ChatApprovalCard({
  approval,
  approveLabel,
  rejectLabel,
  pendingEditsLabel,
  validationErrorsLabel,
  onApprove,
  onReject,
}: {
  approval: Extract<SidecarServerMessage, { type: 'approvalNeeded' }>
  approveLabel: string
  rejectLabel: string
  pendingEditsLabel: string
  validationErrorsLabel: string
  onApprove: () => void
  onReject: () => void
}) {
  const blocked = hasBlockingValidationIssues(approval.validation)
  const issues =
    approval.validation?.flatMap((entry) =>
      entry.issues.map((issue) => ({
        path: entry.path,
        message: issue.message,
        severity: issue.severity ?? 'error',
        line: issue.line,
        column: issue.column,
      }))
    ) ?? []

  return (
    <div className="space-y-2 rounded border border-amber-500/40 bg-amber-500/10 p-2 text-amber-950 dark:text-amber-100">
      <p className="text-[11px] font-medium">{approval.summary}</p>
      {(approval.files?.length ?? 0) > 0 ? (
        <p className="text-[10px] opacity-80">
          {pendingEditsLabel}: {approval.files?.map((file) => file.path).join(', ')}
        </p>
      ) : null}
      {issues.length > 0 ? (
        <div className="border-destructive/30 bg-destructive/5 space-y-1 rounded border p-1.5">
          <p className="text-destructive text-[10px] font-medium">{validationErrorsLabel}</p>
          <ul className="text-destructive/90 space-y-0.5 text-[10px]">
            {issues.map((issue) => (
              <li key={`${issue.path}:${issue.line ?? ''}:${issue.column ?? ''}:${issue.message}`}>
                <span className="font-mono">{issue.path}</span>
                {issue.line != null ? `:${issue.line}` : ''}
                {issue.column != null ? `:${issue.column}` : ''} — {issue.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex gap-1.5">
        <Button
          type="button"
          size="sm"
          className="h-7 text-[11px]"
          disabled={blocked}
          onClick={onApprove}
        >
          {approveLabel}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 text-[11px]"
          onClick={onReject}
        >
          {rejectLabel}
        </Button>
      </div>
    </div>
  )
}

export { hasBlockingValidationIssues }
