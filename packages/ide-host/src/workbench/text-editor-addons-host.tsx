import type { EditorDocument } from '@4d/ide-extension-api'
import type { CodeEditorInstance } from '@4d/ui/code-editor'
import { useWorkbenchStore } from './workbench-store'

/** Renders registered text-editor addons (git blame, merge conflicts, …). */
export function TextEditorAddonsHost({
  document,
  onChange,
  editor,
}: {
  document: EditorDocument
  onChange: (value: string) => void
  editor: CodeEditorInstance | null
}) {
  const addons = useWorkbenchStore((state) => state.textEditorAddons)
  return (
    <>
      {[...addons.entries()].map(([id, Addon]) => (
        <Addon key={id} document={document} onChange={onChange} editor={editor} />
      ))}
    </>
  )
}
