import { describe, expect, test } from 'bun:test'
import type { ChatActivityStep } from '@4djs/assistant/core'
import {
  isWaitingInteractiveStep,
  shouldOpenTracePanel,
  toggleExpandedStepId,
  waitingInteractiveStepId,
} from './activity-expansion'

function step(patch: Partial<ChatActivityStep>): ChatActivityStep {
  return {
    id: '1',
    kind: 'tool',
    name: 'catalog',
    args: {},
    status: 'done',
    ...patch,
  }
}

describe('activity-expansion', () => {
  test('toggles the open step', () => {
    expect(toggleExpandedStepId(null, 'a')).toBe('a')
    expect(toggleExpandedStepId('a', 'a')).toBe(null)
    expect(toggleExpandedStepId('a', 'b')).toBe('b')
  })

  test('finds waiting interactive tools', () => {
    const waiting = step({ id: 'w', name: 'request_confirmation', status: 'active' })
    expect(isWaitingInteractiveStep(waiting)).toBe(true)
    expect(waitingInteractiveStepId([step({ id: 'x' }), waiting])).toBe('w')
    expect(waitingInteractiveStepId([step({ id: 'x' })])).toBe(null)
  })

  test('opens the panel only for waiting interactive tools', () => {
    expect(shouldOpenTracePanel([step({ id: 'x' })], false)).toBe(false)
    expect(shouldOpenTracePanel([step({ id: 'x' })], true)).toBe(true)
    expect(
      shouldOpenTracePanel(
        [step({ id: 'w', name: 'request_confirmation', status: 'active' })],
        false
      )
    ).toBe(true)
  })
})
