import { describe, expect, it } from 'bun:test'
import { DEFAULT_TRUSTED_FOLDERS_UI, normalizeTrustedFoldersUi } from './ui-state'

describe('trusted folders ui-state', () => {
  it('parses filePickerSize and filePickerSizePreview', () => {
    const next = normalizeTrustedFoldersUi({
      ...DEFAULT_TRUSTED_FOLDERS_UI,
      filePickerSize: { width: 700.4, height: 500.9 },
      filePickerSizePreview: { width: 900, height: 640 },
    })
    expect(next.filePickerSize).toEqual({ width: 700, height: 501 })
    expect(next.filePickerSizePreview).toEqual({ width: 900, height: 640 })
  })

  it('drops invalid filePickerSize', () => {
    const next = normalizeTrustedFoldersUi({
      filePickerSize: { width: 0, height: 100 },
      filePickerSizePreview: 'nope',
    })
    expect(next.filePickerSize).toBeNull()
    expect(next.filePickerSizePreview).toBeNull()
  })
})
