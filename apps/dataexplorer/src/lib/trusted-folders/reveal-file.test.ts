import { describe, expect, it } from 'bun:test'
import { explorerStateForTrustedFile } from './reveal-file'
import type { TrustedFolder } from './types'

describe('explorerStateForTrustedFile', () => {
  it('expands ancestors and selects the file', () => {
    const folders: TrustedFolder[] = [
      { id: 'f1', alias: 'flows', path: '/tmp/flows', recursive: true },
    ]
    const state = explorerStateForTrustedFile(folders, 'flows', 'sub/demo.json')
    expect(state.folderId).toBe('f1')
    expect(state.selectedPath).toBe('/tmp/flows/sub/demo.json')
    expect(state.selectedKind).toBe('file')
    expect(state.currentDir).toBe('sub')
    expect(state.expandedPaths).toContain('/tmp/flows')
    expect(state.expandedPaths).toContain('/tmp/flows/sub')
  })
})
