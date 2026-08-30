export { CODE_EDITOR_COMMAND_PALETTE_EVENT } from './code-editor-events'
export {
  CodeDiffEditor,
  type CodeDiffEditorInstance,
  type CodeDiffEditorProps,
} from './components/code-diff-editor'
export {
  CodeEditor,
  type CodeEditorInstance,
  type CodeEditorLineHighlight,
  type CodeEditorProps,
  ensureMonacoJsonSchemaRequest,
  type ToolbarConfig,
  type ToolId,
} from './components/code-editor'
export {
  type CodeEditorLabels,
  DEFAULT_EDITOR_LABELS,
  DEFAULT_EDITOR_PREFS,
  type EditorPrefs,
} from './components/editor-prefs'
export { queryMonacoDocumentSymbols } from './lib/monaco-document-symbols'
