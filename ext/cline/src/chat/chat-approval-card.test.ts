import { describe, expect, it } from 'vitest'
import type { SidecarServerMessage } from '../protocol'
import { hasBlockingValidationIssues } from './chat-approval-card'

describe('hasBlockingValidationIssues', () => {
  it('blocks when validation reports errors', () => {
    const validation: NonNullable<
      Extract<SidecarServerMessage, { type: 'approvalNeeded' }>['validation']
    > = [
      {
        path: 'Notes/board.4dnotes',
        ok: false,
        issues: [{ message: 'Invalid JSON', severity: 'error' }],
      },
    ]
    expect(hasBlockingValidationIssues(validation)).toBe(true)
  })

  it('allows warnings only', () => {
    const validation: NonNullable<
      Extract<SidecarServerMessage, { type: 'approvalNeeded' }>['validation']
    > = [
      {
        path: 'Methods/a.4dm',
        ok: false,
        issues: [{ message: 'Style hint', severity: 'warning' }],
      },
    ]
    expect(hasBlockingValidationIssues(validation)).toBe(false)
  })
})
