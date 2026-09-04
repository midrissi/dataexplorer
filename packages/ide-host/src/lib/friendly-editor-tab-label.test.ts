import { describe, expect, test } from 'bun:test'
import { createUri } from '@4d/ide-extension-api'
import type { EditorTab } from '../workbench/workbench-store'
import { defaultEditorTabLabel, friendlyEditorTabLabel } from './friendly-editor-tab-label'

function tab(path: string, label: string): EditorTab {
  return {
    uri: createUri(path),
    languageId: 'json',
    label,
    isPinned: false,
    isPreview: true,
    editorId: null,
  }
}

describe('friendlyEditorTabLabel', () => {
  test('decodes raw working-tree diff basename', () => {
    expect(
      friendlyEditorTabLabel(
        tab(
          '/repo/.git/4d-ide-diffs/working-Project__Sources__Methods__GetCurrentWeatherMarkdown.4dm.json',
          'working-Project__Sources__Methods__GetCurrentWeatherMarkdown.4dm.json'
        )
      )
    ).toBe('GetCurrentWeatherMarkdown.4dm (Working Tree)')
  })

  test('keeps an already-friendly label', () => {
    expect(
      friendlyEditorTabLabel(
        tab('/repo/.git/4d-ide-diffs/working-a__ts.json', 'a.ts (Working Tree)')
      )
    ).toBe('a.ts (Working Tree)')
  })

  test('decodes merge editor basename', () => {
    expect(
      friendlyEditorTabLabel(tab('/repo/.git/4d-ide-merges/src__App.tsx.json', 'src__App.tsx.json'))
    ).toBe('App.tsx (Merge)')
  })

  test('defaultEditorTabLabel from path alone', () => {
    expect(
      defaultEditorTabLabel('/repo/.git/4d-ide-diffs/working-Project__Sources__Foo.4dm.json')
    ).toBe('Foo.4dm (Working Tree)')
  })
})
