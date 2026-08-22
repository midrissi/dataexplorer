import { describe, expect, it } from 'bun:test'
import {
  filenameStemSelectionEnd,
  filterDirEntriesByAccept,
  firstAcceptExtension,
  isAllFilesAccept,
  resolveFilePickerDestination,
  withAcceptExtension,
} from './file-picker-filter'
import type { TrustedFolderDirEntry } from './types'

const folder = { id: '1', alias: 'dataInit', path: '/tmp/dataInit', recursive: true }

function file(name: string, path: string): TrustedFolderDirEntry {
  return { name, path, kind: 'file' }
}

function dir(name: string, path: string): TrustedFolderDirEntry {
  return { name, path, kind: 'directory' }
}

describe('file picker filters', () => {
  it('treats empty and wildcard accept as all files', () => {
    expect(isAllFilesAccept(undefined)).toBe(true)
    expect(isAllFilesAccept('*/*')).toBe(true)
    expect(isAllFilesAccept('*.*')).toBe(true)
  })

  it('keeps directories and matching files', () => {
    const entries = [
      dir('cars', '/tmp/dataInit/cars'),
      file('flow.json', '/tmp/dataInit/flow.json'),
      file('notes.txt', '/tmp/dataInit/notes.txt'),
    ]
    expect(filterDirEntriesByAccept(entries, '.json,application/json').map((e) => e.name)).toEqual([
      'cars',
      'flow.json',
    ])
    expect(filterDirEntriesByAccept(entries, undefined)).toHaveLength(3)
  })

  it('appends the first dotted accept extension', () => {
    expect(firstAcceptExtension('.json,application/json')).toBe('.json')
    expect(withAcceptExtension('flow', '.json')).toBe('flow.json')
    expect(withAcceptExtension('flow.json', '.json')).toBe('flow.json')
  })

  it('selects the stem before the last extension', () => {
    expect(filenameStemSelectionEnd('Operators_tour.json')).toBe('Operators_tour'.length)
    expect(filenameStemSelectionEnd('flow')).toBe(4)
    expect(filenameStemSelectionEnd('.gitignore')).toBe('.gitignore'.length)
  })

  it('resolves save destination into the current directory', () => {
    expect(
      resolveFilePickerDestination({
        folder,
        explorer: {
          expandedPaths: [],
          selectedPath: null,
          selectedKind: null,
          currentDir: 'Colors',
        },
        mode: 'save',
        filename: 'tour',
        accept: '.json,application/json',
      })
    ).toEqual({
      alias: 'dataInit',
      relativePath: 'Colors/tour.json',
      filename: 'tour.json',
    })
  })

  it('uses a selected matching file for open and save', () => {
    const dest = resolveFilePickerDestination({
      folder,
      explorer: {
        expandedPaths: [],
        selectedPath: '/tmp/dataInit/tour.json',
        selectedKind: 'file',
        currentDir: null,
      },
      mode: 'open',
      filename: '',
      accept: '.json,application/json',
    })
    expect(dest?.relativePath).toBe('tour.json')
  })

  it('saves under the typed name when a different file is selected', () => {
    expect(
      resolveFilePickerDestination({
        folder,
        explorer: {
          expandedPaths: [],
          selectedPath: '/tmp/dataInit/flow.json',
          selectedKind: 'file',
          currentDir: null,
        },
        mode: 'save',
        filename: 'Operations_four_copy.json',
        accept: '.json,application/json',
      })?.relativePath
    ).toBe('Operations_four_copy.json')
  })

  it('overwrites the selected file when the typed name matches', () => {
    expect(
      resolveFilePickerDestination({
        folder,
        explorer: {
          expandedPaths: [],
          selectedPath: '/tmp/dataInit/Colors/flow.json',
          selectedKind: 'file',
          currentDir: 'Colors',
        },
        mode: 'save',
        filename: 'flow.json',
        accept: '.json,application/json',
      })?.relativePath
    ).toBe('Colors/flow.json')
  })

  it('rejects a selected file that does not match the filter', () => {
    expect(
      resolveFilePickerDestination({
        folder,
        explorer: {
          expandedPaths: [],
          selectedPath: '/tmp/dataInit/notes.txt',
          selectedKind: 'file',
          currentDir: null,
        },
        mode: 'open',
        filename: '',
        accept: '.json,application/json',
      })
    ).toBeNull()
  })
})
