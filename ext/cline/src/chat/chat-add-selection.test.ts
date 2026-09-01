import { describe, expect, it } from 'bun:test'
import { terminalSelectionAttachment } from './chat-add-selection'

describe('terminalSelectionAttachment', () => {
  it('returns null for empty selection', () => {
    expect(terminalSelectionAttachment('   \n')).toBeNull()
  })

  it('creates a virtual text attachment', () => {
    const attachment = terminalSelectionAttachment('npm test\nPASS')
    expect(attachment?.virtual).toBe(true)
    expect(attachment?.mimeType).toBe('text/plain')
    expect(attachment?.content).toBe('npm test\nPASS')
    expect(attachment?.path).toContain('terminal-selection-')
  })
})
