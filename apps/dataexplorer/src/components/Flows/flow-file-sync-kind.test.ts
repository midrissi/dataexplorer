import { describe, expect, it } from 'bun:test'
import { flowFileSyncKind } from '~/components/Flows/FlowFileSyncDot'

describe('flowFileSyncKind', () => {
  it('maps statuses', () => {
    expect(flowFileSyncKind('ok', { native: true, folderFound: true })).toBe('ok')
    expect(flowFileSyncKind('loading', { native: true, folderFound: true })).toBe('loading')
    expect(flowFileSyncKind('error', { native: true, folderFound: true })).toBe('error')
    expect(flowFileSyncKind('ok', { native: false, folderFound: true })).toBe('offline')
    expect(flowFileSyncKind('ok', { native: true, folderFound: false })).toBe('offline')
  })
})
